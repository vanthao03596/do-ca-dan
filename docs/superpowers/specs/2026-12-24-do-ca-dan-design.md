<!-- Bản chụp ngày 2026-12-24 (rev 55) của https://claude.ai/artifact/QUjHNqvcujUPxGtvdNWAsP. Sửa ở tài liệu gốc rồi chụp lại. -->

# Đổ Cả Dàn: tài liệu yêu cầu game

Dec 24, 2026 · @Phạm Thảo

## Tóm tắt

Đổ Cả Dàn là game giải đố trên điện thoại: gỡ một bãi xe máy chật cứng để từng xe ra đón đúng khách. Điểm riêng của game là **cú đổ dây chuyền**: húc ngang một hàng xe thì cả hàng đổ và dịch sang một ô. Người chơi dùng cú đổ đó làm nước đi.

| Mục | Nội dung |
| --- | --- |
| Thể loại | Giải đố thường ngày, màn ngắn |
| Nền tảng | Trình duyệt điện thoại cho bản thử; Android và iOS nếu đi tiếp |
| Hướng màn hình | Dọc, chơi một tay |
| Thời lượng một màn | 30–60 giây |
| Người chơi | Người lớn chơi giải trí lúc rảnh, không cần quen game |
| Phạm vi bản thử | 50 màn, chưa có quảng cáo, chưa có mua trong game |

Trong tài liệu, **Phải** là yêu cầu bắt buộc của bản thử, **Nên** là yêu cầu có thể lùi lại. Mỗi yêu cầu có mã riêng để đưa vào ticket.

## Mục tiêu và cách đo

Bản thử chỉ trả lời một câu: **người chơi có coi cú đổ là một nước đi thú vị không?** Doanh thu và giữ chân người chơi để sau.

| Mục tiêu | Cách đo | Ngưỡng đạt |
| --- | --- | --- |
| Hiểu luật không cần giải thích | Số người tự qua màn 1 và 2, không có người giải thích. Chỉ dẫn trong game thì được. | Ít nhất 8/10 người |
| Cú đổ gây cười | Người quan sát ghi phản ứng ở cú đổ đầu tiên | Ít nhất 6/10 người |
| Cú đổ thành nước đi | Số người cố tình làm đổ để mở đường ở màn 3 hoặc 4 | Ít nhất 6/10 người |
| Thua thấy công bằng | Hỏi sau khi thua: “vì sao bạn thua?” | Ít nhất 7/10 người nói đúng lý do |
| Muốn chơi tiếp | Số người tự chơi tiếp sau màn 5, hoặc chơi lại | Ít nhất 5/10 người |

Các ngưỡng trên là mức đề xuất cho nhóm thử 10 người, nên chốt lại trước buổi thử.

## Vòng chơi và luật cốt lõi

Mỗi lượt, người chơi chạm một xe. Xe ra được thì vào chỗ chờ, gặp khách cùng màu thì chở khách đi. Xe bị chặn thì có thể làm đổ cả hàng.

![Mỗi lần chạm dẫn tới xe đi, xe chờ hoặc cả hàng đổ](images/luot-cham.svg)

*Kết quả của một lần chạm*

| Mã | Yêu cầu | Mức |
| --- | --- | --- |
| L-01 | Bãi là lưới ô vuông. Mỗi xe chiếm 1 ô, có 1 màu và 1 hướng: lên, xuống, trái hoặc phải. | Phải |
| L-02 | Chạm vào xe thì xe chạy thẳng theo hướng đầu xe. Đường trống tới mép bãi thì xe ra khỏi bãi và vào chỗ chờ trống đầu tiên. | Phải |
| L-03 | Có 3 chỗ chờ. | Phải |
| L-04 | Khách xếp một hàng theo thứ tự cố định của màn. Hai khách đầu hàng được đón. | Phải |
| L-05 | Xe ở chỗ chờ đón ngay một trong hai khách đầu hàng nếu cùng màu, rồi cả hai rời đi. Khách sau bước lên, game xét lại cho tới khi không còn cặp nào khớp. | Phải |
| L-06 | Mỗi xe chở đúng 1 khách. Số xe mỗi màu bằng số khách màu đó. | Phải |
| L-07 | Xe bị chặn thì xét cú đổ dây chuyền. | Phải |
| L-08 | Không có đồng hồ đếm giờ. | Phải |
| L-09 | Người chơi chạm được xe kế tiếp khi hoạt ảnh trước chưa xong. Kết quả tính theo trạng thái mới nhất. | Phải |
| L-10 | Ba xe cùng màu rời đi liên tiếp thì nối đuôi thành đoàn, bóp còi. Đây chỉ là hiệu ứng, không đổi luật. | Nên |

