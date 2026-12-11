# Trình diễn IoT Flood Monitor Local

Mở PowerShell 7 tại repo. Cần Git, Node.js 22+, VS Code, Python, PlatformIO và Wokwi extension. Dùng Android Emulator đã có hoặc điện thoại USB với ADB. Flutter và Android SDK chỉ cần khi tự build APK.

~~~powershell
git clone --branch feat/final-team-handover https://github.com/baoan056788/IoT-flood-monitor.git
cd IoT-flood-monitor
./deploy/local/Setup-IoT-Local.ps1
./deploy/local/Start-IoT-Local.ps1
./deploy/local/Check-IoT-Local.ps1 | Format-Table -AutoSize
~~~

Setup build esp32dev_qa. Start mở checkout đang dùng. Trong đúng cửa sổ đó, chạy **Wokwi: Start Simulator**, dùng diagram.json và wokwi.toml sẵn có. Chủ máy tự quyết định Workspace Trust và xử lý license Wokwi nếu cần. Local và Cloud dùng cửa sổ Wokwi, cổng Serial, MQTT và khóa Controller riêng.

Python Controller chạy ngầm ở chế độ Automatic ngay khi khởi động Local. Controller chờ Serial RFC2217 cổng 4000 và tự hoạt động khi nhận được mẫu ESP32 mới hợp lệ. Khi Wokwi dừng hoặc mất kết nối, Controller chờ mẫu mới rồi tự phục hồi. Giữ tab Wokwi Simulator hiển thị để Windows UI Automation nhận đúng biến trở.

Chỉ thêm `-DebugController` khi muốn hiện cửa sổ Controller. Debug Local vẫn tự vào Automatic. Tham số này chỉ có hiệu lực khi khởi động supervisor mới. `tools/simulation-controller/Start-Simulation.ps1` là launcher riêng của LIVE Cloud, dùng cổng 4001. Local khởi động Controller qua `Start-IoT-Local.ps1`.

Nếu thấy `Waiting for fresh Serial`, kiểm tra Wokwi đang chạy và terminal Serial có số đo ESP32 mới. Nếu Wokwi đang Pause, bấm nút chạy tiếp **trên Wokwi**. Controller sẽ tự nối lại, không cần bấm **Start / Resume** trong cửa sổ Debug.

| Thành phần | Địa chỉ |
|---|---|
| Web 3D | http://localhost:5173/login/ |
| Node-RED | http://127.0.0.1:1880/ |
| Mobile Gateway | http://127.0.0.1:8092 qua ADB reverse |
| Aedes | tcp://127.0.0.1:28870 |
| Web MQTT qua Vite/Gateway | ws://localhost:5173/mqtt |
| Wokwi Serial | rfc2217://127.0.0.1:4000 |

`vite preview` chỉ phục vụ giao diện. Khi chạy LIVE Local, dừng preview nếu nó đang giữ cổng 5173 rồi dùng `Start-IoT-Local.ps1` để nạp cả Aedes, Gateway và Node-RED. Web đã đăng nhập dùng `ws://localhost:5173/mqtt`. Wokwi dùng MQTT TCP qua `host.wokwi.internal:28870`.

Trên máy nghiệm thu, VS Code/Wokwi mở RFC2217 TCP 4000 ở địa chỉ ::. Windows Firewall đang thực thi rule `IoT-Final-Local-Wokwi-RFC2217-NonLoopback` cho mọi network profile. Rule chỉ chặn kết nối inbound TCP 4000 từ địa chỉ ngoài loopback IPv4/IPv6. Python Controller tiếp tục dùng 127.0.0.1. Check-IoT-Local.ps1 vẫn cảnh báo dựa vào địa chỉ bind.

Xem rule và các bộ lọc. Rollback chỉ xóa đúng rule Local đã thêm. Chạy lệnh rollback trong PowerShell Administrator khi cần khôi phục policy trước đó.

~~~powershell
Get-NetFirewallRule -PolicyStore ActiveStore -Name IoT-Final-Local-Wokwi-RFC2217-NonLoopback
Get-NetFirewallRule -PolicyStore ActiveStore -Name IoT-Final-Local-Wokwi-RFC2217-NonLoopback | Get-NetFirewallAddressFilter
Remove-NetFirewallRule -PolicyStore PersistentStore -Name IoT-Final-Local-Wokwi-RFC2217-NonLoopback
~~~

Đăng nhập bằng operator hoặc viewer. Mật khẩu Local nằm trong %LOCALAPPDATA%\IoT-Final-Local\local-accounts.json. Giữ file trên máy. Start giữ lại SQLite Local. IOT_FREEZE_LOCAL_HOME cho phép dùng một runtime Local đã chuẩn bị trên chính máy đó.

