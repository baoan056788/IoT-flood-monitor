# FINAL 11A — Đăng nhập Web và phân quyền

Đã triển khai trên EC2 hiện có ở Sydney ngày 06/12/2026. Web và MQTT WebSocket tiếp tục dùng HTTPS/WSS trên cùng hostname. [Trang đăng nhập](https://3-27-162-133.sslip.io/login)

## Xác thực

Bản trước dùng Nginx Basic Auth và chuyển danh tính tới Gateway cho cả Web, WSS và ứng dụng Android. Bản này giữ hai tài khoản và hash bcrypt hiện có. Gateway cấp cookie phiên `__Host-iot_session` với `HttpOnly`, `Secure`, `SameSite=Strict` và hạn tuyệt đối 8 giờ. Gateway giới hạn 5 lần thử sai trong 15 phút theo IP, xác minh Origin cho đăng nhập và kiểm tra CSRF khi Web thay đổi trạng thái. Route Telegram giữ kiểm tra CSRF hiện có của Node-RED, cùng kiểm tra Origin và vai trò ở Gateway.

Nginx gọi Gateway để bảo vệ Dashboard. Gateway kiểm tra phiên và Origin khi bắt tay WSS, kiểm soát topic theo vai trò và đóng các socket thuộc phiên khi phiên hết hạn hoặc người dùng đăng xuất. Android tiếp tục dùng Basic trên `/api/iot/*`. Firmware và Node-RED tiếp tục dùng luồng xác thực thiết bị riêng.

## Quyền truy cập

| Chức năng | Operator | Viewer |
| --- | --- | --- |
| Dashboard, mô hình 3D, biểu đồ và dữ liệu LIVE | Có | Có |
| Điều khiển bơm theo chế độ firmware hiện tại | Có | Không |
| Chọn chiến lược AUTO và sửa ngưỡng Hysteresis | Có | Không |
| Xem, sửa cấu hình và gửi thử Telegram | Có | Không |

## Nghiệm thu

| Mục | Kết quả | Bằng chứng |
| --- | --- | --- |
| 1. Mở Web vào Login | PASS | Trình duyệt hiển thị form tiếng Việt. HTTPS chuyển `/` sang `/login` và không trả Basic challenge. |
| 2. Operator đăng nhập | PASS | Login HTTPS cấp cookie và trả role `operator`. |
| 3. Viewer đăng nhập | PASS | Login HTTPS cấp cookie và trả role `viewer`. |
| 4. Sai mật khẩu | PASS | HTTPS trả 401. Form hiển thị lỗi tiếng Việt và nút hiện/ẩn mật khẩu hoạt động. |
| 5. Giữ phiên khi tải lại | PASS | Hai lượt tải Dashboard với cùng cookie trả 200. Endpoint `/api/auth/me` nhận cùng phiên. |
| 6. Chặn truy cập ẩn danh | PASS | API dữ liệu, lệnh và Telegram trả 401. WSS từ chối handshake với 403. |
| 7. Viewer bị chặn điều khiển | PASS | API trả 403. Publish từ Viewer không được ACK và kết nối bị đóng. Kiểm tra thêm Telegram của Viewer trả 403 và thao tác Operator thiếu CSRF trả 403. |
| 8. Operator nhận ACK thiết bị | PASS | Firmware Wokwi trả `APPLIED` cho `SET_STRATEGY` với chiến lược Hysteresis đang chạy. Mã yêu cầu `c0f8fce9-fd00-4a76-8945-d84b3f901c39`. |
| 9. Đăng xuất thu hồi quyền | PASS | WebSocket đang mở đóng. Cookie cũ nhận 401 ở API và chuyển về Login khi mở Dashboard. |
| 10. Luồng Web LIVE từ Wokwi | PASS | Kênh WSS của Web nhận telemetry mới. API xác nhận thiết bị đang AUTO/HYSTERESIS, mực nước 0%. |
| 11. ESP32 tiếp tục AUTO sau logout | PASS | Một phiên Viewer riêng vẫn nhận mẫu AUTO có timestamp mới sau khi phiên Operator và socket bị thu hồi. |
| 12. API Mobile cũ | PASS | Header Basic như Android hiện tại nhận 200 tại `/api/iot/state` qua HTTPS. |

Bản build Vite đạt. Ba bài kiểm thử Gateway đạt, gồm giới hạn thử sai, CSRF, quyền API, tương thích Basic và hết hạn phiên khi socket đang rảnh. Kiểm tra `nginx -t` đạt. Gateway, Node-RED, Nginx và timer dừng EC2 đều active sau triển khai. ACK được thử bằng chiến lược đang hoạt động để giữ nguyên trạng thái vận hành.

## Tệp thay đổi

- `web/public/login/index.html`, `login.css`, `login.js` — giao diện và luồng đăng nhập.
- `web/src/web-account.js`, `main.js`, `dashboard.css` — thông tin tài khoản, đăng xuất và hiển thị theo quyền.
- `node-red/cloud/web-auth.mjs`, `gateway.mjs`, `web-auth.test.mjs` — xác thực phiên, quyền HTTP/WSS và kiểm thử.
- `node-red/package.json`, `package-lock.json` — khai báo bcryptjs.
- `deploy/final-11/nginx.conf`, `iot-gateway.service` — bảo vệ Web/HTTPS; cho Gateway đọc tệp hash hiện có.

## Vận hành và rollback

Tạo bản sao trước khi chuyển đổi tại `/var/backups/iot-final11a/pre-login.tar.gz`, quyền 0600 root. Nếu cần rollback, thay Web `/opt/iot-final11/web/dist` bằng `dist-before-11a`, khôi phục Gateway, service unit và cấu hình Nginx từ bản sao, rồi chạy `systemctl daemon-reload`, `systemctl restart iot-gateway`, `nginx -t` và `systemctl reload nginx`. Kiểm tra lại HTTPS và telemetry sau khi Gateway trở lại. Bản sao đã được kiểm tra quyền và nội dung. Rollback chưa cần thực thi.

Phiên lưu trong RAM nên mọi phiên Web hết hiệu lực khi Gateway khởi động lại. Kiểm tra Mobile thực hiện ở tầng API; APK và phần nhúng Dashboard của APK chưa được chạy lại. Phần LIVE được xác nhận qua kênh WSS và API, không chụp Dashboard đã đăng nhập. Vite vẫn báo bundle Three.js vượt ngưỡng cảnh báo 500 kB. Không có commit/push.


Bằng chứng gốc của lượt nghiệm thu được lưu trong hồ sơ QA nội bộ.