**Vì sao 3 chỗ chờ và 2 khách:** mô phỏng 150 màn ngẫu nhiên cho mỗi cấu hình, mỗi màn 14 xe 4 màu. Với 4 chỗ chờ và 4 khách, chạm bừa vẫn thắng 84% số lượt. Với 3 chỗ chờ và 2 khách, chạm bừa chỉ thắng 33%, còn người biết nhìn màu khách thắng 96%.

## Cú đổ dây chuyền

Cú đổ dời cả một hàng xe sang ô bên cạnh. Nó có thể mở đường cho xe này nhưng chắn đường xe khác, nên hướng húc quan trọng hơn số lần húc.

![Húc ngang làm cả hàng dịch một ô và mở đường cho xe phía dưới](images/cu-do.svg)

*Cú đổ dây chuyền, trước và sau*

| Mã | Yêu cầu | Mức |
| --- | --- | --- |
| Đ-01 | Cú đổ xảy ra khi vật chặn đầu tiên là một xe nằm vuông góc với hướng chạy của xe húc. | Phải |
| Đ-02 | Hàng đổ gồm mọi xe đứng liền nhau tính từ xe bị húc, miễn là đều vuông góc với hướng húc. | Phải |
| Đ-03 | Ô ngay sau xe cuối hàng phải trống và nằm trong bãi. | Phải |
| Đ-04 | Cả hàng dịch đúng 1 ô theo hướng húc, giữ nguyên hướng và màu. Xe húc lùi về ô cũ. | Phải |
| Đ-05 | Mỗi màn được làm đổ tối đa 3 lần. Chỉ cú đổ thành công mới bị trừ lượt. | Phải |
| Đ-06 | Không đủ điều kiện thì xe rung và bấm còi, trạng thái giữ nguyên. Nếu bị chặn, thứ đang chặn (xe, vật cản hoặc mép bãi) nháy đỏ. | Phải |
| Đ-07 | Nhấn giữ một xe thì hiện trước đường chạy, hoặc vị trí mới của hàng nếu sẽ đổ. | Nên |
| Đ-08 | Các xe ngã lần lượt cách nhau 60–80 mili giây rồi tự dựng dậy. Cả cú đổ dưới 1,2 giây. | Nên |

### Trường hợp biên

| Tình huống | Kết quả |
| --- | --- |
| Húc vào đầu hoặc đuôi một xe cùng trục | Không đổ, không mất lượt |
| Sau xe cuối là mép bãi, vật cản hoặc xe cùng trục | Không đổ, không mất lượt |
| Hàng chỉ có 1 xe | Vẫn đổ, xe đó dịch 1 ô |
| Giữa hàng có ô trống | Chỉ nhóm xe trước ô trống dịch, lấp vào ô đó |
| Xe húc ở xa, chạy qua vài ô trống mới tới | Kết quả giống như đứng sát |
| Hết lượt đổ | Không đổ, bộ đếm lượt đổ nháy lên |

## Thắng, thua, chấm sao

Thắng khi mọi xe đã chở khách rời đi. Thua chỉ có hai lý do, và game luôn nói rõ lý do nào.

