# LOCAL_DEMO_ACCEPTANCE — PARTIAL

| Ca | Kết quả |
|---|---|
| Dịch vụ Local | Gateway, Aedes, Web và Node-RED nghe loopback. Bốn flow Authentication, Collect, Control, Keep_alive đang hoạt động. |
| DEMO qua API thật | Khởi đầu 0%, Hysteresis 70/40, mưa 100%. Quan sát 53,2% OFF, 73,2% ON, đỉnh 95,2%, tắt mưa rồi 59% vẫn ON và 40% OFF. Tốc độ 4×, Pause, Resume, Reset và Start lại đã chạy qua API. |
| Đồng bộ DEMO | Web session và Mobile Basic cùng trả 55% và 80%. Anonymous nhận 401, Viewer nhận 403 khi điều khiển. Trạng thái DEMO và LIVE tách biệt trong phép thử. |
| Dữ liệu DEMO | API SQLite trả KPI, bucket và phản hồi nhật ký sự kiện đúng nguồn. Hiển thị tất cả KPI và biểu đồ trên hai UI chưa xác minh. |
| Wokwi | Firmware QA build thành công. Simulator chạy từ checkout có sẵn. Gateway xác nhận Auth PASS/ONLINE ở 0%, khô, AUTO và bơm OFF. |
| LIVE Hysteresis 70/40 | Bật mưa qua Mobile Basic API nhận APPLIED. ESP32 báo 49,45% OFF, 72,23% ON và 88,77% ON. Sau khi tắt mưa tại Wokwi, phép thử xả ghi 60,51% ON và 39,98% OFF. |
| LIVE Auto Drain | ACK chiến lược APPLIED, xả tới 0% và bơm OFF. |
| LIVE Manual | Gạt MANUAL trong Wokwi, đặt 79,95% từ Web API khi bơm OFF. Mobile API nhận ACK APPLIED cho PUMP_ON và PUMP_OFF, xác nhận 49,16% đang xả và 47,11% sau khi tắt. |
| LIVE ngưỡng 65/35 | ACK APPLIED, bơm ON ở 66,96% và OFF ở 34,70%. ESP32 nhận lại 70/40 và báo nước 0%, không mưa, bơm OFF ở AUTO. |
| Mất telemetry và phục hồi | Pause Wokwi làm Gateway báo offline và ẩn telemetry cũ. Resume khôi phục ONLINE và telemetry mới ở trạng thái an toàn. |
| SQLite LIVE | API trả 514 mẫu, 8 bucket và 27 mục sự kiện khi kiểm tra. |
| Android | APK debug Local đã build, cài và mở trên AVD Pixel_4_2 có sẵn. Các phép thử đồng bộ qua Mobile Basic API, chưa coi là nghiệm thu toàn bộ giao diện Android. |
| Telegram | Chưa gửi thông báo thật vì không có cấu hình Telegram Local riêng trong runtime nghiệm thu. |

Còn chờ nghiệm thu thao tác Wokwi từ giao diện Mobile, camera/3D và hiển thị đầy đủ KPI/biểu đồ trên Web/Mobile, cùng gửi Telegram bằng bot Local sẵn có. Khi Gateway trả CONTROLLER_UNAVAILABLE cho lệnh đổi công tắc, dùng công tắc Wokwi rồi xác nhận lại ở Serial. Ca nghiệm thu đã dùng cách này để tắt mưa và chuyển MANUAL/AUTO.

144 automated tests đạt gồm Web 86, Node-RED/Gateway 45, Python 7, Flutter 5 và 1 bộ test C++ bơm. Firmware có thêm 21 kiểm tra cấu hình tĩnh và build PlatformIO. Đã fast-forward bản clone độc lập có sẵn từ GitHub, xác minh SHA rồi build lại Web Local và chạy test Python. Việc chạy đầy đủ dùng checkout và runtime Local có sẵn trên cùng laptop. AWS production được giữ nguyên. CLOUD_TEAM_HANDOVER tiếp tục tạm dừng. Rủi ro DEVICE_PASSWD trong lịch sử Git vẫn mở. [Runbook](DEMO_LOCAL_RUNBOOK.md)
