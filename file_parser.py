import io
import json
import re
from typing import Any
from docx import Document
from pypdf import PdfReader
from text_fixer import fix_vietnamese_spacing, parse_questions_strict_4_opts


def _detect_docx_run_mark(paragraph) -> str:
    text = paragraph.text.strip()
    if not text:
        return ""
    colored = highlighted = underlined = False
    runs = [r for r in paragraph.runs if r.text and r.text.strip()]
    all_bold = bool(runs) and all(bool(r.bold) for r in runs)
    for run in runs:
        if run.font.highlight_color is not None:
            highlighted = True
        if run.underline:
            underlined = True
        rgb = run.font.color.rgb if (run.font.color and run.font.color.rgb) else None
        if rgb is not None and str(rgb).upper() not in {"000000", "FFFFFF", "222222", "333333", "111111"}:
            colored = True
    if highlighted:
        return "Tô nền (Word)"
    if colored:
        return "Chữ màu (Word)"
    if underlined:
        return "Gạch chân (Word)"
    if all_bold and re.match(r"^\(?[A-Da-d]\)?[.):\-]\s+", text):
        return "In đậm (Word)"
    return ""


def parse_uploaded_file(filename: str, data: bytes) -> dict[str, Any]:
    name = (filename or "de_thi.txt").lower()
    if name.endswith(".json"):
        payload = json.loads(data.decode("utf-8-sig"))
        if isinstance(payload, dict) and isinstance(payload.get("questions"), list):
            return {"title": payload.get("title", filename), "raw_text": "", "questions": payload["questions"], "warning": ""}
        raise ValueError("File JSON không đúng cấu trúc.")

    marked_hints: dict[str, str] = {}
    warning = ""
    raw_text = ""

    if name.endswith(".docx"):
        doc = Document(io.BytesIO(data))
        lines: list[str] = []

        def _scan(p):
            t = p.text.strip()
            if not t:
                return
            lines.append(t)
            reason = _detect_docx_run_mark(p)
            if reason:
                stripped = re.sub(r"^\(?[A-Da-d]\)?\s*[.):\-]\s*", "", fix_vietnamese_spacing(t)).strip()
                if stripped:
                    marked_hints[stripped] = reason
                marked_hints[fix_vietnamese_spacing(t)] = reason

        for p in doc.paragraphs:
            _scan(p)
        for tbl in doc.tables:
            for row in tbl.rows:
                for cell in row.cells:
                    for p in cell.paragraphs:
                        _scan(p)
        raw_text = fix_vietnamese_spacing("\n".join(lines))
    elif name.endswith(".pdf"):
        reader = PdfReader(io.BytesIO(data))
        pages = [(p.extract_text() or "") for p in reader.pages]
        raw_text = fix_vietnamese_spacing("\n".join(pages))
        if len(raw_text.strip()) < 20:
            warning = "PDF không có lớp chữ (có thể là bản scan). Hãy dùng .docx, .txt hoặc dán đề trực tiếp."
    else:
        for enc in ("utf-8-sig", "utf-8", "utf-16", "cp1258"):
            try:
                raw_text = fix_vietnamese_spacing(data.decode(enc))
                break
            except UnicodeDecodeError:
                continue
        if not raw_text:
            raw_text = fix_vietnamese_spacing(data.decode("latin-1", errors="replace"))

    questions = parse_questions_strict_4_opts(raw_text, marked_hints=marked_hints)
    if not questions and not warning:
        warning = "Chưa nhận ra câu hỏi. Kiểm tra mẫu: Câu 1: ... / A..D / Đáp án: A."
    return {"title": filename, "raw_text": raw_text, "questions": questions, "warning": warning}
