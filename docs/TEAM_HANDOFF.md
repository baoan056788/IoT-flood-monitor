# Bàn giao IoT — DEMO V2 và LIVE-01

> **Lịch sử.** Contract `basement/*` và web LIVE chỉ đọc trong tài liệu này đã được thay bởi kiến trúc 4 tầng MQTT + Node-RED: xem [ARCHITECTURE.md](ARCHITECTURE.md). Nội dung bên dưới giữ nguyên làm bằng chứng của lượt bàn giao cũ.

Ngày: **2026-10-29, Asia/Bangkok**.

| Phần | Trạng thái bàn giao |
|---|---|
| Smart Basement Digital Twin DEMO V2 | **PASS / FROZEN** theo [quyết định freeze](DEMO_V2_FREEZE.md) |
| LIVE-01 adapter/frontend read-only | **PASS**, 42/42 tests và production build; [báo cáo LIVE-01](LIVE_01_INTEGRATION_REPORT.md) |
| ESP32 → broker → website/3D bằng telemetry thiết bị | **PENDING** — cần TV2 chạy firmware và thu bằng chứng đồng thời |

## 1. Tổng quan và ranh giới

ESP32 đọc GPIO34 water ADC và GPIO27 rain, điều khiển GPIO26 pump/LED bằng hysteresis AUTO 70/40 hoặc MANUAL qua GPIO25. MQTT chuyển telemetry tới web dashboard và Three.js. Web LIVE **chỉ đọc**; không phát pump/cmd, không thay mode vật lý và không lấy dữ liệu DEMO để bù telemetry thiếu.

DEMO dùng Simulation Engine độc lập với MQTT, có Full/Guided, Pause/Resume, Replay/Reset và camera. Freeze là mốc nghiệm thu DEMO, không có nghĩa LIVE hay thiết bị thật đã được nghiệm thu end-to-end.

## 2. Repository và cấu trúc

Remote chính thức đã đối chiếu: **https://github.com/baoan056788/IoT-flood-monitor.git**. Nhánh bàn giao: **feat/iot-demo-v2-live01-handoff**. Nhánh được tạo từ main tại `b8a9837e3f2c2df122b92116e7b987b3da2daf91`, bảo toàn toàn bộ công việc chưa commit. Khi audit remote chỉ có main; không có nhánh TV2 nào bị ghi đè. Không merge vào main, không force push.

Origin ban đầu là `https://github.com/baoan056788/IoT-flood-monitor-.git`. Khi push commit bàn giao `6a3eb96b22b3a9df4e41d76850e6b205c948c246`, GitHub báo repo đã đổi tên. Đã đối chiếu URL mới có cùng SHA main và nhánh bàn giao trước khi cập nhật origin. Audit ban đầu giữ URL cũ làm lịch sử; lệnh clone dưới đây dùng URL chính thức mới.

```text
src/main.cpp                 Firmware ESP32 hiện hữu, không sửa
platformio.ini               esp32dev / Arduino / PubSubClient 2.8
diagram.json, wokwi.toml     Sơ đồ Wokwi và đường dẫn firmware
web/src/                    DEMO engine, scene, LIVE adapter, UI
web/public/assets/          GLB nhà/SUV/cây/bụi, HDR, textures, water normal
web/assets-source/          Bản .blend gốc của nhà
web/tests/                  42 tests, bao gồm MQTT fixture integration
web/scripts/                Asset tools, broker probe, local fixture, handoff audit
web/qa/                     Bằng chứng được chọn; xem HANDOFF_EVIDENCE.md
docs/                       Freeze, LIVE-01, tài liệu bàn giao này
```

GLB runtime đã có trong Git; **không cần Blender, không chạy lại build-assets.py/integrate patch để cài hoặc chạy web**. Các thư mục nguyên liệu tải xuống cây/bụi bị ignore, nhưng `tree_small_02-web.glb` và `shrub_02-web.glb` đã bao gồm dữ liệu runtime. [provenance.json](../web/public/assets/provenance.json) giữ thông tin nguồn asset. Không sửa model 3D trong LIVE-02.

## 3. Cài dependencies

