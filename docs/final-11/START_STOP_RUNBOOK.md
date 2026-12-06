# Chạy và dừng IoT FINAL 11

Dùng profile `iot-final11`, region `ap-southeast-2` và instance `i-0a8fcd50075d9a083`. Tài khoản Web và SSH key được lưu cục bộ trong `%LOCALAPPDATA%/IoT-Final11`.

1. Mở Web HTTPS và đăng nhập tài khoản viewer hoặc operator. Trong Android, vào Cài đặt và nhập cùng địa chỉ HTTPS cùng tài khoản riêng.
2. Để chạy Wokwi cloud, mở thư mục `%LOCALAPPDATA%/IoT-Final11/wokwi-cloud` và chạy Wokwi: Start Simulator. Từ gốc repository, chạy `pwsh -NoProfile -File deploy/final-11/Watch-CloudTunnel.ps1`. Relay mở 127.0.0.1:28872 cho Wokwi và chuyển đến cổng SSH 28873, rồi đến EC2 127.0.0.1:28870. Dừng tiến trình SSH Cloud cũ nếu nó còn chiếm 28872. Supervisor tự khởi động lại SSH khi mất kết nối. Dừng supervisor không tự dừng SSH và relay con. Local QA tiếp tục dùng profile và cổng cũ.
3. Trên EC2, kiểm tra `systemctl status nginx iot-node-red iot-gateway iot-final11-stop.timer`. Kiểm tra `journalctl -u iot-node-red -u iot-gateway` khi cần.
4. Stop trước hạn bằng `aws ec2 stop-instances --instance-ids i-0a8fcd50075d9a083 --profile iot-final11 --region ap-southeast-2`. Start lại dùng `start-instances`. Kiểm tra lại IPv4, hostname, chứng chỉ và endpoint sau stop/start vì IPv4 tự gán có thể đổi. Timer áp dụng đúng thời hạn đã định.
5. Khi người dùng xác nhận kết thúc bảo vệ, terminate riêng instance đã tag IoT-Flood-Monitor. Xác minh root EBS được xóa và rà thêm volume hoặc IPv4 dành riêng trước khi giải phóng. Không có Elastic IP cấp riêng trong lần triển khai này.


### Chuyển nguồn thông báo Telegram

Cloud LIVE là nguồn gửi chính. Khi chuyển về Local, tắt thông báo Cloud trong giao diện Operator trước, sau đó dùng Local với broker riêng. Khi chuyển lại Cloud, bảo đảm chỉ đường telemetry Cloud đang chạy cho thiết bị này, bật thông báo Cloud và kiểm tra trạng thái sẵn sàng. Giữ toggle DEMO tắt khi kiểm tra LIVE.
