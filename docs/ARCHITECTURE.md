# Kiến trúc 4 tầng MQTT — ESP32 · HiveMQ · Node-RED · Web

## Profile FINAL 08 và Email Notification LIVE

Web quản lý người nhận qua GET/PUT cùng origin trên profile local. Node-RED kiểm tra Origin, CSRF, revision và địa chỉ trước khi ghi JSON bền vững. Nodemailer đọc danh sách đã lưu khi bắt đầu gửi. Địa chỉ đích nằm trong SMTP envelope. Xem [sơ đồ đầy đủ](final-07-08/CLOSURE_DIAGRAMS.md).

Nghiệm thu hiện tại dùng broker QA loopback TCP 28870/WS 28871/mqtt, Node-RED 1881 và Web 5173. Các mô tả HiveMQ công cộng bên dưới là baseline lịch sử/profile mặc định; không dùng để gửi lệnh thử nghiệm. Namespace/payload thiết bị không đổi. Wokwi QA dùng `host.wokwi.internal:28870`; `wokwi.toml` trỏ đúng profile QA và khai báo RFC2217 4000 để phục vụ ghi Serial, cần simulator nạp cấu hình này khi khởi động.

Collect giữ output app/telemetry như cũ, thêm output nội bộ chỉ sau kiểm tra key/range/heartbeat tới shared notification events. **Nodemailer → Gmail SMTP (587 STARTTLS bắt buộc)** là transport chính, HTML/plain text cho E01–E05. Telegram là wrapper tùy chọn, mặc định tắt. Không có topic notification mới trên broker; không thay firmware hoặc thêm quyền pump từ notification. Credential chỉ từ env/local `.env` đã Git ignore; dedup theo state/seq/session, debounce pump/dry, cảnh báo ngập theo đợt; queue tối đa 32. DEMO không nối vào service này. Dashboard notices vẫn được giữ. Chi tiết: [EMAIL-NOTIFICATION.md](EMAIL-NOTIFICATION.md).

Kết quả runtime thật và gate chưa đạt nằm trong [REPORT.md](final-07-08/REPORT.md) và [REAL_E2E_MATRIX.md](final-07-08/REAL_E2E_MATRIX.md). SMTP accepted không đồng nghĩa thư vào Inbox; thông báo chỉ PASS sau khi nhận thật. Không ghi Telegram là đã nghiệm thu.

Tài liệu này thay contract `basement/*` cũ (xem lịch sử trong [TEAM_HANDOFF.md](TEAM_HANDOFF.md) và [LIVE_01_INTEGRATION_REPORT.md](LIVE_01_INTEGRATION_REPORT.md)). Hệ thống được tổ chức theo mẫu *Design Example: Smart Hydroponic Farming*, bản **demo, không có server riêng và không có database**: Node-RED đóng vai phần "MQTT services on Server".

## 1. Sơ đồ

```text
 Part 1: Device                     MQTT Broker                      Part 2: Node-RED               Part 3: Web
 ┌──────────────────┐        ┌──────────────────────────┐        ┌──────────────────────┐       ┌───────────────────┐
 │ ESP32            │ (1a) → │ auth/request             │ → (1b) │ Authentication svc   │       │ Dashboard 3D      │
 │  control task    │ (1d) ← │ auth/result              │ ← (1c) │                      │       │  - hiển thị       │
 │  network task    │ (2a) → │ collect                  │ → (2b) │ Collect service      │ ────→ │    app/telemetry  │
 │                  │ (3b) ← │ control                  │ ← (3a) │ Control service      │ ←──── │  - Control GUI    │
 │                  │ (3c) → │ control/ack              │ → (3d) │                      │ ────→ │    app/control/*  │
 │                  │ (4a) → │ keepalive (+ LWT)        │ → (4b) │ Keep_alive service   │ ────→ │  - app/status     │
 └──────────────────┘        │ broker.hivemq.com        │        └──────────────────────┘       └───────────────────┘
  sensors: GPIO34/27/25      │ TCP 1883 · WSS 8884/mqtt │           node-red/flows.json            web/src/live.js
  actuator: GPIO26 pump/LED  └──────────────────────────┘
```

