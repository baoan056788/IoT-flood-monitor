# Smart Basement Flood Warning & Auto Pump

Hệ thống IoT mô phỏng **cảnh báo ngập tầng hầm và tự động điều khiển bơm**: **ESP32 (Wokwi) → MQTT broker → Node-RED → Web dashboard 3D**, tổ chức theo 4 tầng MQTT của mẫu *Design Example: Smart Hydroponic Farming* — **authentication, collect, control, keep_alive**.

- Kiến trúc, contract topic và ý nghĩa từng thông số: **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)**.
- Node-RED (4 service): [node-red/README.md](node-red/README.md).
- Web dashboard: [web/README.md](web/README.md).
- DEMO V2 của web (mô phỏng không cần mạng) vẫn **PASS / FROZEN**: [quyết định freeze](docs/DEMO_V2_FREEZE.md).
- Lịch sử bàn giao trước (contract `basement/*` cũ, LIVE-01): [TEAM_HANDOFF](docs/TEAM_HANDOFF.md), [LIVE-01 report](docs/LIVE_01_INTEGRATION_REPORT.md).

Đây là bản demo: không có server riêng, không có database, broker công khai.

---

## 1. Kiến trúc

```text
 Part 1: Device           MQTT Broker (HiveMQ public)          Part 2: Node-RED           Part 3: Web
 ESP32 ──(1a) auth/request ──────────→ Authentication service
       ←(1d) auth/result  ←──────────  (PASS + session key / FAIL)
       ──(2a) collect     ──────────→ Collect service    ──→ app/telemetry ──→ dashboard 3D
       ←(3b) control      ←──────────  Control service    ←── app/control/request ←── nút Bơm ON/OFF
       ──(3c) control/ack ──────────→                     ──→ app/control/result
       ──(4a) keepalive + LWT ──────→ Keep_alive service ──→ app/status    ──→ ONLINE/OFFLINE
```

- **ESP32** có 2 task: *control task* chạy hysteresis và điều khiển bơm tại chỗ (không phụ thuộc mạng), *network task* lo Wi-Fi/MQTT và 4 tầng topic.
- **Node-RED** giữ session key, kiểm tra mọi tin của thiết bị, rồi chuyển dữ liệu sạch cho web qua các topic `app/*`.
- **Web** không cầm key nên không đọc/ghi trực tiếp topic thiết bị.

---

## 2. Phần cứng mô phỏng (Wokwi)

| Thành phần | GPIO | Loại | Ý nghĩa |
|---|---:|---|---|
| Water Sensor / Potentiometer | GPIO34 | Analog Input | ADC 0–4095 → mực nước 0–100% |
| Rain Switch | GPIO27 | Digital Input, `INPUT_PULLUP` | LOW = RAIN, HIGH = NO_RAIN |
| Pump Simulation / LED | GPIO26 | Digital Output | HIGH = bơm chạy |
| AUTO/MANUAL Mode Switch | GPIO25 | Digital Input, `INPUT_PULLUP` | HIGH = AUTO, LOW = MANUAL |

Sơ đồ: [diagram.json](diagram.json). Thông số firmware (chân, ngưỡng, chu kỳ, broker…) có chú thích từng dòng trong [include/config.h](include/config.h).

---

## 3. Logic điều khiển bơm

### AUTO (GPIO25 = HIGH)

```text
Water <= 40%      → SAFE    → Pump OFF
40% < Water < 70% → WARNING → giữ trạng thái Pump trước đó (hysteresis)
Water >= 70%      → FLOOD   → Pump ON
```

Ví dụ: `20% OFF → 50% vẫn OFF → 80% ON → 60% vẫn ON → 30% OFF`. Lệnh từ web bị ESP32 bỏ qua (ack `applied:false`, `AUTO_MODE`).

### MANUAL (GPIO25 = LOW)

Bơm theo lệnh `PUMP_ON` / `PUMP_OFF` từ web (qua Node-RED). Water Sensor vẫn được đọc và gửi nhưng không quyết định bơm. Gạt về AUTO thì hysteresis lấy lại quyền điều khiển.

Mưa chỉ là thông tin, không trực tiếp bật bơm.

---

## 4. MQTT

| Thông số | Giá trị |
|---|---|
| Broker | `broker.hivemq.com`, TCP `1883` (ESP32, Node-RED), WSS `wss://broker.hivemq.com:8884/mqtt` (web) |
| Gốc topic | `iot-flood-monitor/group03/{id}`, `{id}` = `esp32-01` |
| Payload | JSON, không retained |

