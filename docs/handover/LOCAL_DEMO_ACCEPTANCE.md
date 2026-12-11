# LOCAL_DEMO_ACCEPTANCE — PARTIAL

Trạng thái bàn giao: WAITING_FOR_MANUAL_WEB_ACCEPTANCE. Chủ dự án sẽ nghiệm thu trực tiếp Web 3D và Node-RED bằng trình duyệt của mình.

## Nghiệm thu bản sửa Controller

- Tái hiện HTTP 409 bằng cách gửi tiếp lệnh ngay sau khi đổi chế độ. Heartbeat còn kết nối, nhưng status và telemetry MQTT có lúc báo hai chế độ khác nhau. Trong các mẫu UI Automation, trạng thái công tắc cũng đi trước Serial một nhịp đo.
- Còn một lỗi độc lập kéo dài hơn. UI Automation trả tọa độ checkbox rain1 ở (1236, 546) và mode1 ở (854, 523), trong khi ảnh Wokwi vẫn hiển thị hai công tắc đúng hàng. Bộ dò cũ bác bỏ cả hai vì yêu cầu thẳng cột. Ancestor của các checkbox có AutomationId rain1 và mode1. Bộ dò mới nhận diện theo các ID này, từ chối thiếu/trùng ID, kiểm tra đúng công tắc và mẫu Serial mới trước khi ghi. Heartbeat giữ kết quả dò thành công tối đa 3 giây khi UIA vẽ lại.
- Gateway nhận vào hàng đợi khi status và telemetry đều còn mới, thiết bị đã xác thực và Controller sẵn sàng. Gateway chỉ giao việc khi chế độ MQTT hội tụ. Lệnh mất dữ liệu mới hoặc quá hạn vẫn bị chặn. APPLIED vẫn cần phản hồi vật lý đúng từ Serial.
- Sau khi nạp bản sửa vào chính stack Local, chạy 16 lượt liên tiếp gồm bật/tắt mưa và MANUAL/AUTO, xen kẽ xác thực Web session và Android Basic. Cả 16 nhận APPLIED. Không có HTTP 409 trong phép thử, kể cả khi gửi lệnh tiếp theo trong lúc Gateway chờ MQTT hội tụ. Điều chỉnh biến trở về 0% cũng nhận APPLIED.
- Node-RED trả đủ bốn flow. API Web và Mobile trả số liệu giống hệt nhau cho từng nguồn trong cùng khoảng 11:40–12:19 giờ Việt Nam. DEMO có 65 mẫu, LIVE có 906 mẫu, mỗi nguồn 8 bucket.
- Browser Use không mở được hai origin Local. Theo quyết định của chủ dự án, việc kiểm tra camera, 3D, điều khiển DEMO/LIVE, đối chiếu Web/Mobile và Editor Node-RED chuyển sang nghiệm thu thủ công.
- Telegram Local là NOT_TESTED vì thiếu cấu hình người nhận cá nhân riêng trong runtime Local. Hủy việc gửi nhóm theo yêu cầu. Hạng mục Telegram không chặn bàn giao và cấu hình AWS giữ nguyên.

## Bằng chứng nghiệm thu Local

