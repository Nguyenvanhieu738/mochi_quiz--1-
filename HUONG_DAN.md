# Hướng dẫn chạy Sổ Tay Bé Mochi (bản có "Không gian học")

## 1. Chuẩn bị (chỉ làm một lần)
1. Cài **Python 3.10 trở lên** từ python.org. Khi cài, tick ô **"Add Python to PATH"**.
2. (Tuỳ chọn, để Bé Mochi giải thích bằng AI) Cài **Ollama** từ ollama.com, rồi mở Command Prompt và chạy:
   `ollama pull qwen2.5:3b`
   Không cài Ollama thì web vẫn chạy bình thường, chỉ không có phần AI giải thích.

## 2. Cập nhật file
Chép đè file **ui.py** mới vào thư mục dự án cũ (các file khác giữ nguyên).
Hoặc giải nén cả bộ `mochi_quiz.zip` ra thư mục mới.

## 3. Chạy
- **Windows:** bấm đúp `run_windows.bat`. Lần đầu sẽ tự cài thư viện (cần Internet), sau đó tự mở trình duyệt.
- **macOS / Linux:** mở Terminal trong thư mục dự án rồi chạy:
  ```
  python3 -m venv .venv
  source .venv/bin/activate
  pip install -r requirements.txt
  python main.py
  ```
Địa chỉ mặc định: http://127.0.0.1:8000 (nếu cổng bận, app tự chọn cổng khác và hiện trong cửa sổ lệnh).
Tắt app: đóng cửa sổ lệnh hoặc nhấn Ctrl+C.

## 4. Dùng "Không gian học"
Bấm nút tròn **🎧** ở góc dưới bên trái:
- **Cảnh nền:** Mưa (có gợn nước), Tuyết (kèm viền sương giá), Anh đào. Thanh "Độ dày hạt" chỉnh số lượng hạt.
- **Âm thanh nền:** Tiếng mưa, Gió đông, hoặc cả hai. Thanh "Âm lượng" chỉnh to nhỏ. Âm thanh được tạo bằng code, không cần file.
- **Nhạc Spotify:** dán link playlist/album/bài hát (dạng `open.spotify.com/playlist/...`) rồi bấm **Nạp**, hoặc bấm các nút gợi ý. Sau đó bấm **Play** trong khung phát Spotify.
- Mọi lựa chọn được **lưu tự động**, lần sau mở lại vẫn còn.
- Hiệu ứng tự tắt khi in hoặc xuất PDF, và tạm dừng khi bạn chuyển sang tab khác.

## 5. Lưu ý
- Spotify cần Internet. Hãy đăng nhập Spotify trên chính trình duyệt đang dùng để nghe bài đầy đủ, nếu không chỉ nghe được bản xem trước khoảng 30 giây.
- Trình duyệt chặn tự phát âm thanh, nên nếu lần trước bạn bật tiếng mưa thì nó sẽ phát lại sau cú bấm chuột đầu tiên trên trang.
- Máy yếu bị giật: kéo "Độ dày hạt" xuống thấp hoặc tắt cảnh nền.
- Các nút playlist gợi ý là playlist công khai của Spotify. Nếu có nút không tải được, hãy dán link playlist khác của bạn.

## 6. Xử lý lỗi thường gặp
| Hiện tượng | Cách xử lý |
|---|---|
| Bấm .bat báo không có Python | Cài lại Python, nhớ tick "Add Python to PATH" |
| Cổng 8000 bị chiếm | App tự đổi cổng, xem địa chỉ trong cửa sổ lệnh |
| Bé Mochi báo chưa kết nối Ollama | Mở ứng dụng Ollama, và chạy `ollama pull qwen2.5:3b` |
| Không thấy hiệu ứng mới | Nhấn Ctrl+F5 để tải lại không dùng bộ nhớ đệm |
| Spotify báo "Link chưa đúng" | Copy lại link từ Spotify (Chia sẻ → Sao chép liên kết) |

## 7. Game "Bảo vệ Trái Đất" và con trỏ hồng
- **Con trỏ:** mũi tên thường và **bàn tay chỉ** khi trỏ vào nút bấm. Đổi màu ở nút 🎧 → mục "Màu con trỏ" (có 7 màu sẵn hoặc chọn màu bất kỳ). Màu được lưu lại.
- **Game:** bấm nút **🚀** cạnh nút 🎧 (góc dưới bên trái). Cần nạp đề ở tab Nhập đề trước.
  - Trái Đất nằm bên trái, câu hỏi ở trên cùng, 4 phi thuyền mang đáp án A–D bay từ bên phải tới.
  - Chọn bằng cách bấm vào phi thuyền hoặc nhấn A–D (hoặc 1–4). Esc để thoát.
  - Đúng: bắn hạ và sang câu tiếp. Sai hoặc hết giờ: cả đàn lao xuống, bạn thua và xem đáp án đúng kèm giải thích.
  - Thời gian bay mỗi câu chỉnh ở màn hình menu (15 đến 60 giây, mặc định 30). Kỷ lục được lưu trong trình duyệt.

## 8. Trung tâm trò chơi 🎮
Bấm nút **🎮** (cạnh 🚀 và 🎧, góc dưới bên trái). Cần nạp ít nhất 2 câu hỏi ở tab Nhập đề. Phím A–D (hoặc 1–4) chọn đáp án, Esc quay lại menu hoặc thoát.
- 🚀 **Bảo vệ Trái Đất:** game phi thuyền như mục 7.
- 🔨 **Chuột chũi:** 4 hố mang 4 đáp án, chuột chui lên ngẫu nhiên. Bấm khi chuột ở đúng hố đáp án đúng. Bấm nhầm hoặc hết 15 giây thì mất 1 trong 3 tim.
- 🏃 **Chạy vượt chướng ngại:** chướng ngại bay tới, chọn đúng để nhảy qua. Sai hoặc hết giờ thì mất tim. Mỗi lần vượt, chướng ngại đến nhanh hơn.
- 🏎️ **Đua xe:** đúng thì xe tiến 14%, sai thì lùi 6% và đối thủ vọt lên. Về đích trước là thắng.
- 🧩 **Ghép cặp:** ghép 6 câu hỏi với đáp án, ghép sai bị phạt 5 giây.

## 9. Cập nhật mới
- 🏃 Chạy vượt chướng ngại: nhân vật giờ chạy về phía cây xương rồng, trả lời đúng thì nhảy qua, sai hoặc hết giờ thì đâm vào.
- 🚀 Bảo vệ Trái Đất: 4 phi thuyền xếp sát nhau hơn.
- Các game 🔨 🏃 🏎️ 🧩 khi kết thúc hiện mục **"Câu cần ôn lại"** (tối đa 5 câu bạn làm sai kèm đáp án đúng).
