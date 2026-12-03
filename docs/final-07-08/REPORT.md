# IOT FINAL 07–08 — Integration verification

> **Cập nhật hiển thị nước.** DEMO có thang Y=−0,56 đến 2,90 m, có đoạn riêng cho hố thu và ghi nước dư khi bão ở 100%. Xem [kết quả đo GLB, so sánh mốc và gate WL](WATER_VISUALIZATION.md). Bằng chứng browser cuối vẫn đang chờ.

> **Closure hiện tại. TASK 07 PASS · TASK 08 PARTIAL.** Đã có Serial Wokwi, API quản lý Email và SMTP accepted một thư E02 theo danh sách đã lưu. Lượt cũ đã xác minh 8 thư trong Gmail Inbox. Thư E02 của bản mới chờ xác nhận Inbox. Browser acceptance/render soak và L20 còn thiếu bằng chứng. Xem [trạng thái release candidate](RELEASE_CANDIDATE.md).

> **Quyết định mới nhất — Email Notification: PASS thực tế.** Nền tảng chính là Gmail SMTP; 8 thư từ Wokwi thật đã vào đúng Gmail Inbox, bao phủ E01–E05 và ba chế độ HYSTERESIS/DRAIN/MANUAL, không lỗi SMTP. Chống spam xác nhận 38,19 giây/20 mẫu mới. Telegram tùy chọn và tắt, không còn là gate bắt buộc. **Toàn bộ FINAL 08 vẫn chưa FULL PASS** do browser/render và gate cục bộ mất MQTT còn thiếu. Các đoạn về chờ Telegram/credential dưới đây là lịch sử; xem mục Email cuối báo cáo để lấy trạng thái hiện tại.

> **Cập nhật FINAL 08-FINAL, 2026-12-03:** đã có E2E Wokwi thật cho HYSTERESIS, DRAIN, MANUAL, ACK và khôi phục auth. Telegram đã tích hợp và kiểm thử logic nhưng chưa gửi thật; browser render soak vẫn chưa hoàn tất. **Chưa FULL PASS / chưa sẵn sàng final release.** Xem phần cập nhật cuối báo cáo và [ma trận thực tế](REAL_E2E_MATRIX.md). Các phần dưới giữ kết quả lịch sử, không được hiểu blocker license cũ vẫn là kết luận hiện tại.

Ngày: 2026-12-03 (Asia/Bangkok). Repository duy nhất: baoan056788/IoT-flood-monitor, workspace `D:\HK2\IOT\DA_IoT\iot-flood-monitor-final`.

## Quyết định và phạm vi

**PASS cho regression, build, mô hình DEMO và pipeline MQTT nội bộ với thiết bị giả lập. Chưa nghiệm thu E2E Wokwi/ESP32 thực tế.** Không tuyên bố hoàn tất toàn bộ MASTER TASK khi còn blocker bên dưới. Không commit/push; không phát lệnh thử nghiệm lên broker công cộng. Asset GLB và source Simulation Engine không bị sửa trong lượt này; các chức năng AUTO_DRAIN/mưa đã có trong bốn commit local được giữ lại và kiểm thử.

## Baseline Git

Đã fetch origin và đối chiếu: `origin/main` = `5fdbd0d5d3b2f64b6b3d1178228949b0828d32fa`, feature `feat/mqtt-4-layers-nodered` = `95c781b3df7a1a6e95ebe008dab2d2475b7a5491`. Feature là ancestor của main; divergence feature...main = **0 / 1**. Commit duy nhất phía main là merge PR #2 `5fdbd0d`; **tree diff rỗng**, không thiếu chức năng tích hợp. Main là baseline upstream.

Workspace đang có HEAD `67c32ee` trên `feat/iot-final-auto-drain-rain-intensity`, gồm bốn commit phía trên main: `af3ca50`, `54ab55f`, `9ad23f3`, `67c32ee`. Giữ nguyên để bảo toàn công việc mới nhất, không checkout lùi hoặc reset. Bằng chứng: [baseline.json](evidence/baseline.json).