| Ca | Kết quả |
|---|---|
| Dịch vụ Local | Gateway, Aedes, Web và Node-RED nghe loopback. Bốn flow Authentication, Collect, Control, Keep_alive đang hoạt động. VS Code/Wokwi vẫn bind RFC2217 TCP 4000 ở địa chỉ ::. Windows Firewall đã áp dụng rule inbound chặn đúng TCP 4000 ngoài loopback cho IPv4 và IPv6. Đã thử kết nối qua 127.0.0.1 và ::1, xác minh phiên Serial Controller qua 127.0.0.1 và trạng thái LIVE sau áp dụng. Phạm vi chặn được xác minh bằng policy đang thực thi trên máy, chưa đo từ một máy khác. |
| DEMO qua API thật | Khởi đầu 0%, Hysteresis 70/40, mưa 100%. Quan sát 53,2% OFF, 73,2% ON, đỉnh 95,2%, tắt mưa rồi 59% vẫn ON và 40% OFF. Tốc độ 4×, Pause, Resume, Reset và Start lại đã chạy qua API. |
| Đồng bộ DEMO | Web session và Mobile Basic cùng trả 55% và 80%. Anonymous nhận 401, Viewer nhận 403 khi điều khiển. Trạng thái DEMO và LIVE tách biệt trong phép thử. |
| Dữ liệu DEMO | API SQLite trả KPI, bucket và phản hồi nhật ký sự kiện đúng nguồn. Đã thấy 8 KPI và 2 biểu đồ trên Android. Giao diện Web còn chờ xác minh. |
| Wokwi | Firmware QA build thành công. Simulator chạy từ checkout có sẵn. Gateway xác nhận Auth PASS/ONLINE ở 0%, khô, AUTO và bơm OFF. |
| LIVE Hysteresis 70/40 | Bật mưa qua Mobile Basic API nhận APPLIED. ESP32 báo 49,45% OFF, 72,23% ON và 88,77% ON. Sau khi tắt mưa tại Wokwi, phép thử xả ghi 60,51% ON và 39,98% OFF. |
| LIVE Auto Drain | ACK chiến lược APPLIED, xả tới 0% và bơm OFF. |
| LIVE Manual | Gạt MANUAL trong Wokwi, đặt 79,95% từ Web API khi bơm OFF. Mobile API nhận ACK APPLIED cho PUMP_ON và PUMP_OFF, xác nhận 49,16% đang xả và 47,11% sau khi tắt. |
| LIVE ngưỡng 65/35 | ACK APPLIED, bơm ON ở 66,96% và OFF ở 34,70%. ESP32 nhận lại 70/40 và báo nước 0%, không mưa, bơm OFF ở AUTO. |
| Mất telemetry và phục hồi | Pause Wokwi làm Gateway báo offline và ẩn telemetry cũ. Resume khôi phục ONLINE và telemetry mới ở trạng thái an toàn. |
| SQLite LIVE | API trả 514 mẫu, 8 bucket và 27 mục sự kiện khi kiểm tra. |
| Android Pixel_4_2 | Đăng nhập và chuyển DEMO/LIVE trên app. Đã bật/tắt mưa, chuyển AUTO ↔ MANUAL, đặt mực nước 79,95%, bật/tắt bơm Manual và thấy xác nhận ESP32 trên màn hình. |
| Android LIVE Hysteresis và Auto Drain | Khi bật mưa, bơm OFF ở 45,25%, ON ở 76,04%. Khi đã tắt mưa, bơm vẫn ON ở 61,88% và OFF ở 39,39%. Đổi Auto Drain từ app, bơm chạy rồi dừng ở 0%. |
| Android ngưỡng và lịch sử | Đã lưu 65/35 và khôi phục 70/40 từ app. MQTT xác nhận cả hai. Màn hình Lịch sử LIVE hiển thị 8 KPI, biểu đồ diễn biến mực nước, biểu đồ thời gian chạy bơm và nhật ký sự kiện. |
| Telegram | Chưa gửi thông báo thật vì không có cấu hình Telegram Local riêng trong runtime nghiệm thu. |

Còn chờ chạy toàn bộ kịch bản bảo vệ qua giao diện Web, đối chiếu trực quan Web/Mobile và mở Editor Node-RED qua trình duyệt. Ảnh Android thật nằm trong thư mục evidence của ZIP. SQLite quick_check trả ok. Trạng thái LIVE cuối đã xác nhận ONLINE, 0%, khô, AUTO Hysteresis 70/40, bơm OFF và Controller Automatic. Các ca LIVE cũ có thao tác trực tiếp trên Wokwi được giữ làm bằng chứng riêng của checkpoint trước, không thay cho phép thử điều khiển từ xa của bản sửa.

Sau sửa, chạy lại Node-RED/Gateway 46 test và Python 10 test. Cộng các bộ không đổi ở checkpoint trước gồm Web 86, Flutter 5 và C++ 1, tổng cộng có 148 test đạt. Firmware có thêm 21 kiểm tra cấu hình tĩnh và build PlatformIO từ checkpoint. Source Web, APK và firmware không đổi trong lượt sửa Gateway/Controller. Việc chạy dùng checkout và runtime Local có sẵn trên cùng laptop. CLOUD_TEAM_HANDOVER tiếp tục tạm dừng. Rủi ro DEVICE_PASSWD trong lịch sử Git vẫn mở. [Runbook](DEMO_LOCAL_RUNBOOK.md)
