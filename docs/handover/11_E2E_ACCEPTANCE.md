# Nghiệm thu LIVE trên production

| Ca | Trạng thái hiện tại | Bằng chứng hoặc ca còn cần chạy |
|---|---|---|
| A. Connectivity | PARTIAL | Web HTTPS trả 200, Nginx/Gateway/Node-RED active, SSH chủ dự án và relay/controller cục bộ chạy thử. Chưa mở ESP32 LIVE. |
| B. Hysteresis 70/40 | NOT_TESTED | Ở 0% tắt mưa, bật mưa từ bơm OFF, kiểm tra ON ở 70%, giữ ON trong dải và OFF ở 40%. |
| C. Auto Drain | NOT_TESTED | Quan sát ADC còn dương và bơm ON, sau đó ADC về 0 và bơm OFF. |
| D. Manual | NOT_TESTED | Đặt khoảng 80%, gửi PUMP_ON/PUMP_OFF và truy vết ACK thật, LED và telemetry. |
| E. Ngưỡng | NOT_TESTED | Đổi 65/35, ghi ACK và firmware áp dụng, trả về 70/40. |
| F. Web/Mobile/DEMO | NOT_TESTED | Thử hai chiều với dữ liệu LIVE và một kịch bản DEMO độc lập. |
| G. SQLite và Telegram | PARTIAL | Bản backup SQLite integrity_check ok, có cấu hình Telegram. Chưa thử 8 KPI, hai biểu đồ, đồng bộ lịch sử và nhận Telegram thật trong ca mới. |
| H. Security | PARTIAL | Anonymous history 401, broker/Editor bind loopback, Editor chưa bật adminAuth, rủi ro DEVICE_PASSWD đã xác nhận. Operator/Viewer kiểm thử trên Gateway cách ly. |
| I. Chuyển laptop | BLOCKED | Chờ tài khoản riêng, tunnel được duyệt, laptop thành viên và ca chuyển giao. |

Chỉ chạy B–I khi chủ ca xác nhận có lịch và quyền điều khiển hệ thống. Lưu timestamp, firmware Serial hoặc ACK/tóm tắt API đã lọc bí mật. Sau ca trả 0%, mưa OFF, AUTO Hysteresis 70/40, bơm OFF, đối soát dữ liệu trên cả hai ứng dụng.