## Chức năng và contract

Namespace xác minh từ source hiện tại là `iot-flood-monitor/group03/esp32-01/...`, không dùng contract `basement/...` của bản handoff cũ. Device dùng `auth/request`, `auth/result`, `collect`, `control`, `control/ack`, `keepalive`; Web dùng `app/telemetry`, `app/status`, `app/control/request`, `app/control/result`. Node-RED giữ bốn lớp Authentication/Collect/Control/Keep_alive; không đưa session key vào telemetry cho web. QoS/payload firmware được giữ theo [contract hiện có](../AUTO-DRAIN-AND-RAIN.md).

- AUTO HYSTERESIS: bật ≥70%, tắt ≤40%, giữ trạng thái giữa hai ngưỡng.
- AUTO DRAIN: ADC thô >0 bật; bằng 0 tắt. MANUAL vẫn theo GPIO25 và lệnh hợp lệ; strategy không được đổi trong MANUAL. GPIO26 được áp dụng trong control task trước ACK.
- DEMO: mưa 0–100%, năm preset 0/25/50/75/100 (tạnh/nhẹ/vừa/lớn/cực lớn). `Q_in=8*rain/100`, công suất bơm 4 điểm phần trăm mực nước/giây mô phỏng. Mưa 100% tạo net +4 khi bơm chạy; tạnh tạo net −4. Đây là mô hình chuẩn hóa, không phải lưu lượng m³/s đo được.
- LIVE: mức nước %, rain Boolean, pump Boolean, mode/strategy/status và freshness lấy từ MQTT. Gauge và hình học nước theo mẫu mới nhất. Không tích phân giảm mức nước theo thời gian. Rain Boolean không cung cấp cường độ 0–100% thực đo.
- Hiệu ứng ống LIVE chỉ minh họa khi telemetry fresh, nước >0 và bơm ON; `pumpOutflow=null`. Stale/disconnected không tiếp tục hiển thị bơm/nước như số đo còn hiệu lực. Mưa, nước dâng/rút và xả DEMO theo state/flow của mô hình.

## Broker cách ly và LF/CRLF

Đã bổ sung broker Aedes memory-only trên loopback TCP **28870**, WebSocket **28871/mqtt**, không bridge tới Internet. Node-RED QA bind 127.0.0.1:1881, kết nối đúng broker này; Web mặc định endpoint nội bộ. Firmware `esp32dev_qa` dùng `host.wokwi.internal:28870`; profile firmware mặc định được giữ. Broker cũ 28860/28861 không bị thay đổi.

Node-RED QA dùng bản sao flow trong `.runtime/qa`, chỉ rõ **đường dẫn tuyệt đối** qua `NODE_RED_FLOW_FILE`; tránh editor ghi ngược committed flows. Bộ tạo flow chuẩn hóa CRLF thành LF trước so sánh, có regression kiểm tra source function trên cả hai dạng xuống dòng. `.gitattributes` cố định LF cho phạm vi Node-RED/firmware liên quan, giữ `web/** -text` để không tự đổi byte source freeze.

## Kết quả kiểm thử

