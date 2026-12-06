# Báo cáo tích hợp Telegram · IOT FINAL 09

**IMPLEMENTATION_PASS · MOCK_INTEGRATION_PASS · TELEGRAM_API_PASS · TELEGRAM_DESKTOP_RECEIVED_PASS · TELEGRAM_PHONE_RECEIVED_PASS · 11/11.** Workspace `D:/HK2/IOT/DA_IoT/iot-flood-monitor-final`, remote `baoan056788/IoT-flood-monitor`, nhánh `feat/iot-final-auto-drain-rain-intensity`, baseline `f2dc80c`. Baseline là phiên bản trước khi chuyển sang Telegram. Các thay đổi firmware, Wokwi và học liệu có sẵn được giữ lại.

## Audit trước và sau chuyển đổi

| File | Chức năng trước | Thay đổi và vai trò hiện tại | Mức ảnh hưởng |
| --- | --- | --- | --- |
| `node-red/flows.json`, `functions/notifications.js`, `tools/build-flows.mjs` | Nhánh sự kiện nội bộ của Collect gọi dịch vụ thông báo cũ | Chuyển đích sang Telegram, kiểm tra auth/heartbeat/phiên ở lúc gửi, sinh lại chỉ node thông báo | Cảnh báo LIVE |
| `node-red/services/notification-events.cjs` | Detector dùng chung, dedup và hàng đợi | Giữ luật detector, tách số đếm theo LIVE, DEMO, tin thử | Cảnh báo |
| `node-red/services/demo-notifications.cjs`, `web/src/demo-email.js` → `web/src/demo-notifications.js` | Đồng bộ chuyển trạng thái Simulation qua API local | Giữ publisher theo cạnh, đổi tên và dùng hàng đợi Telegram | Cảnh báo DEMO |
| `node-red/services/telegram.cjs`, `functions/telegram.js` | Sender/wrapper Telegram cũ | Sender HTTPS với kiểm tra TLS, payload, timeout, backoff và trạng thái gửi. Gỡ wrapper không dùng | Transport |
| `node-red/settings.js`, `services/telegram-settings.cjs`, `services/telegram-api.cjs`, `.env.example` | Wiring runtime, SMTP và quản lý danh sách email | Nạp token/Chat ID phía server, lưu hai công tắc tách riêng, route local và phản hồi đã lọc | Cấu hình |
| `node-red/notification-settings.example.json`, `services/{email,email-template,notification-settings,notification-settings-api}.cjs`, `tools/{email-config,email-live-observer}.mjs` | Mẫu cấu hình, SMTP, template và công cụ Email | Gỡ các thành phần Email hoạt động cũ. Giữ file cấu hình local và hồ sơ lịch sử | Cleanup |
| `node-red/package.json`, `package-lock.json` | Dependency Nodemailer và lệnh dùng SMTP | Gỡ dependency đã hết consumer. Dùng HTTPS fetch tích hợp Node.js cho Telegram | Dependency |
| `node-red/tools/telegram-config.mjs` | Công cụ hỗ trợ bot | `--status`, `--verify`, `--discover`. Chọn chat local và lưu Chat ID sau xác nhận | Công cụ local |
| `web/src/main.js`, `dashboard.css`, `telegram-settings.{js,css}`, `web/vite.config.js` | Card Email, form người nhận, proxy route cũ | Card Telegram, hai công tắc, nút thử, link bot, hướng dẫn và proxy API thông báo | UI thông báo |
| `web/src/email-settings.{js,css}` | Quản lý Email ở frontend | Gỡ và thay bằng card Telegram | UI thông báo |
| `node-red/tests/{pipeline,telegram,demo-telegram,telegram-api}.test.mjs` | Bộ test SMTP/Telegram trước và pipeline IoT | Thay `demo-email`, `email` và `notification-settings` bằng ca Telegram tương ứng, giữ các kiểm tra pipeline IoT | QA |
| README gốc, README Node-RED, README Web, `docs/ARCHITECTURE.md`, `docs/final-09/` | Hướng dẫn hệ thống | Cập nhật kiến trúc, runbook và tài liệu bảo vệ. Đánh dấu hướng dẫn Email và runbook FINAL 08 là lịch sử | Tài liệu |

## Luồng xử lý và luật sự kiện

