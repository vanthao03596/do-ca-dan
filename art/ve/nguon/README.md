# Nguồn của tờ vé và ổ khóa trong bảng chọn màn

- Sinh bằng Codex CLI 0.180.0 qua `art/tools/codex_img.py`, ngày 2026-12-24. Mỗi hình 2 lượt, chọn `ve` lượt 1 và `khoa` lượt 2.
- Ảnh itch.io chỉ gửi kèm làm ref phong cách, lấy bằng `art/tools/refs.py`, không lưu ở đây vì tác giả cấm đăng lại.

| Hình | Ảnh gửi kèm, theo thứ tự |
|---|---|
| `ve` | `art/xe/nguon/1-thiet-ke.png`; `khung-nut.png`; `bieu-tuong.png` |
| `khoa` | `art/xe/nguon/1-thiet-ke.png`; `bieu-tuong.png` |

- `khung-nut.png`: https://coppercrumb.itch.io/cozy-ui-starter
- `bieu-tuong.png`: https://craftretro.itch.io/16x16-pixel-art-ui-hud-icons
- Lấy đúng lưới mà ảnh được vẽ trên đó, mỗi ô một màu: vé 46 × 45, ổ khóa 23 × 29. Không phóng, không thu.
- Vé màu vàng, vé xám do `art/build.py` đổi màu từ `ve.png`.
- Ảnh `.png` ở thư mục này không đưa vào git.