| Hạng mục | Kết quả | Bằng chứng / giới hạn |
|---|---|---|
| Web regression | PASS 69/69 | [web-tests.txt](evidence/web-tests.txt) |
| Web production build | PASS | [web-build.txt](evidence/web-build.txt); warning chunk Three.js >500 kB |
| Node-RED | PASS 15/15 | [node-red-tests.txt](evidence/node-red-tests.txt), gồm CRLF và broker + Node-RED thực |
| Firmware build | PASS cả esp32dev và esp32dev_qa | [firmware-build.txt](evidence/firmware-build.txt); QA RAM 45.952/327.680 B, flash 768.725/1.310.720 B |
| Firmware controller native C++ | PASS | [native-firmware-test.txt](evidence/native-firmware-test.txt); quét đủ 4.096 ADC cho DRAIN và MANUAL, kèm 70/40 |
| Static wiring/config | PASS 20 checks | [firmware-static.json](evidence/firmware-static.json); không thay thế kiểm tra chân thực |
| MQTT pipeline E2E giả lập | PASS | [pipeline.json](evidence/pipeline.json); real broker + Node-RED + Web adapter, device emulator |
| LIVE acceptance giả lập | PASS 22 checks | [live-acceptance.json](evidence/live-acceptance.json): HYSTERESIS, DRAIN 0/1/5/40/70/100/0, rain, MANUAL, stale, disconnected, reconnect |
| LIVE pipeline stability | PASS trong 65,53 giây / 65 mẫu | Mẫu nước 50%, bơm ON, ONLINE liên tục; không tự rút nước; buffer có giới hạn. Không phải render/GPU soak |
| DEMO accelerated stability | PASS 6.000 chu kỳ | [simulation-stability.json](evidence/simulation-stability.json); ba kịch bản × Full/Guided × 1.000; 5 mức cân bằng mưa |
| Browser DEMO quan sát | PASS trong phạm vi quan sát | Full HYSTERESIS về 40% OFF; Guided storm lên ≥70% dù bơm ON rồi tạnh, mức 74,8% đang rút |
| Browser LIVE cuối cùng, console và render soak ≥600 s trên source mới | NOT TESTED / chưa hoàn tất | Browser trả `Local browser access is unavailable for this chat`; không suy diễn từ pipeline hoặc bằng chứng freeze cũ |
| Wokwi / ESP32 → Web hiện tại | BLOCKED | `Your Wokwi license has expired`; [wokwi-license.txt](evidence/wokwi-license.txt) |

LIVE acceptance gửi SET_STRATEGY/PUMP_ON/PUMP_OFF **chỉ tới emulator trên broker loopback**, không tới thiết bị vật lý. Pipeline kiểm tra thêm timeout/LWT và auth lại. Không ghi session key trong JSON bằng chứng.

## Hiệu năng và giới hạn kết luận

Các snapshot browser trong [browser-observations.json](evidence/browser-observations.json) ghi nhận FPS **46,38–99,95**, p95 frame **11,1–28,2 ms**, p99 **12,6–34,8 ms**, JS heap used **53.880.589–117.745.469 B**, heap total **99.556.497–176.272.677 B**; geometry **502**, texture **58**, draw calls **671–1.729**. Đây là snapshot ở các camera/kịch bản khác nhau, có HMR giữa các lượt; không phải thống kê toàn thời gian hoặc benchmark RTX 2050. Geometry/texture không tăng trong các snapshot, heap có giảm sau đỉnh. Draw calls thay đổi theo cảnh và góc nhìn, không đủ cơ sở gọi là tăng bất thường theo thời gian.

LIVE Node adapter soak ghi heap **18.080.848–22.076.208 B**, đầu 21.835.000 B, cuối 18.352.736 B. Accelerated engine ghi heap đầu ~5,06 MB, đỉnh cuối batch ~6,54 MB rồi giảm ~5,97 MB; history tối đa 78 và event tối đa 83. Không thấy bằng chứng tăng tài nguyên không giới hạn trong phạm vi thử. **Không khẳng định tuyệt đối không có memory leak**; chưa có render soak cuối đủ 600 giây hoặc trace GPU dài hạn.

Ảnh đáng tin cậy: [Full về 40%](evidence/full-hysteresis-40.jpg), [storm ≥70%, bơm ON](evidence/storm-flood-pump-on.jpg), [tạnh và đang rút](evidence/storm-draining-outlet-confirmed.jpg). Observation tên `guided-storm-rain-stopped-drain` và ảnh `storm-draining-outlet.jpg` được đặt tên sớm, thực tế còn checkpoint flood; **không dùng làm bằng chứng tạnh mưa**. Chưa có screenshot LIVE cuối mới do browser bị chặn. Ảnh trước thay đổi text chẩn đoán cuối; không tuyên bố cùng hash artifact build cuối.

