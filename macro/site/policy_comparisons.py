"""Public deterministic policy comparison; only explicitly accepted model output is rendered."""
from collections import Counter
from difflib import SequenceMatcher
from os.path import commonprefix
from pathlib import Path
import re

from cnmacro import policy_delta as delta
from cnmacro.copilot import records
from cnmacro.store import utc_naive

ROOT = Path(__file__).resolve().parents[1]
PROCEDURAL = re.compile(
    r"^(?:中国人民银行货币政策委员会.*例会于|本次会议由|中共中央政治局委员、中央书记处书记|各省、自治区、直辖市和计划单列市|会议还研究了其他事项|此前，习近平总书记主持召开中央政治局常委会会议|会议同意明年)"
    r"|(?:因公务请假|列席会议)。$"
)
OTHER_AGENDA = re.compile(
    r"(?:全面依法治国|习近平法治思想|科学立法、严格执法|中央纪委国家监委|纪检监察机关|中国特色反腐败之路|严肃换届纪律|强化政治监督|正风肃纪|"
    r"全面从严治党取得伟大成就|持之以恒推进全面从严治党|全面从严治党也面临许多新情况|把新时代全面从严治党|"
    r"“十五五”时期是基本实现社会主义现代化|“十五五”时期经济社会发展要坚持马克思)"
)
PUNCT_RE = re.compile(r"[\s，,；;。！？、：:“”‘’《》（）()]+")

# Generic boilerplate phrases excluded when scoring lexical similarity so unrelated agenda items never pair.
BOILERPLATE = (
    "以习近平新时代中国特色社会主义思想为指导",
    "以习近平同志为核心的党中央",
    "深入贯彻党的二十大和二十届历次全会精神",
    "完整准确全面贯彻新发展理念",
    "加快构建新发展格局",
    "着力推动高质量发展",
    "坚持稳中求进工作总基调",
    "更好统筹国内国际两个大局",
    "统筹国内国际两个大局",
    "更好统筹发展和安全",
    "统筹发展和安全",
    "推动党和国家事业取得",
    "中国式现代化",
)

STOP_BIGRAMS = {
    "会议", "指出", "强调", "认为", "要求", "坚持", "加强", "推进", "推动", "加快",
    "全面", "深入", "持续", "积极", "扎实", "有效", "发展", "建设", "工作", "经济",
    "政策", "我国", "今年", "明年", "做好", "实施", "完善", "提升", "提高", "强化",
    "统筹", "促进", "保持", "增强", "深化", "支持", "着力", "加大", "优化", "健全",
    "更加", "不断", "有力", "有序", "重点", "领域", "体制", "机制", "制度",
    "社会", "国家", "人民", "群众", "水平", "质量", "格局", "体系", "能力", "动能",
}

# Deterministic policy-topic lexical anchors used solely for sentence alignment (never policy stance judgment).
TOPIC_GROUPS = (
    ("fiscal", ("财政政策", "财政赤字", "债务规模", "债务总规模", "财政支出", "转移支付", "三保", "政府债券", "财经纪律", "过紧日子", "税收优惠")),
    ("monetary", ("货币政策", "降准", "降息", "流动性充裕", "融资成本", "政策利率", "存款准备金率", "公开市场操作", "人民币汇率", "外汇市场", "债市")),
    ("demand", ("内需", "提振消费", "服务消费", "消费需求", "消费扩容", "居民增收", "两重", "两新", "有效投资", "民间投资", "止跌回稳", "国内市场")),
    ("industry", ("新质生产力", "现代化产业体系", "科技创新", "新兴支柱产业", "人工智能", "原始创新", "关键核心技术", "未来产业", "传统产业", "产业创新", "创新驱动", "经济转型")),
    ("market_reform", ("全国统一大市场", "内卷式", "无序竞争", "账款拖欠", "拖欠企业", "国资国企", "民营经济", "两个毫不动摇", "经营主体", "平台经济", "招商引资", "改革攻坚")),
    ("openness", ("对外开放", "外贸", "外资", "一带一路", "服务贸易", "贸易平衡", "贸易投资一体化", "出口退税", "自贸", "海外综合服务", "国际经贸")),
    ("property", ("房地产", "商品房", "住房公积金", "好房子", "城市更新")),
    ("risk_debt", ("地方政府债务", "隐性债务", "化债", "融资平台", "中小金融机构", "重点领域风险", "存量风险", "增量风险", "守牢底线", "安全屏障")),
    ("capital_market", ("资本市场", "稳市机制")),
    ("livelihood_jobs", ("民生", "就业", "高校毕业生", "农民工", "灵活就业", "新就业形态", "社会救助", "一老一小", "共同富裕", "办好民生实事", "多办实事")),
    ("agriculture_region", ("三农", "农业农村", "乡村振兴", "脱贫攻坚", "返贫", "粮食", "耕地", "高标准农田", "农资", "城乡融合", "区域联动", "县域经济")),
    ("green", ("双碳", "绿色", "低碳", "碳排放", "碳达峰", "碳中和", "三北", "生态环境", "固体废物", "蓝天")),
    ("governance", ("正确政绩观", "岁末年初", "防汛", "安全生产", "重特大事故", "安心温暖过冬")),
    ("rule_of_law", ("全面依法治国", "法治思想", "法治体系", "依法执政", "科学立法", "严格执法", "公正司法", "全民守法")),
    ("discipline", ("纪检监察", "中央纪委", "反腐败", "政治监督", "八项规定", "换届纪律", "风腐问题")),
    ("plenum", ("二十届四中全会", "二十届五中全会", "十五五规划建议")),
)
NON_ECON_TOPICS = {"rule_of_law", "discipline", "plenum"}