| Mã | Yêu cầu | Mức |
| --- | --- | --- |
| K-01 | **Thua vì hết chỗ chờ:** đủ 3 xe đang chờ mà không xe nào khớp hai khách đầu hàng. | Phải |
| K-02 | **Thua vì kẹt cứng:** không xe nào ra được và không còn cú đổ nào làm được. | Phải |
| K-03 | Màn hình thua ghi lý do bằng một câu và tô sáng đúng chỗ gây thua. | Phải |
| K-04 | Chỉ xét thua sau khi mọi cặp xe và khách khớp màu đã rời đi hết. | Phải |
| K-05 | Chơi lại ngay, không giới hạn số lần, không phải chờ. | Phải |
| K-06 | Sau khi thua, cho quay về nước gần nhất vẫn còn thắng được. | Nên |

Sao tính theo **mức chuẩn**, tức số lần đổ ít nhất để qua màn. Cách này không phạt người dùng cú đổ đúng lúc.

| Số lần đổ | Sao |
| --- | --- |
| Bằng mức chuẩn | 3 |
| Hơn mức chuẩn 1 lần | 2 |
| Hơn mức chuẩn từ 2 lần | 1 |

## 50 màn chơi

Game có 50 màn, màn nào cũng giải được. Màn 1, 2, 3, 20 và 50 làm tay, đã kiểm bằng hai chương trình giải viết riêng (Python và TypeScript). Màn 1 qua được mà không cần đổ. Từ màn 2, cú đổ là bắt buộc.

![Năm màn làm tay đi từ 8 xe không cần đổ tới 16 xe cần đổ hai lần](images/nam-man.svg)

*Bản đồ năm màn làm tay*

| Màn | Số xe | Số màu | Mức chuẩn (lần đổ) | Chạm bừa thắng | Biết nhìn màu thắng | Dạy người chơi điều gì |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 8 | 2 | 0 | 98% | 100% | Chạm xe, ghép màu khách, chỗ chờ |
| 2 | 10 | 3 | 1 | 73% | 100% | Nhấn giữ để xem trước, đổ để gỡ hai xe kẹt đối đầu, nhìn màu trước khi chạm |
| 3 | 12 | 3 | 1 | 34% | 62% | Đổ để mở đường, đổ sai hướng thì kẹt |
| 20 | 14 | 4 | 1 | 21% | 51% | Giữ chỗ chờ, xe cần gấp bị chôn bên trong |
| 50 | 16 | 4 | 2 | 0% | 16% | Kết hợp hai cú đổ với thứ tự khách |

Hai cột tỷ lệ là kết quả mô phỏng 3.000 lượt mỗi màn. “Biết nhìn màu” là luôn chọn xe khớp hai khách đầu hàng nếu có, còn lại chọn bừa. Người thật biết tính trước nên sẽ thắng nhiều hơn. Dùng số này để so các màn với nhau, không phải để dự đoán.

| Mã | Yêu cầu | Mức |
| --- | --- | --- |
| M-01 | Mọi màn phải qua chương trình giải trước khi đưa vào game. | Phải |
| M-02 | Màn 2 dạy nhấn giữ để xem trước, rồi mới dạy làm đổ. Cả hai lần đều chỉ tay vào xe màu B ở hàng 2, cột 6 (tính từ trên xuống, trái sang). Húc xe này làm đổ ba xe và màn vẫn thắng được. | Phải |
| M-03 | Cú đổ theo chỉ dẫn ở màn 2 không tính vào sao. | Phải |
| M-04 | Từ màn 3 không còn chỉ dẫn, để xem người chơi có tự dùng cú đổ không. | Phải |
| M-05 | Màn 1 chỉ dẫn chạm xe, ghép màu và chỗ chờ. | Phải |
| M-06 | Độ khó đi theo nhịp 5 màn: màn cuối nhịp khó nhất, màn kế tiếp dễ lại. Mức nền khó dần từ màn 4 tới màn 50. | Phải |
| M-07 | Màn do công cụ sinh phải cần đúng số lần đổ đặt trước, có cú đổ từ 2 xe trở lên, và khác mọi màn khác ở ít nhất một phần tư số ô, kể cả khi xoay hoặc lật. | Phải |
| M-08 | Mỗi màn sinh ra có sẵn màn dự bị. Màn nào nhàm thì đổi bằng một lệnh, không sửa tay. | Nên |

### Đường khó

