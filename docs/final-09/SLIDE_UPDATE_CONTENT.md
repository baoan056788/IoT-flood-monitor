# Nội dung cập nhật slide bảo vệ

## Slide 4 · Mục tiêu và phạm vi

- Giám sát ngập tầng hầm và trạng thái bơm. Hỗ trợ Hysteresis, Auto Drain và Manual.
- Web 3D hiển thị dữ liệu LIVE và kịch bản DEMO.
- Telegram cảnh báo E01–E05 theo chuyển trạng thái. Người dùng bật riêng tin mô phỏng.

## Slide 5 · Kiến trúc IoT bốn tầng

- Cảm nhận – ESP32 đọc mực nước, mưa, chế độ và điều khiển LED/bơm.
- Truyền thông – ESP32 kết nối Wi-Fi và trao đổi MQTT.
- Xử lý – Node-RED thực hiện Authentication, Collect, Control/ACK và Keep_alive, đồng thời phát hiện sự kiện.
- Ứng dụng – Web 3D và Telegram Chat.

## Slide 13 · Giao diện Web

- DEMO điều khiển mô phỏng mưa, bơm và xem biểu đồ. LIVE hiển thị telemetry mới từ Node-RED.
- Card **Thông báo Telegram** hiển thị trạng thái, công tắc cảnh báo chung, công tắc DEMO và nút gửi thử.

## Slide 15 · Hệ thống cảnh báo Telegram

~~~mermaid
flowchart LR
  L["LIVE · Collect đã xác thực"] --> N["Node-RED · Detector và chống trùng"]
  D["DEMO · Simulation"] -->|HTTP local| N
  N --> T["Telegram Bot API · HTTPS"]
  T --> C["Telegram Chat"]
~~~

- E01 ngập, E02 bơm bật, E03 bơm tắt, E04 hết nước và E05 phục hồi an toàn.
- Tin gắn nhãn nguồn và thời gian UTC+7. Báo thành công sau xác nhận API.

## Slide 16 · Đánh giá và hướng phát triển

- Kiểm thử mock đã xác nhận năm mã, chống trùng, cách ly DEMO/LIVE và xử lý lỗi API. Các chức năng điều khiển vẫn chạy khi kênh Telegram lỗi.
- Telegram API và Telegram Desktop đã xác nhận 10 tin thật. Người dùng đã xác nhận trên điện thoại.

## Cách ghi kết quả nghiệm thu

Chỉ ghi nhận gửi API, nhận trên Telegram Desktop hoặc nhận trên điện thoại khi có bằng chứng riêng cho từng bước. Phiên 06/12 xác minh Wokwi → broker QA → Web LIVE và Telegram Desktop nhận thật. Người dùng xác nhận đã thấy tin thử, DEMO và LIVE trên điện thoại. Nghiệm thu FINAL 09 đạt 11/11 tiêu chí.
