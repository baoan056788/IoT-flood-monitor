# Smart Basement Flood Warning & Auto Pump

## Trình diễn Local trên Windows

Dùng [runbook Local](docs/handover/DEMO_LOCAL_RUNBOOK.md) để chạy Wokwi, Web, Android, Node-RED và SQLite trên cùng máy qua loopback. Xem [báo cáo nghiệm thu Local](docs/handover/LOCAL_DEMO_ACCEPTANCE.md).

## Web Cloud, Android và LIVE

Mở [Web Cloud](https://3-27-162-133.sslip.io/) hoặc cài [APK Android đã ký](https://3-27-162-133.sslip.io/download/). Đăng nhập bằng tài khoản được cấp. Viewer xem telemetry và lịch sử. Operator có quyền điều khiển. Bơm tay chỉ mở khi ESP32 báo MANUAL. Web và Mobile dùng cùng Gateway, lịch sử SQLite và phiên DEMO chung.

Trên máy Windows đã được cấp cấu hình LIVE, chạy từ gốc repository:

```powershell
pwsh -NoProfile -File deploy/final-11/Start-IoT-LIVE.ps1
pwsh -NoProfile -File deploy/final-11/Check-IoT-LIVE.ps1
```

Giữ tab **Wokwi Simulator** hiển thị, chọn LIVE trên Web và Mobile, rồi chờ Serial, Gateway và Controller báo sẵn sàng. Chọn DEMO trên Mobile và bật **Đồng bộ với Mobile** trên Web để trình diễn cùng phiên DEMO. Khi kết thúc, chạy `pwsh -NoProfile -File deploy/final-11/Stop-IoT-LIVE.ps1` để dừng tiến trình LIVE cục bộ.

- [Cấu hình Controller và xử lý lỗi kết nối](tools/simulation-controller/README.md)
- [Triển khai, sao lưu và rollback trên EC2](docs/final-13-14/DEPLOYMENT_RUNBOOK.md)
- [Luồng Web/Mobile và kịch bản bảo vệ](docs/final-15/REPORT.md) · [Kịch bản diễn tập](docs/final-16/FULL_SYSTEM_DEMO_REPORT.md)

Các mục phía dưới ghi lại kiến trúc firmware và cấu hình tham chiếu ban đầu. Trong nghiệm thu, dùng broker cách ly của Cloud LIVE hoặc profile QA loopback. Không gửi lệnh điều khiển lên broker công cộng.

## FINAL 09 · Thông báo Telegram

Mở **Thông báo Telegram** trên trang Tổng quan để bật cảnh báo, cho phép gửi trong DEMO hoặc gửi tin thử. Node-RED nhận sự kiện LIVE từ Collect đã xác thực và sự kiện DEMO từ API local. Đã xác minh tin thử, DEMO và LIVE từ Wokwi trên Telegram Desktop. Người dùng đã xác nhận nhận cả ba nhóm tin trên điện thoại.

- [Hướng dẫn cấu hình Bot](docs/final-09/TELEGRAM_SETUP_GUIDE.md)
- [Runbook trình diễn DEMO và LIVE](docs/final-09/TELEGRAM_DEMO_RUNBOOK.md)
- [Báo cáo chuyển đổi](docs/final-09/TELEGRAM_INTEGRATION_REPORT.md) và [kết quả kiểm thử](docs/final-09/TELEGRAM_TEST_RESULTS.md)
- [Bằng chứng Wokwi lịch sử của FINAL 08](docs/final-07-08/REPORT.md)

## Nghiệm thu Auto Drain và mưa thay đổi

Bản firmware giữ GPIO25 làm công tắc AUTO/MANUAL và khởi động với HYSTERESIS 70%/40%. Trong AUTO, tùy chọn DRAIN bật bơm ngay khi ADC thô lớn hơn 0 và tắt khi ADC bằng 0. Web LIVE chỉ xác nhận strategy theo collect của thiết bị. Web DEMO có năm preset mưa, thanh kéo 0–100%, Guided, Full Auto và chạy tự do. Mô hình nước dùng điểm phần trăm theo giây mô phỏng, không phải lưu lượng đo từ bơm.

Profile `esp32dev_qa` và `wokwi.toml` trong nhánh này dành cho broker loopback trên Windows. Xem [hướng dẫn QA, bảng MQTT và mô hình nước](docs/AUTO-DRAIN-AND-RAIN.md). Không dùng cấu hình broker công cộng của profile mặc định để chạy kiểm thử điều khiển.

Hệ thống IoT mô phỏng **cảnh báo ngập tầng hầm và tự động điều khiển bơm**: **ESP32 (Wokwi) → MQTT broker → Node-RED → Web dashboard 3D**, tổ chức theo 4 tầng MQTT của mẫu *Design Example: Smart Hydroponic Farming* — **authentication, collect, control, keep_alive**.

- Kiến trúc, contract topic và ý nghĩa từng thông số: **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)**.
- Node-RED (4 service): [node-red/README.md](node-red/README.md).
- Web dashboard: [web/README.md](web/README.md).
- DEMO V2 của web (mô phỏng không cần mạng) vẫn **PASS / FROZEN**: [quyết định freeze](docs/DEMO_V2_FREEZE.md).
- Lịch sử bàn giao trước (contract `basement/*` cũ, LIVE-01): [TEAM_HANDOFF](docs/TEAM_HANDOFF.md), [LIVE-01 report](docs/LIVE_01_INTEGRATION_REPORT.md).

