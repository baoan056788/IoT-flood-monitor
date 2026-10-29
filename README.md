# Smart Basement Flood Warning & Auto Pump

## Bàn giao nhóm — DEMO V2 / LIVE-01

Đọc [docs/TEAM_HANDOFF.md](docs/TEAM_HANDOFF.md) để cài đặt và chạy firmware, web DEMO/LIVE, thu bằng chứng và tiếp tục LIVE-02.

- **DEMO V2: PASS / FROZEN**, xem [quyết định freeze](docs/DEMO_V2_FREEZE.md).
- **LIVE-01: adapter/frontend PASS**, 42/42 tests; [báo cáo tích hợp](docs/LIVE_01_INTEGRATION_REPORT.md).
- **ESP32 → MQTT → Web 3D end-to-end: PENDING**. Broker Connected không chứng minh thiết bị ONLINE. Fixture không phải telemetry ESP32.
- Source chính giữ `basement/...`, ngưỡng 70/40 và GPIO25 AUTO/MANUAL; web LIVE chỉ đọc.

Các mục tiến độ Node-RED/Dashboard/Telegram trong phần firmware bên dưới là ngữ cảnh lịch sử; trạng thái bàn giao hiện tại nằm trong các tài liệu liên kết ở trên.

Hệ thống IoT mô phỏng **cảnh báo ngập tầng hầm và tự động điều khiển bơm**, sử dụng **ESP32 + Wokwi + Wi-Fi + MQTT**.

Dự án tập trung vào việc đọc trạng thái mực nước và mưa, điều khiển bơm theo chế độ AUTO/MANUAL, đồng thời gửi/nhận dữ liệu qua MQTT để tích hợp với Node-RED, Dashboard và Telegram ở các bước tiếp theo.

---

## 1. Mục tiêu hệ thống

Hệ thống có các chức năng chính:

- Đọc mức nước từ cảm biến mô phỏng bằng potentiometer.
- Đọc trạng thái mưa bằng digital switch.
- Tự động bật/tắt bơm theo mức nước.
- Sử dụng hysteresis để tránh bơm bật/tắt liên tục gần ngưỡng.
- Hỗ trợ 2 chế độ:
  - **AUTO**: Water Sensor quyết định trạng thái Pump.
  - **MANUAL**: MQTT command `ON/OFF` quyết định trạng thái Pump.
- Kết nối Wi-Fi.
- Publish dữ liệu lên MQTT Broker.
- Subscribe lệnh điều khiển Pump từ MQTT Broker.
- Giữ local control hoạt động độc lập với phần network ở mức có thể.

---

## 2. Kiến trúc tổng quát

```text
Water Sensor ─┐
Rain Sensor  ──┤
Mode Switch  ──┤
               ▼
             ESP32
               │
        ┌──────┴──────┐
        │             │
      Pump          Wi-Fi
                      │
                     MQTT
                      │
                      ▼
                 MQTT Broker
                      │
        ┌─────────────┴─────────────┐
        │                           │
   MQTT Explorer                Node-RED
                                    │
                              Dashboard/Telegram
```

---

## 3. Công nghệ sử dụng

- ESP32
- Arduino Framework
- PlatformIO
- Wokwi for VS Code
- Wi-Fi
- MQTT
- PubSubClient
- HiveMQ Public Broker
- MQTT Explorer

Các phần tích hợp tiếp theo có thể sử dụng:

- Node-RED
- Dashboard
- Telegram Bot

---

## 4. Cấu hình phần cứng mô phỏng

| Thành phần | GPIO | Loại |
|---|---:|---|
| Water Sensor / Potentiometer | GPIO34 | Analog Input |
| Rain Switch | GPIO27 | Digital Input |
| Pump Simulation / LED | GPIO26 | Digital Output |
| AUTO/MANUAL Mode Switch | GPIO25 | Digital Input |

### Rain Switch

Sử dụng `INPUT_PULLUP`.

```text
HIGH → NO_RAIN
LOW  → RAIN
```

### Mode Switch

