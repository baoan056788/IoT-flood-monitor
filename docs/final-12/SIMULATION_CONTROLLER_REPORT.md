# FINAL 12 · Python Simulation Controller

Kiểm thử ngày 07/12/2026 (UTC+7) với Wokwi for VS Code Community License, ESP32 đã xác thực, Web Cloud LIVE bằng Operator và bot Telegram của nhóm. Kết quả **8 PASS, 2 PARTIAL**. Cả hai mục PARTIAL liên quan đến tính liên tục khi mất kết nối hoặc chuyển cửa sổ.

## Kiến trúc

Controller Python/Tkinter đọc ADC, mực nước, mưa, bơm, chế độ và chiến lược từ các mẫu Serial ESP32 qua RFC2217 cục bộ ở `127.0.0.1:4001`. Khi mẫu còn mới, controller tính biến thiên mực nước = (lưu lượng vào theo công tắc mưa − lưu lượng ra theo trạng thái bơm) × thời gian mô phỏng. Mặc định nước vào 8 và bơm ra 4 điểm phần trăm mỗi giây mô phỏng, với tốc độ 0,5. Controller giới hạn mức ở 0–100%, ghi vào thanh trượt 0–1023 của **biến trở hiện hữu** qua Windows UI Automation và chờ ADC tiếp theo xác nhận.

ESP32 đọc GPIO34, điều khiển LED GPIO26 và gửi dữ liệu qua TCP relay, SSH tunnel và kiến trúc MQTT/Node-RED hiện hữu. Web LIVE dùng chính telemetry đó cho card, biểu đồ và 3D. Các lệnh điều khiển vẫn xuất phát từ Web Operator và cần ACK từ ESP32.