- **Tầng thiết bị** (ESP32 ↔ Node-RED): đúng 4 nhóm topic của design — authentication, collect, control, keep_alive.
- **Tầng ứng dụng** (Node-RED ↔ Web): web không cầm session key, nên không đọc/ghi trực tiếp topic thiết bị. Node-RED kiểm tra key rồi chuyển tiếp dữ liệu sạch cho web và nhận yêu cầu điều khiển từ web.
- **DEMO** của web (Simulation Engine) vẫn độc lập, không dùng MQTT.

## 2. Thông số chung

| Thông số | Giá trị | Công dụng |
|---|---|---|
| Broker | `broker.hivemq.com` | Broker công khai miễn phí. Không có xác thực, ai cũng đọc/ghi được topic → chỉ dùng cho demo. |
| Cổng TCP | `1883` | ESP32 (PubSubClient) và Node-RED kết nối MQTT thuần, không TLS. |
| Cổng WSS | `wss://broker.hivemq.com:8884/mqtt` | Browser không mở được TCP thô, nên web dùng MQTT-over-WebSocket có TLS. |
| `TOPIC_PREFIX` | `iot-flood-monitor/group03` | Gốc chung của mọi topic. Đặt riêng cho nhóm để không lẫn với người khác trên broker công khai. |
| `{id}` / `DEVICE_ID` | `esp32-01` | Mã thiết bị, là segment thứ 3 của topic. Node-RED lấy id từ topic, nên một flow phục vụ được nhiều thiết bị. |
| Định dạng payload | JSON UTF-8 | Mọi payload là một object JSON. Payload sai cú pháp/kiểu bị bỏ và được đếm vào `rejected`. |
| QoS | 0 hoặc 1, ghi ở từng topic | QoS 0 = gửi tối đa một lần, có thể mất. QoS 1 = broker đảm bảo tới ít nhất một lần. ESP32 subscribe QoS 1 nhưng chỉ publish được QoS 0 (giới hạn thư viện PubSubClient). |
| Retained | luôn `false` | Không giữ tin cũ trên broker. Tin retained nhận được bị coi là không hợp lệ, vì có thể là dữ liệu từ rất lâu. |

Topic đầy đủ = `TOPIC_PREFIX/{id}/<đuôi>`, ví dụ `iot-flood-monitor/group03/esp32-01/collect`.

## 3. Tầng thiết bị (ESP32 ↔ Node-RED)

### 3.1 Authentication — `auth/request`, `auth/result`

**(1a) `…/{id}/auth/request`** · ESP32 → Node-RED · QoS 0 (PubSubClient chỉ publish được QoS 0; mất gói thì 5 s sau gửi lại)

| Trường | Kiểu | Công dụng |
|---|---|---|
| `id` | string | Mã thiết bị tự khai. Phải trùng `{id}` trong topic, nếu khác thì bị FAIL. |
| `passwd` | string | Mật khẩu thiết bị (`DEVICE_PASSWD`). Node-RED so với biến môi trường cùng tên. Gửi dạng rõ trên broker công khai → chỉ dùng mật khẩu demo. |
| `fw` | string | Phiên bản firmware (`FW_VERSION`). Chỉ để hiển thị/đối chiếu, không ảnh hưởng kết quả. |

ESP32 gửi khi vừa kết nối MQTT, và gửi lại mỗi `AUTH_RETRY_MS` (5 s) đến khi nhận PASS.

**(1c/1d) `…/{id}/auth/result`** · Node-RED → ESP32 · QoS 1

| Trường | Kiểu | Công dụng |
|---|---|---|
| `id` | string | Thiết bị mà kết quả này dành cho. |
| `result` | `"PASS"` \| `"FAIL"` | PASS: thiết bị được phép gửi collect/keepalive và nhận control. FAIL: thiết bị bỏ key cũ, quay về trạng thái chưa xác thực và thử lại sau 5 s. |
| `key` | string (chỉ khi PASS) | Session key ngẫu nhiên (UUID) do Node-RED cấp cho phiên này. Thiết bị phải kèm key trong mọi tin collect/keepalive/ack; Node-RED kèm key trong mọi lệnh control. Mỗi lần auth lại là một key mới. |
| `reason` | string (chỉ khi FAIL) | Lý do: `BAD_PAYLOAD` (JSON sai), `UNKNOWN_DEVICE` (id không đăng ký/không khớp topic), `BAD_CREDENTIALS` (sai mật khẩu), `SESSION_EXPIRED` (thiết bị gửi key mà Node-RED không còn nhận ra, ví dụ sau khi Node-RED khởi động lại → thiết bị auth lại). |

