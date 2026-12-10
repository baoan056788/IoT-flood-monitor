# Xử lý lỗi thường gặp

| Hiện tượng | Cách kiểm tra |
|---|---|
| Clone báo 404 hoặc credential lỗi | Xác nhận đã đăng nhập tài khoản collaborator. Dùng Git Credential Manager của chính bạn. Chủ dự án kiểm tra Write ở repo private. |
| SSH host key lỗi | Dừng kết nối, xác nhận fingerprint qua chủ dự án, cập nhật đúng known_hosts. Nếu IP mới, cập nhật cả origin (theo cấu hình đã duyệt), SSH host và host key. |
| SSH lỗi quyền / cổng | So SshUser, public key được cấp, ssh-agent, Security Group và cổng permitopen. Kiểm tra với chủ dự án nếu Editor chưa bật xác thực. |
| MQTT không kết nối | Kiểm tra relay 28872, tunnel theo SshLocalPort, broker loopback, profile esp32dev_cloud và trạng thái tunnel. |
| MQTT kết nối, auth FAIL | Kiểm tra Device ID và firmware được build từ provisioning của thiết bị. Xác nhận producer cũ đã dừng. Giữ bí mật ngoài ảnh/log. |
| Wokwi/Serial | Mở đúng %LOCALAPPDATA%\IoT-Final11\wokwi-cloud, kiểm tra BIN/ELF, license và dùng Start Simulator. Kiểm tra cổng 4001. |
| Controller không hoạt động | Xem Check và errors.log trong runtime riêng, kiểm tra venv và pythonw, cùng Windows session với VS Code. Serial phải mới trước khi controller điều khiển. |
| Dữ liệu quay vòng hoặc ACK timeout | Dừng producer thứ hai nếu có, đợi offline và khởi động lại một ca duy nhất. Xác nhận mode vật lý và ngưỡng. |
| EC2 stopped | Chủ dự án hoặc người đã được duyệt Start xác minh timer và chi phí trước khi bật lại đúng instance. Kiểm tra public IP, TLS, APK và host key rồi mới chạy LIVE. |
| Thu hồi thành viên | Gỡ GitHub collaborator, AWS permission-set assignment, key/user SSH, quyền Editor và tài khoản Web/Mobile theo cơ chế đã triển khai. Kiểm tra phiên cũ và mới sau khi thu hồi. |
