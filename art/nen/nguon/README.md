# Nguồn của các hình nền

- Sinh bằng Codex CLI 0.180.0 qua `art/tools/codex_img.py`, ngày 2026-12-24.
- Ảnh itch.io chỉ gửi kèm làm ref phong cách, lấy bằng `art/tools/refs.py`, không lưu ở đây vì tác giả cấm đăng lại.

| Hình | Ảnh gửi kèm, theo thứ tự | Lưới thật của ảnh sinh ra |
|---|---|---|
| `gach-1`, `gach-3`, `gach-4`, `via-he`, `duong` | `art/xe/nguon/1-thiet-ke.png`; `mat-duong.png` | 64 × 64 khối |
| `gach-2` | như trên | 48 × 48 khối |
| `van-go` | `art/xe/nguon/1-thiet-ke.png`; `khung-nut.png` | 96 × 96 khối |

- `mat-duong.png`: https://harning.itch.io/pixel-city-streets ; `khung-nut.png`: https://coppercrumb.itch.io/cozy-ui-starter
- Mô hình không theo số khối ghi trong prompt, nên cỡ lưới được đo trên ảnh, rồi mỗi khối lấy màu giữa thành một pixel.
- `gach-1` cắt còn 56 × 56. `gach-2`, `gach-3`, `gach-4` là `gach-1` xoay đi, cộng thêm vết nứt, vệt dầu, cỏ tách từ ảnh cùng tên, để bốn viên cùng một nền.
- Ảnh `.png` ở thư mục này không đưa vào git.
