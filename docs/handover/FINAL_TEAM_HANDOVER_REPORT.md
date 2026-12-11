# WAITING_FOR_MEMBER_IDENTITIES — Bàn giao IoT Flood Monitor

## Checkpoint ngày 11/12/2026

Tạm dừng theo yêu cầu chủ dự án. Tiếp tục từ nhánh feat/final-team-handover và [draft PR #3](https://github.com/baoan056788/IoT-flood-monitor/pull/3). Commit nền của phiên này là a15000dfdedbf9d0df6faf7578ebb0e12c2cfa6a. Bảng cuối trang lưu kết quả nền đã đạt.

| Quyền | luan2311 | vawntien |
|---|---|---|
| AWS | Chưa cấp. Phạm vi xem EC2 và Start/Stop đúng i-0a8fcd50075d9a083 đã được duyệt. | Cùng phạm vi, chưa cấp. |
| SSH và dịch vụ | Chưa cấp. Mẫu iot-luan2311 có lệnh status và đích Editor loopback. | Chưa cấp. Mẫu iot-vawntien cùng giới hạn. |
| Node-RED Editor | Chuẩn bị quyền read. Chờ bật adminAuth và proxy trên production. | Cùng phạm vi, chưa cấp. |
| Web/Mobile | Operator theo yêu cầu. Chờ Gateway nạp bảng tài khoản thêm. | Operator theo yêu cầu, chưa cấp. |
| Producer Wokwi | Đang chặn forwarding MQTT thô. Chưa nghiệm thu laptop. | Cùng điều kiện. |

### Hoàn thành trong phiên này

- Tái tạo đúng SHA-256 của index.html và JS chính đang phục vụ trên Web Cloud. Nginx render theo host thật khớp tập dòng chỉ thị. Đã ghi nhận drop-in systemd đang chạy cho history, controller credential và DEMO. [Manifest](deployment-observed.json)
- Chuẩn bị mẫu SSH theo từng người, lệnh status chỉ đọc, proxy Editor loopback, adminAuth và hai vai trò Operator. Kiểm tra sshd -T, visudo và nginx -t trên file tạm đạt. Nginx cách ly cho phép đăng nhập và đọc, chặn Deploy và các endpoint QA/Telegram nội bộ.
- Node-RED cách ly với adminAuth cho phép tài khoản read đọc flow và từ chối Deploy. Request theo dạng Gateway vẫn đọc được cấu hình Telegram. Windows AccessOnly, xác thực host key, lệnh status giả lập, chạy lại setup và các chốt chặn Start/Watch đã qua kiểm thử. [Quick Start](00_START_HERE.md)
- Các dịch vụ production tiếp tục chạy. Cấu hình quyền, firmware, mật khẩu thiết bị, Telegram token, SQLite và lịch dừng EC2 được giữ nguyên.

### Tiếp tục từ checkpoint

1. Nhận bảng ánh xạ GitHub username, email AWS và SSH public key cho cả hai. Chủ dự án đã xác nhận email duocchua… thuộc Tiến. Còn chờ thông tin đầy đủ và phiên quản trị AWS để gán quyền/MFA. [Phạm vi AWS](05_AWS_ACCESS_CONTROL.md)
2. Xin duyệt cửa sổ production sau khi có danh tính. Chụp cấu hình trước thay đổi, áp dụng gói quyền đã chuẩn bị và nghiệm thu từng tài khoản SSH/Editor/Web/Mobile. [Cửa sổ và rollback](09_CLOUD_DEPLOYMENT.md)
3. Xác minh đường MQTT được giới hạn và tuân thủ một producer trước khi cấp firmware LIVE hoặc token controller. Cổng Aedes thô hiện có phạm vi tin cậy nội bộ, còn DEVICE_PASSWD đang dùng nằm trong lịch sử Git. Security chưa PASS.
4. Thử laptop thành viên, chuyển ca, bật mưa từ Mobile, Hysteresis 70/40, Auto Drain, Manual và ACK, đồng bộ Web/Mobile, lịch sử và Telegram. Sau ca trả 0%, mưa OFF, AUTO Hysteresis 70/40, bơm OFF. [Checklist LIVE](11_E2E_ACCEPTANCE.md)

Giữ lại kết quả fresh clone, build, APK và backup SQLite đã đạt. Chỉ chạy lại kiểm tra liên quan tới thay đổi mới hoặc ca thành viên. [Bằng chứng kỳ trước](EVIDENCE.md) · [Backup SQLite](02_BACKUP_AND_ROLLBACK.md)

## Kết quả nền ngày 10/12/2026

| Hạng mục | Kết quả |
|---|---|
| 1. Trạng thái | PARTIAL. Hệ thống tiếp tục chạy phiên bản AWS hiện tại. |
| 2. Source | Đã tập hợp source từ inventory FINAL 17 và thay đổi tracked chưa commit vào clone riêng. Source gồm Firmware, Web, Gateway, Node-RED, SQLite, Telegram, Python và Mobile. |
| 3. GitHub | Repo private baoan056788/IoT-flood-monitor. Baseline main e69f8296e59fa55cb96f92560ccf581f6730553e. Đã push feat/final-team-handover và mở [draft PR #3](https://github.com/baoan056788/IoT-flood-monitor/pull/3). |
| 4. Thành viên | luan2311 và vawntien đã có Write, không có lời mời chờ. |
| 5. AWS | Đã kiểm kê instance, chuẩn bị ma trận và policy mẫu. Chờ ánh xạ danh tính, MFA và duyệt cấp quyền riêng. |
| 6. SSH và Editor | SSH chủ dự án đã kiểm tra qua known_hosts. Editor bind loopback và thiếu adminAuth hiện tại. |
| 7. Realtime | Một producer esp32-01 tại một thời điểm. Tài liệu có quy trình đổi ca và hoàn tác. |
| 8. Windows | Setup, Initialize, Start, Check, Stop và Editor probe đã thử trên cùng Windows. Có cấu hình riêng cho host, user, key và ports. |
| 9. Fresh clone | Clone GitHub độc lập cùng máy và kiểm thử nhánh ứng viên. |
| 10. E2E | Đã kiểm tra HTTPS, APK, SSH và pipeline cách ly. Chưa chạy bộ ca LIVE trên production. |
| 11. Laptop thứ hai | Chưa nghiệm thu. |
| 12. Bảo mật | Đã quét các thành phần bàn giao và xác nhận DEVICE_PASSWD production tồn tại trong lịch sử. Chủ dự án giữ nguyên cấu hình hiện tại. |
| 13. Database | Đã tạo backup online SQLite, xác minh đọc được và giữ root-only trên EC2. |
| 14. Deployment | Flow và Gateway đầu vào khớp, Web và Nginx/systemd có sai khác, chưa thể gắn AWS với một source SHA. |
| 15. Thay đổi | Bổ sung source còn thiếu, pipeline setup Windows, cấu hình tunnel, kiểm tra Editor, file roles ứng dụng tùy chọn, mẫu policy và runbook. |
| 16. Hoàn thành | Kiểm kê, backup, chuẩn bị mã/luồng bàn giao, thử cài đặt, build và test cách ly. |
| 17. Còn lại | Quyền AWS và Linux thật, tài khoản ứng dụng, Editor, acceptance A–I, laptop thành viên, tag/Release và đồng bộ phiên bản. |
| 18. Checkpoint chủ dự án | Xác nhận ánh xạ email với GitHub, public key, vai trò Operator/Viewer và phạm vi AWS. Duyệt kế hoạch cấp quyền trước khi tạo danh tính hoặc chỉnh production. |
| 19. Bằng chứng | [Bằng chứng kiểm thử](EVIDENCE.md) · [Kiểm kê](01_SYSTEM_AUDIT.md) · [Backup](02_BACKUP_AND_ROLLBACK.md) · [Nghiệm thu](11_E2E_ACCEPTANCE.md) |
| 20. Quick Start | [Hướng dẫn cho cả nhóm](00_START_HERE.md) |