| Tầng | Topic | Hướng |
|---|---|---|
| Authentication | `…/auth/request` → `…/auth/result` | ESP32 ↔ Node-RED |
| Collect | `…/collect` | ESP32 → Node-RED, mỗi 2 s |
| Control | `…/control` → `…/control/ack` | Node-RED ↔ ESP32 |
| Keep_alive | `…/keepalive` (+ LWT OFFLINE) | ESP32 → Node-RED, mỗi 10 s |
| App | `…/app/telemetry`, `…/app/status`, `…/app/control/request`, `…/app/control/result` | Node-RED ↔ Web |

Từng trường của từng payload: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

> Broker công khai: ai cũng đọc được topic, kể cả mật khẩu và session key. Chỉ dùng thông tin demo.

---

## 5. Cấu trúc project

```text
include/config.h            thông số firmware (có chú thích từng dòng)
include/secrets.example.h   DEVICE_ID / DEVICE_PASSWD demo; bản thật là include/secrets.h (không commit)
src/main.cpp                firmware: control task + network task (4 tầng MQTT)
diagram.json, wokwi.toml    sơ đồ Wokwi và đường dẫn firmware
node-red/                   Node-RED: settings.js, flows.json (sinh từ functions/*.js), tests
web/                        dashboard 3D: DEMO (frozen) + LIVE qua Node-RED
docs/                       kiến trúc, freeze, lịch sử bàn giao
```

---

## 6. Cách chạy

Cần: VS Code + PlatformIO IDE + Wokwi for VS Code, Node.js 22 / npm 10, browser có WebGL.

### Bước 1 — Node-RED

```powershell
cd node-red
npm ci
npm start            # http://127.0.0.1:1880, chờ log "Connected to broker"
```

Đổi mật khẩu/thiết bị: sao chép `node-red/.env.example` thành `node-red/.env`, và `include/secrets.example.h` thành `include/secrets.h`, sửa cho hai bên trùng nhau.

### Bước 2 — Firmware

```powershell
pio run -e esp32dev            # hoặc %USERPROFILE%\.platformio\penv\Scripts\pio.exe run
```

Rồi trong VS Code: `F1 → Wokwi: Start Simulator`, mở Serial (115200). Serial in `MQTT RX auth/result PASS` là thiết bị đã xác thực.

### Bước 3 — Web

```powershell
cd web
npm ci
npm run dev
```

Mở URL Vite in ra → chọn **LIVE** → **Kết nối**. Dashboard hiện 4 tầng (Authentication, Collect, Keep_alive, Control). Gạt GPIO25 sang MANUAL thì nút **Bơm ON/OFF** mới bật.

Chưa có Wokwi? Dùng thiết bị giả: `cd web; node scripts/device-sim.mjs` (xem [node-red/README.md](node-red/README.md)). Kết quả với thiết bị giả không phải bằng chứng ESP32.

---

## 7. Kiểm thử

| Lệnh | Nội dung |
|---|---|
| `cd node-red; npm test` | Logic 4 service (auth PASS/FAIL, key sai, miền giá trị, keepalive/LWT, control APPLIED/IGNORED/TIMEOUT) và flows.json khớp với functions/ |
| `cd web; npm test` | DEMO (frozen) + LIVE: contract tầng app, stale/reconnect, control round trip qua broker localhost |
| `pio run -e esp32dev` | Build firmware |

Kịch bản runtime trên Wokwi:

```text
AUTO:   Water 20% → OFF · 50% → OFF · 80% → ON · 60% → ON · 30% → OFF
AUTO:   bấm Bơm OFF trên web → nút bị khóa (AUTO_MODE); bơm vẫn theo hysteresis
MANUAL: Bơm ON → LED sáng, web hiện APPLIED · Bơm OFF → LED tắt
MANUAL: Water 20% + Bơm ON → bơm vẫn ON (water không ghi đè)
Sai DEVICE_PASSWD → Serial "auth/result FAIL BAD_CREDENTIALS", web không có collect
Dừng simulator → web OFFLINE sau LWT hoặc tối đa 30 s
Tắt Node-RED → bơm AUTO vẫn chạy; ESP32 gửi lại auth/request mỗi 5 s
```

Theo dõi toàn bộ topic bằng MQTT Explorer (`broker.hivemq.com:1883`, subscribe `iot-flood-monitor/group03/#`) hoặc `cd web; node scripts/live-contract-probe.mjs` (chỉ subscribe, che key/passwd).

---

## 8. Phân công

- **Thành viên 1 — Device / Simulation**: ESP32, sensor, pump, Wokwi, control task, network task.
- **Thành viên 2 — Network / Middleware**: MQTT contract, Node-RED services.
- **Thành viên 3 — Application / Test**: web dashboard, Control GUI, kiểm thử end-to-end.

---

## 9. Lưu ý

Không publish mật khẩu thật, API key, token, thông tin cá nhân hay dữ liệu nhạy cảm lên public broker hoặc repository.
