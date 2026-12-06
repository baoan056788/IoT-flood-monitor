# Triển khai AWS · FINAL 11

Project Make It Happen dùng Sydney, ap-southeast-2. EC2 `i-0a8fcd50075d9a083`, `IoT-Flood-Monitor-N03`, Ubuntu 24.04 x86_64, t3.small, 2 vCPU, 2 GiB RAM. Root EBS gp3 20 GiB, mã hóa và xóa khi terminate. Nginx, Node-RED và gateway hoạt động qua systemd.

- Web ở [HTTPS cloud](https://3-27-162-133.sslip.io/). Mobile dùng `/api/iot/state` và `/api/iot/command`.
- Web MQTT qua `wss://3-27-162-133.sslip.io/mqtt`. Firmware dùng 28872 trên laptop qua SSH đến EC2 loopback 28870.
- Security group `sg-0425e73b3f232b2d7` mở HTTPS, HTTP cho ACME và chuyển hướng, SSH chỉ cho IPv4 quản trị. Node-RED 1881, gateway 8091 và broker TCP 28870 lắng nghe riêng loopback.
- Nginx yêu cầu tài khoản. Viewer chỉ đọc. Operator gửi lệnh qua gateway và Node-RED, vẫn kiểm tra chế độ thiết bị. Giữ nguyên MQTT contract.
- Cloud Web được build với endpoint WSS. Chứng chỉ Let's Encrypt hiện tại hết hạn 06/03/2027. Cấu hình triển khai tại `deploy/final-11/`.
- Credential chuyển qua SSH. Telegram cloud mặc định tắt để tránh gửi trùng trong lúc hệ thống local đang được giữ lại.


Đã kiểm tra reboot. Cả ba dịch vụ tự lên. MQTT Wokwi tiếp tục qua SSH forward sau khi mở lại tunnel. Một cảnh báo LIVE đã qua Telegram API khi chỉ bật nguồn gửi cloud. Sau thử nghiệm, đã khôi phục nguồn gửi local và tắt cloud. Node.js ở dịch vụ cloud dùng thứ tự DNS ưu tiên IPv4 và cố định lựa chọn họ địa chỉ do đường IPv6/IPv4 tự chọn từng báo ETIMEDOUT với Telegram.
