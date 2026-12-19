# Danh mục thay đổi so với e0e14ef


- Thiết bị dùng UART, hai phao, tiếp điểm sàn, kiểm tra khung, khóa chạy khô và ACK theo quyết định tại ESP32.
- Controller dùng khe khí và xác nhận qua Serial. Web dùng cân bằng lít, mốc đo và camera theo kích thước thiết bị.
- Gateway và Node-RED kiểm tra dữ liệu v2, bảo toàn v1, tách lịch sử, sự kiện và quyền điều khiển.
- Flutter thay thẻ trạng thái và điều khiển mức. Lockfile và cấu hình phân tích thay đổi khi dùng SDK Flutter cục bộ.
- Đã chạy Wokwi UART, thử mất MQTT, thu thập LIVE và so seq với Dart. Có test host, Web, dịch vụ, Python, Flutter, công cụ soak và kiểm thử API Dart trên runtime riêng. Lượt tập trung bổ sung đối chiếu thang đo, nhãn Web, các ca biên và soak trên mạch kéo xuống GPIO26.
