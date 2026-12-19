# 🍡 Sổ Tay Bé Mochi

**Biến file đề trắc nghiệm (Word / PDF / txt) thành bộ ôn thi có game, có AI giải thích. Chạy hoàn toàn trên máy bạn, không cần tài khoản hay API key.**

![Trang chủ](docs/01-home.png)

| Làm bài | Không gian học (tuyết, nhạc) | Trò chơi ôn tập |
|---|---|---|
| ![Làm bài](docs/02-quiz.png) | ![Tuyết](docs/03-snow-dark.png) | ![Menu game](docs/04-game-menu.png) |

## Vì sao làm ra nó
Đề cương trắc nghiệm thường nằm trong file Word/PDF lộn xộn: chữ dính nhau khi copy, đáp án đánh dấu mỗi nơi một kiểu, kèm tiêu đề chương và số trang. Ôn bằng cách cuộn file rất chán. Dự án này tự đọc đề, tách câu hỏi và đáp án, rồi biến nó thành bài làm và game.

## Tính năng
- **Nhập đề linh hoạt:** kéo thả `.docx`, `.pdf` (có lớp chữ), `.txt`, `.json` hoặc dán trực tiếp.
- **Parser tiếng Việt chịu lỗi:** sửa lỗi dính chữ khi copy từ PDF, lọc banner chương, số trang, và nhận đáp án đúng từ nhiều kiểu: dòng `Đáp án:`, bảng đáp án cuối đề, ký hiệu `*`, `✓`, `[x]`, và tô màu, gạch chân, in đậm trong Word.
- **Làm bài:** từng câu hoặc cả đề, phím tắt A–D, gắn cờ câu khó, ghi chú, đổi cỡ chữ, chế độ sáng/tối.
- **Bé Mochi (AI cục bộ qua [Ollama](https://ollama.com)):** giải thích đáp án và trả lời hỏi đáp, chạy hoàn toàn offline. AI là tuỳ chọn.
- **5 trò chơi ôn tập:** Bảo vệ Trái Đất, Chuột chũi, Chạy vượt chướng ngại, Đua xe, Ghép cặp. Cuối ván có danh sách "Câu cần ôn lại".
- **Không gian học:** nền mưa, tuyết, hoa anh đào, âm thanh mưa và gió tạo bằng Web Audio, nhúng playlist Spotify, con trỏ đổi màu.
- **Xuất file:** Word (`.docx`), TXT hoặc PDF để in, tuỳ chọn kèm đáp án, giải thích, ghi chú.

## Chạy thử
Cần Python 3.10 trở lên.

```bash
pip install -r requirements.txt
python main.py          # tự mở trình duyệt ở http://127.0.0.1:8000
```
Windows: bấm đúp `run_windows.bat`. macOS/Linux: `./run_mac_linux.sh`.

Muốn dùng AI: cài Ollama rồi chạy `ollama pull qwen2.5:3b`. Đổi model bằng biến môi trường `OLLAMA_MODEL`.

## Kiến trúc
```
main.py            FastAPI: API, phục vụ giao diện, giới hạn upload 5 MB
file_parser.py     đọc docx / pdf / txt / json, nhận dấu đáp án trong Word
text_fixer.py      sửa chữ tiếng Việt và tách câu hỏi bằng quy tắc
mochi_ai.py        gọi Ollama (httpx, async)
exporter.py        xuất docx / txt
models.py          schema Pydantic
static/            index.html, css, js (app, ambience, game-hub, space-game, cursor)
tests/             pytest cho parser và API
```

## Kiểm thử
```bash
pip install -r requirements-dev.txt
pytest
```

## Giới hạn đã biết
- PDF dạng ảnh scan không đọc được (cần OCR).
- Mỗi câu hỏi hiện đúng 4 đáp án A–D.
- Câu không tìm thấy đáp án được đặt mặc định là A và gắn nhãn "Mặc định A".
- Thiết kế để chạy cục bộ (`127.0.0.1`), chưa có xác thực nên không nên mở ra Internet.

## Hướng phát triển
Ôn lại theo lặp lại ngắt quãng, thống kê điểm yếu theo chương, hỗ trợ 5 đáp án, OCR cho PDF scan.

## Giấy phép
MIT. Xem [LICENSE](LICENSE).