Sử dụng `INPUT_PULLUP`.

```text
HIGH → AUTO
LOW  → MANUAL
```

---

## 5. Logic điều khiển Pump

### AUTO Mode

Hệ thống sử dụng 2 ngưỡng:

```text
LOW_THRESHOLD  = 40%
HIGH_THRESHOLD = 70%
```

Quy tắc:

```text
Water <= 40%
→ SAFE
→ Pump OFF

40% < Water < 70%
→ WARNING
→ Giữ trạng thái Pump trước đó

Water >= 70%
→ FLOOD
→ Pump ON
```

### Hysteresis

Hysteresis giúp tránh việc relay/pump bật tắt liên tục khi mức nước dao động quanh một ngưỡng.

Ví dụ:

```text
20% → OFF
50% → vẫn OFF
80% → ON
60% → vẫn ON
30% → OFF
```

---

## 6. MANUAL Mode

Trong MANUAL mode:

```text
MQTT command ON  → Pump ON
MQTT command OFF → Pump OFF
```

Water Sensor vẫn được đọc và publish nhưng không ghi đè trạng thái Pump.

Khi chuyển lại AUTO, Water Sensor và hysteresis lấy lại quyền điều khiển.

---

## 7. Wi-Fi

Trong Wokwi:

```text
SSID     : Wokwi-GUEST
Password : empty
```

ESP32 kết nối Wi-Fi trước khi sử dụng MQTT.

---

## 8. MQTT Broker

Broker dùng cho môi trường demo:

```text
Host : broker.hivemq.com
Port : 1883
TLS  : OFF
Auth : none
```

> Đây là public broker, chỉ nên dùng cho demo/thử nghiệm, không dùng để gửi dữ liệu nhạy cảm.

---

## 9. MQTT Contract

### ESP32 → MQTT Broker

| Topic | Payload | Ý nghĩa |
|---|---|---|
| `basement/sensor/water` | `0.00` – `100.00` | Phần trăm mực nước |
| `basement/sensor/rain` | `0` / `1` | 0 = không mưa, 1 = mưa |
| `basement/pump/state` | `ON` / `OFF` | Trạng thái Pump thực tế |
| `basement/system/status` | `ONLINE` | Trạng thái hệ thống |

### MQTT Broker → ESP32

| Topic | Payload | Ý nghĩa |
|---|---|---|
| `basement/pump/cmd` | `ON` / `OFF` | Lệnh điều khiển Pump trong MANUAL mode |

---

## 10. MQTT Publish / Subscribe

ESP32 hoạt động đồng thời như:

```text
Publisher
→ gửi Water / Rain / Pump State / System Status

Subscriber
→ nhận Pump Command
```

Chu kỳ publish hiện tại:

```text
2000 ms
```

Việc lập lịch sử dụng `millis()` thay vì delay dài để chương trình vẫn có thể xử lý sensor, pump và MQTT.

---

## 11. Cấu trúc project

```text
iot-flood-monitor/
├── src/
│   └── main.cpp
├── diagram.json
├── platformio.ini
├── wokwi.toml
└── README.md
```

### `src/main.cpp`

Chứa:

- Water Sensor
- Rain Sensor
- Pump control
- AUTO/MANUAL
- Wi-Fi
- MQTT Publish
- MQTT Subscribe
- MQTT Callback
- Hysteresis

### `diagram.json`

Mô tả phần cứng mô phỏng trên Wokwi.

### `platformio.ini`

Cấu hình PlatformIO, ESP32 và thư viện MQTT.

### `wokwi.toml`

Cấu hình firmware/ELF cho Wokwi Simulator.

---

## 12. PlatformIO

Cấu hình hiện tại:

```ini
[env:esp32dev]
platform = espressif32
board = esp32dev
framework = arduino
monitor_speed = 115200

lib_deps =
    knolleary/PubSubClient@2.8
```

---

## 13. Cách chạy project

### Yêu cầu

Cài:

- Visual Studio Code
- PlatformIO IDE
- Wokwi for VS Code

