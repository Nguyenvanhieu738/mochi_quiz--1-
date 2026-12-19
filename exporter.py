import io
from docx import Document
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Pt, RGBColor
from config import LETTERS, TAG_LABELS
from models import ExportRequest, Question


def _set_tnr(run, size_pt: float = 12.0, bold: bool = False, italic: bool = False, color: RGBColor | None = None):
    run.font.name = "Times New Roman"
    r_pr = run._element.get_or_add_rPr()
    r_fonts = r_pr.rFonts if r_pr.rFonts is not None else OxmlElement("w:rFonts")
    if r_pr.rFonts is None:
        r_pr.append(r_fonts)
    for attr in ("ascii", "hAnsi", "cs"):
        r_fonts.set(qn(f"w:{attr}"), "Times New Roman")
    run.font.size = Pt(size_pt)
    run.bold = bold
    run.italic = italic
    if color:
        run.font.color.rgb = color


def _filter_questions(req: ExportRequest) -> list[Question]:
    qs = req.deck.questions
    if req.scope == "flagged":
        return [q for q in qs if q.flagged]
    if req.scope == "wrong":
        s = set(req.wrong_ids)
        return [q for q in qs if q.id in s]
    if req.scope == "notes":
        return [q for q in qs if q.question_note.strip() or any(v.text.strip() for v in q.option_notes.values())]
    return qs


def build_docx_bytes(req: ExportRequest) -> bytes:
    doc = Document()
    _set_tnr(doc.add_paragraph().add_run(req.deck.title), size_pt=16, bold=True)
    qs = _filter_questions(req)
    for idx, q in enumerate(qs, start=1):
        _set_tnr(doc.add_paragraph().add_run(f"Câu {idx}: {q.prompt}"), size_pt=12.5, bold=True)
        for i, opt in enumerate(q.options[:4]):
            op = doc.add_paragraph()
            op.paragraph_format.left_indent = Pt(18)
            is_right = req.include_answers and i == q.answer_index
            _set_tnr(
                op.add_run(f"{LETTERS[i]}. {opt}{' [ĐÚNG]' if is_right else ''}"),
                size_pt=12,
                bold=is_right,
                color=RGBColor(0xB9, 0x1C, 0x1C) if is_right else None,
            )
            note = q.option_notes.get(str(i))
            if req.include_notes and note and note.text.strip():
                np = doc.add_paragraph()
                np.paragraph_format.left_indent = Pt(34)
                _set_tnr(np.add_run(f"↳ [{TAG_LABELS.get(note.tag, 'Ghi chú')}]: {note.text.strip()}"), size_pt=11, italic=True)
        if req.include_answers:
            ap = doc.add_paragraph()
            ap.paragraph_format.left_indent = Pt(12)
            _set_tnr(ap.add_run(f"Đáp án: {LETTERS[q.answer_index]}"), size_pt=11.5, bold=True, color=RGBColor(0x15, 0x80, 0x3D))
        if req.include_explanations and q.explanation.strip():
            ep = doc.add_paragraph()
            ep.paragraph_format.left_indent = Pt(12)
            _set_tnr(ep.add_run(f"Giải thích (Bé Mochi): {q.explanation.strip()}"), size_pt=11.5, italic=True)
        if req.include_notes and q.question_note.strip():
            qnp = doc.add_paragraph()
            qnp.paragraph_format.left_indent = Pt(12)
            _set_tnr(qnp.add_run(f"Take Note câu {idx}: {q.question_note.strip()}"), size_pt=11, italic=True, color=RGBColor(0x92, 0x40, 0x0E))
    if req.include_key_table and qs:
        _set_tnr(doc.add_paragraph().add_run("BẢNG ĐÁP ÁN TỔNG HỢP"), size_pt=13, bold=True)
        _set_tnr(doc.add_paragraph().add_run(" | ".join(f"{i}:{LETTERS[q.answer_index]}" for i, q in enumerate(qs, start=1))), size_pt=11.5)
    buf = io.BytesIO()
    doc.save(buf)
    return buf.getvalue()


def build_txt_bom(req: ExportRequest) -> bytes:
    qs = _filter_questions(req)
    lines = [req.deck.title, "=" * 40]
    for idx, q in enumerate(qs, start=1):
        lines.append(f"\nCâu {idx}: {q.prompt}")
        for i, opt in enumerate(q.options[:4]):
            lines.append(f"  {LETTERS[i]}. {opt}")
        if req.include_answers:
            lines.append(f"Đáp án: {LETTERS[q.answer_index]}")
        if req.include_explanations and q.explanation.strip():
            lines.append(f"Giải thích: {q.explanation.strip()}")
        if req.include_notes and q.question_note.strip():
            lines.append(f"Take Note: {q.question_note.strip()}")
    return ("\ufeff" + "\n".join(lines)).encode("utf-8")
