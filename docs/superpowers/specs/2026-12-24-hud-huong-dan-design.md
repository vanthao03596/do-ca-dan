# Thiết kế: HUD và hướng dẫn chơi

Ngày 24/12/2026. Bổ sung cho tài liệu yêu cầu `2026-12-24-do-ca-dan-design.md`. Chỗ nào hai bên khác nhau thì theo bản này, và tài liệu yêu cầu được sửa cho khớp ở task cuối của plan.

## Vì sao

Người mới mở game chưa thấy ngay mình đang ở màn mấy, còn bao nhiêu khách, còn mấy lượt đổ. Màn 1 không chỉ gì. Nhấn giữ để xem trước cú đổ không được nhắc ở đâu, trong khi đó là cách chính để cú đổ không bị coi là may rủi. Cần xong việc này trước buổi thử với 10 người.

## Mục tiêu

- Nhìn một lần là biết: màn số mấy, còn mấy khách, còn mấy lượt đổ.
- Qua màn 1 và 2 là biết: chạm xe, ghép màu, chỗ chờ, nhấn giữ, làm đổ. Không cần ai giải thích.
- Quên luật thì mở lại được bất cứ lúc nào.
- Màn hình có chiều sâu: không còn mảng màu phẳng lớn ở sân, đường, vỉa hè, hai thanh, bảng và nút.

**Không làm:** màn hình chính, chọn màn, cửa hàng, lồng tiếng, chỉ dẫn từ màn 3.

**Không được để xảy ra:** chỉ dẫn khóa người chơi (chạm xe khác vẫn phải được); chữ che xe; sân bị nhảy chỗ khi câu chỉ dẫn hiện hay tắt.

## Các hướng đã cân nhắc

| Hướng | Được | Mất |
|---|---|---|
| **A. Vừa chơi vừa chỉ (chủ dự án chọn)** | Dạy đúng lúc cần, dạy được nhấn giữ và lý do thua | Phải sửa G-05, tốn 52 px chiều cao ở màn có chỉ dẫn |
| B. Chỉ bàn tay | Giữ nguyên G-05 | Khó dạy nhấn giữ, không nói được vì sao thua |
| C. Bảng luật trước khi chơi | Làm nhanh | Nhiều người bấm bỏ qua |

## Màn hình

![Ảnh mục tiêu, ghép từ hình thật](../plans/images/hud-huong-dan-muc-tieu.png)

Từ trên xuống, tính bằng pixel hình:

| Vùng | Cao | Nội dung |
|---|---|---|
| Thanh trên (mới) | 24 | Trái: "Màn 2/5". Giữa: hình đầu khách và "Khách: 10". Phải: 3 hình xe ngã, đã dùng thì xám đi |
| Hàng khách, chỗ chờ | 56 + 56 | Như cũ |
| Dải chỉ dẫn (mới) | 52 | Chỉ có ở màn có chỉ dẫn, và giữ chỗ suốt màn |
| Sân | còn lại | Như cũ |
| Thanh dưới | 48 | Trái: nút "?". Phải: rung, tiếng, "Chơi lại". Có `?log=1` thì thêm "Xuất log", không còn thay chỗ nút khác |

Chiều cao nhỏ nhất của game tăng từ 500 lên 524. Ô vẫn từ 48 trở lên ở mọi màn (đã tính ở 360×524, 360×560, 375×553, 390×664, 361×687).

- Khách vừa nhảy lên xe thì số khách giảm ngay, không đợi hết hoạt ảnh.
- Xe húc vừa chạm hàng thì một hình lượt đổ nháy rồi xám. Hết lượt mà vẫn húc thì cả ba hình nháy đỏ.

## Chỉ dẫn trong lúc chơi

Chú giữ xe là người hướng dẫn: chân dung ở bên trái, câu nói ở bên phải, trong một khung như bảng kết quả. Bàn tay chỉ vào thứ câu nói nhắc tới. Các con số lấy từ cấu hình (T-03).

| Màn | Câu | Bàn tay | Xong khi |
|---|---|---|---|
| 1 | Chạm vào xe này để xe chạy ra đón khách. | Xe màu B ở hàng 1, cột 6 | Có xe ra bãi |
| 1 | Khách lên xe cùng màu mũ. Chỉ 2 người trước rào được đón. | Hai khách trước rào | Thêm một xe ra bãi |
| 1 | Xe chưa có khách thì chờ ở đây. Đủ 3 xe mà không ai khớp là thua. | Chỗ chờ trống đầu tiên | Thêm một xe ra bãi |
| 2 | Xe này bị chặn. Nhấn giữ để xem trước nó sẽ húc đổ những xe nào. | Xe của M-02, có vòng tròn đầy dần | Xem trước một xe bất kỳ, hoặc đã làm đổ |
| 2 | Giờ chạm để húc: cả hàng đổ sang một ô. Mỗi màn được đổ 3 lần. | Cùng xe đó | Đã làm đổ |