45 màn còn lại do công cụ sinh: tạo bãi ngẫu nhiên rồi sửa từng chút tới khi đạt độ khó đặt trước. Độ khó là tỉ lệ thắng của một người chơi mô phỏng: chọn xe như “Biết nhìn màu”, và không bao giờ đi nước làm thua ngay.

| Màn | Bãi (hàng × cột) | Số xe | Số màu | Mức chuẩn (lần đổ) | Tỉ lệ thắng đặt trước |
| --- | --- | --- | --- | --- | --- |
| 4–10 | 6 × 6 | 10–12 | 3 | 1–2 | 96% xuống 62% |
| 11–24, trừ 20 | 7 × 6 | 12–14 | 4 | 1–2 | 91% xuống 57% |
| 25–49 | 7 × 7 | 14–16 | 4 | 1–3 | 77% xuống 28% |

Tỉ lệ thật của từng màn lệch không quá 3 điểm so với mức đặt trước. Chưa có số liệu của người thật; có nhật ký rồi thì chỉnh lại đường khó.

## Giao diện và điều khiển

Màn hình chơi có sáu vùng xếp từ trên xuống, để mắt đi theo đúng thứ tự suy nghĩ: khách cần màu gì, còn chỗ chờ không, xe nào ra được.

| Vùng | Nội dung |
| --- | --- |
| Thanh trên | Số màn, số khách còn lại, số lượt đổ còn lại. |
| Hàng khách | Hai khách đầu hàng đứng trước rào, màu sáng. Các khách sau đứng sau rào, tối dần, nhìn được ít nhất 6 người. |
| Chỗ chờ | 3 ô, ô trống có viền nét đứt. Khi 2 ô đã có xe, ô còn lại nhấp nháy cảnh báo. |
| Dải chỉ dẫn | Chỉ có ở màn 1 và 2: chú giữ xe và câu chỉ dẫn. Dải giữ chỗ suốt màn, để bãi xe không nhảy chỗ. |
| Bãi xe | Lưới xe, chiếm khoảng 60% chiều cao màn hình. |
| Thanh dưới | Các nút: “?”, chọn màn, rung, tiếng, chơi lại. |

| Mã | Yêu cầu | Mức |
| --- | --- | --- |
| G-01 | Mỗi thao tác chơi chỉ cần một lần chạm. Không có kéo thả. | Phải |
| G-02 | Vùng chạm của mỗi xe rộng tối thiểu 44 × 44 điểm, kể cả trên màn hình ngang 360 điểm. | Phải |
| G-03 | Phản hồi hình ảnh xuất hiện trong 100 mili giây sau khi chạm. | Phải |
| G-04 | Mỗi màu đi kèm một ký hiệu riêng trên mũ khách và trên xe, để người khó phân biệt màu vẫn chơi được. | Phải |
| G-05 | Chỉ dẫn gồm hình bàn tay và một câu ngắn của chú giữ xe, tối đa hai dòng, không chặn thao tác của người chơi. | Phải |
| G-06 | Có nút tắt tiếng và tắt rung. | Nên |
| G-07 | Nút “?” mở lại cách chơi bất cứ lúc nào. | Phải |
| G-08 | Bảng chọn màn cho chơi lại màn đã qua và hiện số sao cao nhất của từng màn. Luôn mở sẵn 3 màn chưa qua, để kẹt một màn vẫn chơi tiếp được. | Phải |

## Hình ảnh và âm thanh

Phong cách là hoạt hình chibi vui nhộn, vẽ true pixel 2D, góc nhìn chéo từ trên xuống, bối cảnh phố Việt Nam. Xe máy vốn mảnh và khó nhìn màu, nên hình vẽ ưu tiên đọc được trước, giống thật sau.

