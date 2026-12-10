# Đối chiếu và đồng bộ triển khai

Production không có Git HEAD tại /opt/iot-final11. Bảng đối chiếu sau ghi trạng thái của source đầu vào trước sửa phục vụ bàn giao. Web kiểm tra theo file index.html đang tham chiếu.

| Thành phần | So sánh ngày 10/12/2026 |
|---|---|
| Gateway trước đổi quyền ứng dụng | Khớp SHA-256 2dca486b4cf09dafaab34c5bf8225c95b781f59553728d29c2e6ce50b8e607f4 |
| Node-RED flows.json | Khớp 31ee635e1e215d2acb08dee86b5cc25690ccfc0b3cd4a6946d022dad1b6d1adc |
| Node-RED settings.js trước bản bàn giao | Khớp e743cefb2abfa394e7bdea2555f08a45fd58a6e80d87b959b413d538540e7450 |
| Node-RED functions và services đối chiếu | Khớp các file đang được dùng đã lấy mẫu. EC2 có gateway-11a-candidate.mjs ngoài inventory, unit đang chạy gateway.mjs. |
| Web | CSS, mqtt, three và asset được lấy mẫu khớp. JS chính đang chạy index-DqOFtV1p.js khác JS build index-xnxfqDzr.js. index.html cũng khác. |
| Cấu hình | SHA Nginx và cả hai unit khác repo. Nginx production dùng hostname và chứng chỉ thực, các route Web/APK/API quan trọng tương ứng với template. Gateway production cấp ReadWritePaths=/var/lib/iot-final11 và Node-RED có StateDirectory=iot-final11. Template Gateway đã bổ sung quyền ghi đúng đường dẫn đang dùng. |
| APK | Android 1.1.1, 50.986.882 byte. SHA-256 05d0321497d30b1b71d4eda27560d993b651e48d64773a6aad63244825c0f3a9. Chưa truy xuất được source SHA của APK. |

Chủ dự án đã yêu cầu giữ AWS hiện tại. Bản bàn giao chưa áp dụng lên production. [Manifest kiểm kê production](deployment-observed.json)

install.sh dùng cho bootstrap và từ chối khi phát hiện đã có deployment. Triển khai lại trên EC2 hiện hữu cần dùng release bundle và quy trình rollback đã được chủ dự án duyệt.

Trước một lần đồng bộ được duyệt, lập manifest theo commit Git, toolchain, SHA-256 từng file phân phối và đường dẫn systemd/Nginx. Dùng diff cấu hình đã lọc giá trị nhạy cảm để quyết định lấy thay đổi nào. Build vào thư mục mới, chạy test mục 10, kiểm tra nginx -t và xác minh quyền file. Giữ database, môi trường và account files ngoài thư mục release. Chuẩn bị phương án quay lại artifact và unit cũ theo mục 02. Chủ dự án duyệt thời điểm và danh sách dịch vụ cần reload/restart. Sau triển khai, lấy lại hash, chạy Live smoke test đã duyệt và so sánh với manifest. Giữ timer EC2 theo lịch hiện hành.