Intake nhỏ/khó quan sát là giới hạn thẩm mỹ trong phạm vi đã thấy nếu state bơm và cân bằng nước đúng; chưa có bằng chứng lỗi chức năng. Không đặt thêm tiêu chí chính xác vật lý chất lưu hoặc kiểm tra mọi góc camera tùy ý. Không có benchmark RTX 2050 trong môi trường này.

## File thay đổi trong lượt tiếp tục

- Cấu hình: `.gitattributes`, `.gitignore`, `platformio.ini`, `node-red/package.json`, `node-red/package-lock.json`, `node-red/settings.js`.
- Broker/QA: `node-red/tools/{qa-broker,qa-device,start-qa}.mjs`, `node-red/tools/build-flows.mjs`.
- LIVE/render: `web/src/{live,main,scene,water-model}.js`; chỉ sửa endpoint mặc định, text đơn vị/chẩn đoán và hiệu ứng LIVE minh họa. Không sửa `simulation.js` hoặc GLB.
- Tests: `node-red/tests/{functions,pipeline}.test.mjs`, `tests/firmware/{pump-control.test.cpp,validate.mjs}`, `web/tests/{live-visual,qa-safety}.test.js`.
- Scripts: `web/scripts/{device-sim,qa-acceptance,qa-simulation-stability}.mjs`.
- Tài liệu: `docs/AUTO-DRAIN-AND-RAIN.md`, thư mục báo cáo/bằng chứng này. Không sửa tài liệu freeze để gán kết quả cũ cho source mới.

## Phần cần phối hợp với thành viên 2

Kích hoạt license Wokwi hợp lệ, chạy đúng firmware QA và sơ đồ hiện tại; **dừng qa-device trước** để tránh hai publisher cùng esp32-01. Kiểm chứng ADC nhỏ >0 và =0 trên GPIO34, rain active-low GPIO27, GPIO25 AUTO/MANUAL, LED/output GPIO26; xác nhận ACK, ngắt kết nối, stale và khôi phục từ thiết bị. Không coi build thành công là runtime firmware PASS.

Browser cần hoạt động lại để lấy screenshot DEMO/LIVE cùng source cuối, console/WebGL và render soak ≥600 giây. Kiểm tra GPU thực có trong máy; không bắt buộc RTX 2050 khi không có. Dependency audit ghi 26 findings (18 moderate, 8 high) trong cây Node-RED; xem [npm-audit.json](evidence/npm-audit.json), chưa áp dụng nâng cấp major tự động. Hướng dẫn chạy và trình diễn: [RUNBOOK.md](RUNBOOK.md).

## Trạng thái bàn giao

Đã dừng emulator QA sau nghiệm thu để không để thiết bị giả tiếp tục báo ONLINE. Broker 28870/28871, Node-RED QA 1881 và Web 5173 được giữ chạy cho nhóm. Các tiến trình cũ ngoài profile không bị dừng. Manifest [source-hashes.json](evidence/source-hashes.json) ghi SHA-256 cho 58 file source/config/test thuộc phạm vi; tạo sau khi chuẩn hóa LF ba file text, không thay đổi logic so với các kết quả test đã ghi. `git diff --check` PASS. Chưa commit hoặc push.

## FINAL 08-FINAL — cập nhật bằng chứng Wokwi thật

TASK 07: PASS trong phạm vi chức năng/model và regression đã ghi. TASK 08: **PARTIAL / BLOCKED tại các gate còn thiếu**, không FULL PASS.

Wokwi hiện chạy với Community License; thông báo hết hạn còn trong VS Code là notification cũ, không được dùng để phủ nhận runtime đang chạy. UI ghi Public IoT Gateway, nhưng broker loopback thực tế nhận collect/keepalive; đã đối chiếu trực tiếp thay đổi biến trở Wokwi với dữ liệu MQTT. Không tự đổi gateway hoặc dùng broker công cộng. Không có qa-device/device-sim đang chạy trong nghiệm thu. Firmware source/config build so với manifest trước không đổi khi bắt đầu: [source-comparison.json](real-e2e-20261203/source-comparison.json); không build lại các firmware đã PASS.