| Mã | Yêu cầu | Mức |
| --- | --- | --- |
| H-01 | Xe vẽ mập, thân xe phủ một màu chính chiếm phần lớn diện tích. Mũ khách cùng đúng màu đó. | Phải |
| H-02 | Nhận ra đầu xe trong nháy mắt nhờ đèn pha và vệt sáng chiếu về phía trước. | Phải |
| H-03 | Mỗi màn dùng tối đa 4 màu xe. | Phải |
| H-04 | Không dùng tên, logo hay đồng phục của hãng xe hoặc ứng dụng gọi xe có thật. | Phải |
| H-05 | Nhân vật và vật cản là thiết kế riêng, không vẽ lại nhân vật của game khác. | Phải |
| H-06 | Sau cú đổ, chủ xe hoặc người đứng gần có một phản ứng hài, đổi ngẫu nhiên trong ít nhất 3 kiểu. | Nên |
| H-07 | Mọi thứ trên màn hình, kể cả chữ và nút, dùng chung một cỡ pixel và một bảng màu. Lúc chạy không phóng, xoay hay làm mờ hình. | Phải |
| H-08 | Không có mảng màu phẳng lớn: nền có chất liệu và gờ sáng tối, bảng có khung gỗ, nút nổi khối, xe và khách có bóng. Đồ vật trang trí chỉ đứng ngoài bãi và không phải vật cản. | Phải |

### Danh sách tài nguyên cho bản thử

| Nhóm | Cần có |
| --- | --- |
| Xe | 1 mẫu xe × 4 màu × 4 hướng, tư thế đứng và tư thế ngã |
| Khách | 1 mẫu × 4 màu mũ, dáng đứng chờ và dáng ngồi lái xe |
| Vật cản | Xe nước mía, gốc cây, chó ngủ; mỗi thứ chiếm 1 ô |
| Nền | Mặt bãi, vỉa hè, chỗ chờ sát lề, ván gỗ của hai thanh, đồ vật quanh bãi |
| Chỉ dẫn | Chú giữ xe bán thân: chỉ tay, nói, khen; bàn tay, vòng nhấn giữ |
| Thanh, bảng, nút | Biểu tượng lượt đổ, đầu khách, dấu “?”; khung gỗ, nút bấm |
| Âm thanh | Nổ máy, chạy đi, còi, tiếng ngã nối tiếp, tiếng dựng xe, thắng, thua, tiếng nói của chú giữ xe |
| Chọn màn | Tờ vé giữ xe: đã qua, đang mở, chưa mở; ổ khóa, sao nhỏ, khung góc của màn đang chơi, mũi tên lật trang |

Tiếng ngã của từng xe cao dần theo chiều dài hàng, để hàng càng dài nghe càng đã.

## Yêu cầu kỹ thuật

Luật chơi chạy theo lượt và không có yếu tố ngẫu nhiên. Vì vậy phần luật tách hẳn khỏi phần hình ảnh, và cùng một bộ luật dùng cho cả game lẫn chương trình giải.

| Mã | Yêu cầu | Mức |
| --- | --- | --- |
| T-01 | Bộ luật là hàm thuần: nhận trạng thái và nước đi, trả về trạng thái mới. Không đụng tới hình ảnh. | Phải |
| T-02 | Màn chơi là dữ liệu JSON, thêm màn mới không phải sửa mã. | Phải |
| T-03 | Số chỗ chờ, số khách được đón và số lượt đổ nằm trong cấu hình, đổi được mà không sửa luật. | Phải |
| T-04 | Có chương trình giải: trả lời màn còn thắng được không, và cần ít nhất mấy lần đổ. | Phải |
| T-05 | Sau mỗi nước đi, game tự kiểm tra thế cờ còn thắng được không và ghi lại nước làm hỏng. Bản thử chưa báo cho người chơi. | Nên |
| T-06 | Chạy mượt 60 khung hình mỗi giây trên điện thoại Android tầm trung. | Nên |
| T-07 | Tải lần đầu dưới 5 MB, chơi được khi mất mạng sau khi đã tải. | Nên |
| T-08 | Số sao cao nhất của từng màn và màn đang chơi được lưu trên máy, riêng cho từng mã người thử. Mở lại game thì vào màn đang chơi, hoặc màn kế tiếp nếu vừa thắng. | Phải |

Trong các lượt mô phỏng, mỗi lần kiểm tra ở T-05 duyệt nhiều nhất khoảng 2.700 thế cờ thua, ở màn 50. Công cụ sinh màn loại những màn cần duyệt quá 3.100, để điện thoại không bị khựng.

