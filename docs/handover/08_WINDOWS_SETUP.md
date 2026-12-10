# Cài đặt trên Windows

Chạy PowerShell 7 tại gốc clone. Script Setup kiểm tra công cụ, cài từ lockfile, thiết lập venv controller, kiểm tra/chọn PlatformIO CLI và cài extension VS Code còn thiếu. Cài OpenSSH Client từ Optional Features nếu còn thiếu. Chỉ dùng -Mobile khi cần build Android. Wokwi có thể yêu cầu license/đăng nhập thủ công.

~~~powershell
./deploy/final-11/Setup-Team-Environment.ps1 -InstallTools
$connection = Join-Path $env:LOCALAPPDATA 'iot-member-connection.json'
Copy-Item ./deploy/final-11/deployment.example.json $connection
notepad $connection
~~~

Điền SshHost, SshUser, KeyPath tuyệt đối và Origin theo thông tin được cấp. SshLocalPort là cổng tunnel trên Windows, BrokerPort là cổng nội bộ EC2. Giữ relay 28872 và RFC2217 4001 cho firmware và controller hiện tại. EditorPort là đích nội bộ đã cấp.

## Kiểm tra dịch vụ và Editor

Giữ MemberLiveEnabled là false và chọn EditorPort 1882 theo cấu hình bàn giao. Sau khi chủ dự án cấp SSH và bật proxy Editor, chạy:

~~~powershell
$trusted = Join-Path $env:USERPROFILE '.ssh/iot-hosts-approved'
$fingerprint = Read-Host 'Fingerprint SHA256 do chu du an xac nhan'
./deploy/final-11/Initialize-Team-Config.ps1 -AccessOnly -ConnectionFile $connection -TrustedHostKeyFile $trusted -HostFingerprint $fingerprint
./deploy/final-11/Check-IoT-LIVE.ps1 -Cloud -RemoteStatus | Format-Table -AutoSize
./deploy/final-11/Open-NodeRED-Editor.ps1 -ProbeOnly
./deploy/final-11/Open-NodeRED-Editor.ps1
~~~

## Khởi tạo workspace LIVE sau khi có quyền MQTT

Chỉ dùng file kết nối được chủ dự án xác nhận có đích MQTT giới hạn và MemberLiveEnabled=true. Việc này cần quyền từ server. Trên máy đã chạy AccessOnly, giữ cùng SSH user, key và fingerprint khi nâng cấp. Chưa phân phối firmware chứa mật khẩu hoặc token controller chừng nào đường MQTT giới hạn chưa được duyệt.

~~~powershell
$trusted = Join-Path $env:USERPROFILE '.ssh/iot-hosts-approved'
$fingerprint = Read-Host 'ED25519 SHA256 fingerprint do chu du an xac nhan'
$devicePassword = Read-Host 'Mat khau thiet bi do chu du an cap' -AsSecureString
$controllerToken = Read-Host 'Token controller do chu du an cap' -AsSecureString
./deploy/final-11/Initialize-Team-Config.ps1 -ConnectionFile $connection -TrustedHostKeyFile $trusted -HostFingerprint $fingerprint -DevicePassword $devicePassword -ControllerToken $controllerToken
~~~

ControllerToken dùng cho điều khiển môi trường từ Web/Mobile. Có thể bỏ đối số nếu chỉ kiểm tra Serial hoặc điều khiển trong Wokwi và đã được chủ ca đồng ý. Initialize kiểm tra pinned SSH, chạy test controller, build profile esp32dev_cloud và tạo workspace. Firmware, ELF và token nằm ngoài Git trong %LOCALAPPDATA%\IoT-Final11. Giữ các file này trong tài khoản Windows của người được cấp. Nếu đã có workspace LIVE, dừng phiên và lưu trữ thư mục runtime theo hướng dẫn chủ ca trước khi khởi tạo lại.

~~~powershell
./deploy/final-11/Start-IoT-LIVE.ps1 -ConfirmProducerHandover
./deploy/final-11/Check-IoT-LIVE.ps1 -Cloud | Format-Table -AutoSize
./deploy/final-11/Open-NodeRED-Editor.ps1
./deploy/final-11/Stop-IoT-LIVE.ps1
~~~

Start mở VS Code nếu chưa có simulator, sau đó người vận hành chạy Wokwi: Start Simulator. Stop dừng các helper thuộc phiên local; bấm Stop Simulator trong VS Code trước khi bàn giao. Check đánh PASS khi có bằng chứng mà lệnh kiểm tra được, ví dụ PID listener hoặc HTTPS. Các bước như xác thực firmware, Mobile API và Telegram vẫn cần thực hiện ca kiểm thử tương ứng.
