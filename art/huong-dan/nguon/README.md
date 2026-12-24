# Nguồn của người hướng dẫn

- Chú giữ xe trong `art/chu-giu-xe/`, vẽ bán thân. Sinh bằng Codex CLI 0.180.0 qua `art/tools/codex_img.py`, ngày 2026-12-24, xử lý bằng skill `generate2dsprite` (`pixel_look.py`).
- Ảnh itch.io chỉ gửi kèm làm ref phong cách, lấy bằng `art/tools/refs.py`, không lưu ở đây vì tác giả cấm đăng lại.

| Hình | Ảnh gửi kèm, theo thứ tự |
|---|---|
| `1-thiet-ke` | `art/xe/nguon/1-thiet-ke.png`; `chan-dung.png`; `art/chu-giu-xe/nguon/1-thiet-ke.png` |
| `2-dung-co` (`chi-tay`) | khung cỡ 40 hàng (`reference.png` của `ask-redraw`); `1-thiet-ke.png` đã cắt nền; `art/xe/nguon/1-thiet-ke.png`; `chan-dung.png` |
| `3-noi` (`noi`), `4-khen` (`khen`) | `reference.png` của `ask-pose` từ hình đọc ra của `2-dung-co.png`; `art/xe/nguon/1-thiet-ke.png`; `chan-dung.png` |

- `chan-dung.png`: https://aquumgifts.itch.io/cozy-space-portraits
- Mỗi hình 2 lượt rồi chọn một. Viền ngoài của thiết kế gọt 9 px trước `ask-redraw` vì công cụ tự thêm viền. Hai nét mặt đọc bằng `pixel_look.py master`.
- Khung 40 × 40, đầu ở cùng một chỗ trong cả ba hình. Hình khen cao 41 hàng, đã cắt hàng viền dưới bị thừa.
- Ảnh `.png` ở thư mục này không đưa vào git.