| Phép thử thực tế | Kết quả |
|---|---|
| MQTT TCP → Node-RED → Web LiveAdapter qua WS | PASS: nhận collect, keepalive, app/telemetry, app/status fresh; auth PASS |
| HYSTERESIS | PASS: 74,97% ON → 60,02% vẫn ON → 39,98% OFF |
| AUTO DRAIN | PASS: 0 OFF; 0,1%, 4,98%, 39,98%, 69,99%, 100% ON; giảm về 4,98% vẫn ON; về 0 OFF |
| Rain và DRAIN | PASS: RAIN + 0% + AUTO DRAIN → OFF; NO_RAIN + 0,1% → ON |
| Chuyển strategy hợp lệ | PASS qua Web LiveAdapter → Node-RED → firmware, ACK APPLIED và telemetry đồng bộ; đã đổi hai chiều |
| Strategy INVALID | PASS: Node-RED trả REJECTED/BAD_STRATEGY, không chuyển thành lệnh thiết bị |
| MANUAL | PASS: telemetry MANUAL/RAIN/0%; PUMP_ON/OFF nhận ACK APPLIED; ảnh LED ON thật; trở lại AUTO từ actuator GPIO25 thành công |
| Stale/OFFLINE và auth lại | PASS trong tình huống stop/resume Wokwi: collect stale rồi OFFLINE; firmware khởi động lại auth PASS, ONLINE và collect mới |
| AUTO DRAIN điều khiển khi broker mất nhưng firmware vẫn chạy | NOT RUN: không dùng việc dừng cả simulator thay cho mất MQTT |
| Serial boot đầy đủ | NOT RUN: đã thêm RFC2217 cổng 4000 vào wokwi.toml để phục vụ log, chưa ghi được boot serial hiện tại |
| Browser LIVE hiển thị/ACK thật | NOT RUN đầy đủ: đã truy cập tab Web bằng Chrome native nhưng chưa hoàn tất thao tác/ảnh LIVE cuối |

Chi tiết từng phép thử và link JSON/ảnh ở [REAL_E2E_MATRIX.md](REAL_E2E_MATRIX.md). Đây là kiểm tra Web LiveAdapter thật ngoài browser ở các mục pipeline/command; không gán kết quả đó cho thao tác nút UI hoặc render browser.

### Theo dõi liên tục trên firmware thật

[real-mqtt-stability.json](real-e2e-20261203/real-mqtt-stability.json): **611.007 ms, 604 mẫu adapter, 742 bản tin quan sát**, gồm 273 collect, 273 app/telemetry, 56 keepalive, 123 app/status và các bản tin điều khiển/ACK. Đây là thời gian theo dõi pipeline, **không phải browser render soak**. Cuối lượt có stale/OFFLINE: collect cuối lúc 12:05:36 UTC và mẫu non-ONLINE đầu sau giai đoạn khởi động lúc 12:06:00 UTC. Trong quá trình đó simulator bị ẩn/thu nhỏ; đây là tương quan quan sát, chưa chứng minh duy nhất nguyên nhân. Không tuyên bố ONLINE ổn định đủ 611 giây. Sau khôi phục cửa sổ/start simulator đã thu auth PASS và telemetry lại.

### Telegram

Đã thêm service Telegram HTTPS và wire nội bộ sau Collect đã xác thực; không đọc sự kiện DEMO, không phát dựa theo mỗi MQTT sample. Có ngập, ON, OFF, hết nước và về vùng an toàn; debounce/dedup và hỗ trợ cả ba chế độ. HTTP diagnostic local tại `http://127.0.0.1:1881/qa/telegram-status` không lộ credential. [20/20 kiểm tra mới/current service PASS](real-e2e-20261203/node-red-telegram-tests-20-current.txt); HTTP stub trong unit test không được tính là gửi Telegram thật. Pipeline emulator cũ không chạy lại trong đợt Wokwi này.

