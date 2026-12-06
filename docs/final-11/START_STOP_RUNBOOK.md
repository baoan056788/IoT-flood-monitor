# Chạy và dừng IoT FINAL 11

Dùng profile `iot-final11`, region `ap-southeast-2` và instance `i-0a8fcd50075d9a083`. Tài khoản Web và SSH key được lưu cục bộ trong `%LOCALAPPDATA%/IoT-Final11`.

1. Mở Web HTTPS và đăng nhập tài khoản viewer hoặc operator. Trong Android, vào Cài đặt và nhập cùng địa chỉ HTTPS cùng tài khoản riêng.
2. Từ gốc repository, chạy `pwsh -NoProfile -File deploy/final-11/Start-IoT-LIVE.ps1`. Lệnh chạy tunnel, relay và controller ngầm. Nếu Wokwi đang dừng, mở tab simulator bằng **Wokwi: Start Simulator**. Dùng `Check-IoT-LIVE.ps1` để xem trạng thái và `Stop-IoT-LIVE.ps1` để dừng các tiến trình LIVE cục bộ. Xem [hướng dẫn controller](../../tools/simulation-controller/README.md).
3. Trên EC2, kiểm tra `systemctl status nginx iot-node-red iot-gateway iot-final11-stop.timer`. Kiểm tra `journalctl -u iot-node-red -u iot-gateway` khi cần.
4. Stop trước hạn bằng `aws ec2 stop-instances --instance-ids i-0a8fcd50075d9a083 --profile iot-final11 --region ap-southeast-2`. Start lại dùng `start-instances`. Kiểm tra lại IPv4, hostname, chứng chỉ và endpoint sau stop/start vì IPv4 tự gán có thể đổi. Timer áp dụng đúng thời hạn đã định.
5. Khi người dùng xác nhận kết thúc bảo vệ, terminate riêng instance đã tag IoT-Flood-Monitor. Xác minh root EBS được xóa và rà thêm volume hoặc IPv4 dành riêng trước khi giải phóng. Không có Elastic IP cấp riêng trong lần triển khai này.


### Chuyển nguồn thông báo Telegram

Cloud LIVE là nguồn gửi chính. Khi chuyển về Local, tắt thông báo Cloud trong giao diện Operator trước, sau đó dùng Local với broker riêng. Khi chuyển lại Cloud, bảo đảm chỉ đường telemetry Cloud đang chạy cho thiết bị này, bật thông báo Cloud và kiểm tra trạng thái sẵn sàng. Giữ toggle DEMO tắt khi kiểm tra LIVE.
