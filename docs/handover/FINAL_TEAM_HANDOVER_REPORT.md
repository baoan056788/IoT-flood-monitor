# PARTIAL — Báo cáo bàn giao hệ thống IoT Flood Monitor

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
