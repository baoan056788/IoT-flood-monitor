# LOCAL_DEMO_ACCEPTANCE — PARTIAL

| Ca | Kết quả |
|---|---|
| Dịch vụ Local | Gateway, Aedes, Web và Node-RED nghe loopback. Bốn flow Authentication, Collect, Control, Keep_alive đang hoạt động. |
| DEMO qua API thật | Khởi đầu 0%, Hysteresis 70/40, mưa 100%. Quan sát 53,2% OFF, 73,2% ON, đỉnh 95,2%, tắt mưa rồi 59% vẫn ON và 40% OFF. Tốc độ 4×, Pause, Resume, Reset và Start lại đã chạy qua API. |
| Đồng bộ DEMO | Web session và Mobile Basic cùng trả 55% và 80%. Anonymous nhận 401, Viewer nhận 403 khi điều khiển. Trạng thái DEMO và LIVE tách biệt trong phép thử. |
| Dữ liệu DEMO | API SQLite trả KPI, bucket và phản hồi nhật ký sự kiện đúng nguồn. Hiển thị tất cả KPI và biểu đồ trên hai UI chưa xác minh. |
| Wokwi | Firmware QA build thành công. Simulator chạy từ checkout có sẵn. Gateway xác nhận Auth PASS/ONLINE ở 0%, khô, AUTO và bơm OFF. |
| Android | APK debug Local đã build, cài và mở trên AVD Pixel_4_2 có sẵn. Các phép thử đồng bộ qua Mobile Basic API, chưa coi là nghiệm thu toàn bộ giao diện Android. |
| Telegram | Chưa gửi thông báo thật vì không có cấu hình Telegram Local riêng trong runtime nghiệm thu. |

143 automated tests đạt gồm Web 86, Node-RED/Gateway 45, Python 7 và Flutter 5. Firmware có thêm 21 kiểm tra cấu hình tĩnh cùng build PlatformIO. Web build thành công. AWS production được giữ nguyên. CLOUD_TEAM_HANDOVER tiếp tục tạm dừng. Rủi ro DEVICE_PASSWD trong lịch sử Git vẫn mở. [Runbook](DEMO_LOCAL_RUNBOOK.md)