Đã xác minh `node-red/.env` được Git ignore, không ghi đè cấu hình hiện có. Lúc kiểm tra local chưa có token/chat ID; runtime NOT_CONFIGURED, sent=0. Telegram Web chính thức đã hiện QR login; đang chờ người dùng đăng nhập cá nhân, sau đó mới tạo bot và lưu credential an toàn. **Gửi thật/nhận thật/chống spam trên Telegram: BLOCKED**, chưa PASS. Không có token trong screenshot/log/report. [Hướng dẫn cấu hình](TELEGRAM.md).

### Browser và release

Browser connector báo `Local browser access is unavailable for this chat`. Theo quyền mới của người dùng, Chrome native đã mở đúng Web IoT và Console; Computer Use sau đó buộc dừng lượt trước do không xác định URL browser đủ chắc chắn để áp dụng policy. Không tìm cách vượt chặn. Bộ recorder chỉ đọc và receiver local đã chuẩn bị nhưng chưa được khởi động thành công trong browser; **không có browser-recording.json hợp lệ để nghiệm thu render soak ≥600 giây**. Chưa có bằng chứng cuối cho toàn bộ desktop/mobile/camera/X-ray/reset/console/WebGL trên source cuối.

Giữ nguyên bằng chứng lịch sử. Source mới ngoài các thay đổi trước đó: Telegram `node-red/services/telegram.cjs`, `functions/telegram.js`, auth internal notification session, output thứ hai Collect, generator/flows/settings/.env.example, tests Telegram và internal-wire, `tools/telegram-config.mjs`; QA recorder/receiver trong `web/scripts`; RFC2217 trong `wokwi.toml`; tài liệu. Không sửa firmware, Simulation Engine hoặc GLB trong FINAL 08-FINAL. Không reset Git, không commit/push. Manifest source/Git/evidence mới nằm trong thư mục real-e2e, tách khỏi manifest lịch sử.

Rủi ro dependency: [DEPENDENCY_REVIEW.md](DEPENDENCY_REVIEW.md) phân biệt production paths, công cụ QA và mức giảm phơi nhiễm khi bind loopback; 26 findings vẫn được giữ, không major upgrade tự động. Release chỉ được FULL PASS khi Telegram nhận tin thật, E2E/local control và các gate browser còn thiếu hoàn tất.

Snapshot source mới: [63 file SHA-256](real-e2e-20261203/source-hashes-current.json), [Git status](real-e2e-20261203/git-status-current.txt) và [evidence manifest](real-e2e-20261203/evidence-manifest-current.json). HEAD vẫn `67c32ee`, nhánh `feat/iot-final-auto-drain-rain-intensity`. Các manifest không chứa `.env` hoặc credential. [RELEASE_MATERIAL.md](RELEASE_MATERIAL.md) cung cấp outline Word/PowerPoint theo đúng trạng thái hiện tại, không thay thế nghiệm thu còn thiếu.

## Email Notification — nghiệm thu thực tế 2026-12-03

**PASS Email**, nền tảng chính thay Telegram theo quyết định người dùng. Telegram giữ tùy chọn, `TELEGRAM_ENABLED=false`; không triển khai ntfy. Không coi Telegram đã nghiệm thu. TASK 07 giữ kết quả trước; TASK 08 hiện PASS thêm notification gate, chưa FULL PASS vì browser/render và L20 còn thiếu.

Chọn duy nhất Nodemailer 10.6.3, Gmail SMTP 587 với STARTTLS bắt buộc, certificate validation bật. Shared event service tái sử dụng detection/debounce/dedup/session/flood rearm/queue từ Telegram; transport Email cung cấp HTML inline CSS + plain text E01–E05. Collect chỉ thêm rain vào message nội bộ cho template; không đổi payload MQTT, firmware, diagram hay Simulation Engine. SMTP logger/debug tắt, raw error không ra log; receipt chỉ giữ fingerprint message ID, loại sự kiện và số đo, không giữ địa chỉ tài khoản.

Đã PASS lại 20 kiểm tra logic cũ và thêm 8 kiểm tra Email: **28/28** tại [notification-email-tests-final.txt](email-20261203/notification-email-tests-final.txt). Bao gồm STARTTLS/TLS, auth failure, rejection, deadline, queue FIFO 32, HTML escape/plain text và Nodemailer MIME offline. Những test này không thay thế nghiệm thu thật dưới đây. Web/firmware không đổi nên không chạy lại build/test đã PASS.

