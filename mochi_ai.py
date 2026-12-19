import httpx
from config import DEFAULT_OLLAMA_MODEL, ENABLE_AI, LETTERS, OLLAMA_URL


class MochiAIError(Exception):
    pass


def resolve_ollama_model(model: str | None = None) -> str:
    m = (model or DEFAULT_OLLAMA_MODEL).strip() or DEFAULT_OLLAMA_MODEL
    return DEFAULT_OLLAMA_MODEL if m.startswith("gemini-") else m


async def _call_ollama(messages: list[dict[str, str]], model: str, num_predict: int = 240, num_ctx: int = 2048) -> str:
    if not ENABLE_AI or not OLLAMA_URL:
        raise MochiAIError("Bản web miễn phí đã tắt chat AI.")

    payload = {
        "model": model,
        "messages": messages,
        "stream": False,
        "options": {
            "temperature": 0.35,
            "repeat_penalty": 1.18,
            "num_predict": num_predict,
            "num_ctx": num_ctx,
        },
    }
    try:
        async with httpx.AsyncClient(timeout=60.0) as client:
            res = await client.post(f"{OLLAMA_URL}/api/chat", json=payload)
    except httpx.TimeoutException:
        raise MochiAIError("Ollama phản hồi quá lâu. Bạn bấm 'Thử lại' sau vài giây nhé.")
    except httpx.RequestError:
        raise MochiAIError("Chưa kết nối được máy chủ Ollama. Kiểm tra lại OLLAMA_URL nếu muốn bật AI.")

    if res.status_code != 200:
        if res.status_code == 404:
            raise MochiAIError(f"Chưa có model '{model}'. Chạy: ollama pull {model}")
        raise MochiAIError(f"Lỗi Ollama ({res.status_code}): {res.text[:200]}")

    reply = ((res.json().get("message") or {}).get("content") or "").strip()
    if not reply:
        raise MochiAIError("Ollama trả về rỗng.")
    return reply


async def chat_with_mochi_ollama(
    message: str,
    history: list[dict[str, str]] | None = None,
    question_context: str = "",
    model: str | None = None,
) -> str:
    mdl = resolve_ollama_model(model)
    sys_prompt = (
        "Bạn là Bé Mochi — trợ lý ôn thi thân thiện, trả lời ngắn gọn (3-5 câu), "
        "rõ ràng bằng tiếng Việt và đưa 1 mẹo nhớ nhanh khi được hỏi về câu hỏi."
    )
    messages = [{"role": "system", "content": sys_prompt}]
    if question_context:
        messages.append({"role": "user", "content": f"Ngữ cảnh câu hỏi:\n{question_context}"})
    for item in (history or [])[-6:]:
        role = "assistant" if item.get("role") == "model" else "user"
        messages.append({"role": role, "content": item.get("text", "")})
    messages.append({"role": "user", "content": message})
    return await _call_ollama(messages, mdl, num_predict=260, num_ctx=2048)


async def explain_question_ollama(
    prompt: str,
    options: list[str],
    answer_index: int,
    chosen_index: int | None = None,
    existing_explanation: str = "",
    model: str | None = None,
) -> str:
    """Giải thích ngắn gọn sau khi làm mỗi câu (nhẹ máy, tránh làm nóng CPU)."""
    mdl = resolve_ollama_model(model)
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
        "(1) Giải thích rõ vì sao đáp án đúng là chính xác"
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
    messages = [
        {"role": "system", "content": sys_prompt},
        {"role": "user", "content": user_msg},
    ]
    return await _call_ollama(messages, mdl, num_predict=180, num_ctx=1024)
