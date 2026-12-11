# SSH và Node-RED Editor

Giữ SSH hiện tại vì Session Manager chưa xác minh. Người giữ ca hiện tại dùng SSH forwarding tới 127.0.0.1:28870. Cổng Aedes này áp dụng quyền tin cậy nội bộ, không có ACL MQTT theo vai trò như kết nối Web/Mobile. Cùng với DEVICE_PASSWD hiện hành trong lịch sử Git, điều đó chặn cấp forwarding 28870 cho thành viên. Editor production nghe 127.0.0.1:1881 và chưa bật adminAuth.

Từng thành viên tạo key với passphrase và chỉ gửi file .pub cho chủ dự án:

~~~powershell
ssh-keygen -t ed25519 -f "$env:USERPROFILE/.ssh/iot-member-ed25519"
~~~

Nạp khóa bằng ssh-agent cá nhân nếu dùng passphrase. Chủ dự án chia sẻ host key và ED25519 fingerprint qua kênh độc lập. Initialize tự so sánh fingerprint và SSH luôn bắt buộc StrictHostKeyChecking=yes.

## Phạm vi chờ cài đặt

- Hai tài khoản Linux riêng là iot-luan2311 và iot-vawntien. File public key do root quản lý trong /etc/ssh/iot-member-keys. Mẫu SSH giới hạn local forwarding tới 127.0.0.1:1882 và tắt shell tương tác, PTY, agent, X11, tunnel và forwarding Unix socket.
- Lệnh SSH cố định status xem trạng thái Nginx, Gateway và Node-RED, cùng số dòng log warning trở lên trong một giờ. Mẫu sudoers chỉ chạy đúng helper root-owned, không có đối số. Thành viên không được nhập nội dung lệnh, tùy chọn journal hoặc đọc log thô.
- Nginx listener 1882 bind loopback và chặn /api/ và /qa/. Gateway tiếp tục gọi Node-RED qua 1881. Owner có quyền Editor *, hai thành viên chỉ đọc. JSON gồm username, password là bcrypt hash, permissions là read hoặc *. [Xác thực Node-RED](https://nodered.org/docs/user-guide/runtime/securing-node-red)

Lần cấp quyền đầu tiên cần [checkpoint triển khai chung](09_CLOUD_DEPLOYMENT.md). Sau triển khai, thử khóa riêng, lệnh status, login Editor, xem flow, ca từ chối Deploy, ca từ chối shell/SFTP và từ chối tunnel tới 1881/28870. Kiểm tra từ máy thành viên và đóng tunnel bằng Enter trong script hoặc khi PowerShell kết thúc.

Rollback bằng cách gỡ đúng authorized key, đóng phiên SSH của user liên quan, gỡ Editor account và thu hồi phiên ứng dụng. [Mẫu triển khai](../../deploy/final-11/member-access/)
