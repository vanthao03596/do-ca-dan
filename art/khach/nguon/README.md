# Nguồn của khách

- Sinh bằng Codex CLI 0.180.0 qua `art/tools/codex_img.py`, ngày 2026-12-24, xử lý bằng skill `generate2dsprite` (`pixel_look.py`).
- Ảnh itch.io chỉ gửi kèm làm ref phong cách, lấy bằng `art/tools/refs.py`, không lưu ở đây vì tác giả cấm đăng lại.
- Khách đội mũ bảo hiểm nửa đầu. Các bước "nhap" chỉ giữ prompt; mỗi bước sửa tiếp hình của bước trước.
- "Khung cỡ" là `reference.png` do `ask-redraw` tạo từ thiết kế: hình đã thu về đúng cỡ, đứng bên trái một ảnh trống.

| Hình | Ảnh gửi kèm, theo thứ tự |
|---|---|
| `1-dung-nhap-1` | `art/xe/nguon/1-thiet-ke.png`; `nguoi-dung.png` |
| `1-dung-nhap-2` | `art/xe/nguon/1-thiet-ke.png`; `nguoi-dung.png`; hình của `1-dung-nhap-1` |
| `1-dung-nhap-3` | `art/xe/nguon/1-thiet-ke.png`; `nguoi-dung.png`; hình của `1-dung-nhap-2` |
| `2-dung-thiet-ke` | `art/xe/nguon/1-thiet-ke.png`; `nguoi-dung.png`; hình của `1-dung-nhap-3` |
| `3-dung-dung-co` | khung cỡ 40 hàng; `2-dung-thiet-ke.png` đã cắt nền; `art/xe/nguon/1-thiet-ke.png`; `nguoi-dung.png` |
| `4-ngoi-nhap` | `art/xe/nguon/1-thiet-ke.png`; `nguoi-lai-xe.png`; hình của `1-dung-nhap-2` |
| `5-ngoi-thiet-ke` | `art/xe/nguon/1-thiet-ke.png`; `nguoi-lai-xe.png`; hình của `4-ngoi-nhap` |
| `6-ngoi-dung-co` | khung cỡ 32 hàng; `5-ngoi-thiet-ke.png` đã cắt nền; `art/xe/nguon/1-thiet-ke.png`; `nguoi-lai-xe.png` |

- `nguoi-dung.png`: https://mardlihabibi.itch.io/lumina-pixel-character-base
- `nguoi-lai-xe.png`: https://mardlihabibi.itch.io/lumina-pixel-vehicles-pack
- Trước `ask-redraw`, viền ngoài gọt 9 px vì công cụ tự thêm viền. Thiết kế ngồi được kéo vòm mũ cao 1,18 lần và cả hình rộng 1,08 lần để mũ đủ chỗ cho huy hiệu 11 × 11.
- `khach-dung.png` khung 24 × 40, `khach-ngoi.png` khung 24 × 32, chân sát đáy khung.
