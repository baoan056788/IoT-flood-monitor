# Smart Basement Digital Twin — web

Đọc [TEAM_HANDOFF](../docs/TEAM_HANDOFF.md) cho quy trình cài đặt/chạy và bàn giao TV2.

- DEMO V2: **PASS/FROZEN**, [quyết định và giới hạn](../docs/DEMO_V2_FREEZE.md).
- LIVE-01 adapter/frontend: **PASS**, 42/42 tests; [báo cáo](../docs/LIVE_01_INTEGRATION_REPORT.md).
- ESP32 LIVE end-to-end: **PENDING**, không được thay bằng kết quả fixture/build.

## Cài và chạy

Môi trường handoff kiểm thử với Node.js 22.18.0 / npm 10.9.3. Cần browser WebGL.

```powershell
cd D:\HK2\IOT\DA_IoT\iot-flood-monitor\web
npm ci
npm test
npm run build
npm run dev
```

Mở URL localhost Vite in ra. Tất cả asset runtime đã có trong `public/assets/`: nhà/SUV, GLB cây/bụi, textures, HDR và water normal. Không cần Blender hoặc chạy lại script tạo/sửa asset. `dist/`, `node_modules/`, `.asset-tools/` và bản tải gốc vegetation không nằm trong Git.

## DEMO

Chọn DEMO → Cân bằng → AUTO CAMERA → Full Auto Demo → CHẠY MÔ PHỎNG. Chu trình mưa, ≥70% ON, xả và 40% OFF độc lập với network. Pause/Resume, Replay/Reset và 1×/2×/4× có sẵn.

Guided Demo phải chọn trước Start; dừng tại bảy checkpoint, NEXT STEP đi tiếp. Manual Orbit/preset chuyển camera thủ công; Resume Auto Camera trả camera tự động. Các điều chỉnh thử nghiệm kết thúc kịch bản đang chạy.

Intake còn tinh tế; volume/hình học minh họa chưa hiệu chuẩn; không chứng nhận mọi camera tùy ý/GPU RTX 2050 hay độ chính xác vật lý chất lưu. Soak DEMO freeze là bằng chứng lịch sử của source tương ứng, không gán thành soak mới của LIVE-01.

## LIVE chỉ đọc

Chọn LIVE → kiểm tra endpoint `wss://broker.hivemq.com:8884/mqtt` → Kết nối. Endpoint có bằng chứng CONNACK/SUBACK trong LIVE-01; khả dụng broker có thể thay đổi. Firmware dùng TCP `broker.hivemq.com:1883`; browser cần MQTT-over-WebSocket, không dùng trực tiếp 1883.

| Topic subscribe | Payload |
|---|---|
| basement/sensor/water | decimal percent 0–100 |
| basement/sensor/rain | 1/0 |
| basement/pump/state | ON/OFF |
| basement/system/status | ONLINE |

Giữ namespace `basement/...`; namespace `iot-flood-monitor/group03/esp32-01/...` chưa được xác nhận runtime chính thức. Web không publish pump/cmd, không đổi GPIO25 AUTO/MANUAL.

Connected là transport/subscription, không phải thiết bị ONLINE. Timestamp là receipt time tại web; mỗi topic stale từ 10 giây, unknown hiển thị `—` và water/gauge ẩn. Reconnect chờ gói mới, không hồi sinh cache. Không dùng dữ liệu DEMO trong LIVE. Mode/Wi-Fi/ADC raw/flow không có telemetry; flow 3D không giả định, geometry water chỉ minh họa theo %.

## Kiểm thử và thu bằng chứng

`npm test` có local MQTT/WebSocket fixture tách biệt, không ESP32 hoặc public publishing. Fixture không tự khởi động cùng ứng dụng. TV2 phải đối chiếu serial, subscriber và screenshot web bằng firmware đang chạy thật để nghiệm thu E2E.

Probe subscribe-only hai namespace và hai transport, 30 giây:

```powershell
# Tạo thư mục evidence riêng trước, tránh ghi đè log nghiệm thu cũ.
$env:LIVE_PROBE_OUTPUT = 'D:\Evidence\LIVE-02\broker-probe.json'
node scripts/live-contract-probe.mjs
Remove-Item Env:LIVE_PROBE_OUTPUT
```

Xem [bằng chứng được chọn](qa/HANDOFF_EVIDENCE.md), [handoff tests/build](qa/handoff/), [báo cáo LIVE-01](../docs/LIVE_01_INTEGRATION_REPORT.md) và [hướng dẫn nhóm](../docs/TEAM_HANDOFF.md). `QA.md`, `V2.md` và các report cũ là lịch sử theo revision, không phải trạng thái nghiệm thu mới nhất.
