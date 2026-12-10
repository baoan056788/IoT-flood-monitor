# Bắt đầu vận hành IoT Flood Monitor

Bản này ghi quy trình cho thời điểm chủ dự án cấp quyền và xác nhận phiên bàn giao. Đọc [trạng thái hiện tại](FINAL_TEAM_HANDOVER_REPORT.md) trước khi bật LIVE.

1. **GitHub** — Đăng nhập GitHub bằng tài khoản riêng và xác nhận quyền truy cập repo private. Hỏi chủ dự án nhánh hoặc tag đã duyệt.
2. **Clone** — Mở PowerShell 7 và chạy:

   ~~~powershell
   git clone https://github.com/baoan056788/IoT-flood-monitor.git
   cd IoT-flood-monitor
   git switch --track origin/feat/final-team-handover
   ~~~

3. **Cài công cụ** — Chạy lệnh dưới đây. Nếu trình cài yêu cầu mở lại PowerShell, chạy lại từ thư mục clone.

   ~~~powershell
   ./deploy/final-11/Setup-Team-Environment.ps1 -InstallTools
   ~~~

4. **Nhận cấu hình riêng** — Chủ dự án cấp AWS theo [quyền AWS](05_AWS_ACCESS_CONTROL.md) và tunnel theo [SSH và Editor](06_SSH_AND_NODE_RED_ACCESS.md). Tạo cặp khóa trên laptop. Nhận file host key tin cậy và xác nhận fingerprint qua kênh riêng.
5. **Khởi tạo workspace** — Điền file deployment từ mẫu ngoài repo. Chạy [lệnh Initialize](08_WINDOWS_SETUP.md) và nhập bí mật qua lời nhắc bảo mật.
6. **Nhận ca LIVE** — Xác nhận trong kênh nhóm rằng người trước đã tắt simulator, cloud đã hết dữ liệu mới và bạn là người duy nhất nhận ca. Chạy:

   ~~~powershell
   ./deploy/final-11/Start-IoT-LIVE.ps1 -ConfirmProducerHandover
   ~~~

7. **Wokwi** — Trong cửa sổ VS Code của workspace cloud, mở Command Palette và chạy **Wokwi: Start Simulator**. Xử lý thông báo license theo giao diện Wokwi nếu có.
8. **Kiểm tra** — Đọc Serial để xác minh ESP32 đã xác thực. So thời gian telemetry trên Web/Mobile với thời gian hiện tại.

   ~~~powershell
   ./deploy/final-11/Check-IoT-LIVE.ps1 -Cloud | Format-Table -AutoSize
   ~~~

9. **Mở ứng dụng** — Đăng nhập bằng tài khoản riêng tại [Web Cloud](https://3-27-162-133.sslip.io/) hoặc cài Android từ [trang tải APK](https://3-27-162-133.sslip.io/download/). Sau khi chủ dự án bật xác thực Editor và cấp quyền riêng, chạy:

   ~~~powershell
   ./deploy/final-11/Open-NodeRED-Editor.ps1
   ~~~

10. **Kết thúc ca** — Thực hiện trình tự [chuyển ca](07_MULTI_MEMBER_LIVE_OPERATION.md), bấm **Wokwi: Stop Simulator**, rồi chạy:

    ~~~powershell
    ./deploy/final-11/Stop-IoT-LIVE.ps1
    ~~~

Người chỉ giám sát cần tài khoản Viewer và bước 9. Người kiểm tra AWS dùng danh tính riêng và lệnh trong mục 05. Người sửa source tạo nhánh riêng từ nhánh đã duyệt, chạy test ở mục 10 và mở Pull Request. [Xử lý lỗi](12_TROUBLESHOOTING.md)
