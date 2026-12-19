import asyncio
import json
import uuid
import httpx
from config import (
    ENABLE_AI,
    GEMINI_API_KEY,
    GEMINI_FALLBACK_MODELS,
    GEMINI_MODEL,
    LETTERS,
)

RETRYABLE = {429, 500, 502, 503, 504}


class MochiAIError(Exception):
    pass


async def _post_gemini(payload: dict, timeout: float = 30.0, attempts_per_model: int = 2) -> dict:
    """Gọi Gemini, tự thử lại khi quá tải và chuyển sang model dự phòng."""
    models = [GEMINI_MODEL] + [m for m in GEMINI_FALLBACK_MODELS if m != GEMINI_MODEL]
    last_error = "Không rõ lỗi."
    for model in models:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
        for attempt in range(attempts_per_model):
            try:
                async with httpx.AsyncClient(timeout=timeout) as client:
                    res = await client.post(url, params={"key": GEMINI_API_KEY}, json=payload)
            except httpx.TimeoutException:
                last_error = "Bé Mochi phản hồi hơi lâu, bạn thử gửi lại nhé."
                continue
            except httpx.RequestError:
                last_error = "Không kết nối được tới Gemini API."
                continue

            if res.status_code == 200:
                return res.json()
            if res.status_code in RETRYABLE:
                last_error = "Máy chủ AI đang quá tải, bạn thử lại sau ít phút nhé."
                await asyncio.sleep(1.0 * (attempt + 1))
                continue
            raise MochiAIError(f"Lỗi Gemini API ({res.status_code}): {res.text[:200]}")
    raise MochiAIError(last_error)


async def _call_gemini(sys_prompt: str, contents: list[dict], max_tokens: int = 350) -> str:
    if not ENABLE_AI:
        raise MochiAIError("AI đang bị tắt (ENABLE_AI=0).")
    if not GEMINI_API_KEY:
        raise MochiAIError("Chưa cấu hình GEMINI_API_KEY trên Vercel.")

    payload = {
        "system_instruction": {"parts": [{"text": sys_prompt}]},
        "contents": contents,
        "generationConfig": {"temperature": 0.4, "maxOutputTokens": max_tokens},
    }
    data = await _post_gemini(payload)
    candidates = data.get("candidates") or []
    parts = ((candidates[0].get("content") or {}).get("parts") or []) if candidates else []
    reply = "".join(p.get("text", "") for p in parts).strip()
    if not reply:
        raise MochiAIError("Bé Mochi trả về rỗng, bạn thử lại nhé.")
    return reply


async def chat_with_mochi_ollama(
    message: str,
    history: list[dict[str, str]] | None = None,
    question_context: str = "",
    model: str | None = None,
) -> str:
    sys_prompt = (
        "Bạn là Bé Mochi — trợ lý ôn thi thân thiện, trả lời ngắn gọn (3-5 câu), "
        "rõ ràng bằng tiếng Việt và đưa 1 mẹo nhớ nhanh khi được hỏi về câu hỏi."
    )
    contents: list[dict] = []
    if question_context:
        contents.append({"role": "user", "parts": [{"text": f"Ngữ cảnh câu hỏi:\n{question_context}"}]})
    for item in (history or [])[-6:]:
        role = "model" if item.get("role") == "model" else "user"
        text = (item.get("text") or "").strip()
        if text:
            contents.append({"role": role, "parts": [{"text": text}]})
    contents.append({"role": "user", "parts": [{"text": message}]})
    return await _call_gemini(sys_prompt, contents, max_tokens=350)


async def explain_question_ollama(
    prompt: str,
    options: list[str],
    answer_index: int,
    chosen_index: int | None = None,
    existing_explanation: str = "",
    model: str | None = None,
) -> str:
    ans_idx = max(0, min(3, int(answer_index)))
    ans_letter = LETTERS[ans_idx]
    opts_text = "\n".join(f"{LETTERS[i]}. {options[i]}" for i in range(min(4, len(options))))

    status_note = ""
    if chosen_index is not None and 0 <= int(chosen_index) < 4:
        ch_idx = int(chosen_index)
        if ch_idx == ans_idx:
            status_note = f"Người học vừa chọn ĐÚNG đáp án {ans_letter}."
        else:
            status_note = f"Người học chọn nhầm {LETTERS[ch_idx]}, còn đáp án đúng là {ans_letter}."

    hint_line = f"\nGhi chú gốc có sẵn: {existing_explanation}" if existing_explanation.strip() else ""

    sys_prompt = (
        "Bạn là Bé Mochi giải thích câu hỏi trắc nghiệm sau khi học sinh vừa trả lời. "
        "Viết cực kỳ súc tích bằng tiếng Việt (tối đa 3 câu): "
        "(1) Giải thích rõ vì sao đáp án đúng là chính xác "
        "(nếu học sinh chọn sai thì chỉ ra ngắn gọn chỗ dễ nhầm), "
        "(2) Kết bằng 1 mẹo nhớ nhanh bắt đầu bằng 'Mẹo nhớ:'. "
        "Không chào hỏi dài dòng, không dùng ký hiệu Markdown phức tạp."
    )
    user_msg = (
        f"Câu hỏi: {prompt}\n"
        f"{opts_text}\n"
        f"Đáp án đúng: {ans_letter}\n"
        f"{status_note}{hint_line}"
    )
    contents = [{"role": "user", "parts": [{"text": user_msg}]}]
    return await _call_gemini(sys_prompt, contents, max_tokens=250)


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

    payload = {
        "system_instruction": {"parts": [{"text": sys_prompt}]},
        "contents": [{"role": "user", "parts": [{"text": user_msg}]}],
        "generationConfig": {
            "temperature": 0.3,
            "maxOutputTokens": 4096,
            "responseMimeType": "application/json",
        },
    }
    data = await _post_gemini(payload, timeout=45.0, attempts_per_model=1)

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
