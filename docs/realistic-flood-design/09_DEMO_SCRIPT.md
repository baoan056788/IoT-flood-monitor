# 09 · Kịch bản trình diễn và tái kiểm tra

## Cách nhanh nhất trên Windows

Tại gốc worktree mới, dùng PowerShell 7, Node.js 22 trở lên và npm hoạt động. Đã cài dependencies ở máy thử. Các cửa sổ lệnh cần dùng đúng worktree.

~~~powershell
# Chỉ cài nếu chưa có dependencies trong workspace thử
npm.cmd --prefix web ci --no-audit --no-fund
npm.cmd --prefix web run dev -- --port 5198
~~~

Mở http://127.0.0.1:5198/ và chọn DEMO. Không cần tài khoản cho trang độc lập. Cấu hình thông báo, lịch sử máy chủ, đồng bộ và LIVE cần bộ dịch vụ đầy đủ. Ở máy đã kiểm tra, npm hệ thống lỗi @tufjs/models. Đã dùng npm-cli.js từ bộ Node v22 có sẵn để cài. Có thể chạy trực tiếp sau khi đã cài bằng lệnh sau.

~~~powershell
Push-Location web
node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5198
Pop-Location
~~~

## Năm phút bảo vệ

1. **0–1 phút.** Chỉ rãnh, hố và đầu đo quay xuống. Chọn Chạy tự do, Thủ công, tắt mưa và relay. Mở Điều chỉnh thử nghiệm. Đặt 42 cm. Giải thích d = 108 cm và 70% hố, vẫn dưới sàn 18 cm.
2. **1–2 phút.** Đặt 60 rồi 61 rồi 90 cm. Dừng ở từng mức. Cùng 100% hố nhưng sàn lần lượt 0, 1 và 30 cm. So sánh 864 L với 1.682,1 L và 25.407 L. Đầu đo thật ±2 cm nên mốc 1 cm chỉ minh họa.
3. **2–3 phút.** Reset, chọn Hysteresis và Guided Demo, bấm bắt đầu rồi Bước tiếp tại mỗi điểm dừng. Quan sát ON ở 42, giữ lệnh trong dải, OFF khi về 24 cm. Bật X-ray Pipe để chỉ đường xả. Auto Camera có thể tiếp tục sau khi xoay.
4. **3–4 phút.** Auto Drain cơ bản dừng 12 cm. Thử bật tay ở mức thấp, relay vẫn tắt. Chọn Auto Drain — Mưa vượt công suất, quan sát 4 L/s vào nhưng chỉ 1,5 L/s ra. Mưa dừng thì nước rút.
5. **4–5 phút.** Mở bảng kiểm tra host (lưu nội bộ), [ảnh](08_TEST_AND_ACCEPTANCE_REPORT.md) và thử đồng bộ (lưu nội bộ). Đối chiếu thêm bản ghi LIVE (lưu nội bộ) và Dart (lưu nội bộ). Không dùng ảnh Flutter widget để giới thiệu là Android.

## Local đầy đủ, tách dữ liệu cũ

Dùng thư mục thử riêng chưa chứa cấu hình Telegram hoặc dữ liệu đang vận hành. Chạy Setup trên bản sao làm việc khi cần cài lại npm, không chạy trong lúc server đang dùng cùng node_modules. Cần VS Code, PlatformIO và Wokwi kết nối được host.wokwi.internal. Phiên thử dùng Community License có sẵn, không cần mua thêm trong lượt này. Cổng 1880, 4000, 5173, 8092, 28870 phải rảnh.

~~~powershell
$env:IOT_FREEZE_LOCAL_HOME = Join-Path $env:LOCALAPPDATA 'IoT-Flood-Sump-QA'
./deploy/local/Setup-IoT-Local.ps1
./deploy/local/Start-IoT-Local.ps1 -NoOpen
./deploy/local/Check-IoT-Local.ps1
~~~

Mở http://localhost:5173/login/ và http://127.0.0.1:1880/. Tài khoản thử được launcher tạo trong local-accounts.json của runtime riêng. Không đăng thông tin đăng nhập. Chọn **Đồng bộ với Mobile** rồi đổi mức từ mỗi đầu. Khởi động VS Code tại đúng thư mục chứa wokwi.toml, đóng tab mô phỏng cũ khi sơ đồ đổi, mở **Wokwi: Start Simulator**, giữ tab hiển thị. Nếu 4000 chưa lắng nghe thì LIVE phải chờ. Không chuyển sang broker công khai.

- Xác nhận Serial SUMP2 lúc khô và LED tắt. Dùng bảng Môi trường Wokwi đặt các điểm CSV, giữ ít nhất hai chu kỳ khi đổi mức lớn. So khớp raw, seq, h, phao, relay, Collect và thông báo. Kiểm tra tại 24 cm theo chiều giảm. Kiểm tra cả lệnh bị khóa. Gạt loss xuống GND, giữ qua hai chu kỳ để thấy NO_SIGNAL, phục hồi sau khi ENABLE cao. Thử Pause/Resume và kiểm tra trong controller/status.json, runtime.jsonl. Không ghi thẳng MQTT thay cho các bước này.
- Khi có Android SDK và emulator, thêm -BuildAndroid cho Setup rồi -Android cho Start. ADB reverse đưa cổng 8092 về loopback. Thử điều khiển chéo, đăng nhập Viewer, refresh, đóng mở ứng dụng và chụp ảnh.
- Dừng Local bằng cùng biến môi trường. Dừng Wokwi riêng trong VS Code.