Sơ đồ và ví dụ MQTT phía dưới mô tả bản tham chiếu ban đầu. Cấu hình Web Cloud dùng Gateway, broker cách ly và SQLite.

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

## 6. Hướng dẫn cấu hình tham chiếu ban đầu

Demo gồm 3 phần chạy cùng lúc: **Node-RED** (terminal 1), **ESP32 trên Wokwi** (trong VS Code) và **Web** (terminal 2). Nếu chỉ muốn xem mô phỏng 3D mà không cần mạng, bạn chỉ cần chạy Web và dùng chế độ DEMO (mục 6.5).

### 6.1. Chuẩn bị (làm một lần)

Cần cài:

- **Node.js 22 / npm 10**.
- **VS Code**, cùng hai extension **PlatformIO IDE** và **Wokwi Simulator** (Wokwi yêu cầu kích hoạt license miễn phí khi chạy lần đầu).
- Trình duyệt có **WebGL** (Chrome/Edge).
- Kết nối Internet: cả ba phần đều đi qua broker công khai `broker.hivemq.com`.

Cài thư viện:

```powershell
cd node-red; npm ci; cd ..
cd web; npm ci; cd ..
```

Kiểm tra thông tin đăng nhập của thiết bị. Hai bên phải **trùng nhau**, nếu không ESP32 sẽ nhận `FAIL BAD_CREDENTIALS`:

| Firmware | Node-RED |
|---|---|
| `include/secrets.h`; nếu không có file này thì dùng `include/secrets.example.h` | `node-red/.env`; nếu không có thì dùng giá trị mặc định trong `node-red/settings.js` |
| `DEVICE_ID = "esp32-01"` | `DEVICE_ID=esp32-01` |
| `DEVICE_PASSWD = "public-local-qa-fixture"` | `DEVICE_PASSWD=public-local-qa-fixture` |

Nếu giữ nguyên giá trị mặc định thì không cần tạo `secrets.h` hay `.env`. Muốn đổi thì chép `include/secrets.example.h` thành `include/secrets.h` và `node-red/.env.example` thành `node-red/.env`, rồi sửa cả hai cho giống nhau. Hai file này không được commit.

### 6.2. Bước 1: Chạy Node-RED

```powershell
cd node-red
npm start
```