Wokwi hỗ trợ điều khiển biến trở bằng phím. Khi thử trực tiếp, Right tăng 4 ADC, Page Up và Page Down thay đổi ±408 ADC, End đưa lên 4095 và Home đưa về 0. Mẫu Left đầu tiên lẫn thao tác đặt focus nên chưa đo riêng được bước. Production dùng UI Automation có đích xác định để tránh gõ nhầm khi chuyển cửa sổ. API `set-control` được tài liệu hóa cho automation scenario của Wokwi CLI. [Biến trở Wokwi](https://docs.wokwi.com/parts/wokwi-potentiometer) · [Serial RFC2217](https://docs.wokwi.com/vscode/project-config) · [Automation scenarios](https://docs.wokwi.com/wokwi-ci/automation-scenarios)

## Kết quả E2E

| Ca | Kết quả | Bằng chứng |
| --- | --- | --- |
| 01 · Khô | PASS | ADC 0, 0%, không mưa, AUTO Hysteresis 70/40, bơm OFF. Web LIVE nhận telemetry mới và hiển thị tầng hầm khô. |
| 02 · Mưa làm nước dâng | PASS | Gạt GPIO27. ADC tự lên 180 (4,40%), rồi 376 (9,18%). Bơm tự bật ở mẫu 2926 (71,45%). |
| 03 · Mưa vượt khả năng bơm | PASS | Có mưa, LED và bơm vẫn ON. ADC tự lên 4095, Web LIVE đạt 100% và mặt nước Y=2,90 m. |
| 04 · Hysteresis 70/40 | PASS | Tắt mưa. Bơm giữ ON khi nước rút qua vùng giữa hai ngưỡng, rồi OFF tại mẫu 1573 (38,41%). Mức nước dừng tại đó. |
| 05 · Hysteresis 65/35 | PASS | Web nhận `SET_THRESHOLDS: APPLIED`. Bơm ON ở mẫu 2706 (66,08%) và OFF ở mẫu 1365 (33,33%). Đã trả cấu hình về 70/40 và nhận ACK. |
| 06 · Auto Drain | PASS | Web nhận `DRAIN: APPLIED` khi còn 38,41%. ESP32 bật bơm, ADC tự giảm về 0; bơm tự tắt và Web hiển thị khô. |
| 07 · Manual | PASS | GPIO25 ở MANUAL. Web nhận `PUMP_ON: APPLIED` và `PUMP_OFF: APPLIED`. Trời tạnh, nước giảm từ 33,33% xuống 18,97% rồi giữ nguyên khi bơm OFF. |
| 08 · Mất kết nối AWS | PARTIAL | Ngắt tunnel có kiểm soát trong 16,2 giây. Web báo Offline và khóa điều khiển. Mẫu Serial đầy đủ ngừng đến, nên controller tạm dừng. Supervisor được khởi động lại, MQTT nối lại, Web lấy mẫu mới 78,49%. Controller tiếp tục sau Resume. Chưa xác nhận được biến trở vẫn tự chạy xuyên suốt lúc mất AWS. |
| 09 · Chuyển cửa sổ | PARTIAL | Controller tiếp tục thay đổi ADC trong đoạn Chrome Operator ở foreground và nhận ACK đổi chiến lược. Khi UIA không đọc được đích ở lượt đầu, controller dừng an toàn. Telegram được mở để đối chiếu tin nhắn; chưa đo được đoạn biến trở đang đổi khi Telegram ở foreground. |
| 10 · Telegram LIVE | PASS | Bot nhận E01 ngập 71,45%, E02 bật bơm, E05 phục hồi 38,41%, E03 tắt bơm và E04 hết nước 0% trong chu trình. Tạm tắt Telegram trong các lượt chỉnh ngưỡng và debug sau đó để tránh gửi thêm; đã bật lại LIVE, DEMO vẫn tắt, hàng đợi bằng 0. |

Mức dừng quan sát được thấp hơn ngưỡng đặt **1,59 điểm phần trăm** ở 70/40 và **1,67 điểm phần trăm** ở 65/35. Đây là độ chênh tại mẫu Serial đầu tiên ghi nhận bơm OFF khi biến trở đang đi theo bước. Khoảng thời gian giữa các mẫu và bước thay đổi vị trí đều ảnh hưởng đến phép đo.

Trích mẫu Serial và Web LIVE, tọa độ Y, mốc ngắt tunnel và ảnh từng giai đoạn được lưu cục bộ trong thư mục `docs/final-12/evidence/`.

## Tệp và kiểm tra

- `tools/simulation-controller/` gồm `controller.py`, `wokwi_input.py`, `config.json`, `requirements.txt`, `Start-Simulation.ps1`, `Stop-Simulation.ps1`, `README.md` và `tests/test_controller.py`.
- `docs/final-12/` gồm báo cáo và bộ ảnh, trích mẫu thực nghiệm.
- Unit test Python **5/5 PASS**. Source firmware, sơ đồ Wokwi, Web, Mobile và cấu hình triển khai chính thức giữ nguyên trong FINAL 12. Không commit/push.

## Bàn giao

Mở workspace Wokwi Cloud dùng biến trở, chạy simulator và giữ tab **Wokwi Simulator** mở. Từ gốc repo chạy `pwsh -File tools/simulation-controller/Start-Simulation.ps1 -Automatic`. Trong bản trình diễn, gạt công tắc mưa GPIO27 phía trên để bắt đầu; tắt mưa để nước rút theo trạng thái bơm thật. Hysteresis có thể dừng khi còn nước dưới ngưỡng 40%; chọn Auto Drain từ Web để rút về 0.

Nhấn **Pause** hoặc **Manual** để xoay biến trở bằng tay. Nhấn **Start / Resume** sau khi Serial có mẫu mới và Wokwi đang hiển thị biến trở. Nhấn **Stop** hoặc chạy `pwsh -File tools/simulation-controller/Stop-Simulation.ps1` để đóng controller. Mất Serial, mẫu cũ hoặc sai lệch khi chờ xác nhận ADC sẽ tạm dừng; nếu Windows không cung cấp thanh trượt Wokwi, controller chờ đích hợp lệ. Log cục bộ tại `%LOCALAPPDATA%\IoT-Final11\simulation-controller\runtime.jsonl`.

Trạng thái bàn giao đã đối chiếu trên Serial và Cloud LIVE: **ADC 0, 0%, không mưa, AUTO Hysteresis 70/40, bơm OFF**, controller Automatic.
