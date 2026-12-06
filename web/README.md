# Smart Basement Digital Twin — web

Kiến trúc và contract: [docs/ARCHITECTURE.md](../docs/ARCHITECTURE.md).

- DEMO V2: **PASS/FROZEN**, [quyết định và giới hạn](../docs/DEMO_V2_FREEZE.md).
- LIVE: nhận dữ liệu từ Node-RED qua MQTT-over-WebSocket và gửi yêu cầu điều khiển bơm.

## Cài và chạy

Đã kiểm thử với Node.js 22 / npm 10. Cần browser WebGL.

```powershell
cd web
npm ci
npm test
npm run build
npm run dev
```

Mở http://127.0.0.1:5173/ khi chạy dev, hoặc http://127.0.0.1:4173/ khi chạy `npx vite preview`. Vite báo lỗi nếu cổng mặc định đang bận. Mở lại phiên đang chạy của dự án hoặc giải phóng cổng, vì API thông báo Telegram trong Node-RED chỉ chấp nhận các origin local đã cấu hình. Nếu card Telegram báo từ chối truy cập, kiểm tra URL trước khi thay đổi các công tắc.

Tất cả asset runtime đã có trong `public/assets/`; không cần Blender hay chạy lại script tạo asset. `dist/`, `node_modules/`, `.asset-tools/` không nằm trong Git.

Thiết lập cảnh báo và kiểm tra trạng thái trong card **Thông báo Telegram**. Token và Chat ID được thiết lập local ở Node-RED. [Hướng dẫn Bot](../docs/final-09/TELEGRAM_SETUP_GUIDE.md).

## DEMO

Chọn DEMO → Cân bằng → AUTO CAMERA → Full Auto Demo → CHẠY MÔ PHỎNG. Chu trình mưa, ≥70% ON, xả và 40% OFF độc lập với network. Pause/Resume, Replay/Reset và 1×/2×/4× có sẵn.

Guided Demo phải chọn trước Start; dừng tại bảy checkpoint, NEXT STEP đi tiếp. Manual Orbit/preset chuyển camera thủ công; Resume Auto Camera trả camera tự động. Các điều chỉnh thử nghiệm kết thúc kịch bản đang chạy.

Không sửa `simulation.js`, `demo-director.js`, `water-model.js`, `scene.js` hay assets: đó là phạm vi freeze.

## LIVE

Cần Node-RED đang chạy ([node-red/README.md](../node-red/README.md)). Chọn LIVE → endpoint `wss://broker.hivemq.com:8884/mqtt` → Kết nối.

| Topic (gốc `iot-flood-monitor/group03/esp32-01/`) | Hướng | Dùng để |
|---|---|---|
| `app/telemetry` | Node-RED → web | mực nước, mưa, bơm, mode, RSSI, seq |
| `app/status` | Node-RED → web, mỗi 5 s | auth PASS/FAIL/NONE, ONLINE/OFFLINE, lần keepalive cuối |
| `app/control/request` | web → Node-RED | yêu cầu `PUMP_ON` / `PUMP_OFF` |
| `app/control/result` | Node-RED → web | SENT, APPLIED, IGNORED, REJECTED, TIMEOUT |

Card **LIVE · 4 tầng MQTT** hiển thị:

- **Authentication**: kết quả auth gần nhất và phiên bản firmware.
- **Collect**: dữ liệu mới nhất; quá 10 s không có thì hiện `—` và ẩn mực nước/gauge.
- **Keep_alive**: ONLINE/OFFLINE theo Node-RED (LWT hoặc 30 s không keepalive).
- **Node-RED**: quá 10 s không nhận `app/status` nghĩa là Node-RED không chạy hoặc mất kết nối.
- **Control**: nút Bơm ON/OFF chỉ bật khi thiết bị PASS, ONLINE, có collect mới và đang MANUAL; mỗi lần chỉ một lệnh. Không có kết quả sau 8 s thì hiện NO_RESPONSE.

Quy tắc giữ nguyên từ LIVE-01: kết nối broker không có nghĩa thiết bị ONLINE; reconnect không hiển thị lại dữ liệu cũ; không dùng dữ liệu DEMO để lấp chỗ trống; gói retained hoặc sai contract bị bỏ. Không có cảm biến lưu lượng nên 3D không vẽ dòng xả giả định; hình học nước chỉ minh họa theo %.

## Script

| Script | Công dụng |
|---|---|
| `node scripts/device-sim.mjs` | Thiết bị giả nói đúng contract tầng thiết bị (biến `SIM_MODE`, `DEVICE_PASSWD`, `SIM_DURATION_S`… ghi ở đầu file). Không phải bằng chứng ESP32. |
| `node scripts/live-contract-probe.mjs` | Chỉ subscribe `iot-flood-monitor/group03/#` qua TCP và WSS trong `PROBE_SECONDS` (mặc định 30), che key/passwd. Đặt `LIVE_PROBE_OUTPUT` để lưu JSON. |
| `node scripts/mqtt-fixture.mjs` | Broker MQTT-over-WebSocket mini trên localhost, dùng cho test. |

`QA.md`, `V2.md` và `qa/**` là bằng chứng lịch sử theo revision, không phải trạng thái hiện tại.
