import os

ENABLE_AI = os.getenv("ENABLE_AI", "1").strip().lower() in ("1", "true", "yes", "on")
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip() or "gemini-3.5-flash-lite"
GEMINI_FALLBACK_MODELS = [
    m.strip()
    for m in os.getenv("GEMINI_FALLBACK_MODELS", "gemini-3.5-flash-lite,gemini-3.5-flash-lite").split(",")
    if m.strip()
]

OLLAMA_URL = os.getenv("OLLAMA_URL", "http://127.0.0.1:11434").rstrip("/")
DEFAULT_OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", GEMINI_MODEL).strip() or GEMINI_MODEL

LETTERS = ["A", "B", "C", "D"]
TAG_LABELS = {"note": "Ghi nhớ", "tip": "Mẹo hay", "trap": "Hay nhầm"}

SAMPLE_DEMO_TEXT = """Câu 1: Khái niệm nào sau đây về lợi nhuận là đúng?
A. Lợi nhuận là giá trị thặng dư khi được coi là con đẻ của tư bản ứng trước.
B. Lợi nhuận là phần còn lại sau khi đem tổng doanh thu (TR) trừ đi tổng chi phí (TC).
C. Là lợi nhuận sau thuế trong hoạt động kinh doanh.
D. Cả A, B, C đều đúng.
Đáp án: A
Giải thích: Theo Kinh tế chính trị Mác - Lênin, lợi nhuận là hình thái chuyển hóa của giá trị thặng dư.

Câu 2: Phạm trù lợi nhuận bình quân phản ánh:
A. Quan hệ cạnh tranh giữa các nhà tư bản trong cùng một ngành.
B. Quan hệ cạnh tranh giữa các nhà tư bản ở các ngành sản xuất khác nhau.
C. Quan hệ giữa nhà tư bản và công nhân làm thuê.
D. Quan hệ giữa tư bản công nghiệp và tư bản thương nghiệp.
Đáp án: B
Giải thích: Cạnh tranh giữa các ngành dẫn tới hình thành tỷ suất lợi nhuận bình quân.

Câu 3: Kinh tế chính trị chính thức trở thành một môn học với các phạm trù chuyên ngành gắn với ai?
A. Năm 1615, A. Montchretien
B. Năm 1776, A. Smith
C. Năm 1618, Thomas Mun
D. Năm 1817, D. Ricardo
Đáp án: B
Giải thích: Tác phẩm "Của cải của các dân tộc" (1776) của Adam Smith.

Câu 4: Chủ nghĩa trọng thương cho rằng nguồn gốc của lợi nhuận bắt nguồn từ lĩnh vực nào?
A. Sản xuất công nghiệp
B. Sản xuất nông nghiệp
C. Thương nghiệp (mua rẻ, bán đắt)
D. Lao động của giai cấp công nhân
Đáp án: C
Giải thích: Chủ nghĩa trọng thương đề cao vai trò của lưu thông và ngoại thương.
"""