### Build

```bash
pio run
```

Hoặc trên Windows:

```powershell
C:\Users\<username>\.platformio\penv\Scripts\pio.exe run
```

### Clean + Build

```powershell
pio run --target clean
pio run
```

### Chạy Wokwi

Trong VS Code:

```text
F1
→ Wokwi: Start Simulator
```

Sau đó mở Wokwi Terminal để xem Serial Monitor.

---

## 14. Runtime Test

### AUTO Mode

```text
Water 20% → Pump OFF
Water 50% → Pump vẫn OFF
Water 80% → Pump ON
Water 60% → Pump vẫn ON
Water 30% → Pump OFF
Water 50% → Pump vẫn OFF
```

### Rain

```text
Switch OFF → NO_RAIN
Switch ON  → RAIN
```

Rain không trực tiếp điều khiển Pump.

### MANUAL

```text
Mode MANUAL
MQTT ON  → Pump ON
MQTT OFF → Pump OFF
```

### AUTO ignores manual command

```text
Mode AUTO
Water 80%
MQTT OFF
→ Pump vẫn ON
```

### MANUAL ignores Water control

```text
Mode MANUAL
Water 20%
MQTT ON
→ Pump ON
```

---

## 15. MQTT Explorer

Kết nối:

```text
Host: broker.hivemq.com
Port: 1883
TLS : OFF
```

Subscription:

```text
basement/#
```

Expected topic tree:

```text
basement
├── sensor
│   ├── water
│   └── rain
├── pump
│   ├── state
│   └── cmd
└── system
    └── status
```

Để gửi command:

```text
Topic   : basement/pump/cmd
Payload : ON
```

hoặc:

```text
Topic   : basement/pump/cmd
Payload : OFF
```

---

## 16. Trạng thái hiện tại

| Hạng mục | Trạng thái |
|---|---|
| ESP32 + PlatformIO + Wokwi | ✅ |
| LED / Pump Simulation | ✅ |
| Water Sensor | ✅ |
| Rain Sensor | ✅ |
| Hysteresis 40/70 | ✅ |
| Wi-Fi | ✅ |
| MQTT Publish | ✅ |
| MQTT Subscribe | ✅ |
| MQTT Command ON/OFF | ✅ |
| AUTO/MANUAL | ✅ |
| MQTT Explorer Test | ✅ |
| Node-RED Integration | ⏳ |
| Dashboard | ⏳ |
| Telegram Alert | ⏳ |

---

## 17. Các checkpoint đã hoàn thành

```text
P0  ESP32 + PlatformIO + Wokwi
P1  GPIO Output + LED
P3  Water Sensor / Analog Input
P4  Rain Sensor / Digital Input
P5  Pump + Hysteresis
P6  Wi-Fi
P7  MQTT Publish
P8  MQTT Subscribe
P9  AUTO / MANUAL
```

---

## 18. Phân công liên quan

### Thành viên 1 — Device / Simulation

- ESP32
- Sensor
- Pump
- Wokwi
- Local control logic
- Wi-Fi
- MQTT Publish / Subscribe
- AUTO / MANUAL

### Thành viên 2 — Network / Middleware

- MQTT integration
- Node-RED
- Middleware flow

### Thành viên 3 — Application / Test

- Dashboard
- Telegram
- Test / End-to-End verification

---

## 19. Hướng phát triển tiếp theo

- Tích hợp ESP32 với Node-RED.
- Xây dựng Dashboard.
- Telegram alert khi chuyển trạng thái SAFE/FLOOD.
- Kiểm tra reconnect Wi-Fi/MQTT.
- End-to-End test.
- Chuẩn hóa logging.
- Final code freeze.
- Backup Wokwi simulation.
- Chuẩn bị report, slide và demo video.

---

## 20. Lưu ý

Project hiện sử dụng public MQTT broker để phục vụ học tập và demo.

Không publish:

- mật khẩu,
- API key,
- token,
- thông tin cá nhân,
- dữ liệu nhạy cảm

lên public broker hoặc repository public.
