# Kiểm kê hệ thống ngày 10/12/2026

| Hạng mục | Bằng chứng hiện tại |
|---|---|
| Repo gốc | Worktree trên nhánh feat/final-13-14-shared-history, 28 file tracked sửa và không có staged diff khi kiểm kê. Có source Mobile, history, cloud controller và bằng chứng cũ chưa commit. |
| GitHub | Repo private, main tại e69f8296e59fa55cb96f92560ccf581f6730553e khi kiểm kê. Đã chạy fetch dry-run và clone authenticated. |
| Windows | Git 2.51.0, Node 22.18.0, npm 10.9.3, Python 3.13.3, OpenSSH 9.5p2. Tìm thấy VS Code, PlatformIO extension 3.3.4, Wokwi extension 5.0.0, Flutter 3.41.6 và Android SDK 36.1.0. |
| Runtime local | Tìm thấy thư mục %LOCALAPPDATA%\IoT-Final11\wokwi-cloud, TOML, BIN, ELF, JSON triển khai và controller. Chưa xác minh license Wokwi hoặc quyền sử dụng trên laptop khác. |
| EC2 | SSH đã xác thực host key. IMDSv2 xác nhận i-0a8fcd50075d9a083, t3.small, private IP 172.31.4.231, ap-southeast-2. Có thể truy cập public IP 3.27.162.133. |
| Mạng | IMDSv2 xác nhận Security Group iot-final11-n03, sg-0425e73b3f232b2d7. Chưa đối chiếu ingress bằng AWS API. Trên EC2 Nginx nghe 80/443, OpenSSH nghe 22, Aedes 28870, Gateway 8091 và Node-RED 1881 chỉ bind loopback. |
| SSM | Agent đang chạy, IMDS IAM profile trả 404, journal có lỗi lấy thông tin xác thực. Session Manager chưa đủ điều kiện sử dụng. |
| systemd | nginx, iot-gateway và iot-node-red active. Timer iot-final11-stop có lần kế tiếp 20/12/2026 19:00 giờ Việt Nam. Gateway chạy từ /opt/iot-final11, Node-RED từ /opt/iot-final11/node-red. |
| TLS/Web | nginx -t thành công. TLS được client xác minh. Web GET sau chuyển hướng trả 200. Anonymous history trả 401. Chứng chỉ Let's Encrypt hết hạn 06/03/2027 18:31:07 giờ Việt Nam. |
| APK | Trang tải trả 200. Tải file Android 1.1.1 từ HTTPS và SHA-256 khớp file EC2. |
| SQLite/Telegram | Có history.sqlite; SQLite backup qua online backup API đạt integrity_check. Có biến cấu hình Telegram và file settings với mode 600. Việc giao tin nhắn thật chưa thử trong đợt bàn giao. |
| Control plane AWS | Chưa xác minh danh tính AWS, Identity Center, Security Group và tài nguyên ngoài instance. Kiểm kê trên EC2 qua danh tính Linux hiện có. |

[Đối chiếu triển khai](09_CLOUD_DEPLOYMENT.md)