- Làm xong một bước thì chú giữ xe cười và nói "Đúng rồi!" tới khi hoạt ảnh xong, rồi mới sang câu sau. Không khen khi nước đó làm thua, hoặc khi đang dạy ghép màu mà xe ra không có khách nào lên.
- Người chơi đi nước khác vẫn được. Nếu xe đang chỉ không còn làm được việc đó thì cả câu lẫn bàn tay biến mất.
- Cú đổ theo chỉ dẫn vẫn không tính vào sao (M-03). Từ màn 3 không chỉ gì (M-04).
- Lùi lại hay chơi lại thì chỉ dẫn hiện lại theo đúng thế cờ.
- Bước nào, xe nào là dữ liệu trong `levels.json` (T-02). Câu chữ nằm trong `messages.ts`.

## Chiều sâu của hình

Chủ dự án thấy nhiều chỗ còn phẳng. Vẫn giữ nguyên luật pixel (H-07), chỉ thêm khối bằng các tông màu sẵn có:

| Chỗ | Trước | Sau |
|---|---|---|
| Sân | Một màu, vài chấm | Gạch bê tông có gờ sáng tối từng viên, lác đác vết nứt, vệt dầu, cỏ; bó vỉa quanh sân; ngoài sân cùng loại gạch nhưng tối hơn một tông |
| Đường, vỉa hè | Một màu; gạch hai màu | Nhựa đường có hạt; gạch đất nung có hoa văn nổi |
| Hai thanh trên, dưới | Một màu | Ván gỗ |
| Bảng, dải chỉ dẫn | Khung mỏng | Bảng đen trong khung gỗ dày 6 px, đinh ở bốn góc |
| Nút | Viền dày cạnh dưới | Mặt bóng hai tông, thành nút cao 5 px, nhấn thì lún |
| Xe, khách | Không có bóng | Bóng đổ dưới bánh và dưới chân |
| Chỗ trống quanh sân | Trống | Chậu quất, ghế trà đá, cọc tiêu, thùng rau, lốp xe |

- Nền sân phải dịu hơn xe: chỉ ba tông sát nhau, vì xe là thứ cần nhìn thấy trước.
- Đồ vật chỉ đứng ngoài sân, và chỉ hiện khi đủ chỗ. Chúng không phải vật cản.
- Bóng tắt khi xe chạy hoặc ngã, vì bóng màu sân nằm trên đường sẽ thành vệt sáng.

## Nút "?"

Mở bảng "Cách chơi" gồm 4 trang, mỗi trang một hình ghép từ chính các hình trong game và một câu ngắn: đón khách, chỗ chờ, làm đổ, xem trước. Mở được cả lúc xe đang chạy và lúc bảng thắng thua đang hiện; đóng lại thì về đúng chỗ cũ. Mỗi lần mở được ghi vào nhật ký, để buổi thử biết ai cần xem lại luật.

## Hình và tiếng

| Hình | Khung | Cách làm |
|---|---|---|
| Chú giữ xe bán thân: chỉ tay, nói, khen | 40 × 40 × 3 | Sinh ảnh, gửi kèm ảnh itch.io |
| Lượt đổ: xe tay ga kem ngã ngửa | 24 × 20, bản xám do `build.py` tạo | Sinh ảnh, gửi kèm ảnh itch.io |
| Đầu khách đội mũ kem | 20 × 20 | Sinh ảnh, gửi kèm ảnh itch.io |
| Dấu "?", bàn tay đang nhấn, vòng nhấn giữ 4 nấc, góc khung khách | lưới ký tự | Vẽ cùng lối với biểu tượng và bàn tay đã có |
| Gạch sân 4 viên, vỉa hè, nhựa đường, ván gỗ | 56, 64, 64, 96 | Sinh ảnh, gửi kèm ảnh itch.io |
| Đồ vật quanh sân, 5 món | tối đa 27 × 32 | Sinh ảnh, gửi kèm ảnh itch.io |
| Khung bảng, nút | co giãn | Sinh ảnh làm mẫu, gửi kèm ảnh itch.io, rồi `draw.ts` vẽ lại từng lớp |
| Tiếng "nói" của chú giữ xe | 0,18 giây | `art/sound/build.py` |

Mũ và xe của biểu tượng dùng màu kem, không trùng bốn màu xe, để không bị hiểu là một màu cụ thể.

## Điểm mình tự quyết, chủ dự án sửa được

- Bảng "Cách chơi" không nói cách tính sao, vì nói ra sẽ làm người thử ngại dùng cú đổ.
- "Màn 2/5" thay cho "Màn 2", để người chơi biết còn bao xa.
- Mục tiêu "hiểu luật không cần giải thích" giữ nguyên ngưỡng, và nghĩa là không có người nào giải thích; chỉ dẫn trong game thì được.