Chờ log **`Connected to broker: mqtt://broker.hivemq.com:1883`**. Để terminal này chạy suốt buổi demo. Editor Node-RED nằm ở http://127.0.0.1:1880, có 4 tab tương ứng 4 tầng (Authentication, Collect, Control, Keep_alive).

Node-RED phải chạy **trước**: nó là bên cấp session key cho ESP32 và chuyển dữ liệu cho web.

### 6.3. Bước 2: Build firmware và chạy Wokwi

```powershell
pio run -e esp32dev
# nếu lệnh pio không có trong PATH:
& "$env:USERPROFILE\.platformio\penv\Scripts\pio.exe" run -e esp32dev
```

Kết quả nằm ở `.pio/build/esp32dev/firmware.bin` và `firmware.elf` (`wokwi.toml` đã trỏ sẵn tới hai file này). Mỗi lần sửa `src/` hoặc `include/` phải build lại rồi khởi động lại simulator.

Trong VS Code, mở `diagram.json`, nhấn **F1** rồi chọn **Wokwi: Start Simulator**. Serial Monitor (115200) sẽ lần lượt in:

```text
Connecting to WiFi... connected
MQTT connected
MQTT RX auth/result PASS        ← thiết bị đã xác thực, bắt đầu gửi collect/keepalive
```

Các linh kiện bạn thao tác được trên Wokwi (bấm vào linh kiện để chỉnh):

| Linh kiện | Chân | Thao tác |
|---|---|---|
| Biến trở (Water Sensor) | GPIO34 | Kéo để đổi mực nước 0–100% |
| Công tắc Rain | GPIO27 | Gạt để đổi giữa RAIN và NO_RAIN (chỉ để hiển thị, không tự bật bơm) |
| Công tắc Mode | GPIO25 | Gạt để đổi giữa AUTO và MANUAL |
| LED | GPIO26 | Sáng nghĩa là bơm đang chạy |

### 6.4. Bước 3: Mở web và kết nối LIVE

```powershell
cd web
npm run dev
```

