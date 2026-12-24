# Nguồn của khung bảng và nút

- Sinh bằng Codex CLI 0.180.0 qua `art/tools/codex_img.py`, ngày 2026-12-24. Mỗi hình 2 lượt, chọn `bang` lượt 2 và `nut` lượt 1.
- Ảnh gửi kèm, theo thứ tự: `art/xe/nguon/1-thiet-ke.png`; `khung-nut.png` (https://coppercrumb.itch.io/cozy-ui-starter), chỉ làm ref phong cách, không lưu ở đây.
- Hai ảnh này là mẫu, không vào atlas: khung và nút co giãn theo cỡ bảng, nên `src/view/draw.ts` vẽ lại từng lớp bằng `fillRect`, đúng từng pixel ở mọi cỡ.
- Ảnh `.png` ở thư mục này không đưa vào git.