### Sự kiện cần ghi

| Sự kiện | Dữ liệu kèm theo |
| --- | --- |
| Bắt đầu màn | Số màn, lần thử thứ mấy |
| Chạm xe | Vị trí xe, kết quả: ra bãi, đổ hoặc rung |
| Nhấn giữ xem trước | Vị trí xe, kết quả được báo trước: ra bãi, đổ hoặc rung |
| Đổ | Số xe trong hàng, lượt đổ còn lại, thế cờ còn thắng được không |
| Thua | Lý do, số xe còn lại, nước đi làm hỏng |
| Thắng | Thời gian, số lần đổ, số sao |
| Chơi lại | Bấm giữa chừng hay sau khi thua |
| Lùi lại | Số thứ tự của nước đi làm hỏng vừa được bỏ |
| Mở hướng dẫn | Bấm lúc đang chơi, sau khi thua hay sau khi thắng |
| Chọn màn | Số màn được chọn |

Mọi bản ghi đều kèm thời điểm, mã phiên và mã người thử. Máy chỉ giữ 4.000 bản ghi mới nhất. Mã người thử lấy từ đường dẫn, ví dụ `?player=7`.

### Dữ liệu màn chơi

Dưới đây là năm màn làm tay. Đủ 50 màn nằm trong file levels.json của mã nguồn. Mỗi ô cách nhau một dấu cách. Chữ cái là màu, ký hiệu `^ v < >` là hướng đầu xe, `.` là ô trống, `#` là vật cản. Trường `queue` là thứ tự khách, `par` là mức chuẩn.

Trường `guide` là các bước chỉ dẫn của màn, màn không có thì bỏ trống. `say` là câu cần nói: `tap`, `match`, `slots`, `hold` hoặc `topple`. `row` và `col` là xe được chỉ tay, đếm từ 0.

```json
{
  "config": { "slots": 3, "pickable": 2, "maxTopples": 3 },
  "levels": [
    { "id": 1, "par": 0, "queue": "BABAABAB",
      "guide": [{ "say": "tap", "row": 0, "col": 5 }, { "say": "match" }, { "say": "slots" }], "map": [
      ". . . . . B>",
      ". B^ A^ A^ . .",
      ". . . B^ . .",
      ". . B< . . .",
      ". . A< . . .",
      ". . A< . . ." ] },
    { "id": 2, "par": 1, "queue": "BCBAACAABB",
      "guide": [{ "say": "hold", "row": 1, "col": 5 }, { "say": "topple", "row": 1, "col": 5 }], "map": [
      ". . . . . .",
      "A< . Av Av Bv B<",
      "A< . . . . B<",
      ". . B< . . .",
      ". . C< . C^ .",
      ". . . . . ." ] },
    { "id": 3, "par": 1, "queue": "CCBABCCABABA", "map": [
      ". . . . . .",
      ". Av . . C< #",
      ". B> C^ A^ A^ .",
      ". B> B^ B^ . .",
      "A> C< . . . .",
      ". . . Cv . ." ] },
    { "id": 20, "par": 1, "queue": "ACBDABBBDACCCA", "map": [
      ". . . . . .",
      ". D^ D^ . . .",
      "# A^ A^ B^ B^ .",
      ". . . . . .",
      ". Av Av Bv . C<",
      ". . . . . C<",
      ". . . B^ C^ C^" ] },
    { "id": 50, "par": 2, "queue": "BCDCABBADDDBACAC", "map": [
      ". . . . . A< .",
      ". . . # . B< .",
      ". . . . B> A< .",
      "C> . D> . A> C^ .",
      "C> . D> . B> . .",
      ". . D^ . # . .",
      ". . B> Cv Dv Av ." ] }
  ]
}
```

## Kiếm tiền sau bản thử

Bản thử không có quảng cáo hay mua trong game. Nếu đi tiếp, nguồn thu chính là quảng cáo người chơi tự chọn xem để đổi lấy trợ giúp.

