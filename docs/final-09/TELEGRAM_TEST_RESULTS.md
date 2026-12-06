# Kết quả kiểm thử Telegram · FINAL 09

Ngày 05/12/2026, múi giờ UTC+7. Kết luận **IMPLEMENTATION_PASS** và **MOCK_INTEGRATION_PASS**. Telegram API và Desktop xác nhận gửi nhận thật ngày 06/12/2026. Người dùng xác nhận nhận đủ ba nhóm tin trên điện thoại. Kết quả chốt **11/11 tiêu chí (100%)**.

## Ma trận chấp nhận

| Tiêu chí | Kết quả | Bằng chứng |
| --- | --- | --- |
| Telegram sender | PASS (mock) | Payload HTTPS UTF-8, cấu hình hợp lệ, API ok và message ID. |
| Bảo mật credential | PASS | `.env` và file runtime Git ignore, API không trả token/Chat ID, từ chối địa chỉ tùy ý. Quét diff và file mới thuộc task, bundle, log Node-RED QA theo các mẫu credential đã biết. |
| E01–E05 | PASS (mock) | E01/E05 theo cờ ngập, E02/E03 theo cạnh bơm và E04 khi về 0%. E04/E05 đồng thời cùng xuất hiện. |
| Pipeline DEMO | PASS (mock) | Simulation Engine thật với Hysteresis, Auto Drain mưa cực lớn và Manual. Endpoint HTTP local kiểm tra cả hai công tắc. |
| Pipeline LIVE | PASS (mock tích hợp) | Broker TCP/WS và Node-RED thật, thiết bị kiểm thử mô phỏng, mock HTTPS. Mẫu stale, lặp, sai auth và emulator thường bị chặn khỏi cảnh báo. |
| Chống trùng | PASS (mock) | Trạng thái ổn định, seq MQTT lặp, reconnect, rearm, reset DEMO, giới hạn tin DEMO và tin thử. |
| Xử lý lỗi | PASS (mock) | 400/401/403, 429, 5xx xác định và mơ hồ, timeout, hàng đợi giới hạn. Telemetry LIVE tiếp tục tới client trong ca mất transport. |
| Giao diện notification | PASS (local) | Card hiển thị ở DEMO và LIVE, hai công tắc, hướng dẫn mở được, trạng thái chưa cấu hình và nút thử khóa đúng. Các ca bảo vệ/lưu và trạng thái gửi kiểm tra backend với mock. |
| Regression IoT | PASS (phạm vi test) | Web, Node-RED, MQTT cách ly, auth, collect, control/ACK, keepalive, hình học nước và logic mô phỏng. |
| Tài liệu | PASS | Báo cáo, setup, runbook, kết quả, nội dung cập nhật slide. |
| Nhận Telegram thật trên điện thoại | PASS | Người dùng xác nhận nhận [THỬ], [DEMO] và [LIVE] trên điện thoại ngày 06/12/2026. |

## Số lượng và lệnh

| Lệnh | Baseline | FINAL 09 |
| --- | --- | --- |
| `npm --prefix web test` | 84 pass / 0 fail | 84 pass / 0 fail |
| `npm --prefix node-red test` | 39 pass / 0 fail | 34 pass / 0 fail |
| `npm --prefix web run build` | — | PASS · Vite vẫn cảnh báo chunk Three.js 645,95 kB qua ngưỡng mặc định 500 kB. |

Tổng sau chuyển đổi **118 test PASS, 0 FAIL**. Suite Node-RED thay các bài SMTP bằng trường hợp Telegram tương đương và tích hợp lại những ca liên quan. `git diff --check` qua. Đối chiếu JSON xác nhận chỉ node `live_notifications` đổi trong flow. Các số test là kết quả baseline FINAL 09. Đợt gửi thật ngày 06/12 dùng Wokwi, ESP32 vật lý chưa kiểm tra.

## Bằng chứng runtime

- Web 5173 và Node-RED 1881 trả 200. Broker 28870 và 28871 lắng nghe loopback. API notification mới trả `NOT_CONFIGURED`; ba bộ đếm gửi đều bằng 0. Route cài đặt Email cũ trả 404. [Kết quả probe local đã lọc](evidence/runtime-check.json).
- Browser tải dashboard và canvas 3D, xác nhận card sau khi chuyển DEMO ↔ LIVE và hiển thị hai công tắc ở trạng thái tắt, nút thử bị khóa. Không ghi nhận lỗi console cấp error trong lượt kiểm tra. Ảnh chụp card được hiển thị trong cuộc trò chuyện.
- Log pipeline cách ly được lưu local trong `node-red/.runtime/e2e-1796488461695/pipeline.json` và `telegram-mock.jsonl`. Hai tệp này là bằng chứng mock. Lịch sử Wokwi thật thuộc [FINAL 08](../final-07-08/REPORT.md).

## Trạng thái gửi thật ngày 06/12/2026

| Gate | Trạng thái | Bằng chứng |
| --- | --- | --- |
| TELEGRAM_API_PASS | PASS | 10 lần sendMessage được API xác nhận. Có message ID từ runtime cho cả ba nguồn. |
| TELEGRAM_DESKTOP_RECEIVED_PASS | PASS | Nhận 1 tin thử, 4 tin DEMO và 5 tin LIVE. DEMO và LIVE mỗi nguồn có đủ E01–E05, mỗi mã xuất hiện một lần. |
| TELEGRAM_PHONE_RECEIVED_PASS | PASS | Người dùng đã xác nhận cả ba nhóm tin trên điện thoại. |
| Wokwi → MQTT QA → Web LIVE | PASS | Chạy profile QA bằng Wokwi Simulator. Cổng Serial 4000 bắt đầu lắng nghe. Auth PASS, ONLINE và 3 mẫu Collect trong 7 giây. Web kết nối broker QA và hiện LIVE · Bình thường. |

Giữ nguyên kết quả triển khai và mock của bản đã kiểm thử. [Probe QA ngày 06/12](evidence/real-delivery-preflight-20261206.json).

[Kết quả đối chiếu API và Telegram Desktop](evidence/telegram-real-delivery-20261206.json) · [Ảnh tin thử](evidence/telegram-desktop-test-20261206.png) · [Ảnh DEMO](evidence/telegram-desktop-demo-20261206.png) · [Ảnh LIVE](evidence/telegram-desktop-live-20261206.png).


## Xác minh sau khi thay token · 06/12/2026

Token trước bị Telegram từ chối. Token mới xác thực đúng bot và cùng chat riêng. Sau khi restart Node-RED QA, gửi đúng một tin thử từ Web. Telegram xác nhận thành công, message ID 12. Không chạy lại bộ kiểm thử đầy đủ. [Probe sau thay token](evidence/telegram-token-rotation-20261206.json).
