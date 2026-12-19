import os
import socket
import threading
import time
import webbrowser
import json 
import uuid
from pathlib import Path
from typing import Any

import uvicorn
from fastapi import FastAPI, File, Header, Request, UploadFile
from fastapi.responses import HTMLResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles

from config import DEFAULT_OLLAMA_MODEL, ENABLE_AI, SAMPLE_DEMO_TEXT
from exporter import build_docx_bytes, build_txt_bom
from file_parser import parse_uploaded_file
from mochi_ai import MochiAIError, chat_with_mochi_ollama, explain_question_ollama
from models import ExportRequest
from text_fixer import parse_questions_strict_4_opts

BASE_DIR = Path(__file__).resolve().parent
MAX_UPLOAD = 5 * 1024 * 1024  # 5 MB
MAX_TEXT = 300_000
OPEN_BROWSER = os.getenv("OPEN_BROWSER", "0").strip().lower() in ("1", "true", "yes", "on")

app = FastAPI(title="Sổ Tay Bé Mochi")
app.mount("/static", StaticFiles(directory=BASE_DIR / "static"), name="static")


@app.get("/", response_class=HTMLResponse)
async def home(request: Request):
    html = (BASE_DIR / "static" / "index.html").read_text(encoding="utf-8")
    return HTMLResponse(html.replace("__MODEL__", DEFAULT_OLLAMA_MODEL))


@app.get("/api/ai-status")
async def api_ai_status():
    return {
        "enabled": ENABLE_AI,
        "model": DEFAULT_OLLAMA_MODEL if ENABLE_AI else "",
    }


@app.get("/api/sample")
async def api_sample():
    return {"ok": True, "title": "Đề mẫu KTCT", "questions": parse_questions_strict_4_opts(SAMPLE_DEMO_TEXT)}


@app.post("/api/parse-text")
async def api_parse_text(payload: dict[str, Any]):
    text = str(payload.get("text") or "")
    if len(text) > MAX_TEXT:
        return JSONResponse({"ok": False, "error": "Văn bản quá dài (tối đa 300.000 ký tự)."}, status_code=413)
    qs = parse_questions_strict_4_opts(text)
    return {"ok": True, "title": "Đề dán trực tiếp", "questions": qs, "warning": "" if qs else "Chưa tách được câu hỏi."}


@app.post("/api/parse-file")
async def api_parse_file(file: UploadFile = File(...)):
    data = await file.read(MAX_UPLOAD + 1)
    if len(data) > MAX_UPLOAD:
        return JSONResponse({"ok": False, "error": "File quá lớn (tối đa 5 MB)."}, status_code=413)
    try:
        res = parse_uploaded_file(file.filename or "de_thi.txt", data)
    except Exception:
        return JSONResponse({"ok": False, "error": "Không đọc được file này. Hãy thử .docx, .txt hoặc dán đề trực tiếp."}, status_code=400)
    res["ok"] = True
    return res


@app.post("/api/mochi-chat")
async def api_mochi_chat(payload: dict[str, Any], x_ollama_model: str | None = Header(default=None)):
    msg = str(payload.get("message") or "").strip()
    if not msg:
        return JSONResponse({"ok": False, "error": "Chưa nhập tin nhắn."}, status_code=400)
    try:
        reply = await chat_with_mochi_ollama(
            message=msg,
            history=payload.get("history") or [],
            question_context=str(payload.get("question_context") or ""),
            model=x_ollama_model,
        )
        return {"ok": True, "reply": reply}
    except MochiAIError as exc:
        return JSONResponse({"ok": False, "error": str(exc)}, status_code=400)


@app.post("/api/mochi-explain")
async def api_mochi_explain(payload: dict[str, Any], x_ollama_model: str | None = Header(default=None)):
    prompt = str(payload.get("prompt") or "").strip()
    options = payload.get("options") or []
    try:
        answer_index = int(payload.get("answer_index", 0))
    except (TypeError, ValueError):
        return JSONResponse({"ok": False, "error": "answer_index không hợp lệ."}, status_code=400)
    chosen_index = payload.get("chosen_index")
    existing_explanation = str(payload.get("explanation") or "")
    if not prompt or len(options) < 2:
        return JSONResponse({"ok": False, "error": "Thiếu dữ liệu câu hỏi."}, status_code=400)
    try:
        reply = await explain_question_ollama(
            prompt=prompt,
            options=[str(o) for o in options],
            answer_index=answer_index,
            chosen_index=int(chosen_index) if chosen_index is not None else None,
            existing_explanation=existing_explanation,
            model=x_ollama_model,
        )
        return {"ok": True, "explanation": reply}
    except MochiAIError as exc:
        return JSONResponse({"ok": False, "error": str(exc)}, status_code=400)


@app.post("/api/export/docx")
async def api_export_docx(req: ExportRequest):
    return Response(
        content=build_docx_bytes(req),
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers={"Content-Disposition": 'attachment; filename="mochi_quiz.docx"'},
    )