### 3.2 Collect — `collect`

**(2a/2b) `…/{id}/collect`** · ESP32 → Node-RED · QoS 0 · mỗi `COLLECT_INTERVAL_MS` (2 s)

| Trường | Kiểu | Công dụng |
|---|---|---|
| `id` | string | Mã thiết bị. |
| `key` | string | Session key nhận được ở bước auth. Sai key → tin bị bỏ, Node-RED trả `auth/result` FAIL `SESSION_EXPIRED`. |
| `seq` | số nguyên ≥ 0 | Bộ đếm tăng dần mỗi tin collect, reset khi thiết bị khởi động lại. Giúp phát hiện mất gói hoặc thiết bị reboot. |
| `water` | số 0–100 | Mực nước theo phần trăm = ADC GPIO34 × 100 / 4095, làm tròn 2 chữ số. |
| `rain` | boolean | `true` = đang mưa (GPIO27 ở mức LOW, INPUT_PULLUP). Chỉ là thông tin, không trực tiếp bật bơm. |
| `pump` | boolean | Trạng thái output thật của GPIO26 (bơm/LED) tại thời điểm gửi. |
| `mode` | `"AUTO"` \| `"MANUAL"` | Chế độ do công tắc vật lý GPIO25 chọn (HIGH = AUTO, LOW = MANUAL). Web/Node-RED không đổi được chế độ. |
| `rssi` | số nguyên (dBm) | Cường độ Wi-Fi, ví dụ −55. Càng gần 0 càng mạnh; dưới −80 là yếu. |
| `uptime` | số nguyên (giây) | Thời gian từ lúc ESP32 khởi động. Giảm đột ngột = thiết bị vừa reboot. |

Firmware hỗ trợ cấu hình Hysteresis gửi thêm cặp `thresholds` trong collect. Node-RED chuyển cặp đã kiểm tra sang `app/telemetry`. Firmware cũ vẫn gửi telemetry hợp lệ và không nhận yêu cầu đổi ngưỡng.

### 3.3 Control — `control`, `control/ack`

**(3a/3b) `…/{id}/control`** · Node-RED → ESP32 · QoS 1

| Trường | Kiểu | Công dụng |
|---|---|---|
| `key` | string | Session key hiện tại của thiết bị. ESP32 bỏ qua lệnh có key sai, nên người ngoài không thể bật/tắt bơm chỉ bằng cách publish vào topic (trừ khi đã đọc được key trên broker công khai). |
| `cmdId` | string | Mã lệnh duy nhất do Node-RED tạo. ESP32 trả lại trong ack để ghép lệnh với kết quả. |
| `cmd` | string | `PUMP_ON` / `PUMP_OFF` khi GPIO25 ở MANUAL. `SET_STRATEGY` khi ở AUTO. `SET_THRESHOLDS` khi ở AUTO Hysteresis. |
| `thresholds` | object | Bắt buộc với `SET_THRESHOLDS`. Gồm `pumpOnThreshold` và `pumpOffThreshold`, bước 1%, với `0 <= pumpOffThreshold < pumpOnThreshold <= 100`. |

**(3c/3d) `…/{id}/control/ack`** · ESP32 → Node-RED · QoS 0 (giới hạn PubSubClient; mất ack thì Node-RED báo TIMEOUT)

| Trường | Kiểu | Công dụng |
|---|---|---|
| `id` | string | Mã thiết bị. |
| `key` | string | Session key, để Node-RED tin ack là của thiết bị thật. |
| `cmdId` | string | Lặp lại `cmdId` của lệnh được trả lời. |
| `applied` | boolean | `true` = lệnh đã được áp dụng. `false` = bị bỏ qua (xem `reason`). |
| `pump` | boolean | Trạng thái bơm mà thiết bị sẽ giữ sau lệnh này. |
| `reason` | string (khi `applied=false`) | `AUTO_MODE`: thiết bị đang AUTO, chiến lược AUTO quyết định bơm. `BAD_CMD`: lệnh không hợp lệ. |

Với `SET_THRESHOLDS`, firmware kiểm tra chế độ GPIO25, chiến lược đang áp dụng và hợp lệ của cặp. Firmware chỉ trả `applied: true` sau khi lưu cả cặp vào một key NVS và áp dụng đầu ra bơm. ACK trả cặp `thresholds` đang dùng. Lỗi lưu trả `STORAGE_FAILED` và giữ cặp cũ. Sau khi khởi động, firmware đọc NVS và phát lại cặp đã lưu trong collect.

