# Node-RED — 4 MQTT service

Node-RED đóng vai phần "MQTT services on Server" của kiến trúc ([docs/ARCHITECTURE.md](../docs/ARCHITECTURE.md)). Không có database: trạng thái thiết bị nằm trong RAM (global context).

## Chạy

```powershell
cd node-red
npm ci
copy .env.example .env   # rồi sửa nếu cần; không có .env thì dùng giá trị mặc định trong settings.js
npm start                # editor: http://127.0.0.1:1880
```

Log `Connected to broker: mqtt://broker.hivemq.com:1883` nghĩa là các flow đã sẵn sàng. Node-RED phải chạy thì ESP32 mới auth được và web mới có dữ liệu.

## Thông báo Telegram

Node-RED gửi E01–E05 từ Collect đã xác thực hoặc JSON DEMO qua HTTP local. Token và Chat ID nằm trong .env được Git bỏ qua. Cài đặt Web chỉ điều khiển công tắc và cho phép gửi tin thử đến cuộc trò chuyện đã cấu hình. [Hướng dẫn thiết lập](../docs/final-09/TELEGRAM_SETUP_GUIDE.md) · [Runbook broker QA](../docs/final-09/TELEGRAM_DEMO_RUNBOOK.md).

## Biến môi trường (`.env`)

| Biến | Mặc định | Công dụng |
|---|---|---|
| `MQTT_HOST` | `broker.hivemq.com` | Broker MQTT, cùng broker với ESP32. |
| `MQTT_PORT` | `1883` | Cổng MQTT TCP không TLS. |
| `DEVICE_ID` | `esp32-01` | Thiết bị được phép auth. Phải trùng `DEVICE_ID` trong `include/secrets.h`. |
| `DEVICE_PASSWD` | `public-local-qa-fixture` | Mật khẩu thiết bị. Phải trùng `DEVICE_PASSWD` trong `include/secrets.h`. Giá trị mặc định là công khai, chỉ cho demo. |
| `KEEPALIVE_TIMEOUT_MS` | `30000` | Quá thời gian này không có keepalive hợp lệ thì báo OFFLINE. |
| `CONTROL_ACK_TIMEOUT_MS` | `5000` | Quá thời gian này sau khi gửi lệnh mà ESP32 chưa ack thì báo TIMEOUT. |
| `NODE_RED_HOST` / `NODE_RED_PORT` | `127.0.0.1` / `1880` | Địa chỉ editor Node-RED. |

Biến đã đặt trong shell được ưu tiên hơn `.env`.

## Các tab trong flows.json

| Tab | Vào | Ra | Code |
|---|---|---|---|
| 1. Authentication | `+/auth/request` | `auth/result`, `app/status` | [functions/auth.js](functions/auth.js) |
| 2. Collect | `+/collect` | `app/telemetry` hoặc `auth/result` SESSION_EXPIRED | [functions/collect.js](functions/collect.js) |
| 3. Control | `+/app/control/request`, `+/control/ack`, nhịp 1 s | `control`, `app/control/result` | [control-request.js](functions/control-request.js), [control-ack.js](functions/control-ack.js), [control-timeout.js](functions/control-timeout.js) |
| 4. Keep_alive | `+/keepalive` (cả LWT), nhịp 5 s | `app/status` | [keepalive.js](functions/keepalive.js), [keepalive-watchdog.js](functions/keepalive-watchdog.js), [status.js](functions/status.js) |

Mọi topic đều có gốc `iot-flood-monitor/group03/`. Phần dùng chung (đọc biến môi trường, trạng thái thiết bị, kiểm tra key) nằm ở [functions/_common.js](functions/_common.js).

## Sửa flow

`flows.json` được **sinh ra** từ `functions/*.js` bởi [tools/build-flows.mjs](tools/build-flows.mjs):

```powershell
npm run build-flows   # sinh lại flows.json
npm test              # kiểm thử logic các service + kiểm tra flows.json khớp với functions/
```

Nếu sửa trong editor Node-RED, chép code về `functions/*.js` rồi chạy lại `npm run build-flows`, nếu không test sẽ báo lệch.

## Thử không cần Wokwi

```powershell
cd ..\web
node scripts/device-sim.mjs                     # thiết bị giả, mode AUTO
$env:SIM_MODE='MANUAL'; node scripts/device-sim.mjs   # để thử Control GUI
```

Thiết bị giả nói đúng contract nhưng **không phải bằng chứng ESP32**. Đừng chạy hai thiết bị (giả hoặc thật) cùng `DEVICE_ID`: chúng nhận chung `auth/result` nên dùng chung key và dữ liệu sẽ trộn lẫn.