Chuẩn bị Git, Node.js và npm, browser WebGL; VS Code với PlatformIO và Wokwi nếu chạy firmware mô phỏng. Môi trường handoff đã kiểm thử **Node.js 22.18.0 / npm 10.9.3**. Không cần cài dependencies Python/Blender để chạy web.

Trong các lệnh dưới, thay đường dẫn clone theo máy TV2:

```powershell
Set-Location 'D:\HK2\IOT\DA_IoT\iot-flood-monitor\web'
npm ci
npm test
npm run build
```

Giữ `package-lock.json` hiện tại, không nâng phiên bản thư viện trong lúc nghiệm thu LIVE-02. `node_modules/`, `dist/`, `.pio/`, cache và settings cá nhân không được commit. Secrets để ở môi trường riêng; không đưa token/Wi-Fi password/Node-RED credentials vào source hoặc history.

## 4. Firmware PlatformIO / Wokwi

Mở root repo trong VS Code, cài các extension PlatformIO IDE và Wokwi Simulator qua cơ chế chính thức. Chạy build bằng PlatformIO UI hoặc CLI có sẵn:

```powershell
Set-Location 'D:\HK2\IOT\DA_IoT\iot-flood-monitor'
pio run -e esp32dev
```

Nếu pio không có trên PATH nhưng PlatformIO đã cài, dùng terminal PlatformIO. Trên máy bàn giao đã chạy bằng `%USERPROFILE%\.platformio\penv\Scripts\pio.exe`; đây là đường dẫn máy local, không phải yêu cầu cố định cho TV2.

`wokwi.toml` trỏ `.pio/build/esp32dev/firmware.bin` và `.elf`. Sau build, dùng **Wokwi: Start Simulator**; giữ `diagram.json` hiện tại. Wokwi VS Code cần license/cấu hình mạng phù hợp của người chạy; không chia sẻ license/token trong repo. Chọn potentiometer water, rain switch và GPIO25 trên sơ đồ để thay đầu vào. Firmware dùng mạng mô phỏng công khai Wokwi-GUEST với password rỗng; không thay bằng Wi-Fi thật rồi commit credentials.

ESP32 vật lý chỉ upload khi TV2 đã xác nhận board/cổng serial:

```powershell
pio run -e esp32dev -t upload --upload-port <CONG_DA_XAC_NHAN>
pio device monitor --port <CONG_DA_XAC_NHAN> --baud 115200
```

Các dấu `<...>` là placeholder cần thay, không chạy nguyên xi. Không thử flash các COM không rõ danh tính. Firmware không được sửa trong lượt Git handoff này. Source AUTO/MANUAL và thresholds hiện tại là mốc đối chiếu; việc thiết bị chạy đúng vẫn phải có runtime trace.

## 5. Chạy web DEMO

```powershell
Set-Location 'D:\HK2\IOT\DA_IoT\iot-flood-monitor\web'
npm run dev
```

