import re
import unicodedata
from typing import Any

VI_DIACRITIC_VOWEL = (
    r"[áàảãạắằẳẵặấầẩẫậéèẻẽẹếềểễệíìỉĩị"
    r"óòỏõọốồổỗộớờởỡợúùủũụứừửữựýỳỷỹỵ]"
)
VI_CODA = r"(?:ch|nh|ng|[cmnpt])?"
PROTECTED_TOKENS = {
    "montchretien", "ricardo", "smith", "keynes", "marx", "engels", "lenin",
    "tr", "tc", "gdp", "cpi", "vnd", "usd",
}
VALID_DIPHTHONGS = {
    "iê", "yê", "uô", "ươ", "oa", "oe", "uy", "ai", "ao", "au", "ay",
    "âu", "ây", "eo", "êu", "ia", "iu", "oi", "ôi", "ơi", "ua", "ưa",
    "ui", "ưi", "ưu", "oai", "oay", "uôi", "ươi", "ươu", "uya", "uyê",
    "iêu", "yêu",
}

BOTTOM_ANSWER_RE = re.compile(
    r"^(?:(?:đáp\s*án|đáp|đa|key|answer|chọn|trả\s*lời)\s*(?:đúng)?\s*(?:là)?\s*[:\-.]?|=>|->|✓|✔)\s*\(?([A-Da-d])\)?(?:\s*[.):\-]?\s*(.*))?$",
    re.IGNORECASE,
)
BARE_LETTER_ANSWER_RE = re.compile(r"^\(?([A-Da-d])\)?\.?$")

AUTHOR_INITIAL_RE = re.compile(
    r"^(?:A\.\s*(?:Smith|Montchretien|Marshall)|D\.\s*Ricardo|C\.\s*(?:Mác|Marx)|B\.\s*Spinoza)\b",
    re.IGNORECASE,
)

CHAPTER_BANNER_RE = re.compile(
    r"^(?:[\W_•▪■●◆★☆📌🔷📖📝\-–—]*|(?:[IVX]+\.|\d+\.)\s*)?"
    r"(?:chương|phần|module|unit|topic|chủ\s*đề)\s+[ivx\d]+(?:\s*[:.\-–—].*|$)",
    re.IGNORECASE,
)

INLINE_CHAPTER_CUT_RE = re.compile(
    r"\s+(?:[•▪■●◆★☆📌🔷📖📝\-–—]+\s*)?(?:CHƯƠNG|PHẦN)\s+[IVX\d]+\s*[:.\-–—].*$"
)

NOISE_LINE_RE = re.compile(
    r"^(?:[\W_•▪■●◆★☆📌🔷📖📝\-–—]*)?(?:"
    r"trang\s+\d+(?:\s*/\s*\d+)?|"
    r"page\s+\d+(?:\s+of\s+\d+)?|"
    r"\d+\s*/\s*\d+|"
    r"tài\s+liệu\s+ôn\s+thi.*|"
    r"đề\s+cương\s+ôn\s+tập.*|"
    r"ngân\s+hàng\s+câu\s+hỏi.*|"
    r"họ\s+và\s+tên.*|"
    r"mã\s+số\s+sinh\s+viên.*|"
    r"ôn\s+thi\s+trắc\s+nghiệm.*"
    r")$",
    re.IGNORECASE,
)


def fix_vietnamese_spacing(text: str) -> str:
    if not text:
        return ""
    text = unicodedata.normalize("NFC", text)
    text = re.sub(r"[\u200b\ufeff\u00ad]", "", text)
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    text = re.sub(r"([a-zà-ỹ])([đ])(?=[a-zà-ỹ])", r"\1 \2", text, flags=re.IGNORECASE)
    pattern = re.compile(
        rf"([a-zà-ỹ]*{VI_DIACRITIC_VOWEL}{VI_CODA})({VI_DIACRITIC_VOWEL}[a-zà-ỹ]*)",
        re.IGNORECASE,
    )

    def _split(match: re.Match) -> str:
        left, right = match.group(1), match.group(2)
        combined = f"{left}{right}".lower()
        if combined in PROTECTED_TOKENS or combined in VALID_DIPHTHONGS:
            return match.group(0)
        return f"{left} {right}"

    for _ in range(2):
        text = pattern.sub(_split, text)
    return "\n".join(re.sub(r"[ \t]+", " ", ln).strip() for ln in text.split("\n")).strip()


def smart_join_lines(parts: list[str]) -> str:
    joined = " ".join(p.strip() for p in parts if p and p.strip())
    joined = re.sub(r"\s+([,.;:?!])", r"\1", joined)
    return fix_vietnamese_spacing(joined)


def _is_chapter_banner(line: str) -> bool:
    s = line.strip()
    if not s:
        return False
    if CHAPTER_BANNER_RE.match(s):
        return True
    if re.search(r"\(câu\s*\d+\s*[–\-]\s*\d+\)", s, re.IGNORECASE) and not re.match(r"^câu\s*\d+", s, re.IGNORECASE):
        return True
    return False


