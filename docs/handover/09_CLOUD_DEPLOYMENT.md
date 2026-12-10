# Đối chiếu và đồng bộ triển khai

Production không có Git HEAD tại /opt/iot-final11. Bảng đối chiếu sau ghi trạng thái của source đầu vào trước sửa phục vụ bàn giao. Web kiểm tra theo file index.html đang tham chiếu.

| Thành phần | So sánh ngày 10/12/2026 |
|---|---|
| Gateway trước đổi quyền ứng dụng | Khớp SHA-256 2dca486b4cf09dafaab34c5bf8225c95b781f59553728d29c2e6ce50b8e607f4 |
| Node-RED flows.json | Khớp 31ee635e1e215d2acb08dee86b5cc25690ccfc0b3cd4a6946d022dad1b6d1adc |
| Node-RED settings.js trước bản bàn giao | Khớp e743cefb2abfa394e7bdea2555f08a45fd58a6e80d87b959b413d538540e7450 |
| Node-RED functions và services đối chiếu | Khớp các file đang được dùng đã lấy mẫu. EC2 có gateway-11a-candidate.mjs ngoài inventory, unit đang chạy gateway.mjs. |
| Web | Build Cloud với VITE_WEB_SESSION=true và VITE_MQTT_ENDPOINT=wss://3-27-162-133.sslip.io/mqtt tái tạo đúng SHA-256 của index.html và index-DqOFtV1p.js đang chạy. CSS, mqtt và three cũng khớp artifact FINAL 17. |
| Cấu hình | Render __HOST__ rồi so các dòng chỉ thị không có comment của Nginx. Multiset trùng hoàn toàn. systemd có các drop-in riêng cho history, LoadCredential của controller, IOT_DEMO_HISTORY và writable path. Manifest lưu metadata và mẫu chứa đường dẫn thay cho nội dung bí mật. |
| APK | Android 1.1.1, 50.986.882 byte. SHA-256 05d0321497d30b1b71d4eda27560d993b651e48d64773a6aad63244825c0f3a9. Chưa truy xuất được source SHA của APK. |

Chủ dự án đã yêu cầu giữ AWS hiện tại. Bản bàn giao chưa áp dụng lên production. [Manifest kiểm kê production](deployment-observed.json)

install.sh dùng cho bootstrap và từ chối khi phát hiện đã có deployment. Triển khai lại trên EC2 hiện hữu cần dùng release bundle và quy trình rollback đã được chủ dự án duyệt.

Trước một lần đồng bộ được duyệt, lập manifest theo commit Git, toolchain, SHA-256 từng file phân phối và đường dẫn systemd/Nginx. Dùng diff cấu hình đã lọc giá trị nhạy cảm để quyết định lấy thay đổi nào. Build vào thư mục mới, chạy test mục 10, kiểm tra nginx -t và xác minh quyền file. Giữ database, môi trường và account files ngoài thư mục release. Chuẩn bị phương án quay lại artifact và unit cũ theo mục 02. Chủ dự án duyệt thời điểm và danh sách dịch vụ cần reload/restart. Sau triển khai, lấy lại hash, chạy Live smoke test đã duyệt và so sánh với manifest. Giữ timer EC2 theo lịch hiện hành.

## Một cửa sổ cấp quyền production

1. Chốt email, SSH public key và giờ chuyển ca. Người giữ ca đưa hệ thống về an toàn rồi dừng producer. Dùng bản sao cấu hình mới root-only ngay trước thao tác. Lưu Gateway source, Web auth module, Node-RED settings, systemd drop-ins, cấu hình SSH/Nginx, file htpasswd và danh sách file sẽ tạo. Xác minh checksum của bản sao.
2. Chuẩn bị tài khoản Linux riêng có home riêng, /bin/sh cho lệnh bắt buộc, không thuộc sudo hoặc systemd-journal. Public key trên EC2 dùng root-owned directory 0755 và file root-owned 0644. Cài hai helper root-owned mode 0755, sudoers mode 0440. Kiểm tra sshd -t, sshd -T -C và visudo -cf trước reload. Giữ phiên SSH của owner và đợi bật adminAuth mới đưa key vào.
3. Tạo bản staging root-only của htpasswd hiện có. Thêm hai tên mới bằng htpasswd -B -C 12 qua prompt tương tác. Giữ dòng cũ, mode và owner/group. Tạo web-account-roles.json với hai tên mới và vai trò operator, xác thực bằng loadAccounts trước khi thay cấu hình. Dùng IOT_WEB_ACCOUNT_ROLES qua drop-in Gateway.
4. Tạo file bcrypt Editor riêng với owner * và hai user read. Dùng /etc/iot-final11-editor mode 0750 root:iot-flood và file mode 0640 cùng nhóm. Dùng drop-in NODE_RED_EDITOR_USERS_FILE. Áp dụng code Gateway, Web auth và Node-RED settings đã thử tương thích. Giữ drop-in hiện hành cho controller, history và DEMO. Chỉ cấp member key sau khi Node-RED trả credentials tại /auth/login.
5. Sau daemon-reload, restart Gateway và Node-RED trong cùng cửa sổ. Gateway đồng thời là broker, vì vậy Web/Mobile và Wokwi có thể mất kết nối ngắn, phiên Web cần đăng nhập lại và ESP32 cần xác thực lại. Kiểm tra owner và API trước, sau đó cài proxy loopback 1882, chạy nginx -t, reload Nginx, xác nhận proxy chặn /api/, /qa/ và Deploy rồi reload SSH lúc công bố keys. Giữ producer hiện tại ở quyền cũ. Chưa cấp quyền tới MQTT 28870 cho thành viên.
6. Thử status và Editor trên hai danh tính, kiểm tra hai tài khoản Operator Web/Mobile, owner cũ, history, tải APK và đọc trạng thái Telegram. Chỉ thử command/LIVE khi có ca được duyệt. Nếu lỗi, thu hồi member key và dừng phiên mới trước, gỡ proxy/drop-ins/roles mới, khôi phục file đã backup, daemon-reload, restart dịch vụ liên quan và đối chiếu owner, HTTPS, MQTT, History. Khôi phục phiên producer hiện tại theo quy trình ca, giữ nguyên SQLite.
