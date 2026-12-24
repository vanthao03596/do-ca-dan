# Nguồn của khách

- Sinh bằng Codex CLI 0.180.0 qua `art/tools/codex_img.py`, ngày 2026-12-24, xử lý bằng skill `generate2dsprite` (`pixel_look.py`).
- Ảnh itch.io chỉ gửi kèm làm ref phong cách, lấy bằng `art/tools/refs.py`, không lưu ở đây vì tác giả cấm đăng lại.
- "Khung cỡ" là `reference.png` do `ask-redraw` tạo từ thiết kế: hình đã thu về đúng cỡ, đứng bên trái một ảnh trống.

| Hình | Ảnh gửi kèm, theo thứ tự |
|---|---|
| `1-dung-nhap` | `art/xe/nguon/1-thiet-ke.png`; `nguoi-dung.png` |
| `2-dung-thiet-ke` | `art/xe/nguon/1-thiet-ke.png`; `nguoi-dung.png`; `1-dung-nhap.png` để cùng một người |
| `3-dung-dung-co` | khung cỡ 38 hàng; `2-dung-thiet-ke.png` đã cắt nền |
| `4-ngoi-thiet-ke` | `art/xe/nguon/1-thiet-ke.png`; `nguoi-lai-xe.png`; `2-dung-thiet-ke.png` đã cắt nền |
| `5-ngoi-dung-co` | khung cỡ 32 hàng; `4-ngoi-thiet-ke.png` đã cắt nền |

- `nguoi-dung.png`: https://mardlihabibi.itch.io/lumina-pixel-character-base
- `nguoi-lai-xe.png`: https://mardlihabibi.itch.io/lumina-pixel-vehicles-pack
- Trước `ask-redraw`, thiết kế đứng được kéo rộng 1,12 lần và thiết kế ngồi 1,08 lần để mũ đủ chỗ cho huy hiệu 11 × 11; viền ngoài gọt 9 px vì công cụ tự thêm viền.
- `khach-dung.png` khung 24 × 40, `khach-ngoi.png` khung 24 × 32, chân sát đáy khung.
