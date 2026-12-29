"""Public deterministic policy comparison; only explicitly accepted model output is rendered."""
from pathlib import Path
from difflib import SequenceMatcher
from functools import lru_cache
from itertools import groupby
from os.path import commonprefix
import re

from cnmacro import policy_delta as delta
from cnmacro.copilot import records
from cnmacro.store import utc_naive

ROOT = Path(__file__).resolve().parents[1]
PROCEDURAL = re.compile(r"^(?:中国人民银行货币政策委员会.*例会于|本次会议由)|(?:因公务请假|列席会议)。$")


def align_replacements(old, new):
    """Pair similar sentences in order and leave unmatched wording on its own side."""
    def similarity(a, b):
        return SequenceMatcher(None, delta.normalize(a), delta.normalize(b), autojunk=False).ratio()

    @lru_cache
    def match(i, j):
        if i == len(old) or j == len(new):
            return 0.0, tuple((text, "") for text in old[i:]) + tuple(("", text) for text in new[j:])
        remove, removed_rows = match(i + 1, j)
        insert, inserted_rows = match(i, j + 1)
        options = [(remove, ((old[i], ""),) + removed_rows),
                   (insert, (("", new[j]),) + inserted_rows)]
        score = similarity(old[i], new[j])
        if score >= 0.52:
            rest, rows = match(i + 1, j + 1)
            options.append((score + rest, ((old[i], new[j]),) + rows))
        return max(options, key=lambda option: option[0])

    return match(0, 0)[1]


def wording_rows(rows):
    """Presentation-only word highlights. The original comparison and its references stay intact."""
    for replacement, block in groupby(rows, key=lambda row: row["basis"].startswith("replacement_")):
        original = [(row["before"], row["after"]) for row in block]
        aligned = (align_replacements([a for a, _ in original if a], [b for _, b in original if b])
                   if replacement else original)
        for before, after in aligned:
            start = len(commonprefix((before, after)))
            # Anchor identical ends before matching interiors, including phrases with repeated words.
            tail = len(commonprefix((before[start:][::-1], after[start:][::-1])))
            end_before, end_after = len(before) - tail, len(after) - tail
            a, b = before[start:end_before], after[start:end_after]
            # Ignore editorial punctuation only. Signs, percentages and decimal points carry meaning.
            operations = [
                (op != "equal" and bool((a[i:j] + b[k:l]).strip("，,；;。！？、：: “”‘’《》（）()\t\n")), i, j, k, l)
                for op, i, j, k, l in SequenceMatcher(None, a, b, autojunk=False).get_opcodes()
            ]
            # Keep the current punctuation and insert deleted wording at its original position.
            merged = [(before[:start], "same")] if start else []
            for changed, i, j, k, l in operations:
                if changed and i < j:
                    merged.append((a[i:j], "del"))
                if k < l:
                    merged.append((b[k:l], "ins" if changed else "same"))
            if tail:
                merged.append((after[end_after:], "same"))
            yield {
                "merged": merged,
                "before": [(before[:start], False)] * bool(start)
                          + [(a[i:j], changed) for changed, i, j, _, _ in operations if i < j]
                          + [(before[end_before:], False)] * bool(tail),
                "after": [(after[:start], False)] * bool(start)
                         + [(b[i:j], changed) for changed, _, _, i, j in operations if i < j]
                         + [(after[end_after:], False)] * bool(tail),
                "changed": any(op[0] for op in operations),
                "procedural": all(PROCEDURAL.search(text) for text in (before, after) if text),
            }


def comparison_view(model: dict, loc: str) -> list[dict]:
    canonical = ROOT / "research/cases/cn-nominal"
    if model["preview"] or model.get("banner") or Path(model["case_dir"]).resolve() != canonical.resolve(): return []
    cutoff = model["built_at"]
    root = ROOT / "data/events"
    comparisons = delta.load_comparisons(root, ROOT / "data/dictionary/policy_lexicon.yaml", as_of=cutoff)
    out = []
    for pair in comparisons:
        ctx = delta.interpretation_context(pair)
        accepted = delta.accepted_interpretation(root / "policy_copilot", ctx, as_of=cutoff)
        status = "not_run"
        latest = None
        for p in (root / "policy_copilot/runs").glob("*/record.json"):
            try:
                rec, saved = records.load_run(p.parent)
            except (records.RecordError, ValueError, KeyError, OSError):
                continue
            if saved.get("sha256") == ctx["sha256"] and utc_naive(rec["run_at"]) <= utc_naive(cutoff):
                if latest is None or utc_naive(rec["run_at"]) > utc_naive(latest["run_at"]): latest = rec
        if latest: status = latest["status"]
        out.append({**pair, "title": pair["title_" + loc], "before_title": pair["before"]["title_" + loc],
                    "after_title": pair["after"]["title_" + loc],
                    "wording": list(wording_rows(pair["rows"])),
                    "changed": [r for r in pair["rows"] if r["tag"] != "unchanged"],
                    "unchanged": [r for r in pair["rows"] if r["tag"] == "unchanged"],
                    "accepted": accepted, "model_status": status})
    return out