def _strip_boilerplate(norm: str) -> str:
    s = norm
    for bp in BOILERPLATE:
        s = s.replace(bp, "")
    return s


def _extract_topics(norm: str) -> tuple[set[str], set[str]]:
    topics, hits = set(), set()
    for tname, kws in TOPIC_GROUPS:
        for kw in kws:
            if kw in norm:
                topics.add(tname)
                hits.add(kw)
    return topics, hits


def _bigrams(s: str) -> Counter:
    return Counter(s[i:i + 2] for i in range(len(s) - 1)) if len(s) >= 2 else Counter()


def _content_bigrams(s: str) -> Counter:
    return Counter({k: v for k, v in _bigrams(s).items() if k not in STOP_BIGRAMS})


def _sentence_pair_score(a_norm: str, b_norm: str) -> float:
    if not a_norm or not b_norm:
        return 0.0
    ta, ha = _extract_topics(a_norm)
    tb, hb = _extract_topics(b_norm)

    # Keep distinct non-economic agenda items (e.g. rule-of-law vs discipline inspection) strictly separate.
    non_a, non_b = ta & NON_ECON_TOPICS, tb & NON_ECON_TOPICS
    if non_a != non_b:
        # Allow matching the opening Xinhua dateline sentence ("新华社北京...召开会议...").
        if not (a_norm.startswith("新华社北京") and b_norm.startswith("新华社北京")):
            return 0.0

    sa, sb = _strip_boilerplate(a_norm), _strip_boilerplate(b_norm)
    use_a = a_norm if len(sa) < 8 and len(sb) < 8 else (sa or a_norm)
    use_b = b_norm if len(sa) < 8 and len(sb) < 8 else (sb or b_norm)

    bg_a, bg_b = _bigrams(use_a), _bigrams(use_b)
    inter = sum((bg_a & bg_b).values())
    cbg_a, cbg_b = _content_bigrams(use_a), _content_bigrams(use_b)
    c_inter = sum((cbg_a & cbg_b).values())

    shared_topics = ta & tb
    shared_kws = ha & hb

    # Do not pair two sentences that belong to mutually exclusive concrete topics unless lexical overlap is high.
    if ta and tb and not shared_topics and inter < 6:
        return 0.0

    ratio = SequenceMatcher(None, a_norm, b_norm, autojunk=False).ratio()
    core_ratio = SequenceMatcher(None, use_a, use_b, autojunk=False).ratio()
    denom = sum(bg_a.values()) + sum(bg_b.values())
    min_bg = min(sum(bg_a.values()), sum(bg_b.values()))
    dice = (2.0 * inter / denom) if denom else 0.0
    contain = (inter / min_bg) if min_bg else 0.0

    topic_bonus = 0.0
    if shared_kws:
        topic_bonus = min(0.32, 0.18 * len(shared_kws))
    elif shared_topics:
        topic_bonus = min(0.22, 0.14 * len(shared_topics))

    score = 0.35 * max(ratio, core_ratio) + 0.25 * dice + 0.20 * contain + topic_bonus

    if ratio >= 0.42 or core_ratio >= 0.42:
        return score
    # Heading/introductory sentences ("会议研究了下阶段货币政策主要思路。" / "会议确定，明年经济工作抓好以下重点任务。")
    # should only pair with structurally similar headings, never with substantive policy clauses.
    intro_re = re.compile(r"(?:主要思路|重点任务|重大问题)$")
    if bool(intro_re.search(a_norm)) != bool(intro_re.search(b_norm)):
        return 0.0
    if shared_kws and score >= 0.22:
        return score
    if shared_topics and (c_inter >= 2 or score >= 0.24):
        return score
    if c_inter >= 3 and (dice >= 0.22 or contain >= 0.35):
        return score
    return 0.0


