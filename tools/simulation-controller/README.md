# Wokwi LIVE · Python Simulation Controller

Controller đọc ADC, mưa và bơm của ESP32 qua Serial RFC2217 cục bộ. Nó tính lượng nước vào trừ lượng nước bơm ra, điều chỉnh đúng thanh trượt biến trở Wokwi qua Windows UI Automation và chờ ADC xác nhận. ESP32 vẫn quyết định trạng thái bơm và gửi MQTT qua tunnel hiện có.

## Khởi động và dừng LIVE

Từ gốc repository, trên Windows chạy:

```powershell
pwsh -NoProfile -File deploy/final-11/Start-IoT-LIVE.ps1
pwsh -NoProfile -File deploy/final-11/Check-IoT-LIVE.ps1
pwsh -NoProfile -File deploy/final-11/Stop-IoT-LIVE.ps1
```

Lệnh Start mở workspace Wokwi Cloud nếu Serial chưa lắng nghe. Nếu simulator đang dừng, chọn **Wokwi: Start Simulator** trong VS Code. Khi simulator đã chạy, chỉ cần mở Web Cloud LIVE và gạt công tắc mưa GPIO27. Giữ tab **Wokwi Simulator** hiển thị trong VS Code. Controller chạy ngầm ở chế độ Automatic và tự tiếp tục khi có lại mẫu Serial mới khớp với vị trí biến trở. Nếu VS Code ẩn tab, phiên Windows bị khóa hoặc UI Automation không xác minh được biến trở, controller chờ. Lệnh Stop chỉ dừng các tiến trình LIVE cục bộ của project. Wokwi, Web và tài nguyên AWS vẫn mở theo phiên hiện tại.

Lệnh Check đọc nhịp sống của controller, PID, mẫu Serial và các cổng Wokwi/relay/tunnel. Log ở %LOCALAPPDATA%\IoT-Final11\simulation-controller\runtime.jsonl. Cấu hình tốc độ ở config.json. Khi ESP32 chạy AUTO Hysteresis và nước đang rút, controller giới hạn mỗi bước xấp xỉ một điểm phần trăm vì firmware hiện không gửi ngưỡng đang dùng trên Serial. Manual và Auto Drain vẫn rút theo tốc độ mô phỏng đã cấu hình.

Sau khi Stop toàn bộ LIVE rồi Start lại, nếu simulator cũ kẹt ở **Connecting to MQTT…** dù relay và tunnel đã lắng nghe, chọn **Developer: Reload Window** trong workspace Wokwi Cloud rồi **Wokwi: Start Simulator**. Controller tự nhận lại Serial.

Khi mất kết nối AWS, Web LIVE có thể báo Offline. Nếu Wokwi vẫn phát mẫu Serial mới, controller có thể mô phỏng cục bộ. Trong lượt thử thực tế, Serial ngừng phát khi mất tunnel, nên controller đã tạm dừng và tự tiếp tục sau khi nhận lại mẫu hợp lệ.

## Khi cần thao tác thủ công hoặc debug

Dừng riêng controller bằng pwsh -File tools/simulation-controller/Stop-Simulation.ps1, sau đó xoay biến trở trực tiếp. Mở Tkinter bằng pwsh -File tools/simulation-controller/Start-Simulation.ps1 -DebugUI. Debug UI có **Start / Resume**, **Pause**, **Manual** và **Stop**. Thêm -Automatic nếu muốn giao diện debug bắt đầu ngay ở chế độ Automatic. Để trở lại chạy ngầm, đóng cửa sổ debug và chạy lại Start-IoT-LIVE.ps1.

Lần đầu, launcher dùng Python cài trên máy để tạo môi trường cục bộ và cài phụ thuộc. Unit test chạy bằng python -m unittest discover -s tools/simulation-controller/tests -v.

[Wokwi cho VS Code](https://docs.wokwi.com/vscode/getting-started) · [Serial RFC2217](https://docs.wokwi.com/vscode/project-config)