def _is_noise_line(line: str) -> bool:
    s = line.strip()
    if not s or (len(s) <= 2 and s.isdigit()):
        return True
    return bool(NOISE_LINE_RE.match(s))


def _split_inline_options(line: str) -> list[str]:
    if re.match(r"^(?:đáp án|đa|key|answer|chọn|trả lời|giải thích|=>|->)", line, re.IGNORECASE):
        return [line]

    marker_re = re.compile(r"(?:^|\s+)(?=[*✓✔]?\(?([A-Da-d])\)?[.):]\s+)")
    valid_splits: list[tuple[int, str]] = []
    for m in marker_re.finditer(line):
        pos = m.end()
        tail = line[pos:]
        if AUTHOR_INITIAL_RE.match(tail):
            continue
        letter = m.group(1).upper()
        valid_splits.append((pos, letter))

    has_consecutive = any(
        "ABCD".index(valid_splits[i + 1][1]) == "ABCD".index(valid_splits[i][1]) + 1
        for i in range(len(valid_splits) - 1)
    )
    if not has_consecutive:
        return [line]

    pieces: list[str] = []
    start = 0
    for pos, _ in valid_splits:
        if pos > start:
            chunk = line[start:pos].strip()
            if chunk:
                pieces.append(chunk)
        start = pos
    last_chunk = line[start:].strip()
    if last_chunk:
        pieces.append(last_chunk)
    return pieces if len(pieces) >= 2 else [line]


def _extract_answer_table(lines: list[str]) -> dict[int, int]:
    table: dict[int, int] = {}
    pair_re = re.compile(r"(?:câu\s*)?(\d{1,3})\s*[.:\-)]\s*([A-Da-d])\b", re.IGNORECASE)
    for line in lines:
        matches = pair_re.findall(line)
        if len(matches) >= 3:
            for num_str, letter in matches:
                table[int(num_str)] = "ABCD".index(letter.upper())
    return table


def _normalize_compare(s: str) -> str:
    return re.sub(r"\s+", " ", fix_vietnamese_spacing(s)).strip().lower()