def align_replacements(old, new):
    """Pair similar sentences in order (supporting 1-1, 1-2, 2-1) and leave unmatched wording on its own side."""
    m, n = len(old), len(new)
    if not m:
        return tuple(("", text) for text in new)
    if not n:
        return tuple((text, "") for text in old)

    no = [delta.normalize(text) for text in old]
    nn = [delta.normalize(text) for text in new]

    s11, s12, s21 = {}, {}, {}
    for i in range(m):
        for j in range(n):
            sc = _sentence_pair_score(no[i], nn[j])
            if sc > 0:
                s11[(i, j)] = sc
    for i in range(m):
        if len(no[i]) < 24:
            continue
        for j in range(n - 1):
            sc = _sentence_pair_score(no[i], nn[j] + nn[j + 1])
            base = max(s11.get((i, j), 0.0), s11.get((i, j + 1), 0.0))
            if sc > base + 0.06 and sc >= 0.34:
                s12[(i, j)] = sc * 1.15
    for i in range(m - 1):
        for j in range(n):
            if len(nn[j]) < 24:
                continue
            sc = _sentence_pair_score(no[i] + no[i + 1], nn[j])
            base = max(s11.get((i, j), 0.0), s11.get((i + 1, j), 0.0))
            if sc > base + 0.06 and sc >= 0.34:
                s21[(i, j)] = sc * 1.15

    dp = [[0.0] * (n + 1) for _ in range(m + 1)]
    choice = [[0] * (n + 1) for _ in range(m + 1)]  # 0=del, 1=ins, 2=1-1, 3=1-2, 4=2-1
    for i in range(m - 1, -1, -1):
        for j in range(n - 1, -1, -1):
            best, act = dp[i + 1][j], 0
            if dp[i][j + 1] > best:
                best, act = dp[i][j + 1], 1
            if (i, j) in s11:
                v = s11[(i, j)] + dp[i + 1][j + 1]
                if v > best:
                    best, act = v, 2
            if (i, j) in s12:
                v = s12[(i, j)] + dp[i + 1][j + 2]
                if v > best:
                    best, act = v, 3
            if (i, j) in s21:
                v = s21[(i, j)] + dp[i + 2][j + 1]
                if v > best:
                    best, act = v, 4
            dp[i][j], choice[i][j] = best, act

    rows = []
    i = j = 0
    while i < m and j < n:
        act = choice[i][j]
        if act == 2:
            rows.append((old[i], new[j])); i += 1; j += 1
        elif act == 3:
            rows.append((old[i], new[j] + new[j + 1])); i += 1; j += 2
        elif act == 4:
            rows.append((old[i] + old[i + 1], new[j])); i += 2; j += 1
        elif act == 0:
            rows.append((old[i], "")); i += 1
        else:
            rows.append(("", new[j])); j += 1
    while i < m:
        rows.append((old[i], "")); i += 1
    while j < n:
        rows.append(("", new[j])); j += 1
    return tuple(rows)