@app.post("/api/export/txt")
async def api_export_txt(req: ExportRequest):
    return Response(
        content=build_txt_bom(req),
        media_type="text/plain; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="mochi_quiz.txt"'},
    )


def _find_port(preferred: int = 8000) -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        if s.connect_ex(("127.0.0.1", preferred)) != 0:
            return preferred
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


if __name__ == "__main__":
    port = int(os.getenv("PORT", "") or _find_port(8000))
    url = f"http://127.0.0.1:{port}"
    print(f"==> Dang chay tai {url} (ENABLE_AI={ENABLE_AI})")

    if OPEN_BROWSER:
        def _open_browser():
            for _ in range(40):
                time.sleep(0.25)
                with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
                    if s.connect_ex(("127.0.0.1", port)) == 0:
                        webbrowser.open(url)
                        return

        threading.Thread(target=_open_browser, daemon=True).start()

    uvicorn.run(app, host="0.0.0.0", port=port, log_level="info")
async def generate_quiz_from_text_gemini(
    source_text: str,
    num_questions: int = 10,
    difficulty: str = "trung bình",
) -> list[dict]:
    if not ENABLE_AI:
        raise MochiAIError("AI đang bị tắt (ENABLE_AI=0).")
    if not GEMINI_API_KEY:
        raise MochiAIError("Chưa cấu hình GEMINI_API_KEY trên Vercel.")

    clean_text = (source_text or "").strip()
    if len(clean_text) < 80:
        raise MochiAIError("Nội dung giáo trình quá ngắn để soạn câu hỏi.")

    # Cắt tối đa 15.000 ký tự để AI tập trung và không bị timeout trên Vercel
    trimmed_text = clean_text[:15000]
    count = max(3, min(15, int(num_questions)))

    sys_prompt = (
        "Bạn là chuyên gia ra đề trắc nghiệm đại học bằng tiếng Việt. "
        "CHỈ sử dụng thông tin có trong tài liệu được cung cấp, tuyệt đối không bịa kiến thức ngoài. "
        "Trả về duy nhất một mảng JSON gồm các đối tượng có đúng các trường: "
        '{"prompt": "Câu hỏi rõ ràng", "options": ["Đáp án A", "Đáp án B", "Đáp án C", "Đáp án D"], '
        '"answer_index": 0, "explanation": "Giải thích ngắn gọn 1-2 câu trích từ tài liệu"}. '
        "Không thêm tiền tố A., B., C., D. vào trong chuỗi options. "
        "answer_index là số nguyên từ 0 đến 3."
    )
    user_msg = (
        f"Hãy soạn đúng {count} câu hỏi trắc nghiệm mức độ {difficulty} từ đoạn giáo trình sau:\n\n"
        f"{trimmed_text}"
    )

    url = f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent"
    payload = {
        "system_instruction": {"parts": [{"text": sys_prompt}]},
        "contents": [{"role": "user", "parts": [{"text": user_msg}]}],
        "generationConfig": {
            "temperature": 0.3,
            "maxOutputTokens": 4096,
            "responseMimeType": "application/json",
        },
    }
    try:
        async with httpx.AsyncClient(timeout=45.0) as client:
            res = await client.post(url, params={"key": GEMINI_API_KEY}, json=payload)
    except httpx.TimeoutException:
        raise MochiAIError("Tài liệu hơi dài khiến AI xử lý lâu. Bạn thử giảm số câu (5–10 câu) nhé.")
    except httpx.RequestError:
        raise MochiAIError("Không kết nối được tới Gemini API.")

    if res.status_code != 200:
        raise MochiAIError(f"Lỗi Gemini API ({res.status_code}): {res.text[:200]}")

    data = res.json()
    candidates = data.get("candidates") or []
    parts = ((candidates[0].get("content") or {}).get("parts") or []) if candidates else []
    raw_json = "".join(p.get("text", "") for p in parts).strip()

    try:
        items = json.loads(raw_json)
        if not isinstance(items, list):
            raise ValueError("Not a list")
    except Exception:
        raise MochiAIError("AI trả về sai định dạng JSON. Bạn thử bấm tạo lại nhé.")

    questions: list[dict] = []
    for idx, item in enumerate(items, start=1):
        opts = [str(o).strip() for o in (item.get("options") or [])[:4]]
        if len(opts) < 4 or not str(item.get("prompt") or "").strip():
            continue
        ans = int(item.get("answer_index", 0))
        if not (0 <= ans <= 3):
            ans = 0
        questions.append({
            "id": f"ai_{uuid.uuid4().hex[:8]}",
            "number": idx,
            "prompt": str(item["prompt"]).strip(),
            "options": opts,
            "answer_index": ans,
            "explanation": str(item.get("explanation") or "").strip(),
            "source_hint": "Bé Mochi soạn từ giáo trình",
            "flagged": False,
            "question_note": "",
            "option_notes": {},
        })

    if not questions:
        raise MochiAIError("Không tạo được câu hỏi hợp lệ từ tài liệu này.")
    return questions