def parse_questions_strict_4_opts(
    raw_text: str,
    marked_hints: dict[str, str] | None = None,
) -> list[dict[str, Any]]:
    cleaned = fix_vietnamese_spacing(raw_text)
    raw_lines: list[str] = []
    for ln in cleaned.split("\n"):
        s = ln.strip()
        if not s:
            continue
        if not _is_chapter_banner(s):
            s = INLINE_CHAPTER_CUT_RE.sub("", s).strip()
        if s and not _is_noise_line(s):
            raw_lines.append(s)

    answer_table = _extract_answer_table(raw_lines)

    norm_hints: dict[str, str] = {}
    if marked_hints:
        for k, v in marked_hints.items():
            norm_hints[_normalize_compare(k)] = v

    expanded_lines: list[str] = []
    for ln in raw_lines:
        if _is_chapter_banner(ln):
            expanded_lines.append("__CHAPTER_BREAK__")
        else:
            expanded_lines.extend(_split_inline_options(ln))

    q_explicit = re.compile(r"^(?:câu|question)\s*(\d{1,3})\s*[.:)\-]?\s*(.+)$", re.IGNORECASE)
    q_numeric = re.compile(r"^(\d{1,3})\s*[.:)\-]\s*(.+)$")
    opt_start = re.compile(r"^([*✓✔]?)\s*\(?([A-Da-d])\)?\s*[.):\-]\s*(.+)$")
    exp_line = re.compile(r"^(?:giải thích|explain|hướng dẫn|lời giải|vì sao|ghi chú)\s*[:\-]?\s*(.+)$", re.IGNORECASE)
    mark_suffix = re.compile(r"\s*(\[x\]|\(đúng\)|✓|✔|\[đúng\]|\*)$", re.IGNORECASE)

    explicit_count = sum(1 for ln in expanded_lines if q_explicit.match(ln))
    prefer_explicit_only = explicit_count >= 2

    questions: list[dict[str, Any]] = []
    current: dict[str, Any] | None = None
    phase = "idle"
    active_opt: int | None = None

    def _finalize(q: dict[str, Any] | None) -> None:
        if not q:
            return
        opts = [smart_join_lines(bucket) for bucket in q["_opts"]]
        if not (opts[0].strip() and opts[1].strip() and opts[2].strip()):
            return
        while len(opts) < 4:
            opts.append("")
        q["options"] = opts[:4]
        q["prompt"] = smart_join_lines([q["prompt"]])
        q["explanation"] = smart_join_lines([q["explanation"]])
        if not q["prompt"]:
            return
        if q["answer_index"] is None:
            if q["orig_number"] in answer_table:
                q["answer_index"] = answer_table[q["orig_number"]]
                q["source_hint"] = "Bảng đáp án cuối đề"
            else:
                q["answer_index"] = 0
                q["source_hint"] = "Mặc định A"
        del q["_opts"]
        del q["orig_number"]
        questions.append(q)

    for line in expanded_lines:
        if line == "__CHAPTER_BREAK__":
            _finalize(current)
            current = None
            phase = "idle"
            active_opt = None
            continue

        if len(re.findall(r"(?:câu\s*)?\d{1,3}\s*[.:\-)]\s*[A-Da-d]\b", line, re.IGNORECASE)) >= 4:
            continue

        if current and current["_opts"][0]:
            m_ans = BOTTOM_ANSWER_RE.match(line)
            if m_ans:
                letter = m_ans.group(1).upper()
                trailing = (m_ans.group(2) or "").strip()
                current["answer_index"] = "ABCD".index(letter)
                current["source_hint"] = "Đáp án dưới câu"
                active_opt = None
                phase = "post_answer"
                if trailing:
                    m_trail_exp = exp_line.match(trailing)
                    if m_trail_exp:
                        current["explanation"] = f"{current['explanation']} {m_trail_exp.group(1)}".strip()
                        phase = "explanation"
                    elif trailing.startswith("(") and trailing.endswith(")") and len(trailing) > 4:
                        current["explanation"] = f"{current['explanation']} {trailing[1:-1].strip()}".strip()
                        phase = "explanation"
                    elif len(trailing) > 3:
                        current["explanation"] = f"{current['explanation']} {trailing}".strip()
                        phase = "explanation"
                continue

            if all(len(b) > 0 for b in current["_opts"]) and current["answer_index"] is None:
                m_bare = BARE_LETTER_ANSWER_RE.match(line)
                if m_bare:
                    current["answer_index"] = "ABCD".index(m_bare.group(1).upper())
                    current["source_hint"] = "Đáp án dưới câu"
                    active_opt = None
                    phase = "post_answer"
                    continue

        m_exp = exp_line.match(line)
        if m_exp and current and current["_opts"][0]:
            current["explanation"] = f"{current['explanation']} {m_exp.group(1)}".strip()
            active_opt = None
            phase = "explanation"
            continue

        m_qe = q_explicit.match(line)
        m_qn = None
        if not m_qe and not prefer_explicit_only:
            cand = q_numeric.match(line)
            if cand and (
                current is None
                or all(len(b) > 0 for b in current["_opts"][:3])
                or current["answer_index"] is not None
                or (not any(current["_opts"]) and len(current["prompt"]) > 320)
            ):
                m_qn = cand

        if m_qe or m_qn:
            m_q = m_qe or m_qn
            num_val = int(m_q.group(1))
            body = m_q.group(2).strip()
            _finalize(current)
            current = {
                "id": f"q-{len(questions) + 1}",
                "number": len(questions) + 1,
                "orig_number": num_val,
                "prompt": body,
                "_opts": [[], [], [], []],
                "answer_index": None,
                "explanation": "",
                "source_hint": "",
                "flagged": False,
                "question_note": "",
                "option_notes": {},
            }
            active_opt = None
            phase = "prompt"
            continue

        if current and phase in ("prompt", "option") and not AUTHOR_INITIAL_RE.match(line):
            m_opt = opt_start.match(line)
            if m_opt:
                star, letter_raw, body = m_opt.group(1), m_opt.group(2).upper(), m_opt.group(3).strip()
                idx = "ABCD".index(letter_raw)
                is_marked = bool(star) or bool(mark_suffix.search(body))
                clean_body = mark_suffix.sub("", body).strip()

                norm_clean = _normalize_compare(clean_body)
                norm_full = _normalize_compare(line)
                if norm_clean in norm_hints:
                    is_marked = True
                    if current["answer_index"] is None:
                        current["source_hint"] = norm_hints[norm_clean]
                elif norm_full in norm_hints:
                    is_marked = True
                    if current["answer_index"] is None:
                        current["source_hint"] = norm_hints[norm_full]
                elif is_marked and current["answer_index"] is None:
                    current["source_hint"] = "Ký hiệu đánh dấu"

                can_open = len(current["_opts"][idx]) == 0 and (idx == 0 or len(current["_opts"][idx - 1]) > 0)
                if can_open:
                    current["_opts"][idx].append(clean_body)
                    active_opt = idx
                    phase = "option"
                    if is_marked and current["answer_index"] is None:
                        current["answer_index"] = idx
                    continue
                elif phase == "option" and active_opt is not None:
                    current["_opts"][active_opt].append(f"{letter_raw}. {clean_body}")
                    continue
                elif phase == "prompt":
                    current["prompt"] = f"{current['prompt']} {line}".strip()
                    continue

        if current:
            if phase == "prompt":
                current["prompt"] = f"{current['prompt']} {line}".strip()
            elif phase == "option" and active_opt is not None:
                current["_opts"][active_opt].append(line)
            elif phase == "explanation":
                current["explanation"] = f"{current['explanation']} {line}".strip()
            elif phase == "post_answer":
                if len(line) > 5 and not BARE_LETTER_ANSWER_RE.match(line):
                    current["explanation"] = f"{current['explanation']} {line}".strip()

    _finalize(current)
    for idx, q in enumerate(questions, start=1):
        q["id"] = f"q-{idx}"
        q["number"] = idx
    return questions