def _global_align_sentences(old: list[str], new: list[str]) -> list[tuple[list[int], list[int], bool]]:
    """Align full documents: exact anchors -> local 1-1/1-2/2-1 DP -> global cross-order topic rescue."""
    no = [delta.normalize(t) for t in old]
    nn = [delta.normalize(t) for t in new]
    sm = SequenceMatcher(None, no, nn, autojunk=False)
    steps: list[tuple[list[int], list[int], bool]] = []  # (old_idxs, new_idxs, is_equal)

    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == "equal":
            for k in range(i2 - i1):
                steps.append(([i1 + k], [j1 + k], True))
            continue
        oi_list = list(range(i1, i2))
        nj_list = list(range(j1, j2))
        bm, bn = len(oi_list), len(nj_list)
        s11, s12, s21 = {}, {}, {}
        for a_i, oi in enumerate(oi_list):
            for b_j, nj in enumerate(nj_list):
                sc = _sentence_pair_score(no[oi], nn[nj])
                if sc > 0:
                    s11[(a_i, b_j)] = sc
        for a_i, oi in enumerate(oi_list):
            if len(no[oi]) < 24:
                continue
            for b_j in range(bn - 1):
                sc = _sentence_pair_score(no[oi], nn[nj_list[b_j]] + nn[nj_list[b_j + 1]])
                base = max(s11.get((a_i, b_j), 0.0), s11.get((a_i, b_j + 1), 0.0))
                if sc > base + 0.06 and sc >= 0.34:
                    s12[(a_i, b_j)] = sc * 1.15
        for a_i in range(bm - 1):
            for b_j, nj in enumerate(nj_list):
                if len(nn[nj]) < 24:
                    continue
                sc = _sentence_pair_score(no[oi_list[a_i]] + no[oi_list[a_i + 1]], nn[nj])
                base = max(s11.get((a_i, b_j), 0.0), s11.get((a_i + 1, b_j), 0.0))
                if sc > base + 0.06 and sc >= 0.34:
                    s21[(a_i, b_j)] = sc * 1.15

        dp = [[0.0] * (bn + 1) for _ in range(bm + 1)]
        ch = [[0] * (bn + 1) for _ in range(bm + 1)]
        for a_i in range(bm - 1, -1, -1):
            for b_j in range(bn - 1, -1, -1):
                best, act = dp[a_i + 1][b_j], 0
                if dp[a_i][b_j + 1] > best:
                    best, act = dp[a_i][b_j + 1], 1
                if (a_i, b_j) in s11 and s11[(a_i, b_j)] + dp[a_i + 1][b_j + 1] > best:
                    best, act = s11[(a_i, b_j)] + dp[a_i + 1][b_j + 1], 2
                if (a_i, b_j) in s12 and s12[(a_i, b_j)] + dp[a_i + 1][b_j + 2] > best:
                    best, act = s12[(a_i, b_j)] + dp[a_i + 1][b_j + 2], 3
                if (a_i, b_j) in s21 and s21[(a_i, b_j)] + dp[a_i + 2][b_j + 1] > best:
                    best, act = s21[(a_i, b_j)] + dp[a_i + 2][b_j + 1], 4
                dp[a_i][b_j], ch[a_i][b_j] = best, act

        a_i = b_j = 0
        while a_i < bm and b_j < bn:
            act = ch[a_i][b_j]
            if act == 2:
                steps.append(([oi_list[a_i]], [nj_list[b_j]], False)); a_i += 1; b_j += 1
            elif act == 3:
                steps.append(([oi_list[a_i]], [nj_list[b_j], nj_list[b_j + 1]], False)); a_i += 1; b_j += 2
            elif act == 4:
                steps.append(([oi_list[a_i], oi_list[a_i + 1]], [nj_list[b_j]], False)); a_i += 2; b_j += 1
            elif act == 0:
                steps.append(([oi_list[a_i]], [], False)); a_i += 1
            else:
                steps.append(([], [nj_list[b_j]], False)); b_j += 1
        while a_i < bm:
            steps.append(([oi_list[a_i]], [], False)); a_i += 1
        while b_j < bn:
            steps.append(([], [nj_list[b_j]], False)); b_j += 1

    # Stage 2: Global cross-order rescue across all unmatched sentences so moved topics pair at their new position.
    unmatched_o = [ois[0] for ois, nis, eq in steps if not eq and ois and not nis]
    unmatched_n = [nis[0] for ois, nis, eq in steps if not eq and nis and not ois]
    cands = []
    for oi in unmatched_o:
        for nj in unmatched_n:
            sc = _sentence_pair_score(no[oi], nn[nj])
            if sc >= 0.30:
                cands.append((sc, oi, nj))
    cands.sort(reverse=True)
    moved_o_to_n, moved_n_to_o = {}, {}
    for sc, oi, nj in cands:
        if oi not in moved_o_to_n and nj not in moved_n_to_o:
            moved_o_to_n[oi] = nj
            moved_n_to_o[nj] = oi

    out: list[tuple[list[int], list[int], bool]] = []
    for ois, nis, eq in steps:
        if ois and not nis and ois[0] in moved_o_to_n:
            continue
        if nis and not ois and nis[0] in moved_n_to_o:
            out.append(([moved_n_to_o[nis[0]]], nis, True))
        else:
            out.append((ois, nis, False))
    return out


