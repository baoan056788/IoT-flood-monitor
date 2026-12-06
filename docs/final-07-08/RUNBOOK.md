# FINAL 07–08 — Local QA và trình diễn

> Tài liệu lưu lịch sử FINAL 08. Xem [hướng dẫn Telegram hiện hành](../final-09/TELEGRAM_DEMO_RUNBOOK.md) cho FINAL 09.


Mở card **Thông báo Email** ngay trên Tổng quan. Danh sách tối đa 10 địa chỉ được lưu qua API local, còn SMTP credential nằm trong `.env`. Dùng **Cài đặt** cho kết nối MQTT và **Dữ liệu** cho nhật ký. Xem [nghiệm thu giao diện](FINAL-UI-POLISH.md), [quy trình browser thủ công](BROWSER_MANUAL.md) và [sơ đồ dùng khi bảo vệ](CLOSURE_DIAGRAMS.md).

Để nạp Serial RFC2217, dùng lệnh **Wokwi: Start Simulator** từ Command Palette với profile QA. Khi cổng 4000 mở, chạy `python tests/firmware/capture-wokwi-serial.py docs/final-07-08/closure-20261203/evidence/serial-new.txt 180` từ thư mục gốc với Python có PySerial. Dùng tên file mới. Giữ cửa sổ Wokwi hiển thị. Đối với L20, đặt AUTO DRAIN và kiểm tra LED nằm trong khung trước khi dừng broker QA, rồi xác minh LED ON và OFF trong cùng lần chạy. Sau khi mở lại broker, cần auth và collect mới từ cùng firmware đang chạy.

> Cập nhật FINAL 08-FINAL: Wokwi đã chạy thật và truyền telemetry; blocker license lịch sử ở phần dưới đã được thay bằng bằng chứng runtime mới trong [REPORT.md](REPORT.md). **Email/Gmail SMTP là nền tảng chính**: cấu hình local, chạy `node tools/email-config.mjs --status`, `--probe-tls`, `--verify` trong node-red, restart QA, rồi tạo E01–E05 từ Wokwi thật và xác minh hộp thư. Xem [EMAIL-NOTIFICATION.md](../EMAIL-NOTIFICATION.md). Telegram mặc định tắt, không tiếp tục cấu hình. **Không khởi động emulator trong đợt nghiệm thu Wokwi.** Hướng dẫn emulator dưới đây chỉ giữ cho lịch sử QA riêng biệt.

Chạy tại `D:\HK2\IOT\DA_IoT\iot-flood-monitor-final`. Không dùng broker công cộng để thử lệnh. Các terminal dưới đây là tiến trình lâu dài; nếu port đang dùng, kiểm tra owner trước khi khởi động thêm. Broker cũ trên 28860 không thuộc profile này.

## Khởi động

Terminal 1 (broker loopback memory-only):

```powershell
cd D:\HK2\IOT\DA_IoT\iot-flood-monitor-final\node-red
npm ci
npm run qa:broker
```

Terminal 2 (Node-RED editor 127.0.0.1:1881, flow runtime tách khỏi source):

```powershell
cd D:\HK2\IOT\DA_IoT\iot-flood-monitor-final\node-red
npm run qa:start
```

Terminal 3 (Web DEMO/LIVE):

```powershell
cd D:\HK2\IOT\DA_IoT\iot-flood-monitor-final\web
npm ci
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Mở http://127.0.0.1:5173/. LIVE endpoint là `ws://127.0.0.1:28871/mqtt`; TCP phía Node-RED là `127.0.0.1:28870`. Không nhập cổng TCP 28870 vào ô WebSocket. Node-RED không cần một WebSocket bridge riêng vì broker QA đã cung cấp MQTT-over-WebSocket; Node-RED publish các topic app trên cùng broker.

## Trình diễn DEMO

Chọn DEMO. Chọn HYSTERESIS, chạy Full Auto: bật bơm ở ≥70%, tạnh rồi dừng ở 40%. Chọn AUTO DRAIN cơ bản: có nước bật bơm và rút về 0. Chọn mưa cực lớn: dùng Guided, nhấn Next tại từng checkpoint; chỉ ra nước vẫn tăng khi bơm ON vì 8 vào lớn hơn 4 ra, rồi tạnh và bơm rút về 0. Full Auto đi qua các checkpoint tự động; Guided chờ người thuyết trình xác nhận.