### 3.4 Keep_alive — `keepalive`

**(4a/4b) `…/{id}/keepalive`** · ESP32 → Node-RED · QoS 0 · mỗi `KEEPALIVE_INTERVAL_MS` (10 s)

| Trường | Kiểu | Công dụng |
|---|---|---|
| `id` | string | Mã thiết bị. |
| `key` | string | Session key. Tin sai key không được tính là còn sống. |
| `uptime` | số nguyên (giây) | Thời gian chạy, giống trong collect. |

**LWT (Last Will)** cùng topic, payload `{"id":"esp32-01","status":"OFFLINE"}`, QoS 1. ESP32 đăng ký LWT lúc kết nối; nếu ESP32 mất kết nối đột ngột, **broker** tự gửi tin này. LWT không có key (được đăng ký trước khi auth), nên ai cũng giả mạo được — chấp nhận trong demo.

Node-RED coi thiết bị **OFFLINE** khi: nhận LWT, hoặc quá `KEEPALIVE_TIMEOUT_MS` (30 s = 3 chu kỳ keepalive) không có keepalive hợp lệ.

## 4. Tầng ứng dụng (Node-RED ↔ Web)

Không tin nào ở tầng này mang session key.

**`…/{id}/app/telemetry`** · Node-RED → Web · QoS 0 — gửi ngay sau mỗi tin collect hợp lệ.

| Trường | Công dụng |
|---|---|
| `seq`, `water`, `rain`, `pump`, `mode`, `rssi`, `uptime` | Giống collect, đã được kiểm tra key và miền giá trị. |
| `receivedAt` | Thời điểm Node-RED nhận tin (ISO 8601). Firmware không có đồng hồ thực nên đây là mốc thời gian gần nhất với lúc đo. |

**`…/{id}/app/status`** · Node-RED → Web · QoS 0 — gửi mỗi 5 s và ngay khi trạng thái đổi.

| Trường | Công dụng |
|---|---|
| `auth` | `"NONE"` (chưa từng auth), `"PASS"`, `"FAIL"`: kết quả auth gần nhất. |
| `online` | `true` khi keepalive còn trong hạn 30 s và chưa nhận LWT. |
| `lastSeen` | Thời điểm keepalive hợp lệ gần nhất (ISO) hoặc `null`. |
| `since` | Thời điểm `online` đổi giá trị lần cuối. |
| `mode` | Chế độ gần nhất thấy trong collect, hoặc `null`. |
| `fw` | Phiên bản firmware khai khi auth. |
| `rejected` | Số tin thiết bị bị bỏ (sai key, sai JSON, sai miền giá trị, retained) kể từ khi Node-RED chạy. |
| `at` | Thời điểm Node-RED tạo tin status. Vì status được gửi đều 5 s, web coi Node-RED **mất kết nối** khi quá 10 s không nhận status. |

**`…/{id}/app/control/request`** · Web → Node-RED · QoS 1

| Trường | Công dụng |
|---|---|
| `reqId` | Mã yêu cầu do web tạo, để ghép với kết quả. |
| `cmd` | `PUMP_ON`, `PUMP_OFF`, `SET_STRATEGY` hoặc `SET_THRESHOLDS`. |
| `thresholds` | Với `SET_THRESHOLDS`, gửi toàn bộ cặp theo mục 3.3. |

**`…/{id}/app/control/result`** · Node-RED → Web · QoS 1

| Trường | Công dụng |
|---|---|
| `reqId` | Yêu cầu được trả lời. |
| `cmdId` | Mã lệnh Node-RED đã gửi xuống thiết bị (khi đã gửi). |
| `status` | `SENT`: đã gửi lệnh xuống ESP32, chờ ack. `APPLIED`: ESP32 đã áp dụng. `IGNORED`: ESP32 nhận nhưng không áp dụng (vd đang AUTO). `REJECTED`: Node-RED từ chối, không gửi xuống. `TIMEOUT`: quá `CONTROL_ACK_TIMEOUT_MS` (5 s) không có ack. |
| `reason` | Với REJECTED: `BAD_PAYLOAD`, `BAD_CMD`, `NOT_AUTHENTICATED` (thiết bị chưa auth PASS), `DEVICE_OFFLINE` (keepalive quá hạn), `MODE_UNKNOWN` (chưa nhận collect nào nên chưa biết chế độ), `AUTO_MODE` (thiết bị đang AUTO). Với IGNORED: lý do ESP32 gửi trong ack. |

