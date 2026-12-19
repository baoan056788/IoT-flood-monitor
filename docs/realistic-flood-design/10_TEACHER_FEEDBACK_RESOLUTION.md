# 10 · Trả lời giảng viên

> Mốc 100% là lúc hố thu vừa đầy. Từ đó mỗi xăng-ti-mét tăng thêm tương ứng khoảng 818 lít trên sàn hầm giả định. Vì vậy nhóm hiển thị riêng độ đầy hố và độ sâu ngập sàn.

## Đối chiếu nhận xét

| Ý kiến | Thay đổi có thể chỉ trực tiếp | Minh chứng và phần còn thiếu |
|---|---|---|
| “Lựa chọn cảm biến đo mực nước chưa phù hợp” | So năm công nghệ, chọn đầu đo siêu âm góc hẹp, hai phao và tiếp điểm sàn F03-16PS. Thay ADC bằng UART trong firmware | [So sánh](02_SENSOR_SELECTION.md), [mã đo](../../include/measurement.h). Đợi thử tia, điện áp và phao thật |
| “Giải thích cách đo tỷ lệ nước trong tầng hầm” | Tách độ đầy hố, cao độ, ngập sàn và tỷ lệ chiều cao | [Bảng tính](05_PHYSICAL_WATER_MODEL.md), ảnh 61 cm (lưu nội bộ) |
| “Thế nào là đầy hầm” | 60 cm đầy hố, 90 cm nguy hiểm, 346 cm mới tới trần theo hình học | [Mặt cắt](01_REAL_WORLD_PROBLEM.md). Đầu đo chỉ xác định được đến 125 cm từ đáy |
| “Đo như thế nào” | Đo khe khí, kiểm tra checksum, quy đổi và đối chiếu thước | [Quy trình](04_MEASUREMENT_AND_CALIBRATION.md), bản ghi UART ESP32 (lưu nội bộ) |
| “Lựa chọn và lắp đặt thiết bị ra sao” | Vị trí đầu đo, vùng tia, GPIO, bảo vệ thấp, cao và đường thoát | [BOM](03_INSTALLATION_AND_WIRING.md), [bơm](06_PUMP_CONTROL_AND_SAFETY.md). Chờ chốt điểm làm việc |
| “Đặt mình vào một trường hợp thực tế” | Hầm nhà ở có dốc hở, giỏ rác, hố thu, quá tải khi mưa lớn | [Kịch bản](09_DEMO_SCRIPT.md). Địa điểm và cường độ mưa là giả định |

## Hai mươi câu hỏi

