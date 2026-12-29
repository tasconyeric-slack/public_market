"""Public deterministic policy comparison; only explicitly accepted model output is rendered."""
from pathlib import Path
from difflib import SequenceMatcher
from itertools import groupby
from os.path import commonprefix
import re

from cnmacro import policy_delta as delta
from cnmacro.copilot import records
from cnmacro.store import utc_naive

ROOT = Path(__file__).resolve().parents[1]
PROCEDURAL = re.compile(
    r"^(?:中国人民银行货币政策委员会.*例会于|本次会议由|中共中央政治局委员、中央书记处书记|各省、自治区、直辖市和计划单列市)"
    r"|(?:因公务请假|列席会议)。$"
)


def align_replacements(old, new):
    """Pair similar sentences in order and leave unmatched wording on its own side."""
    m, n = len(old), len(new)
    if not m:
        return tuple(("", text) for text in new)
    if not n:
        return tuple((text, "") for text in old)

    norm_old = [delta.normalize(text) for text in old]
    norm_new = [delta.normalize(text) for text in new]

    # Precompute similarity scores above threshold using fast length/upper-bound pruning.
    scores = {}
    for i, a in enumerate(norm_old):
        la = len(a)
        for j, b in enumerate(norm_new):
            lb = len(b)
            if not la or not lb:
                continue
            if 2.0 * min(la, lb) / (la + lb) < 0.52:
                continue
            sm = SequenceMatcher(None, a, b, autojunk=False)
            if sm.quick_ratio() < 0.52:
                continue
            score = sm.ratio()
            if score >= 0.52:
                scores[(i, j)] = score

    # Bottom-up DP matching the exact recursion order: remove, insert, then pair.
    dp = [[0.0] * (n + 1) for _ in range(m + 1)]
    choice = [[0] * (n + 1) for _ in range(m + 1)]  # 0=remove, 1=insert, 2=pair
    for i in range(m - 1, -1, -1):
        for j in range(n - 1, -1, -1):
            best = dp[i + 1][j]
            act = 0
            ins = dp[i][j + 1]
            if ins > best:
                best = ins
                act = 1
            sc = scores.get((i, j))
            if sc is not None:
                pair_score = sc + dp[i + 1][j + 1]
                if pair_score > best:
                    best = pair_score
                    act = 2
            dp[i][j] = best
            choice[i][j] = act

    rows = []
    i = j = 0
    while i < m and j < n:
        act = choice[i][j]
        if act == 2:
            rows.append((old[i], new[j]))
            i += 1
            j += 1
        elif act == 0:
            rows.append((old[i], ""))
            i += 1
        else:
            rows.append(("", new[j]))
            j += 1
    while i < m:
        rows.append((old[i], ""))
        i += 1
    while j < n:
        rows.append(("", new[j]))
        j += 1
    return tuple(rows)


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
            # Ignore editorial punctuation and whitespace only. Signs, percentages and decimal points carry meaning.
            punct_re = re.compile(r"[\s，,；;。！？、：:“”‘’《》（）()]+")
            operations = [
                (
                    op != "equal" and bool(punct_re.sub("", a[i:j] + b[k:l])),
                    op != "equal" and bool(punct_re.sub("", a[i:j])),
                    op != "equal" and bool(punct_re.sub("", b[k:l])),
                    i, j, k, l,
                )
                for op, i, j, k, l in SequenceMatcher(None, a, b, autojunk=False).get_opcodes()
            ]
            # Keep the current punctuation and insert deleted wording at its original position.
            merged = [(before[:start], "same")] if start else []
            for changed, changed_a, changed_b, i, j, k, l in operations:
                if changed_a and i < j:
                    merged.append((a[i:j], "del"))
                if k < l:
                    merged.append((b[k:l], "ins" if changed_b else "same"))
            if tail:
                merged.append((after[end_after:], "same"))
            yield {
                "merged": merged,
                "before": [(before[:start], False)] * bool(start)
                          + [(a[i:j], changed_a) for _, changed_a, _, i, j, _, _ in operations if i < j]
                          + [(before[end_before:], False)] * bool(tail),
                "after": [(after[:start], False)] * bool(start)
                         + [(b[k:l], changed_b) for _, _, changed_b, _, _, k, l in operations if k < l]
                         + [(after[end_after:], False)] * bool(tail),
                "changed": any(op[0] for op in operations),
                "procedural": all(PROCEDURAL.search(text) for text in (before, after) if text),
            }


