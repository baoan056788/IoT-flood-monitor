# FINAL 12A · Controller chạy ngầm trong Wokwi LIVE

Kiểm thử ngày 07/12/2026 (UTC+7) trên Wokwi for VS Code, ESP32, SSH tunnel và Web Cloud LIVE bằng Operator.

| Kịch bản | Kết quả thực tế |
| --- | --- |
| Start khi Wokwi chưa có mẫu và Start lặp | PASS. Controller chạy ngầm, chờ Serial và tự chuyển Automatic. Hai lệnh Start giữ cùng PID, cửa sổ Python không xuất hiện. |
| Mưa, nước dâng và Hysteresis 70/40 | PASS. Gạt GPIO27 để nước dâng; tại 72,33% bơm đã bật và LED sáng. Khi tắt mưa, mẫu 40,37% còn ON, mẫu kế tiếp 39,39% đã OFF. Độ lệch quan sát 0,61 điểm phần trăm, so với 1,59 điểm trong lượt FINAL 12 trước. Bước giảm AUTO Hysteresis giới hạn xấp xỉ 1 điểm phần trăm. |
| Auto Drain | PASS. ACK từ ESP32, bơm chạy từ 26,89%, tự rút ADC về 0 rồi tắt. Web xác nhận tầng hầm khô. |
| Manual ON/OFF | PASS. ACK cả hai lệnh. Nước rút từ 39,39% xuống 26,89% và giữ mức sau OFF. |
| Chuyển Wokwi, Chrome và Telegram | PASS trong bố cục hai cửa sổ, giữ tab Wokwi hiển thị. Khi Telegram ở foreground, ADC vẫn được xác nhận tăng từ 72,33% lên 92,87%. |
| Mất và phục hồi Serial | PASS. Khi Pause Wokwi trong Auto Drain, controller chuyển sang Disconnected. Khi bật lại simulator, cùng PID tự tiếp tục rút nước mà không nhấn Resume trong Python. |
| Mất và phục hồi MQTT | PASS cho ngắt kết nối an toàn và tự phục hồi. Ngắt tunnel 16,05 giây, Web báo Offline, Serial mất mẫu và controller dừng ghi sau khoảng 2,8 giây. Sau khi tunnel trở lại, cùng PID tự xác nhận ADC lúc 87,30% rồi tiếp tục rút, Web nhận LIVE trở lại. Tự mô phỏng xuyên suốt thời gian mất AWS vẫn chưa được xác nhận vì lần này Serial cũng ngừng phát mẫu. |
| Restart Wokwi | PASS. Stop/Start simulator, cùng PID tự bắt lại mẫu Serial 0%, AUTO Hysteresis, bơm OFF. |
| Stop LIVE, debug tùy chọn | PASS. Stop dừng controller, supervisor, relay và tunnel cục bộ. VS Code/Wokwi vẫn mở. Tkinter xuất hiện khi khởi động với `-DebugController`, và chạy nền ở lần Start bình thường. |

Trong một lần Stop/Start toàn bộ LIVE, phiên Wokwi cũ kẹt ở **Connecting to MQTT…** dù relay và tunnel đã lắng nghe. Đã khôi phục bằng **Developer: Reload Window** trong workspace Wokwi Cloud rồi **Wokwi: Start Simulator**. Controller giữ PID, tự nhận lại Serial và Web hiển thị 0% với dữ liệu mới. Tình huống này khác với lượt ngắt riêng tunnel, vốn tự phục hồi.

Kiểm tra tự động **6/6 unit test PASS**. PowerShell đã kiểm tra cú pháp. Trạng thái controller ở `Check-IoT-LIVE.ps1` và log cục bộ, vì Web Cloud hiện không có kênh truyền trạng thái UI Automation từ máy Windows. Firmware, mạch, biến trở, Web, MQTT, Node-RED, Telegram và DEMO dùng bản hiện có.

Chạy `pwsh -NoProfile -File deploy/final-11/Start-IoT-LIVE.ps1` từ gốc repo. Nếu Wokwi đang dừng, chọn **Wokwi: Start Simulator** trong VS Code một lần. Khi tab Wokwi đang chạy, gạt GPIO27 để trình diễn; controller tự chờ khi Windows chưa cung cấp mục điều khiển biến trở. [Wokwi cho VS Code](https://docs.wokwi.com/vscode/getting-started) · [Windows UI Automation](https://learn.microsoft.com/en-us/windows/win32/api/uiautomationclient/nn-uiautomationclient-iuiautomation2)

Trích mẫu Serial, ACK và mốc khôi phục được lưu cục bộ trong thư mục `docs/final-12/evidence/`.

[Hướng dẫn Start, Check, Stop và debug](../../tools/simulation-controller/README.md)
