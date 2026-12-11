# Mã nguồn và bảo mật

Inventory FINAL 17 cộng các file tracked đã sửa là đầu vào của bản bàn giao. Bao gồm firmware, diagram, PlatformIO, Aedes/Gateway, 4 flow Node-RED, Telegram, SQLite, Web 3D và asset, Flutter và lockfile, Python, relay, tunnel, systemd, Nginx và test. Các báo cáo, ảnh, log và cache ngoài inventory được giữ trong bản sao riêng để tránh chuyển dữ liệu vận hành vào Git.

**Phát hiện đã xác nhận trên EC2.** Node-RED đang cấu hình DEVICE_PASSWD trùng giá trị demo có trong lịch sử, gồm commit a496890 và 6b5ae6e. Vị trí liên quan gồm include/secrets.example.h và node-red/settings.js. So sánh thực hiện ngay trên EC2 và chỉ trả kết quả boolean. Theo quyết định chủ dự án, giữ nguyên production. Bản bàn giao thay fixture QA và buộc profile esp32dev_cloud nhận header local. Khi nhận quyền vận hành, chỉ nhận giá trị thiết bị qua kênh được cấp. Các bản firmware LIVE chứa giá trị này và cần giữ riêng.

Mã nguồn làm việc, blob Git có thể truy cập và nội dung giải nén Web build/APK được kiểm tra theo các mẫu khóa, token, assignment và mật khẩu thiết bị hiện hành. Kết quả quét dạng heuristic ghi tại [bằng chứng kiểm thử](EVIDENCE.md). APK 1.1.1 có SHA-256 05d0321497d30b1b71d4eda27560d993b651e48d64773a6aad63244825c0f3a9. Bản tải trùng máy chủ và apksigner xác minh được chữ ký V2. Chứng chỉ signer có SHA-256 823004fc5e728c56f4551c877bf0fbe4e94eb405cb0e2ecfe3c51f14a118df03.

Node-RED Editor hiện chưa có adminAuth. Giữ tunnel Editor cho chủ dự án đến khi xác thực và cách ly các endpoint quản trị cũ được duyệt. Aedes và SQLite nằm trong phạm vi loopback/host. Cần xác minh Security Group bằng danh tính AWS và quyền thực tế của mỗi thành viên.