### Android

Giải nén Flood-Monitor-Local.apk từ bộ bàn giao và dùng serial hiển thị bởi adb devices:

~~~powershell
adb -s emulator-5554 reverse tcp:8092 tcp:8092
adb -s emulator-5554 install -r .\Flood-Monitor-Local.apk
adb -s emulator-5554 shell am start -n com.huit.group03.floodmonitor.local/com.huit.group03.floodmonitor.MainActivity
~~~

APK debug có package .local, chỉ kết nối Gateway loopback qua ADB reverse. Nếu muốn tự build, chạy Setup-IoT-Local.ps1 -BuildAndroid, sau đó Start-IoT-Local.ps1 -Android -AndroidSerial với serial tương ứng.

### Trình tự bảo vệ

Thanh điều hướng có Tổng quan, Dữ liệu, Lịch sử & Thống kê và Cài đặt. Mô hình 3D và biểu đồ mực nước nằm trong Tổng quan. Dùng **Góc nhìn** để chọn Tủ điều khiển IoT, Thước và đầu dò hoặc Hố thu nước. Khi bỏ chọn **Hiển thị nhãn thiết bị**, đồng hồ trên tủ và thước vẫn hoạt động. Đồng hồ LIVE hiển thị `--` khi chưa có dữ liệu hợp lệ.

1. DEMO. Kiểm tra mô hình 3D/camera, đặt 0%, AUTO Hysteresis 70/40 và mưa 100%. Bơm bật khi qua 70%. Theo dõi đỉnh 90–95%, tắt mưa, kiểm tra bơm giữ ON trong vùng trễ rồi OFF ở 40% hoặc thấp hơn. Thử Pause, Resume, Reset, Replay và tốc độ. So DEMO Web/Mobile tại 55% và 80%, kiểm tra LIVE tách biệt.
2. LIVE. Mở Wokwi Serial và đợi Wi-Fi, MQTT, Authentication PASS và ONLINE. Khởi đầu 0%, khô, AUTO Hysteresis 70/40. Bật mưa từ Mobile. Quan sát biến trở và công tắc Wokwi. Kiểm tra 50% OFF, qua 70% ON, tắt mưa ở 85–95%, 60% vẫn ON, dưới 40% OFF.
3. Chọn Auto Drain và đợi nước về 0% và bơm OFF. Đổi MANUAL, đặt mức khoảng 80%, bật bơm từ Mobile và ghi ACK. Tắt bơm ở khoảng 50%, ghi ACK và so trạng thái hai client.
4. Đổi AUTO Hysteresis 65/35. Kiểm tra bật quanh 67%, tắt khi xuống 35%. Khôi phục 70/40. Kiểm tra bốn flow, quyền Operator/Viewer, khả năng phục hồi sau khi mất telemetry, 8 KPI, 2 biểu đồ và sự kiện. Dùng đúng khoảng thời gian và nguồn.
5. Telegram Local mặc định tắt trên máy chưa cấu hình. Tệp ngoài repo `%LOCALAPPDATA%\IoT-Final-Local\telegram.local.json` nhận các trường `enabled`, `token`, `chatId` và `username`. Chỉ dùng bot và người nhận cá nhân đã được phép. Khởi động lại Local để nạp tệp, rồi đăng nhập Web bằng tài khoản operator và kiểm tra trạng thái **Sẵn sàng**. Card hiển thị trạng thái gửi và hai công tắc cho LIVE và DEMO. Giữ tệp cấu hình trên máy và ngoài bộ bàn giao. [Hướng dẫn cấu hình](../final-09/TELEGRAM_SETUP_GUIDE.md)
6. Trả về 0%, khô, AUTO Hysteresis 70/40 và bơm OFF. Giữ Web, Mobile, Wokwi/Serial, Node-RED và Controller đang mở. Khi cần dừng, dừng simulator trong VS Code rồi chạy Stop-IoT-Local.ps1.

Sau khi đổi chế độ, lệnh tiếp theo có thể chờ ngắn để status và telemetry MQTT hội tụ. Chỉ xác nhận điều khiển từ xa khi nhận APPLIED và Serial báo trạng thái mới. Nếu tiếp tục báo CONTROLLER_UNAVAILABLE, kiểm tra đúng tab Wokwi Simulator, Controller Automatic và Serial mới. Ghi nhận ca điều khiển từ xa chưa đạt nếu phải thao tác công tắc trong Wokwi.

[Hướng dẫn Cloud riêng](00_START_HERE.md)