~~~powershell
./deploy/local/Stop-IoT-Local.ps1
~~~

## Tái chạy test

~~~powershell
pio run -e esp32dev_qa
node tests/firmware/validate.mjs
python -m unittest discover -s tools/simulation-controller/tests -v
# C++17 với Zig 0.13, hoặc trình biên dịch tương đương
zig c++ -std=c++17 -Iinclude tests/firmware/sensor.test.cpp -o sensor.exe
./sensor.exe
zig c++ -std=c++17 -Iinclude tests/firmware/pump-control.test.cpp -o pump.exe
./pump.exe
zig c++ -std=c++17 -Iinclude tests/firmware/matrix.cpp -o matrix.exe
node tests/firmware/chip-host.mjs | ./matrix.exe
Push-Location node-red
node --test tests/*.test.mjs cloud/*.test.mjs
Pop-Location
Push-Location web
node --test tests/*.test.js
node node_modules/vite/bin/vite.js build
Pop-Location
Push-Location mobile
flutter test
flutter analyze
# Chỉ với runtime QA đang chạy, không có thiết bị hay Telegram, sẽ đổi DEMO
dart -DIOT_LOCAL_DEMO=true tool/check_shared_local.dart --isolated-qa $env:IOT_FREEZE_LOCAL_HOME
Pop-Location
node node-red/tools/soak-physical.mjs
~~~

Đã có sump.chip.wasm. Khi sửa mã C, lấy [header Chips API](https://wokwi.com/api/chips/wokwi-api.h) vào thư mục include thử riêng, thay đường dẫn sau theo vị trí header và chạy lại test chip.

~~~powershell
zig cc -target wasm32-wasi -nostdlib -I.qa-v3 -O2 -g0 '-Wl,--no-entry' '-Wl,--export-table' -o sump.chip.wasm sump.chip.c
~~~

## Trình diễn trên worktree đã chuẩn bị

Dùng PowerShell 7 trong thư mục gốc worktree V3. Chỉ mở một phiên Local và một tab Wokwi. Bản đã chuẩn bị có venv, firmware và tài khoản QA riêng. Nếu vừa giải nén ZIP trên máy khác, thực hiện Setup nêu trên trước. Không sao chép runtime QA.

~~~powershell
$env:IOT_FREEZE_LOCAL_HOME = (Resolve-Path '.qa-v3/local').Path
$env:IOT_SIM_RAIN_MM_H = '60'
./deploy/local/Start-IoT-Local.ps1 -NoOpen
~~~

Mở [Web LIVE](http://localhost:5173/login/), đăng nhập operator của runtime riêng rồi chọn LIVE. [Node-RED Editor](http://127.0.0.1:1880/) dùng để xem luồng. Trong VS Code mở thư mục gốc và chạy **Wokwi: Start Simulator**. Terminal Wokwi phải thấy Auth PASS, MQTT CONNECTED và dòng UART có seq tăng. Python Controller chạy nền, chiếm RFC2217 cổng 4000. Không chạy thêm monitor trên cổng đó. Xem controller/status.json để so groundTruthCm, sample.height và errorCm. Khi có MQTT Explorer, dùng loopback TCP 28870, chỉ quan sát iot-flood-monitor/group03/esp32-01/app/telemetry và app/status cùng tiền tố. Không công bố topic chứa khóa. Không đưa runtime ra mạng ngoài.

1. Chọn Thủ công ở Môi trường Wokwi. Giữ bơm OFF, đặt 0, 24, 42, 60, 61, 70 và 90 cm lần lượt. Mỗi lần chờ trạng thái đã xác nhận và ít nhất một Collect. Chỉ rõ 0% và 100% trên thang hố. Chênh trên 8 cm có thể cần thêm một khung xác nhận. Tại 61 cm, giải thích độ sâu lý tưởng và khoảng sai số. Gạt SIM FLOOR WET riêng để chứng minh tiếp điểm không lấy số từ siêu âm.
2. Quay về 0 cm, gạt tiếp điểm sàn khô và thử ON. ESP32 trả LOW_STOP. Chuyển AUTO, Hysteresis và bật mưa. Quan sát chu kỳ 42/24. Tạnh mưa, chọn Drain khi h ≥18, chờ dừng gần 12 cm. Xác nhận số đo sau lần dừng có thể thấp hơn do trễ.
3. Để thử 4 L/s, dừng Wokwi rồi dừng Local, đổi IOT_SIM_RAIN_MM_H thành 200 và khởi động lại hai thành phần. Có thể bắt đầu gần miệng hố. Quan sát relay ON mà nước vẫn dâng. Khi cần, thử riêng đoạn từ 89 cm lên mức nguy hiểm. Không nối hai đoạn đặt mức thành đồ thị mưa liên tục.
4. Tại mức cao, ngắt ENABLE bằng switch loss. Vẫn giữ cảnh báo và phao dự phòng trong AUTO. Bật lại để khôi phục. Pause trên 10 giây, đợi LIVE ngừng dùng dữ liệu cũ rồi Resume. Sau demo đưa hệ thống về tạnh, AUTO, ngưỡng mặc định và mức dư an toàn.
5. So seq của JSON với chart Web và dữ liệu Dart. Khi có Android, xác nhận bằng ứng dụng đăng nhập độc lập, so cả ACK, ngập, lịch sử và KPI. Hiện chưa có APK. Không trình bày số 1 FPS trong cửa sổ nền như kết quả chạy GPU luôn đạt mục tiêu. Kiểm tra FPS trên màn chiếu thực.