1. Mở URL mà Vite in ra (thường là http://127.0.0.1:5173).
2. Ở góc trên khung 3D, bấm **LIVE**.
3. Trong khung **Kết nối LIVE**, giữ nguyên endpoint `wss://broker.hivemq.com:8884/mqtt` rồi bấm **Kết nối**. Web không tự kết nối, nên lần nào chuyển sang LIVE cũng phải bấm nút này.
4. Trên header, ô **MQTT** chuyển thành `Connected`. Sau 5–10 s, khung **LIVE · 4 tầng MQTT** sẽ hiện:

| Dòng | Giá trị đúng |
|---|---|
| Authentication | `PASS · fw …` |
| Collect | Mực nước %, mưa, bơm, mode; cập nhật mỗi 2 s |
| Keep_alive | `ONLINE`, kèm giờ keepalive cuối |
| Node-RED | `app/status fresh`, vài giây trước |

Lưu ý: ô **MQTT** `Connected` chỉ có nghĩa là **trình duyệt** đã kết nối được broker. Thiết bị có đang chạy hay không thì xem dòng **Keep_alive**.

**Điều khiển bơm từ web:**

- Ở **AUTO**, nút **Bơm ON / Bơm OFF** bị khóa và dòng Control ghi lý do `thiết bị đang AUTO…`. Bơm chạy theo hysteresis (mục 3).
- Gạt **công tắc Mode** trên Wokwi sang **MANUAL** thì nút mở khóa. Sau khi bấm **Bơm ON**, dòng Control chuyển lần lượt `PENDING → SENT → APPLIED` và LED trên Wokwi sáng. Bấm **Bơm OFF** thì LED tắt.
- Mỗi lần chỉ gửi được một lệnh; phải chờ lệnh trước có kết quả mới gửi lệnh tiếp.

Bấm **Ngắt kết nối** hoặc chuyển về **DEMO** để ngắt kết nối LIVE.

### 6.5. Chế độ DEMO (không cần ESP32, Node-RED hay Internet)

Chỉ cần `npm run dev` trong `web/`, sau đó chọn **DEMO** → **Full Auto Demo** → **CHẠY MÔ PHỎNG**. Web sẽ tự chạy một chu trình mô phỏng: mưa, nước dâng tới 70% thì bơm bật, xả nước, xuống 40% thì bơm tắt.

- **Guided Demo**: phải chọn trước khi bấm chạy. Mô phỏng dừng ở 7 checkpoint, bấm **NEXT STEP** để đi tiếp.
- **Tạm dừng / Reset / 1× 2× 4×**: điều khiển tốc độ chạy.
- Các nút AUTO/MANUAL, Bật/Tắt mưa, Bật/Tắt bơm trong khung *Điều chỉnh thử nghiệm* sẽ kết thúc kịch bản tự động đang chạy.
- Danh sách camera, **Giải thích hệ thống**, X-ray Pipe: dùng để quan sát mô hình.

Dữ liệu DEMO là mô phỏng, không phải dữ liệu ESP32.

### 6.6. Không có Wokwi: dùng thiết bị giả

```powershell
cd web
node scripts/device-sim.mjs                            # thiết bị giả ở AUTO
$env:SIM_MODE='MANUAL'; node scripts/device-sim.mjs    # thiết bị giả ở MANUAL, để thử nút Bơm
```

Thiết bị giả nói đúng contract nhưng **không phải bằng chứng ESP32**. **Không** chạy nó cùng lúc với Wokwi: hai thiết bị trùng `esp32-01` sẽ dùng chung session key và dữ liệu sẽ trộn lẫn.

### 6.7. Theo dõi MQTT

- `cd web; node scripts/live-contract-probe.mjs`: chỉ subscribe `iot-flood-monitor/group03/#` trong 30 s và che key/mật khẩu.
- Hoặc dùng MQTT Explorer: host `broker.hivemq.com`, port `1883`, subscribe `iot-flood-monitor/group03/#`.

### 6.8. Xử lý sự cố

| Hiện tượng | Nguyên nhân / cách sửa |
|---|---|
| Serial không có `PASS`, cứ 5 s lại gửi `auth/request` | Node-RED chưa chạy hoặc chưa `Connected to broker` → xem terminal 1 |
| Serial in `auth/result FAIL BAD_CREDENTIALS` | `DEVICE_ID`/`DEVICE_PASSWD` hai bên không trùng (mục 6.1) |
| Serial in `SESSION_EXPIRED` | Node-RED vừa khởi động lại nên mất key. ESP32 tự xác thực lại, chỉ cần chờ |
| Web báo lỗi ngay dưới nút Kết nối | Mạng chặn WebSocket cổng 8884, hoặc endpoint bị sửa sai |
| Dòng Node-RED: `không nhận app/status … 10 s` | Node-RED đã dừng hoặc mất kết nối broker |
| Keep_alive `OFFLINE` | Simulator đã dừng hoặc ESP32 mất Wi-Fi (chờ LWT, chậm nhất 30 s) |
| Collect hiện `—` | Quá 10 s không có collect mới → xem Serial |
| Nút Bơm bị khóa | Đọc lý do khóa ở dòng **Control**; thường là do đang ở AUTO |
| Wokwi báo không tìm thấy firmware | Chưa chạy `pio run -e esp32dev` |

### 6.9. Tắt demo

Dừng simulator trước (Wokwi: **Stop Simulator**). Web sẽ chuyển sang OFFLINE nhờ LWT, đây cũng là một kịch bản kiểm thử. Sau đó nhấn `Ctrl+C` trong terminal web và terminal Node-RED. Node-RED không có database, nên mọi trạng thái sẽ mất khi tắt.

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
