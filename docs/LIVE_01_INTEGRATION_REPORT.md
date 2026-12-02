# LIVE-01 — ESP32 → MQTT → Web 3D

> **Lịch sử.** Contract `basement/*` và web LIVE chỉ đọc trong tài liệu này đã được thay bởi kiến trúc 4 tầng MQTT + Node-RED: xem [ARCHITECTURE.md](ARCHITECTURE.md). Nội dung bên dưới giữ nguyên làm bằng chứng của lượt bàn giao cũ.

Ngày: **2026-10-29, Asia/Bangkok**. Repository: `D:\HK2\IOT\DA_IoT\iot-flood-monitor`.

## Quyết định và phạm vi

**PASS phần adapter/frontend và kiểm thử tích hợp bằng fixture; PENDING nghiệm thu end-to-end với ESP32/Wokwi thật.** Chưa có bằng chứng telemetry thiết bị trong phiên này nên không tuyên bố toàn bộ LIVE-01 PASS.

Đã đọc [DEMO_V2_FREEZE.md](DEMO_V2_FREEZE.md). DEMO engine/director, scene, water model, firmware, GPIO25 và asset 3D giữ nguyên. Không thêm lệnh điều khiển bơm từ web, không đổi firmware/topic, không commit/push. Theo xác nhận của người dùng trong phiên làm việc, các bước cần firmware runtime được để PENDING đến khi thành viên 2 cung cấp bằng chứng.

## Phase 1 — MQTT contract đã đối chiếu

Nguồn xác minh source: [firmware](../src/main.cpp), [PlatformIO](../platformio.ini), [README gốc](../README.md), [adapter](../web/src/live.js). Contract dưới đây được xác minh từ source, không được gọi là một lượt runtime thiết bị mới.

| Hướng | Topic chính thức cho LIVE-01 | Payload / đơn vị |
|---|---|---|
| ESP32 publish → web subscribe | `basement/sensor/water` | Chuỗi decimal hai chữ số thập phân, 0–100 **%**; `rawADC * 100 / 4095`, GPIO34, ADC 12 bit. Không phải cm hoặc m³ |
| ESP32 publish → web subscribe | `basement/sensor/rain` | `1` = mưa, GPIO27 LOW; `0` = không mưa, INPUT_PULLUP |
| ESP32 publish → web subscribe | `basement/pump/state` | `ON` / `OFF`, trạng thái output GPIO26 sau điều khiển firmware |
| ESP32 publish → web subscribe | `basement/system/status` | `ONLINE`, heartbeat cùng chu kỳ publish. Không có `OFFLINE` hoặc timestamp nguồn trong source hiện tại |
| ESP32 subscribe, web không publish | `basement/pump/cmd` | `ON` / `OFF`; firmware lưu manual command, chỉ áp dụng khi GPIO25 chọn MANUAL |

Firmware dùng Arduino ESP32 + PubSubClient **2.8**, broker **broker.hivemq.com:1883 TCP**, không TLS/auth trong source. Publish bốn topic mỗi **2.000 ms**, QoS **0**, retain **false**; subscribe command QoS **0**. MQTT 3.1.1 theo mặc định thư viện; connect không khai báo Last Will, không publish Wi-Fi, mode, ADC raw, flow hoặc device timestamp. Thử reconnect firmware theo khoảng 5.000 ms khi Wi-Fi còn kết nối; không sửa hành vi này. AUTO ON ≥70%, OFF ≤40%, giữ trạng thái giữa hai ngưỡng; mode vật lý GPIO25 LOW = MANUAL.

