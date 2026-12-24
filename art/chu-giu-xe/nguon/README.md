# Nguồn của chú giữ xe

- Sinh bằng Codex CLI 0.180.0 qua `art/tools/codex_img.py`, ngày 2026-12-24, xử lý bằng skill `generate2dsprite` (`pixel_look.py`).
- Ảnh itch.io chỉ gửi kèm làm ref phong cách, lấy bằng `art/tools/refs.py`, không lưu ở đây vì tác giả cấm đăng lại.

| Hình | Ảnh gửi kèm, theo thứ tự |
|---|---|
| `1-thiet-ke` | `art/xe/nguon/1-thiet-ke.png`; `nguoi-dung.png` |
| `2-dung-co` | khung cỡ 37 hàng (`reference.png` của `ask-redraw`); `1-thiet-ke.png` đã cắt nền |
| `3-om-dau`, `4-nhay-dung`, `5-ngoi-khoc` | `reference.png` của `ask-pose`, tạo từ cùng một hình đọc ra từ `2-dung-co.png` |

- `nguoi-dung.png`: https://mardlihabibi.itch.io/lumina-pixel-character-base
- Viền ngoài của thiết kế gọt 9 px trước `ask-redraw` vì công cụ tự thêm viền.
- Ba phản ứng đọc bằng `pixel_look.py master`, không bằng `pose`: `pose` bỏ mất nét mặt mới và báo lỗi với hình nhảy, hình khóc.
- Khung 24 × 40. Hình nhảy có chân cao hơn đáy khung 4 px.