def _sentence_paragraph_map(text: str) -> list[int]:
    """Map each sentence emitted by delta.sentences(text) to its 0-based paragraph index."""
    mapping = []
    for p_idx, para in enumerate(re.split(r"\n\s*\n", text.strip())):
        for _ in delta.sentences(para):
            mapping.append(p_idx)
    return mapping


def wording_paragraphs(before_text: str, after_text: str, rows: list[dict]) -> list[list[dict]]:
    """Group aligned wording rows into natural redline paragraphs for merged reading."""
    b_map = _sentence_paragraph_map(before_text)
    a_map = _sentence_paragraph_map(after_text)
    bi = ai = 0
    annotated = []
    for row in rows:
        has_b = bool(row["before"])
        has_a = bool(row["after"])
        bp = b_map[bi] if has_b and bi < len(b_map) else None
        ap = a_map[ai] if has_a and ai < len(a_map) else None
        if has_b:
            bi += 1
        if has_a:
            ai += 1
        annotated.append((row, bp, ap))

    paragraphs: list[list[dict]] = []
    cur_rows: list[dict] = []
    cur_ap: int | None = None
    cur_bp: int | None = None

    for idx, (row, bp, ap) in enumerate(annotated):
        if not cur_rows:
            cur_rows = [row]
            cur_bp, cur_ap = bp, ap
            continue

        start_new = False
        if ap is not None:
            # New paragraph in the current document starts a new paragraph,
            # unless the current paragraph only held immediately-preceding deleted sentence(s)
            # from a short replacement (so <del>A</del><ins>B</ins> stay inline together).
            if cur_ap is not None:
                start_new = (ap != cur_ap)
            else:
                # Current paragraph is before-only so far: keep inline if short (< 180 chars)
                # and not a multi-sentence whole-paragraph deletion.
                cur_len = sum(len("".join(t for t, _ in r["before"])) for r in cur_rows)
                start_new = cur_len >= 180
        else:
            # before-only row: stay in current paragraph if same before-paragraph;
            # otherwise start a new paragraph.
            if cur_bp is not None and bp is not None:
                start_new = (bp != cur_bp)
            else:
                start_new = True

        if start_new:
            paragraphs.append(cur_rows)
            cur_rows = [row]
            cur_bp, cur_ap = bp, ap
        else:
            cur_rows.append(row)
            if bp is not None:
                cur_bp = bp
            if ap is not None:
                cur_ap = ap

    if cur_rows:
        paragraphs.append(cur_rows)
    return paragraphs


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
        cadence = pair.get("cadence") or "sequential"
        series = pair.get("series") or "pboc-mpc"
        series_label = pair.get(f"series_label_{loc}") or pair.get("series_label_zh") or pair["title_" + loc]
        period_label = pair.get(f"period_label_{loc}") or pair.get("period_label_zh") or pair["title_" + loc]
        before_label = pair.get(f"before_label_{loc}") or pair.get("before_label_zh") or ("上年同期" if cadence == "yoy" else "前次发布")
        after_label = pair.get(f"after_label_{loc}") or pair.get("after_label_zh") or ("本年发布" if cadence == "yoy" else "本次发布")
        wrows = list(wording_rows(pair["rows"]))
        out.append({**pair, "title": pair["title_" + loc], "before_title": pair["before"]["title_" + loc],
                    "after_title": pair["after"]["title_" + loc],
                    "series": series, "series_label": series_label, "period_label": period_label,
                    "cadence": cadence, "before_label": before_label, "after_label": after_label,
                    "before_side_label": "上年同期" if cadence == "yoy" else "前次",
                    "after_side_label": "本年" if cadence == "yoy" else "本次",
                    "wording": wrows,
                    "wording_paragraphs": wording_paragraphs(pair["before"]["text"], pair["after"]["text"], wrows),
                    "changed": [r for r in pair["rows"] if r["tag"] != "unchanged"],
                    "unchanged": [r for r in pair["rows"] if r["tag"] == "unchanged"],
                    "accepted": accepted, "model_status": status})
    return out
