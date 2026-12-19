import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.testclient import TestClient

import main
from config import SAMPLE_DEMO_TEXT
from text_fixer import parse_questions_strict_4_opts as parse

client = TestClient(main.app)


def test_sample_deck_parses_all_questions_and_answers():
    qs = parse(SAMPLE_DEMO_TEXT)
    assert len(qs) == 4
    assert [q["answer_index"] for q in qs] == [0, 1, 1, 2]
    assert all(len(q["options"]) == 4 for q in qs)
    assert "Mác - Lênin" in qs[0]["explanation"]


def test_author_initials_are_not_split_as_options():
    q = parse(SAMPLE_DEMO_TEXT)[2]
    assert q["options"][0].startswith("Năm 1615")
    assert "Smith" in q["options"][1]


def test_inline_options_on_one_line():
    qs = parse("Câu 1: Thủ đô của Việt Nam?\nA. Huế B. Hà Nội C. Đà Nẵng D. Cần Thơ\nĐáp án: B")
    assert qs[0]["options"] == ["Huế", "Hà Nội", "Đà Nẵng", "Cần Thơ"]
    assert qs[0]["answer_index"] == 1


def test_star_marker_marks_answer():
    qs = parse("Câu 1: Chọn đúng\nA. sai\n*B. đúng\nC. sai\nD. sai")
    assert qs[0]["answer_index"] == 1
    assert qs[0]["source_hint"]


def test_answer_table_at_end():
    text = "Câu 1: Một\nA. a\nB. b\nC. c\nD. d\nCâu 2: Hai\nA. a\nB. b\nC. c\nD. d\n1.C 2.D 3.A"
    assert [q["answer_index"] for q in parse(text)] == [2, 3]


def test_chapter_banner_is_ignored():
    text = "CHƯƠNG 1: Giới thiệu\nCâu 1: Một\nA. a\nB. b\nC. c\nD. d\nĐáp án: A"
    assert len(parse(text)) == 1


def test_missing_answer_defaults_with_hint():
    q = parse("Câu 1: Một\nA. a\nB. b\nC. c\nD. d")[0]
    assert q["answer_index"] == 0 and q["source_hint"] == "Mặc định A"


def test_api_parse_text_and_export_docx():
    qs = client.post("/api/parse-text", json={"text": SAMPLE_DEMO_TEXT}).json()["questions"]
    assert len(qs) == 4
    r = client.post("/api/export/docx", json={"deck": {"title": "T", "questions": qs}})
    assert r.status_code == 200 and r.content[:2] == b"PK"


def test_upload_size_limit():
    big = b"a" * (main.MAX_UPLOAD + 10)
    r = client.post("/api/parse-file", files={"file": ("x.txt", big, "text/plain")})
    assert r.status_code == 413


def test_home_serves_page_with_model_name():
    r = client.get("/")
    assert r.status_code == 200 and "__MODEL__" not in r.text
    assert client.get("/static/js/app.js").status_code == 200