Các default của thư viện được đối chiếu với [PubSubClient v2.8 header](https://github.com/knolleary/pubsubclient/blob/v2.8/src/PubSubClient.h) và [implementation](https://github.com/knolleary/pubsubclient/blob/v2.8/src/PubSubClient.cpp). QoS 0 không cung cấp xác nhận giao nhận end-to-end; log firmware publish thành công riêng lẻ chưa đủ nghiệm thu website.

### Hai namespace

`basement/sensor/water` và `iot-flood-monitor/group03/esp32-01/sensor/water` là **hai topic khác nhau**, không phải alias. Các suffix rain/pump/system tương ứng cũng khác root. Tìm kiếm repository chính không thấy namespace mới trong source triển khai hoặc flow export.

Người dùng xác nhận thành viên 2 từng build namespace mới nhưng subscriber timeout, chưa có telemetry Wokwi; namespace này chưa phải contract runtime chính thức. **Giữ `basement/...`** theo source chính và xác nhận người dùng. Web chỉ subscribe đúng bốn topic trên, không merge/fallback sang namespace mới. Probe chẩn đoán chỉ đọc cả hai namespace để kiểm tra, tách biệt với subscriptions của ứng dụng.

### Node-RED và endpoint WebSocket

Không tìm thấy Node-RED flow export trong repo, không thấy thư mục chuẩn `%USERPROFILE%\.node-red` hoặc listener 1880 khi audit. GET `http://127.0.0.1:1880/dashboard/monitor` bị **connection refused**. Điều này chỉ chứng minh Node-RED không phục vụ URL đó tại thời điểm kiểm tra, không phủ nhận flow của thành viên 2 ở môi trường khác. Dashboard HTTP 200 trước đây cũng chưa chứng minh có MQTT-over-WebSocket bridge cho web 3D.

Đã kiểm tra Node-RED trước khi chọn đường trực tiếp. [HiveMQ broker settings](https://www.mqtt-dashboard.com/) công bố TCP 1883, WS 8000, TLS WS 8884; [tài liệu listener chính thức](https://docs.hivemq.com/hivemq/latest/user-guide/listeners.html) mô tả đường `/mqtt` và các listener chia sẻ broker. Endpoint **`wss://broker.hivemq.com:8884/mqtt`** sau đó được xác minh bằng MQTT CONNACK + SUBACK QoS 0, cả trong Node probe và browser. Đây là endpoint có bằng chứng, không phải suy đoán cổng. Không tạo backend/Node-RED bridge mới vì đường MQTT-over-WSS đã hoạt động.

## Phase 2 — Triển khai telemetry read-only

Đường triển khai: **ESP32 TCP MQTT → HiveMQ → MQTT-over-WSS → LiveAdapter → dashboard + Three.js state**. Web không kết nối TCP 1883 trực tiếp.

- Adapter validate đúng cả bốn payload. Bỏ water rỗng/whitespace/NaN/hex/out-of-range, rain/pump/status ngoài contract và topic ngoài whitelist. `0`, `0.00`, `OFF` được giữ đúng, không bị xem là missing.
- Mỗi topic có timestamp **nhận tại web** ISO UTC và age; đây không phải thời gian lấy mẫu tại ESP32. Fresh khi đang Connected và tuổi `<10.000 ms`; từ đúng 10 giây chuyển stale. Invalid packet không làm mới timestamp.
- CONNACK mới chuyển sang Subscribing; chỉ Connected khi đủ bốn SUBACK QoS 0. Broker Connected không tự đặt system ONLINE. UI chỉ hiện ONLINE khi có payload ONLINE còn fresh; nếu thiếu topic khác thì báo thiếu telemetry.
- Reject retained vì contract firmware là non-retained và không có timestamp nguồn để xác định tuổi retained. Gói hợp lệ nhưng bị retained không được dùng để dựng ONLINE mới.
- Tự reconnect mỗi 3 giây, connect timeout 8 giây. Offline/close/error làm giá trị hiện tại unavailable ngay; vẫn có last-received metadata để giải thích. Reconnect/resubscribe xóa cache/history của session trước và chờ gói mới. SUBACK đến muộn từ connection/session cũ không thể hồi sinh trạng thái Connected giả.
- Snapshot LIVE chỉ lấy dữ liệu đã validate và fresh; không lấy Simulation state, không chạy web AUTO theo mực nước. Water level cập nhật gauge và shared illustrative water geometry; rain/pump cập nhật animation, pump rotor và LED GPIO26. Unknown water ẩn water/gauge; dashboard pump/LED unknown là `—`.
- Flow không có telemetry nên `pumpOutflow = null`, không dựng tia xả/intake từ giả định lưu lượng thực. LED được biểu diễn theo pump output GPIO26, không có telemetry LED độc lập. Water volume 3D là hình học minh họa từ %, không phải thể tích m³ thực đo đã hiệu chuẩn.
- Events tối đa 100, water history tối đa 600. Chart lấy các receipt timestamps của adapter, không tạo lịch sử DEMO trong LIVE. Chuyển DEMO ngắt client; UI chặn kết nối khi chưa chọn LIVE.
- Endpoint WSS đã xác minh được điền sẵn để người vận hành chọn Kết nối; không tự connect, không dùng dữ liệu mẫu hay giá trị ONLINE mặc định trong ứng dụng.

## File thay đổi và bảo toàn DEMO freeze

| File | Thay đổi |
|---|---|
| `web/src/live.js` | Validate đủ contract, per-topic freshness/snapshot, lifecycle/reconnect/SUBACK guard, retained rejection, history bounded; dependency injection cho kiểm thử |
| `web/src/main.js` | LIVE-only panel/timestamp/freshness/system status, snapshot wiring, chart từ live history, label phân biệt hình học và telemetry, URL error tồn tại qua UI refresh |
| `web/src/style.css` | Chỉ thêm style dưới `.live-telemetry`; không đổi style DEMO có sẵn |
| `web/tests/live-contract.test.js` | 8 tests mới cho malformed/retained/stale/session/QoS/unknown/bounds/transport failure |
| `web/tests/live-wire.test.js` | Test MQTT-over-WebSocket thật trên localhost: SUBACK, stale, reconnect, gói mới, không publish |
| `web/scripts/mqtt-fixture.mjs` | Fixture localhost opt-in phục vụ kiểm thử; không ESP32, không forward broker công cộng, không được import bởi ứng dụng |
| `web/scripts/live-contract-probe.mjs` | Probe broker **subscribe-only**, 30 giây, hai namespace; không publish |
| `docs/LIVE_01_INTEGRATION_REPORT.md` | Báo cáo này |
| `web/qa/live-01/` | Log, ảnh, test/build, hash comparison, snapshot source gốc và dữ liệu fixture |

Trong 58 file manifest freeze, chỉ **3 file web ở trên** thay đổi cho tích hợp LIVE; **55 file còn lại khớp hash**, gồm Simulation Engine, DemoDirector, scene, water model/instrumentation, firmware, assets GLB và dependency manifests. Không cài thêm dependencies, không sửa package/lockfile. Bản nguyên gốc ba file đã lưu tại [frozen-baseline](../web/qa/live-01/frozen-baseline/); cả ba khớp hash freeze. [freeze-comparison.csv](../web/qa/live-01/freeze-comparison.csv) ghi hash trước/sau từng file, [frozen-manifest.csv](../web/qa/live-01/frozen-manifest.csv) giữ mốc đầy đủ. Tài liệu freeze cũ không sửa.

Đây là mở rộng LIVE trong main/UI dùng chung, không phải tuyên bố cả source tree hiện tại vẫn có toàn bộ hash freeze cũ. Soak 617 giây vẫn là bằng chứng của bản DEMO đã freeze, **không được gán thành soak mới cho source LIVE-01**. Kiểm tra hồi quy lần này gồm suite và browser smoke ở dưới.

## Phase 3 — Kết quả kiểm thử và telemetry runtime

| Hạng mục | Kết quả | Bằng chứng / giới hạn |
|---|---|---|
| Contract source + xác nhận root `basement/...` | PASS | Firmware + xác nhận người dùng; namespace mới chưa được chấp nhận runtime |
| MQTT TCP broker 1883 | PASS kết nối/subscribe | CONNACK/SUBACK 8 topic chẩn đoán; không có telemetry trong cửa sổ 30 giây |
| MQTT WSS 8884 `/mqtt` | PASS kết nối/subscribe | Node probe và browser; không có telemetry thiết bị |
| Node-RED dashboard/bridge hiện tại | NOT TESTED bridge / unavailable | URL 1880 connection refused; không có flow export để xác nhận bridge |
| Unit + integration tests | **PASS 42/42, 0 fail**, exit 0 | [tests.txt](../web/qa/live-01/tests.txt), [results.json](../web/qa/live-01/results.json) |
| Production build | **PASS**, exit 0 | [build.txt](../web/qa/live-01/build.txt); cảnh báo vendor chunk >500 kB còn tồn tại |
| Public broker không có ESP32 | PASS hành vi unknown | Broker Connected nhưng water/rain/pump/system `—`, gauge ẩn, không giả ONLINE |
| Fixture → dashboard → 3D | PASS có giới hạn fixture | 72% / RAIN / ON / ONLINE; gauge và nước thấy trong ảnh, pump/LED ON; flow vẫn null |
| Stale telemetry | PASS fixture + tests | Sau ngừng packet >10 giây, tất cả topic stale, system unknown, gauge/nước ẩn dù broker Connected; test kiểm tra đúng biên 10.000 ms và từng topic độc lập |
| Disconnected/reconnect | PASS fixture + tests | Transport bị đóng/tạm ngừng → Reconnecting/unknown → Connected vẫn unknown → gói mới 40%/DRY/OFF/ONLINE phục hồi |
| Payload lỗi, retained, namespace khác | PASS tests | Không nhận sai hoặc gia hạn freshness; không trộn hai root |
| Read-only | PASS trong kiểm thử | Adapter không có publish command; fixture log ghi **0 unexpected-client-publish** |
| DEMO độc lập | PASS regression + smoke | Full hoàn tất đúng 40% OFF, MQTT Disconnected; chuyển LIVE rồi về DEMO/Reset/Guided vẫn chạy, panel LIVE ẩn |
| ESP32/Wokwi → broker → web thật | **PENDING / NOT TESTED** | Không có thiết bị/project đang chạy đã được xác nhận, không có serial/cảm biến đối chiếu. Không flash/mở COM chưa xác định |
| Ngắt/khôi phục ESP32 và bơm/LED vật lý | **PENDING / NOT TESTED** | Cần thành viên 2 chạy thiết bị và cung cấp trace tương ứng |

### Bằng chứng broker thật

[broker-probe.json](../web/qa/live-01/broker-probe.json): probe bắt đầu khoảng **20:43:40 +07**, kết thúc **20:44:11 +07**. Cả TCP và WSS có SUBACK QoS 0 cho tám topic chẩn đoán; **0 message ở cả hai namespace**. Browser tại **20:55:09 +07** cũng Connected tới WSS nhưng không có telemetry và không ONLINE. Đây là kiểm chứng transport/subscription, không phải xác minh runtime ESP32 hay xác nhận namespace mới.

### Bằng chứng fixture — KHÔNG phải dữ liệu ESP32

Fixture riêng tại `ws://127.0.0.1:18884/mqtt` dùng gói MQTT thật trên WebSocket, không đưa dữ liệu ra HiveMQ. Các lần inject đều là dữ liệu kiểm thử ghi rõ trong [fixture-wire-events.json](../web/qa/live-01/fixture-wire-events.json).

- Khoảng **20:51:11 +07**: inject 72.00 / 1 / ON / ONLINE. Browser nhận từng topic với receipt timestamp; ảnh tại khoảng 20:51:17 hiển thị đúng 72%, mưa, pump/LED ON và water geometry.
- Khoảng **20:51:38 +07**: các gói đã 26,6 giây tuổi → stale, value `—`, system không xác định, gauge ẩn.
- Tạm dừng fixture transport: browser Reconnecting, dữ liệu unavailable. Khi resume, browser Connected nhưng không hồi sinh cache 72% hoặc ONLINE.
- Khoảng **20:52:27 +07**: gói mới 40.00 / 0 / OFF / ONLINE phục hồi đúng gauge, dashboard, pump/LED OFF.

[browser-checks.json](../web/qa/live-01/browser-checks.json) chứa DOM/state và HUD quan sát từng bước. Các entry có tiền tố LOCAL-FIXTURE tách rõ khỏi broker thật. Trường `stage` và nội dung telemetry panel có thể được ghi khi phần tử ẩn trong DEMO/LIVE; không diễn giải text ẩn là trạng thái hiển thị. [browser-console.json](../web/qa/live-01/browser-console.json) là console trang cuối sau reload, không phải log xuyên mọi lần HMR; trang cuối không có warning/error được ghi nhận. Không có soak hiệu năng mới cho LIVE-01.

### Screenshot

- [DEMO Full 40% OFF](../web/qa/live-01/demo-full-complete-final.jpg).
- [LIVE HiveMQ thật — Connected nhưng không telemetry](../web/qa/live-01/live-hivemq-no-telemetry-final.jpg).
- **Fixture only:** [LIVE 72% ON](../web/qa/live-01/fixture-live-72-on.jpg), [stale](../web/qa/live-01/fixture-live-stale.jpg), [reconnecting](../web/qa/live-01/fixture-live-reconnecting.jpg), [khôi phục 40% OFF](../web/qa/live-01/fixture-live-recovered-40-off.jpg).
- [URL TCP bị từ chối](../web/qa/live-01/invalid-tcp-endpoint.jpg).

Các screenshot fixture không được dùng làm chứng cứ cảm biến/firmware thật. Một số ảnh sớm có trước chỉnh sửa nhỏ cuối về giữ thông báo URL lỗi; logic telemetry tương ứng không đổi. Test/build cuối đã chạy sau chỉnh sửa đó; ảnh HiveMQ cuối dùng source cuối.

## Hướng dẫn chạy và phối hợp với thành viên 2

Chạy web bằng dependencies hiện có:

```powershell
Set-Location 'D:\HK2\IOT\DA_IoT\iot-flood-monitor\web'
npm run dev
```

Mở URL Vite, chọn LIVE → nhập/giữ endpoint WSS đã xác minh → Kết nối. Không coi nhãn Connected là ESP32 ONLINE. Nếu không có thiết bị publish, kết quả đúng là `—`/unavailable. DEMO vẫn dùng được riêng, không cần broker.

Kiểm thử fixture cục bộ chỉ khi chủ động chọn môi trường test:

```powershell
node scripts/mqtt-fixture.mjs
```

Script chỉ mở localhost; không phát dữ liệu mặc định. Test tự động dùng port ngẫu nhiên, tự inject/đóng fixture và chạy bằng `npm test`. Không dùng fixture để thay thế dữ liệu thiết bị trong lượt nghiệm thu nhóm.

Thành viên 2 cần cung cấp và thực hiện:

1. Firmware revision/hash thực sự đang nạp, project URL Wokwi hoặc danh tính ESP32/cổng serial đã xác nhận. Giữ root `basement/...` ở lượt nghiệm thu này; nếu cần namespace mới, thống nhất migration bằng source và runtime trace trước khi đổi consumer.
2. Chạy firmware, ghi serial có ADC, %, rain, physical mode, pump và thời gian; đồng thời subscriber ghi đủ bốn topic/payload trên cùng broker. Thay đổi cảm biến 0/40/50/70/100% và rain để đối chiếu các giá trị, không chỉ đợi subscribe thành công.
3. Đối chiếu pump/LED vật lý với telemetry và web; kiểm tra AUTO hysteresis và GPIO25 MANUAL do thành viên phần cứng vận hành. Web giữ read-only, không publish pump/cmd.
4. Ngừng publisher >10 giây, xác minh stale trong khi broker vẫn Connected; ngắt/kết nối mạng để kiểm tra reconnect, rồi gửi packet mới để xác minh hồi phục. Thu timestamp web, subscriber và serial để đối chiếu; không gọi receipt timestamp là timestamp cảm biến.
5. Nếu dùng Node-RED, cung cấp flow export đã loại credentials và xác nhận broker/root cùng source. Chỉ cung cấp endpoint bridge cho 3D khi xác định rõ nó là MQTT-over-WebSocket; dashboard HTTP hoặc WebSocket JSON chung không tự tương thích MQTT adapter này. Hiện không cần Node-RED để đi qua WSS HiveMQ đã xác minh.
6. Lưu ảnh LIVE/cảm biến/pump-LED và log đồng thời. Sau khi đủ chuỗi **ESP32 → broker → web/3D** mới đổi các dòng PENDING thành PASS. Không thay các log fixture thành bằng chứng thiết bị.

## Known Limitations

- Broker công cộng và root `basement/...` không xác thực danh tính publisher, có nguy cơ trùng topic; bốn gói có thể tới độc lập, không có transaction/sample ID. Cần đối chiếu serial của nhóm; không thể chứng minh nguồn ESP32 chỉ từ một payload ONLINE. Không tự đổi namespace hoặc thêm device metadata ngoài contract đã chốt.
- Không timestamp nguồn, Last Will, mode/Wi-Fi/ADC raw/flow telemetry; trạng thái thiết bị được suy ra khả dụng trong giới hạn heartbeat/freshness, không có phát hiện mất nguồn tức thì. QoS 0 không bảo đảm giao nhận.
- Không có bằng chứng thiết bị thật liên tục trong phiên. Node-RED bridge và namespace mới chưa được nghiệm thu runtime; không giả định online.
- Volume/geometry là biểu diễn phần trăm theo mô hình DEMO, chưa hiệu chuẩn hình học thực; LED theo output pump, không phải phép đo quang học/feedback motor. Không hiển thị lưu lượng giả định.
- Test/build PASS và browser smoke không thay cho soak dài hạn LIVE hay benchmark GPU. Cảnh báo bundle >500 kB vẫn còn; không phát triển tối ưu/thêm tính năng ngoài LIVE-01.

**Bước tiếp theo:** thành viên 2 cung cấp lượt firmware runtime có telemetry để hoàn tất các tiêu chí PENDING. Phần web/adapter và đường WSS đã sẵn sàng cho lượt end-to-end đó; DEMO V2 freeze tiếp tục là mốc tham chiếu được bảo toàn.