| Trợ giúp | Tác dụng | Khi nào mời |
| --- | --- | --- |
| Quay về nước còn thắng được | Trả thế cờ về trước nước làm hỏng | Sau khi thua |
| Thêm 1 lượt đổ | Từ 3 lên 4 lượt trong màn đó | Khi hết lượt đổ hoặc kẹt cứng |
| Thêm 1 chỗ chờ | Từ 3 lên 4 chỗ trong màn đó | Khi đã có 2 xe chờ |

| Mã | Yêu cầu | Mức |
| --- | --- | --- |
| Q-01 | Mọi màn đều qua được mà không cần trợ giúp. | Phải |
| Q-02 | Trước khi mời xem quảng cáo, game kiểm tra trợ giúp đó có thật sự cứu được màn không. Không cứu được thì không mời. | Phải |
| Q-03 | Không chèn quảng cáo sau mỗi màn. | Phải |
| Q-04 | Người đã mua gói tắt quảng cáo nhận trợ giúp mà không phải xem quảng cáo, theo giới hạn mỗi ngày. | Nên |

## Kế hoạch thử và quyết định đi tiếp

Làm luật chơi bằng hình khối đơn giản trước, chỉ vẽ đẹp khi cú đổ đã vui.

1. **Bản khối:** đủ luật, 5 màn, xe là ô màu có mũi tên. Xong khi cả 5 màn chơi được trên điện thoại.
2. **Bản có cảm giác:** thêm hoạt ảnh đổ, âm thanh, rung và một mẫu xe thật. Xong khi người trong nhóm tự muốn bấm đổ lại.
3. **Thử với 10 người:** mỗi người chơi một mình, không giải thích luật. Ghi màn hình và ghi phản ứng.
4. **Quyết định:** so kết quả với các ngưỡng ở phần Mục tiêu.

| Kết quả thử | Quyết định |
| --- | --- |
| Cú đổ gây cười và được dùng có chủ đích | Đi tiếp: thêm màn, thêm phần chơi lâu dài |
| Gây cười nhưng ít ai cố tình dùng | Sửa màn 3, đổi màn 4 sang màn dự bị, thử nhấn giữ để xem trước, rồi thử lại một vòng |
| Người chơi coi cú đổ là lỗi hoặc xui | Đổi luật đổ hoặc dừng ý tưởng |

### Chưa làm trong bản thử

- Quảng cáo, mua trong game, sự kiện, bảng xếp hạng
- Xe chở hàng cồng kềnh chiếm 2 ô, xe khóa cổ, xe giấu màu
- Đăng nhập và lưu tiến trình trên máy chủ

## Rủi ro và câu hỏi còn mở

Rủi ro lớn nhất là người chơi không đoán được hàng xe sẽ dịch đi đâu, nên thấy cú đổ là may rủi.

| Rủi ro | Cách giảm |
| --- | --- |
| Khó đoán kết quả cú đổ | Nhấn giữ để xem trước (Đ-07), luôn dịch đúng 1 ô |
| Đi sai sớm, tới cuối mới biết | Màn ngắn, chơi lại ngay, quay về nước còn thắng được (K-06) |
| Xe máy nhỏ, khó phân biệt màu và hướng | Xe vẽ mập, ký hiệu theo màu, vệt đèn pha (G-04, H-01, H-02) |
| Trò đổ xe nhàm sau vài chục màn | Đổi phản ứng hài, thêm loại xe mới theo từng chặng |
| Game khác sao chép cú đổ | Ra bản thử sớm, đầu tư vào chất lượng màn chơi |

### Câu hỏi cần chốt

- [ ] Game nhắm người chơi Việt Nam trước hay ra quốc tế ngay? Câu trả lời quyết định tên game và mức độ địa phương của hình ảnh.
- [x] Hình ảnh là 2D pixel, 2D vẽ mượt hay 3D?

    True pixel 2D, theo H-07.
- [x] Ai vẽ và ai làm âm thanh, hay dùng tài nguyên mua sẵn?

    Tự làm. Hình do công cụ tạo ảnh vẽ, rồi chương trình đưa về đúng lưới pixel. Âm thanh 8-bit do chương trình tạo.