def _cleanup_opcodes(a: str, b: str, opcodes: list[tuple[str, int, int, int, int]]) -> list[tuple[str, int, int, int, int]]:
    """Eliminate noisy 1-character coincidental equal anchors inside replaced Chinese phrases."""
    if not a or not b:
        return opcodes
    # If the meaningful equal anchor text is tiny (<18% of shorter string), show a clean whole-clause replacement.
    equal_chars = sum(len(PUNCT_RE.sub("", a[i:j])) for op, i, j, _, _ in opcodes if op == "equal")
    min_len = min(len(PUNCT_RE.sub("", a)), len(PUNCT_RE.sub("", b)))
    if min_len >= 6 and equal_chars < max(2, int(0.18 * min_len)):
        return [("replace", 0, len(a), 0, len(b))]

    # Merge isolated short (1-char) equal bridges sandwiched between two edits.
    merged = list(opcodes)
    changed = True
    while changed and len(merged) >= 3:
        changed = False
        nxt = []
        idx = 0
        while idx < len(merged):
            if (
                0 < idx < len(merged) - 1
                and merged[idx][0] == "equal"
                and nxt[-1][0] != "equal"
                and merged[idx + 1][0] != "equal"
                and len(PUNCT_RE.sub("", a[merged[idx][1]:merged[idx][2]])) <= 1
            ):
                prev = nxt.pop()
                after = merged[idx + 1]
                nxt.append(("replace", prev[1], after[2], prev[3], after[4]))
                idx += 2
                changed = True
            else:
                nxt.append(merged[idx])
                idx += 1
        merged = nxt
    return merged