Mở localhost theo URL Vite in ra (mặc định http://127.0.0.1:5173/; nếu cổng bận Vite có thể chọn cổng tiếp theo). Chọn **DEMO**, chờ assets tải xong, chọn **Cân bằng**, bật AUTO CAMERA.

- **Full Auto Demo** → CHẠY MÔ PHỎNG: mưa → nước lên ≥70% → pump/LED ON → xả → đúng 40% OFF. Replay chạy lại, Reset về 10%/ready. 1× phù hợp trình diễn; có 2×/4×.
- **Guided Demo** chọn trước khi Start: dừng tại Rain Detection, Water Level Rising, Sensor Data, ESP32 Decision, Pump Activation, Water Drainage, Pump Deactivation. NEXT STEP hoặc Tiếp tục qua từng checkpoint.
- Preset Máy bơm/Ống thoát giúp giải thích; Manual Orbit chuyển takeover, Resume Auto Camera trả camera tự động. Chỉnh slider thử nghiệm kết thúc kịch bản tự động, nên tránh giữa bài trình bày.

DEMO chạy được không cần broker hoặc thiết bị. Không thay simulation.js, demo-director.js, water-model.js, ngưỡng hay assets để giải quyết vấn đề LIVE.

## 6. DEMO freeze và giới hạn

Bằng chứng final-source: 617,162 giây giữa mẫu đầu/cuối, 309 cửa sổ HUD liên tục, Full/Guided/Replay PASS, camera PASS trong phạm vi hỗ trợ đã thử, không ghi nhận warning/error console trong phiên đó. Sau warmup, FPS trung bình 91,75, resources ổn định 517 geometries/54 textures. Xem [freeze document](DEMO_V2_FREEZE.md) để đọc thống kê đầy đủ, gồm cả giật khởi động.

Known limitations: intake particles còn tinh tế, geometry/volume minh họa chưa hiệu chuẩn thực địa, không fluid-physics chính xác, không chứng nhận mọi góc camera tùy ý, không có benchmark RTX 2050 trong môi trường này và không khẳng định tuyệt đối không có memory leak. Bundle lớn >500 kB là warning, build vẫn thành công.

LIVE-01 bổ sung ba file dùng chung `web/src/live.js`, `main.js`, `style.css`; bản nguyên gốc ở [frozen-baseline](../web/qa/live-01/frozen-baseline/) khớp manifest freeze. 55/58 mục còn lại giữ nguyên. Vì main/UI đã được mở rộng LIVE, **không gán soak DEMO cũ thành soak của source LIVE-01 hiện tại**. Mốc freeze và dữ liệu nghiệm thu cũ được bảo toàn, không thay đổi nội dung để hợp thức hóa kết quả mới.

## 7. MQTT contract source chính

| Topic | Payload | Web |
|---|---|---|
| basement/sensor/water | 0.00–100.00, phần trăm ADC GPIO34 / 4095 | subscribe QoS 0 |
| basement/sensor/rain | 1 = mưa/LOW, 0 = khô/HIGH GPIO27 | subscribe QoS 0 |
| basement/pump/state | ON/OFF của output GPIO26 | subscribe QoS 0; LED theo cùng output |
| basement/system/status | ONLINE heartbeat | subscribe QoS 0 |
| basement/pump/cmd | ON/OFF cho manual command firmware | **web không publish** |

Firmware publish mỗi 2 giây, QoS 0, non-retained, không có timestamp thiết bị/Last Will/mode/Wi-Fi/ADC raw/flow. GPIO25 LOW = MANUAL, mode không thể suy từ web. AUTO bật ≥70%, tắt ≤40%, giữ trạng thái giữa hai ngưỡng.

Namespace `iot-flood-monitor/group03/esp32-01/...` là contract khác, đã từng build ở TV2 nhưng chưa có bằng chứng telemetry runtime chính thức. Không đổi namespace hoặc merge alias trong LIVE-02 trước khi hai bên thống nhất bằng source và trace. Nhánh này tiếp tục **basement/...**.

## 8. Broker TCP/WSS và chạy LIVE

Endpoint đã xác minh tại lượt LIVE-01 (khả dụng có thể thay đổi theo thời điểm):

- ESP32: **broker.hivemq.com:1883**, MQTT TCP.
- Web: **wss://broker.hivemq.com:8884/mqtt**, MQTT-over-WebSocket/TLS.

Nguồn chính thức và log CONNACK/SUBACK nằm trong [LIVE-01 report](LIVE_01_INTEGRATION_REPORT.md). Browser không kết nối TCP 1883 trực tiếp. Node-RED tại `127.0.0.1:1880/dashboard/monitor` không hoạt động khi audit; không giả định có bridge. Có thể đi trực tiếp qua WSS đã kiểm thử; dashboard HTTP 200 riêng lẻ không chứng minh bridge MQTT-over-WebSocket.

Chạy web → **LIVE** → kiểm tra endpoint WSS → **Kết nối**. Connected chỉ là transport/subscriptions thành công. Chỉ ONLINE khi nhận payload ONLINE còn fresh; từng topic phải có dữ liệu mới. Quá 10 giây không nhận gói hợp lệ: stale, giá trị `—`, water/gauge ẩn. Reconnect không hồi sinh cache cũ; chờ packet mới. Timestamp là thời điểm nhận tại web, không phải thời điểm lấy mẫu ESP32.

LIVE không có fallback DEMO. Không có flow sensor nên không dựng lưu lượng/tia xả từ giả định; 3D water geometry dựa trên % là minh họa, không phải m³ đo thực. Public broker/topic không xác thực danh tính publisher, cần đối chiếu serial của thiết bị nhóm.

## 9. LIVE-01 đã PASS và phần còn PENDING

PASS: strict payload validation, 4-topic SUBACK, receipt timestamp, per-topic freshness, retained rejection, bounded buffers, snapshot riêng LIVE, disconnected/stale/reconnect/session guards, read-only; 42/42 tests và production build. MQTT packet integration được kiểm thử bằng fixture localhost, browser đã thấy 72%/RAIN/ON rồi stale và khôi phục 40%/DRY/OFF. DEMO smoke Full hoàn tất và Guided Next Step hoạt động sau khi quay về từ LIVE.

Probe broker thật TCP/WSS subscribe thành công, nhưng **không nhận telemetry** trong 30 giây ở cả hai namespace. Browser thật cũng Connected nhưng không ONLINE. Ảnh/log fixture gắn nhãn riêng, **không phải bằng chứng ESP32**.

TV2 cần nghiệm thu: firmware đang chạy thật/Wokwi, water/rain → subscriber → web, pump/LED vật lý, AUTO hysteresis/GPIO25, ngừng publisher, ngắt mạng và khôi phục. Chưa có bằng chứng các mục đó nên trạng thái vẫn **PENDING**, không đổi thành PASS từ kết quả build/subscription/fixture.

## 10. Quy trình ESP32 → MQTT → Web 3D và thu bằng chứng

1. Xác nhận firmware revision/hash, board hoặc project URL Wokwi đang chạy; broker/root giống bảng contract. Ghi lại thông tin trong bộ bằng chứng LIVE-02.
2. Mở Serial 115200 (Wokwi serial hoặc `pio device monitor`). Thu cả water ADC, %, rain, physical mode, pump, MQTT Publish và timestamp/ghi chú đồng bộ của người chạy. Không thu/chia sẻ secrets hoặc thông tin Wi-Fi riêng.
3. Mở subscriber **read-only** để ghi các gói broker đồng thời. Có thể dùng MQTT Explorer subscribe đúng bốn topic hoặc script bên dưới; không publish pump/cmd từ web.
4. Chạy web LIVE qua WSS. Tác động potentiometer ở các mức 0/40/50/70/100%, rain và switch GPIO25 theo TV2 kiểm soát. Đối chiếu serial → subscriber → dashboard/gauge/3D; không yêu cầu mực nước web tự giảm chỉ vì pump ON (web phải theo sensor).
5. Tại mỗi mức, chụp màn hình web có timestamp/freshness cùng serial/subscriber; ghi pump/LED vật lý. Giữa 40–70% kiểm tra giữ trạng thái firmware trong AUTO; ở MANUAL web vẫn chỉ hiển thị trạng thái nhận được.
6. Dừng publisher >10 giây khi broker vẫn kết nối: phải stale/unknown. Thử ngắt transport và nối lại: Connected không được tự giữ ONLINE/data cũ. Resume thiết bị và kiểm tra gói mới phục hồi.
7. Ghi bảng PASS/FAIL/NOT TESTED riêng trong `docs/LIVE_02_E2E_REPORT.md`; liên kết serial, subscriber JSON và screenshots cùng thời gian/revision. Thiếu mục nào giữ PENDING; không dùng fixture để điền vào chỗ thiếu.

Probe có sẵn chỉ subscribe, không publish:

```powershell
Set-Location 'D:\HK2\IOT\DA_IoT\iot-flood-monitor\web'
# Lưu log ở nơi riêng; script sẽ ghi đè artifact mặc định nếu không đổi nơi lưu.
$env:LIVE_PROBE_OUTPUT = 'D:\Evidence\LIVE-02\broker-probe.json'
node scripts/live-contract-probe.mjs
Remove-Item Env:LIVE_PROBE_OUTPUT
```

Tạo thư mục evidence trước. Probe nghe **30 giây**, hai transport TCP/WSS và hai namespace chẩn đoán; phải phân biệt kết nối, subscription và message nhận được. Giữ log gốc LIVE-01 trong repo. Subscriber dài hơn có thể dùng MQTT Explorer, lưu topic/payload/receipt timestamp và chụp cửa sổ serial tương ứng.

Ảnh và log nhỏ đủ chứng minh từng tiêu chí được chọn vào Git; tránh dump toàn bộ history nhiều phút lặp lại hoặc log chứa secrets. Xem [HANDOFF_EVIDENCE.md](../web/qa/HANDOFF_EVIDENCE.md) để biết dữ liệu được giữ/lược bỏ.

## 11. Kiểm tra trước commit của lượt bàn giao

| Kiểm tra | Kết quả |
|---|---|
| Web regression | PASS 42/42, 0 fail |
| Production build | PASS; warning vendor chunk >500 kB |
| Firmware PlatformIO esp32dev | PASS; RAM 45.048 / 327.680 bytes, flash 756.969 / 1.310.720 bytes |
| Firmware runtime/flash/ESP32 end-to-end | NOT TESTED / PENDING; build không phải runtime |
| Secret scan | Không phát hiện pattern credential đáng ngờ trong file bàn giao và toàn bộ history reachable lúc quét; không phải bảo đảm tuyệt đối |
| Asset size | Lớn nhất `tree_small_02-web.glb`: 22.525.540 bytes (~21,48 MiB), dưới 100 MiB; giữ nguyên bytes model |
| Dependencies/build artifacts | Không stage node_modules, .pio, dist, .asset-tools hoặc settings cá nhân |

Log mới ở [qa/handoff](../web/qa/handoff/), gồm tests/build/firmware và secret-size audit. Chỉ dùng SSID Wokwi-GUEST/password rỗng; không có MQTT credentials trong source. Những file/ảnh cũ bị ignore được giữ local, không xóa. Snapshot audit ban đầu có Git root/branch/HEAD/tracking/status và branches; kết quả push được xác minh ở lần bàn giao cuối.

`.gitattributes` giữ nguyên bytes của web và snapshot QA, tránh `core.autocrlf` làm khác hash giữa các máy. Whitespace check vẫn kiểm tra trailing spaces/indentation của source nhưng cho phép dòng trống EOF cũ; log QA gốc không bị sửa để lint. Raw vegetation nằm ngoài Git nên các mục hash nguồn tải gốc trong manifest lịch sử không có trên fresh clone; GLB runtime hoàn chỉnh vẫn có. Không sửa source/asset để làm lại hash lịch sử.

## 12. Git workflow cho TV2 và LIVE-02

Nếu chưa clone:

```powershell
git clone --branch feat/iot-demo-v2-live01-handoff https://github.com/baoan056788/IoT-flood-monitor.git
```

Nếu đã có repo, đầu tiên kiểm tra `git status` và `git remote -v`. Nếu có local work, dừng để bảo toàn/commit trên nhánh của mình; không tự reset/clean/stash/rebase hoặc ghi đè file.

```powershell
git fetch origin
# Nếu chưa có local branch này:
git switch -c feat/iot-demo-v2-live01-handoff --track origin/feat/iot-demo-v2-live01-handoff
# Nếu local branch đã có, kiểm tra lịch sử trước rồi dùng git switch tên nhánh đó.
```

Để làm LIVE-02 trên nhánh riêng từ bản bàn giao, khi working tree sạch:

```powershell
git switch -c feat/live02-esp32-e2e origin/feat/iot-demo-v2-live01-handoff
```

Nếu tên nhánh đã tồn tại, kiểm tra trước và chọn tên khác khi cần; không ghi đè. Giữ DEMO freeze làm baseline, chỉ sửa phần LIVE cần thiết và báo cáo thay đổi. Không tự đổi topic/threshold/GPIO25/model. Sau thay đổi chạy tests/build, kiểm tra diff/secret/file size, commit nhỏ trên nhánh mình, push bình thường và dùng review trước khi tích hợp. Không force push, không push thẳng main, không tự merge hoặc thay nội dung nhánh thành viên khác.