- [ ] Bản thử làm trên trình duyệt hay làm thẳng bằng công cụ game như Unity?
- [ ] Tên “Đổ Cả Dàn” đã có ai dùng trên các kho ứng dụng chưa?

## Lịch sử thay đổi

| Ngày | Mục | Thay đổi và lý do |
| --- | --- | --- |
| 24/12/2026 | Màn 2 | Bắt buộc đổ 1 lần, trước là 0. Một xe màu C dời từ hàng 6, cột 3 sang hàng 5, cột 5 và quay đầu lên. Chơi thử thấy bỏ qua bàn tay vẫn được 3 sao, nên không học được vì sao cần đổ. |
| 24/12/2026 | Đ-06 | Thêm nháy đỏ thứ đang chặn, để người chơi biết vì sao xe không đi được. |
| 24/12/2026 | Sự kiện cần ghi | Thêm sự kiện nhấn giữ xem trước, mã phiên và mã người thử, để tách kết quả của từng người. |
| 24/12/2026 | Hình ảnh, H-07 | Chốt true pixel 2D và thêm H-07, để xe, người, chữ và nút trông cùng một bộ. |
| 24/12/2026 | Hàng khách | Hai khách đầu hàng đứng trước rào, thay cho vẽ to hơn. Theo H-07 thì không phóng hình. |
| 24/12/2026 | Khách | Khách ngồi lái xe thay cho ngồi sau, vì trên xe không có tài xế. |
| 24/12/2026 | Sự kiện cần ghi | Thêm sự kiện lùi lại, vì bản thử đã có nút quay về nước còn thắng được (K-06). |
| 24/12/2026 | Các vùng màn hình | Thêm thanh trên và dải chỉ dẫn, thanh dưới chỉ còn các nút. Trước đó khó thấy ngay mình ở màn mấy, còn mấy khách, còn mấy lượt đổ. |
| 24/12/2026 | G-05, M-02, M-05 | Chú giữ xe nói một câu ngắn kèm bàn tay, thay cho chỉ có bàn tay. Bàn tay khó dạy nhấn giữ và không nói được vì sao thua. |
| 24/12/2026 | G-07, sự kiện cần ghi | Thêm nút “?” để ai quên luật thì xem lại, và sự kiện mở hướng dẫn để buổi thử biết ai đã xem lại. |
| 24/12/2026 | H-08, tài nguyên | Thêm chất liệu, khối và bóng cho nền, bảng, nút, xe và khách, vì nhiều chỗ trông phẳng. |
| 24/12/2026 | Mục tiêu hiểu luật | Ghi rõ là không có người giải thích, còn chỉ dẫn trong game thì được. Ngưỡng giữ nguyên. |
| 24/12/2026 | Dữ liệu năm màn | Thêm trường guide, để đổi chỉ dẫn mà không phải sửa mã (T-02). |
| 24/12/2026 | 50 màn chơi, M-06 tới M-08 | Từ 5 lên 50 màn, 45 màn do công cụ sinh theo đường khó đặt trước. Năm màn chơi vài phút là hết, còn vẽ tay thì lâu và khó biết màn nào khó hơn. |
| 24/12/2026 | Màn 4 và 5 | Màn 4 cũ thành màn 20, màn 5 cũ thành màn 50. Hai màn này quá khó để đứng ở đầu game. Màn 4 mới dễ hơn, vẫn phải làm đổ mới qua, nên mục tiêu về cú đổ ở màn 3 và 4 giữ nguyên. |
| 24/12/2026 | G-08, thanh dưới, tài nguyên, sự kiện cần ghi | Thêm bảng chọn màn và sự kiện chọn màn, vì có nhiều màn thì người chơi cần quay lại màn cũ. |
| 24/12/2026 | T-08, sự kiện cần ghi | Thêm lưu tiến độ trên máy. Nhật ký chỉ giữ 4.000 bản ghi, vì nhật ký đầy bộ nhớ thì tiến độ cũng không lưu được. |
| 24/12/2026 | Mục tiêu muốn chơi tiếp | Đo bằng số người tự chơi tiếp sau màn 5, thay cho tự hỏi màn 6, vì giờ đã có màn 6. |