Kết quả `APPLIED` cho `SET_THRESHOLDS` chứa cặp mà ESP32 đã ACK. Node-RED đối chiếu `cmdId`, key và hai giá trị. Web đối chiếu `reqId`, `cmdId` và cặp trước khi báo lưu thành công. Khi hết hạn hoặc mất MQTT, Web giữ cặp xác nhận cuối và đồng bộ lại từ telemetry sau khi kết nối lại. Ngưỡng cảnh báo ngập 70% và phục hồi an toàn 40% dùng quy tắc riêng.

Web tự đánh dấu `NO_RESPONSE` nếu một yêu cầu không có kết quả nào sau 8 s (Node-RED không chạy).

## 5. Luồng hoạt động

1. ESP32 khởi động, control task bắt đầu chạy hysteresis ngay, không chờ mạng.
2. Network task kết nối Wi-Fi → MQTT (kèm LWT) → subscribe `auth/result`, `control` → gửi **auth/request**.
3. Node-RED kiểm tra id/passwd → **auth/result** PASS + key.
4. ESP32 gửi **collect** mỗi 2 s và **keepalive** mỗi 10 s, kèm key. Node-RED kiểm tra rồi phát **app/telemetry** và **app/status** cho web.
5. Người dùng gạt GPIO25 sang MANUAL, bấm Bơm ON trên web → **app/control/request** → Node-RED gửi **control** kèm key → ESP32 áp dụng, trả **control/ack** → Node-RED trả **app/control/result** APPLIED.
6. Tắt ESP32/Wokwi → broker phát LWT, hoặc 30 s không keepalive → Node-RED báo `online:false`.
7. Node-RED khởi động lại → mất key trong bộ nhớ → collect tiếp theo bị trả FAIL `SESSION_EXPIRED` → ESP32 auth lại.

## 6. Hành vi khi một phần bị hỏng

| Sự cố | Hậu quả |
|---|---|
| Mất Wi-Fi/MQTT | Bơm vẫn chạy AUTO tại chỗ (control task độc lập). Lệnh MANUAL cuối cùng vẫn được giữ. |
| Node-RED tắt | ESP32 không auth được, gửi lại auth/request mỗi 5 s, không gửi collect. Web thấy status cũ hơn 10 s → báo Node-RED mất kết nối. |
| Web tắt | Không ảnh hưởng thiết bị và Node-RED. |
| Sai mật khẩu | FAIL `BAD_CREDENTIALS`, thiết bị không gửi dữ liệu, thử lại mỗi 5 s. |

## 7. Giới hạn của bản demo

- Broker công khai: `passwd` và `key` đi dạng rõ, ai subscribe `iot-flood-monitor/group03/#` cũng đọc được. Không dùng mật khẩu thật.
- Không có database: Node-RED chỉ giữ trạng thái trong bộ nhớ (global context); web giữ tối đa 600 điểm lịch sử trong phiên.
- Node-RED phải chạy thì ESP32 mới auth và gửi dữ liệu được.
- Firmware dùng **modem sleep** (`WiFi.setSleep(WIFI_PS_MIN_MODEM)`) và hạ CPU xuống 80 MHz. Không dùng light/deep sleep vì thiết bị phải giữ kết nối MQTT liên tục để nhận lệnh control.
- Firmware không gửi ADC thô, lưu lượng bơm hay timestamp thiết bị.
- Hai thiết bị (thật hoặc `device-sim`) cùng `DEVICE_ID` sẽ nhận chung `auth/result`, dùng chung key và trộn dữ liệu: mỗi id chỉ chạy một thiết bị.

## 8. Vị trí mã nguồn

| Phần | File |
|---|---|
| Thông số firmware | [include/config.h](../include/config.h), [include/secrets.example.h](../include/secrets.example.h) |
| Firmware | [src/main.cpp](../src/main.cpp) |
| Node-RED services | [node-red/functions/](../node-red/functions/) → sinh ra [node-red/flows.json](../node-red/flows.json) |
| Web LIVE | [web/src/live.js](../web/src/live.js), [web/src/main.js](../web/src/main.js) |
| Thiết bị giả để thử | [web/scripts/device-sim.mjs](../web/scripts/device-sim.mjs) |