Thử slider 0–100% và năm preset. 25% làm net −2 khi bơm đủ nước; 50% cân bằng; 75% net +2; 100% net +4. Đơn vị là điểm phần trăm mực nước mỗi giây mô phỏng. DEMO tự chạy độc lập, không yêu cầu MQTT và không gửi lệnh tới ESP32. Giải thích LED/đường ống và gauge theo cùng state; cảnh 3D là minh họa, không phải mô phỏng chất lưu được hiệu chuẩn.

## LIVE với emulator (không phải ESP32)

Chỉ chạy khi Wokwi/ESP32 cùng device id đã dừng:

```powershell
cd D:\HK2\IOT\DA_IoT\iot-flood-monitor-final
node node-red/tools/qa-device.mjs
```

Emulator được gắn nhãn `EMULATED-UI-QA`, có HTTP fixture nội bộ http://127.0.0.1:1882/state; không đưa session key ra HTTP. Nó xác thực qua Node-RED thật và publish collect thật lên broker QA. Chuyển Web sang LIVE và Connect. ONLINE ở đây chỉ xác nhận **emulator** đang fresh qua pipeline, không xác nhận ESP32 chạy.

```powershell
Invoke-RestMethod http://127.0.0.1:1882/state -Method Post -ContentType application/json -Body '{"water":50,"rain":true,"mode":"AUTO"}'
```

Ở LIVE, gauge giữ 50 dù bơm ON cho đến mẫu mới. Rain chỉ Boolean; không có slider cường độ thật. Kiểm tra timestamp/freshness. Với dữ liệu ngừng phát >10 giây, telemetry thành stale và số đo không còn hiệu lực; MQTT Connected riêng lẻ không chứng minh thiết bị ONLINE.

Chạy acceptance tự động (có gửi lệnh **tới emulator** trên loopback):

```powershell
node web/scripts/qa-acceptance.mjs
```

Script kiểm tra HYSTERESIS/DRAIN/MANUAL/rain/stale/reconnect và soak khoảng 65 giây, ghi evidence. Sau trình diễn **Ctrl+C terminal qa-device** để tránh để LIVE giả lập online khi chuẩn bị kết nối Wokwi. Broker/Node-RED/Web có thể tiếp tục chạy; editor QA chỉ sửa bản sao runtime.

## Wokwi thực tế — đang BLOCKED

Thông báo quan sát: `Your Wokwi license has expired`. Trong VS Code dùng `F1 → Wokwi: Request a New License` và hoàn tất kích hoạt hợp lệ. Không thay/xóa file license để bỏ kiểm tra.

Sau kích hoạt, dừng emulator; build `pio run -e esp32dev_qa`, dùng `wokwi.toml` hiện có trỏ firmware QA `.bin/.elf`. Firmware dùng `host.wokwi.internal:28870`; cần Wokwi VS Code local network gateway truy cập broker host. Nếu kết nối thất bại, kiểm tra gateway trước, không đổi về broker công cộng. Bản build `esp32dev` mặc định không phải profile thử nghiệm cách ly.

Chạy simulator trong đúng workspace. Chỉnh biến trở GPIO34 và rain switch GPIO27; GPIO25 HIGH là AUTO, LOW là MANUAL. LED GPIO26 đại diện bơm. Kiểm tra 70/40, sau đó AUTO DRAIN ADC>0/0, MANUAL ON/OFF, ngắt kết nối và reconnect. Biến trở không tự giảm theo LED; cần tự chỉnh khi mô phỏng nước rút. Web tuyệt đối không tự làm giảm mức nước LIVE.

## Regression và nghiệm thu còn lại

```powershell
cd D:\HK2\IOT\DA_IoT\iot-flood-monitor-final\web
npm test
npm run build
node scripts/qa-simulation-stability.mjs
cd ..\node-red
npm test
cd ..
node tests/firmware/validate.mjs
pio run -e esp32dev -e esp32dev_qa
```

Native C++ test cần compiler C++17 và include path `include`; tại máy nghiệm thu dùng MSVC. Kết quả hiện có không cần chạy lại nếu source tương ứng không đổi.

Tiếp theo: nghiệm thu thiết bị thực cùng thành viên 2 và browser LIVE, chụp screenshot cuối, console/WebGL, render soak ≥600 giây. Không gán kết quả emulator hoặc engine tăng tốc cho E2E phần cứng hay benchmark GPU. DEMO V2 freeze lịch sử giữ nguyên phạm vi bằng chứng cũ; thay đổi integration hiện tại được báo cáo riêng.