### Chuỗi gửi/nhận thật

Run evidence: [RESULT.json](email-20261203/real-2026-12-03T12-51-35-802Z/RESULT.json).

1. `.env` local đã được người dùng lưu, Git ignore xác nhận. Tool `email-config --verify` trả SMTP_AUTH_VERIFIED, không gửi thư ở bước verify.
2. Khởi động lại đúng Node-RED QA 1881 từ bản sao runtime flow; broker TCP 28870/WS 28871 giữ nguyên, không chạy emulator. Wokwi đang chạy firmware QA, Collect mới/auth PASS được xác nhận.
3. Chỉnh biến trở Wokwi lên 74,97%, HYSTERESIS bật bơm. Gmail chấp nhận E01 và E02; đưa biến trở về 0 cho E05, sau debounce E03+E04 gộp chung. Tổng 4 thư.
4. Đổi DRAIN qua adapter/control/ACK APPLIED thật, đặt nước 0,1% rồi 0 để nhận thêm E02 và E03+E04. Gạt actuator GPIO25 sang MANUAL thật, gửi PUMP_ON/OFF qua pipeline và nhận APPLIED; thêm E02 và E03 ở nước 0. Tổng **8 thư**, **0 lỗi SMTP**, pending=0.
5. Mở đúng Gmail Inbox trong Chrome native, so khớp tài khoản hộp thư với EMAIL_TO local bằng Boolean, không xuất địa chỉ. Xác nhận trực tiếp cả 8 subject/preview, có HYSTERESIS, AUTO DRAIN và MANUAL. [Inbox đầu tiên](email-20261203/real-2026-12-03T12-51-35-802Z/inbox-confirmation.json), [Inbox đủ ba chế độ](email-20261203/real-2026-12-03T12-51-35-802Z/inbox-all-modes.json). Đây là xác nhận Inbox thực tế, không chỉ SMTP accepted.

[SMTP receipts đã lược thông tin tài khoản](email-20261203/real-2026-12-03T12-51-35-802Z/email-status-after-all-modes.json), [observer HYSTERESIS](email-20261203/real-2026-12-03T12-51-35-802Z/live-email-observer.json), ACK [DRAIN](email-20261203/real-2026-12-03T12-51-35-802Z/strategy-drain.json), [MANUAL ON](email-20261203/real-2026-12-03T12-51-35-802Z/manual-on.json), [MANUAL OFF](email-20261203/real-2026-12-03T12-51-35-802Z/manual-off.json).

### Chống spam và giới hạn

[anti-spam-hysteresis.json](email-20261203/real-2026-12-03T12-51-35-802Z/anti-spam-hysteresis.json) ghi **38,192 giây / 20 mẫu fresh**, seq 890→909, state không đổi và tổng thư vẫn 4, failed=0. Các thư gửi thêm sau đó đến từ chuyển trạng thái DRAIN/MANUAL có chủ đích, không phải lặp mỗi packet. 8 thư mang đủ năm loại sự kiện; không bắt buộc một email riêng cho từng sự kiện đồng thời.

Không lưu screenshot mailbox có tài khoản/credential hoặc thư không liên quan; bằng chứng Inbox là accessibility text đã lọc chỉ HUIT và ẩn địa chỉ. Preview HTML offline được gắn watermark và không dùng làm bằng chứng gửi thật. Không đảm bảo exactly-once hoặc thư luôn vào Inbox trong mọi điều kiện Internet/Gmail; timeout mơ hồ không tự retry. Bằng chứng render soak 600 giây vẫn chưa được bổ sung tại thời điểm Email PASS này.

Tài liệu vận hành: [EMAIL-NOTIFICATION.md](../EMAIL-NOTIFICATION.md), [RUNBOOK.md](RUNBOOK.md). Credential chỉ ở `.env` local, không commit/Git/log/report. Không push, không gửi lệnh broker công cộng.