1. **Tại sao chọn lại?** Nhóm cần đo centimet, kiểm soát nước dư và phát hiện tràn từ một mốc lắp có thể kiểm tra được.
2. **Vấn đề cũ?** Biến trở chỉ cho điện áp tùy chỉnh. Chưa xác lập quan hệ điện áp, mặt nước, hình học và sai số tại công trình.
3. **Model mới?** DFRobot SEN0627, kèm hai phao tiếp điểm riêng.
4. **Nguyên lý?** Đầu phát siêu âm, đo thời gian phản xạ và trả khe khí theo cm.
5. **Vì sao phù hợp?** Khe 60–150 cm nằm trong dải 25–800 cm. Chùm 15° có thể lọt hố, đầu IP67 không cần chạm nước. Cần thử ngưng tụ, rác và bọt.
6. **Đặt ở đâu?** Cao hơn sàn 90 cm, trục thẳng đứng ở vùng vắng bơm và ống, cách đáy 150 cm.
7. **ESP32 đọc thế nào?** GPIO17 kích cạnh xuống, RX2 GPIO16 nhận 4 byte 9600 8N1. Kiểm tra đầu FF, tổng kiểm tra và tuổi khung.
8. **Biết 10 hoặc 50 cm thế nào?** Khoảng cách 140 cm cho h = 10 cm. Khoảng cách 100 cm cho h = 50 cm.
9. **70% là bao nhiêu?** 42/60 = 70%, tương đương 604,8 L trong hố.
10. **100% đầy gì?** Hố chứa đủ 864 L. Muốn đầy tới trần theo hình học cần 234.840,6 L với giả định hầm rỗng kín.
11. **Khi nào ngập?** Khi h vượt 60 cm. Tại h = 61 cm, sàn ngập danh định 1 cm. Muốn xác nhận ngoài thực địa cần xét sai số ±2 cm.
12. **Nguy hiểm?** Nhóm đặt cảnh báo minh họa từ 30 cm trên sàn. Có thể có nguy cơ ngay từ lúc nước chạm thiết bị điện thấp hơn.
13. **Thể tích?** Mỗi cm trong hố thêm 14,4 L. Trên miệng hố lấy 864 cộng 818,1 lần độ sâu ngập theo cm.
14. **Vì sao bật ở 42 cm?** Chừa 18 cm hay 259,2 L trước tràn, đồng thời đủ dải đến mức tắt để hạn chế đóng cắt.
15. **Sao không về 0?** Phải duy trì nước quanh cửa hút và dự phòng độ trễ, sai số. Drain dừng danh định ở 12 cm, phao thấp ở 8 cm.
16. **Mưa quá lớn?** Với 4 L/s vào và 1,5 L/s ra, hầm vẫn tích 2,5 L/s. Báo động, hạn chế người xuống hầm, xử lý dòng vào và cân nhắc bơm dự phòng.
17. **Cảm biến hỏng?** AUTO chỉ cho phép chạy dự phòng khi hai phao cùng xác nhận đủ nước và mức cao. Tình trạng mâu thuẫn khóa bơm và cần can thiệp.
18. **Mất Internet?** AUTO vẫn xử lý tại ESP32 nếu còn điện. Không trông chờ lệnh từ xa. Mất điện là một sự cố khác.
19. **Wokwi khác gì?** Chip tạo khung và phao lý tưởng. Không kiểm chứng sóng âm, rung, bùn, dòng động cơ hoặc lưu lượng thật. Đã ghi UART trong Wokwi và đối chiếu telemetry thật qua broker Local.
20. **Cần mua gì?** Đầu đo, gá, phao, ESP32, tủ và nguồn, thiết bị công suất và chống sự cố, bơm đúng cột áp, van, lọc và ống. Chốt sau khảo sát và thử theo [BOM](03_INSTALLATION_AND_WIRING.md).

## Nội dung thay thế cho 12 slide

| Slide | Nội dung trên màn hình | Minh họa hoặc thao tác |
|---|---|---|
| 1 · Bài toán | Hầm 10,10 × 8,10 m, mưa từ dốc, bảo vệ trước khi tràn | Mặt bằng và hướng chảy |
| 2 · IoT bốn tầng | ESP32 tự quyết định, Aedes vận chuyển, Node-RED/Gateway xử lý, Web/Flutter giám sát | Sơ đồ chương 07 |
| 3 · Thiết bị | SEN0627, hai phao, bơm tham chiếu KP 250-M, relay | Tách lệnh relay khỏi xác nhận bơm |
| 4 · Chọn cảm biến | Góc 15°, bán kính đáy 19,75 cm, khả năng đo tới ngập 65 cm | Nêu giới hạn ±2 cm và bọt |
| 5 · Wokwi | Môi trường → chip → UART → ESP32 → MQTT | Mạch chạy (lưu nội bộ) và phản hồi (lưu nội bộ) |
| 6 · Phép đo | H = 150, d = 108, h = 42 cm | Giải thích FF 00 6C 6B |
| 7 · Nước | Hố 100% có thể đi với ngập 0, 1 hoặc 30 cm | So ba ảnh ở chương 08 |
| 8 · Hysteresis | 42 bật, 24 tắt, giữ trong dải | Minh họa 259,2 L mỗi chu kỳ xả khi không có nước vào |
| 9 · Drain | 18 bật, 12 dừng, phao thấp 8 cm | Minh họa 172,8 L còn lại |
| 10 · Web 3D | Mặt nước theo z, mưa vượt công suất | Chạy Guided và X-ray Pipe |
| 11 · Kết quả | 17 điểm trên host, soak 20 phút, API hai chiều, kiểm thử tự động | Phân biệt LIVE Web, Dart API và Android còn chờ |
| 12 · Tiếp theo | Thử thước, đầu báo sàn, phản hồi lưu lượng, bơm dự phòng | Chỉ xét triển khai khi đủ nghiệm thu |

Đây là nội dung thay thế để duyệt. Tệp Word và PowerPoint chính thức được giữ nguyên.
