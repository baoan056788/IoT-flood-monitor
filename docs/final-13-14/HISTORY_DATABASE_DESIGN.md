# Lưu trữ lịch sử LIVE

Node-RED ghi SQLite từ Collect đã xác thực và nguồn sự kiện nội bộ. Gateway mở kết nối chỉ đọc, phục vụ cả Web và Mobile qua HTTPS. Trình duyệt và điện thoại có thể đóng trong khi backend tiếp tục thu thập.

- `telemetry` giữ mã thiết bị, UTC epoch ms lúc Node-RED nhận mẫu, định danh phiên nội bộ (khác MQTT session key), sequence, phần trăm mực nước, mưa, bơm, mode, strategy, ngưỡng và uptime/RSSI. Firmware hiện gửi phần trăm, không gửi ADC hoặc Water Status trên Collect.
- `events` ghi các sự kiện E01–E05 từ cùng bộ phát hiện Telegram, chuyển trạng thái mưa/chế độ/chiến lược/ngưỡng, kết quả lệnh và ACK, mất/khôi phục kết nối, xác nhận Telegram Bot API. ACK APPLIED được lấy sau khi ESP32 xác thực và Node-RED đối chiếu yêu cầu.
- `connections` ghi các trạng thái kết nối thực quan sát qua nhịp status. `LIVE` là nguồn duy nhất được lưu. Thiết bị thử với nhãn FIXTURE, EMULATED hoặc SIMULATED bị loại tại Node-RED.
- SQLite chạy WAL. Ghi mẫu và sự kiện cạnh trong một transaction; định danh duy nhất theo device, source, session và sequence. Chỉ mục theo device/source/time và chỉ mục sự kiện theo code. Reconnect không làm trùng một sequence trong cùng phiên; sequence được phép lặp ở phiên sau.
- Ở chu kỳ khoảng 2 giây, dự tính ~43.200 mẫu/ngày và ~3,89 triệu mẫu trong 90 ngày. Với khoảng 150–250 byte/mẫu kể cả chỉ mục, dành khoảng 0,6–1,0 GB cho telemetry và dự phòng thêm cho connections, WAL và bản sao. Đo kích thước thật trước khi lập lịch.
- Retention đề xuất 90 ngày, cấu hình từ lệnh bảo trì. Chỉ xóa qua tùy chọn rõ ràng sau khi tạo và kiểm tra bản sao SQLite nhất quán. Đợt triển khai hiện tại chưa xóa dữ liệu và chưa đặt lịch tự xóa.
