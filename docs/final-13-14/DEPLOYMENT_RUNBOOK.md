# Triển khai và rollback FINAL 13–14

Build Web với `VITE_WEB_SESSION=true` và `VITE_MQTT_ENDPOINT=wss://3-27-162-133.sslip.io/mqtt`. Build APK release với khóa ký hiện có đặt ngoài repo; nhập qua biến môi trường cục bộ theo Android Gradle. Chỉ chuyển artifact đã ký qua tệp bàn giao cục bộ.

Sao lưu bản Web, Node-RED/Gateway, các drop-in liên quan và SQLite hiện hữu trước khi cài. Dùng Node 22.23.5 đã có trên EC2. Đặt `IOT_HISTORY_DB=/var/lib/iot-final11/history.sqlite` cho hai dịch vụ, chạy daemon-reload và restart theo thứ tự Gateway rồi Node-RED. Không thay đổi nginx, cấu hình MQTT, credential, EC2 instance hoặc lịch dừng.

Bản sao trước lần triển khai đầu ở `/var/backups/iot-final13-14.aHWiSwXP`, bản sao trước lần cập nhật worker ở `/var/backups/iot-final13-14.pnla26nX`. Một lượt cập nhật đã rollback khi probe chạy trước lúc Gateway bind cổng. Lượt sau đợi HTTP 401 thật từ endpoint rồi xác nhận các dịch vụ. RAM dùng 565 → 510 MiB ở lượt đầu, 547 → 538 MiB ở lượt cập nhật. Đĩa còn khoảng 15 GiB; tải hệ thống 1 phút ở lượt cuối khoảng 0,21 ngay trước/sau cập nhật. Các số liệu này là ảnh chụp thời điểm, không phải benchmark tải dài.

Khôi phục các tệp backend và `web/dist` từ bản sao nếu cần, gỡ drop-in mới hoặc khôi phục bản cũ, chạy daemon-reload và restart hai dịch vụ. Giữ nguyên DB lịch sử khi rollback ứng dụng; sao lưu DB riêng trước mọi thao tác dữ liệu. Kiểm tra HTTPS, phiên đăng nhập, status, API lịch sử với Operator/Viewer, và thiết bị LIVE. Nếu Wokwi cũ kẹt MQTT sau restart Gateway, chạy **Developer: Reload Window** rồi **Wokwi: Start Simulator**; Controller FINAL 12A tự nhận lại Serial.

Để sao lưu định kỳ, chạy `node node-red/tools/history-maintenance.mjs DATABASE NEW_BACKUP` với đường dẫn ngoài Git và quyền riêng phù hợp. Chỉ thêm `--prune 90` khi muốn áp dụng retention; tệp đích mới phải tồn tại và vượt kiểm tra toàn vẹn trước khi xóa dữ liệu. Không sao chép riêng file SQLite chính khi đang dùng WAL.

Lượt chốt giao diện chỉ thay entry point và các asset Web có tên theo hash. Bản sao entry point ở `/var/backups/iot-final1314-layout.jZh5eyz0/index.html` và `/var/backups/iot-final1314-layout.F4ANJEnq/index.html`; Gateway, Node-RED và lịch dừng giữ nguyên trong lượt này.