Trước đây detector chuyển cảnh báo qua hàng đợi Gmail SMTP. Hiện tại Collect đã xác thực của LIVE và API HTTP local của DEMO đưa sự kiện vào detector theo từng nguồn. Node-RED xếp hàng rồi gọi Telegram Bot API bằng HTTPS. Chat ID lấy từ cấu hình backend. Thông báo tiếng Việt có nhãn nguồn, mực nước, mưa, bơm, chế độ và giờ Asia/Ho_Chi_Minh. [Sơ đồ kiến trúc](../ARCHITECTURE.md) · [Telegram Bot API](https://core.telegram.org/bots/api).

| Mã | Điều kiện trong detector |
| --- | --- |
| E01 | Mực nước ≥70% và cờ ngập đang tắt. |
| E02 | Trạng thái bơm ổn định đổi từ OFF sang ON. |
| E03 | Trạng thái bơm ổn định đổi từ ON sang OFF. |
| E04 | Trạng thái khô đổi từ còn nước sang đúng 0%. |
| E05 | Cờ ngập đang bật và mực nước ≤40%. |

Ngưỡng E01/E05 là luật cảnh báo hiện hữu. Bơm tiếp tục theo chế độ và ngưỡng điều khiển riêng của nó. LIVE bỏ seq lặp/cũ, cập nhật mốc seq khi đổi phiên, giữ trạng thái đã xác nhận để tránh nhắc lại sau reconnect và bỏ mẫu quá 10 giây. Bơm và trạng thái khô cần cạnh ổn định 600 ms. DEMO theo ID lượt, dùng mẫu đầu làm mốc và lọc cạnh từ publisher. Nếu E04 và E05 cùng hợp lệ, hai mã đều xuất hiện trong nội dung của cùng yêu cầu gửi.

## Bảo mật, vận hành và giới hạn

- API Web local dùng loopback, Host/Origin cho phép, header ứng dụng, CSRF và revision. Tin thử nhận payload rỗng và giới hạn một lần/phút. Token và Chat ID không được trả trong API. Không có route điều khiển bơm từ Telegram.
- Hàng đợi tối đa 32, DEMO tối đa 10 tin/phút. Sender thử tối đa 3 lần cho lỗi được xác nhận có thể retry. Với 429 dài, bỏ yêu cầu hiện tại và giữ cooldown theo Telegram. Timeout/mất kết nối có thể để lại kết quả không xác định, nên bỏ retry để giảm nguy cơ phát trùng. Trạng thái chống trùng và hàng đợi nằm trong RAM.
- API accepted có nghĩa Telegram trả `ok: true` và `message_id`. Xác nhận điện thoại nhận tin là bước riêng. Credential được lưu local và xác minh với Telegram. Webhook giữ nguyên.
- Node-RED [1881](http://127.0.0.1:1881/), [Web 5173](http://127.0.0.1:5173/), MQTT QA TCP 28870 và WS 28871 tại `/mqtt`, đều loopback. Mock ban đầu dùng producer cách ly. Kiểm tra gửi thật dùng firmware QA đang chạy trong Wokwi.
- [Thiết lập bot và xác nhận người nhận](TELEGRAM_SETUP_GUIDE.md) · [Runbook trình diễn](TELEGRAM_DEMO_RUNBOOK.md) · [Kết quả, mức hoàn thành và bằng chứng](TELEGRAM_TEST_RESULTS.md) · [Nội dung cập nhật slide](SLIDE_UPDATE_CONTENT.md).

## Phiên xác minh gửi thật ngày 06/12/2026

Bot **IoT Flood Monitor - Nhom 03**, username **@HUIT_Group03_FloodMonitorBot**, đã qua getMe. getUpdates trả danh sách trống, nên Chat ID được xác minh bằng bản xuất cục bộ của riêng chat này, đối chiếu người gửi /start và getChat HTTP 200. Token và Chat ID chỉ lưu trong .env đã Git ignore.

Web gửi một tin thử. Full Auto Drain gửi bốn tin [DEMO] chứa đủ E01–E05. Firmware QA chạy trong Wokwi gửi năm tin [LIVE] chứa đủ E01–E05. Hai đợt được đối chiếu với 10 tin nhận trên Telegram Desktop. Lượt LIVE ghi nhận bơm ON ở 85,54%, về vùng an toàn và tắt ở 0,39%, rồi E04 khi về đúng 0%. Không có lỗi hoặc trạng thái không xác định trong các lần gửi này. [Kết quả đối chiếu API và Telegram Desktop](evidence/telegram-real-delivery-20261206.json) · [Ảnh DEMO](evidence/telegram-desktop-demo-20261206.png) · [Ảnh LIVE](evidence/telegram-desktop-live-20261206.png).

Người dùng xác nhận thấy tin [THỬ], [DEMO] và [LIVE] trên điện thoại ngày 06/12/2026.


Đã thay token trong .env cục bộ, giữ nguyên bot và Chat ID. Node-RED QA đã khởi động lại và gửi đúng một tin thử thành công. Các chú giải firmware, tài liệu ôn tập và bằng chứng lịch sử chưa theo dõi được giữ tại workspace ngoài commit FINAL 09.
