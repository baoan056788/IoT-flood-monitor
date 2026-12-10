# Vận hành và chuyển ca LIVE

Một laptop chạy Wokwi và Python controller cho esp32-01. Ba thành viên có thể quan sát chung nguồn dữ liệu Web/Mobile khi đã có tài khoản. Người có Operator được gửi lệnh theo trạng thái thiết bị và phải chờ ACK. Người có Viewer giám sát.

Hai simulator cùng device ID dùng chung MQTT topics và cùng một hàng trạng thái trong Node-RED. Xác thực lại có thể thay session key của thiết bị logic. Một publisher có thể làm mất hiệu lực key hoặc lệnh đang chờ của publisher kia. Gateway và controller đều xử lý một LIVE target. History và Telegram lưu theo dữ liệu/phiên, vì vậy sự xen kẽ có thể tạo khoảng trống hoặc cảnh báo sai. Quản lý ca qua kênh nhóm và xác nhận người giữ ca. Start yêu cầu xác nhận cho cấu hình thành viên mới. Đây là xác nhận của người vận hành, phạm vi khóa chỉ trên một Windows session. Chưa có lease server ngăn máy thứ hai.

| Bước | Thao tác |
|---|---|
| A chốt ca | Báo giờ và người nhận trong kênh nhóm. Dừng gửi lệnh mới, chờ ACK hoặc timeout các lệnh đang chờ. |
| A đưa về an toàn | Tắt mưa, đưa mực nước về 0%, AUTO Hysteresis 70/40, bơm OFF. Đối chiếu Serial và Web/Mobile. |
| A dừng | Trong Wokwi chọn Stop Simulator rồi chạy Stop-IoT-LIVE.ps1. Kiểm tra RFC2217, relay và tunnel của ca đã đóng. |
| A xác nhận im lặng | Chủ ca xác minh không có telemetry mới và đợi trạng thái OFFLINE theo keepalive nếu LWT chưa cập nhật ngay. |
| B khởi động | Chạy Start-IoT-LIVE.ps1 -ConfirmProducerHandover rồi Start Simulator. Xem Wi-Fi, MQTT và lần xác thực mới trong Serial. Controller phải thấy Serial mới. |
| B đối chiếu | Xác nhận timestamp telemetry trên Web và Mobile, gửi một lệnh được duyệt, chờ ACK thật, kiểm tra History/Telegram, trả trạng thái an toàn. |

Nếu B thất bại, B tắt simulator và tiến trình local, kiểm tra OFFLINE trước khi A khởi động lại. Web, Mobile, SQLite và Telegram tiếp tục dùng cùng EC2. Giữ thiết bị ở trạng thái an toàn khi đổi ca.

Gateway hỗ trợ cấu hình ứng dụng bổ sung thông qua IOT_WEB_ACCOUNT_ROLES. File JSON mẫu ánh xạ username sang operator hoặc viewer, dùng với bcrypt hash trong file htpasswd ngoài Git. Username mới không trùng tài khoản legacy. Quy trình cấp thật cần danh tính, vai trò và deploy đã duyệt. File được nạp lúc Gateway khởi động, nên chuyển phiên bản sẽ làm người dùng đăng nhập lại. Sau deploy, thử một Operator và một Viewer trên cả hai client bằng tài khoản riêng.
