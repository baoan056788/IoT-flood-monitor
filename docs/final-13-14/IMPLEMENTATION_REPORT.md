# FINAL 13–14 · Mobile và lịch sử dùng chung

Nhánh phát triển `feat/final-13-14-shared-history` bắt đầu từ `e69f8296e59fa55cb96f92560ccf581f6730553e`. Tận dụng Flutter, Gateway, luồng Node-RED đã xác thực, điều khiển có ACK và bộ phát hiện E01–E05. Các thay đổi Mobile có từ trước vẫn nằm trong workspace.

- Flutter có Trang chủ, Lịch sử và Cài đặt. Trang chủ kết hợp giám sát LIVE, biểu đồ, điều khiển, ngưỡng, Telegram và lối vào 3D/DEMO. Ngưỡng đang chỉnh giữ riêng với telemetry. Đăng nhập HTTPS lưu bằng Android secure storage, ứng dụng không đưa mật khẩu vào APK và không cho Android backup dữ liệu ứng dụng.
- Web và Mobile hiển thị cùng 8 KPI, đường mực nước và cột thời gian chạy bơm. Nhật ký mặc định ẩn sự kiện kết nối, vẫn truy cập qua bộ lọc. Web giữ tìm kiếm, phân trang và CSV. API và kho lưu trữ tiếp tục cung cấp toàn bộ các chỉ số và sự kiện.
- Node-RED ghi SQLite trên EC2 cả khi không có máy khách. Gateway đọc qua worker riêng có hàng đợi giới hạn để tránh làm chậm xử lý MQTT. Phạm vi LIVE được thu thập từ thời điểm triển khai.
- Không tạo tài nguyên AWS mới. Firmware, Wokwi, các GPIO, MQTT payload/topic, thuật toán bơm, controller Python, relay, tunnel và mô hình 3D dùng bản hiện có. Chưa commit/push.

APK Android **1.1.1+3** được ký v2 và đã cài trên Medium_Phone. Tệp bàn giao cục bộ `D:/HK2/IOT/DA_IoT/IoT-Final-Delivery/IoT-Chong-Ngap-1.1.1.apk`. SHA-256 `5609E25F0E4169C94131480F8FC35EA8258E5117BB977D05F1339C2284DE70F7`.

[UI Mobile](MOBILE_UI_REVIEW.md) · [CSDL](HISTORY_DATABASE_DESIGN.md) · [Công thức](STATISTICS_FORMULAS.md) · [API](API_CONTRACT.md) · [Nghiệm thu](E2E_TEST_REPORT.md) · [Triển khai](DEPLOYMENT_RUNBOOK.md)