def _build_wording_row(before: str, after: str, *, moved: bool = False) -> dict:
    start = len(commonprefix((before, after)))
    # Anchor identical ends before matching interiors, including phrases with repeated words.
    tail = len(commonprefix((before[start:][::-1], after[start:][::-1])))
    end_before, end_after = len(before) - tail, len(after) - tail
    a, b = before[start:end_before], after[start:end_after]
    raw_ops = SequenceMatcher(None, a, b, autojunk=False).get_opcodes()
    clean_ops = _cleanup_opcodes(a, b, raw_ops)
    # Ignore editorial punctuation and whitespace only. Signs, percentages and decimal points carry meaning.
    operations = [
        (
            op != "equal" and bool(PUNCT_RE.sub("", a[i:j] + b[k:l])),
            op != "equal" and bool(PUNCT_RE.sub("", a[i:j])),
            op != "equal" and bool(PUNCT_RE.sub("", b[k:l])),
            i, j, k, l,
        )
        for op, i, j, k, l in clean_ops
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
    non_empty = [text for text in (before, after) if text]
    is_other_agenda = (
        len(non_empty) == 1
        and not non_empty[0].startswith("新华社北京")
        and bool(OTHER_AGENDA.search(non_empty[0]))
    )
    return {
        "merged": merged,
        "before": [(before[:start], False)] * bool(start)
                  + [(a[i:j], changed_a) for _, changed_a, _, i, j, _, _ in operations if i < j]
                  + [(before[end_before:], False)] * bool(tail),
        "after": [(after[:start], False)] * bool(start)
                 + [(b[k:l], changed_b) for _, _, changed_b, _, _, k, l in operations if k < l]
                 + [(after[end_after:], False)] * bool(tail),
        "changed": any(op[0] for op in operations),
        "procedural": all(PROCEDURAL.search(text) for text in non_empty) or is_other_agenda,
        "moved": moved,
    }


def wording_rows(rows):
    """Presentation-only word highlights from policy_delta rows. Original references stay intact."""
    old = [r["before"] for r in rows if r["before"]]
    new = [r["after"] for r in rows if r["after"]]
    for ois, nis, moved in _global_align_sentences(old, new):
        before = "".join(old[i] for i in ois)
        after = "".join(new[j] for j in nis)
        yield _build_wording_row(before, after, moved=moved)


def _sentence_paragraph_map(text: str) -> list[int]:
    """Map each sentence emitted by delta.sentences(text) to its 0-based paragraph index."""
    mapping = []
    for p_idx, para in enumerate(re.split(r"\n\s*\n", text.strip())):
        for _ in delta.sentences(para):
            mapping.append(p_idx)
    return mapping


def wording_bundle(before_text: str, after_text: str) -> tuple[list[dict], list[list[dict]]]:
    """Build fine-grained wording rows and natural paragraph groups for merged redline reading."""
    old = delta.sentences(before_text)
    new = delta.sentences(after_text)
    b_map = _sentence_paragraph_map(before_text)
    a_map = _sentence_paragraph_map(after_text)

    aligned = _global_align_sentences(old, new)
    rows: list[dict] = []
    paragraphs: list[list[dict]] = []
    cur_rows: list[dict] = []
    cur_ap: int | None = None
    cur_bp: int | None = None

    for ois, nis, moved in aligned:
        before = "".join(old[i] for i in ois)
        after = "".join(new[j] for j in nis)
        row = _build_wording_row(before, after, moved=moved)
        rows.append(row)

        bp = b_map[ois[0]] if ois and ois[0] < len(b_map) else None
        ap = a_map[nis[0]] if nis and nis[0] < len(a_map) else None

        if not cur_rows:
            cur_rows = [row]
            cur_bp, cur_ap = bp, ap
            continue

        start_new = False
        if ap is not None:
            if cur_ap is not None:
                start_new = (ap != cur_ap)
            else:
                cur_len = sum(len("".join(t for t, _ in r["before"])) for r in cur_rows)
                start_new = cur_len >= 160
        else:
            start_new = (bp != cur_bp) if (cur_bp is not None and bp is not None) else True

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
    return rows, paragraphs


def comparison_view(model: dict, loc: str) -> list[dict]:
    canonical = ROOT / "research/cases/cn-nominal"
    if model["preview"] or model.get("banner") or Path(model["case_dir"]).resolve() != canonical.resolve():
        return []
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
                if latest is None or utc_naive(rec["run_at"]) > utc_naive(latest["run_at"]):
                    latest = rec
        if latest:
            status = latest["status"]
        cadence = pair.get("cadence") or "sequential"
        series = pair.get("series") or "pboc-mpc"
        series_label = pair.get(f"series_label_{loc}") or pair.get("series_label_zh") or pair["title_" + loc]
        period_label = pair.get(f"period_label_{loc}") or pair.get("period_label_zh") or pair["title_" + loc]
        before_label = pair.get(f"before_label_{loc}") or pair.get("before_label_zh") or ("上年同期" if cadence == "yoy" else "前次发布")
        after_label = pair.get(f"after_label_{loc}") or pair.get("after_label_zh") or ("本年发布" if cadence == "yoy" else "本次发布")
        wrows, wparas = wording_bundle(pair["before"]["text"], pair["after"]["text"])
        out.append({**pair, "title": pair["title_" + loc], "before_title": pair["before"]["title_" + loc],
                    "after_title": pair["after"]["title_" + loc],
                    "series": series, "series_label": series_label, "period_label": period_label,
                    "cadence": cadence, "before_label": before_label, "after_label": after_label,
                    "before_side_label": "上年同期" if cadence == "yoy" else "前次",
                    "after_side_label": "本年" if cadence == "yoy" else "本次",
                    "wording": wrows,
                    "wording_paragraphs": wparas,
                    "changed": [r for r in pair["rows"] if r["tag"] != "unchanged"],
                    "unchanged": [r for r in pair["rows"] if r["tag"] == "unchanged"],
                    "accepted": accepted, "model_status": status})
    return out
