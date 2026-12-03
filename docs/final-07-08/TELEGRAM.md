# Telegram LIVE — Node-RED

> Quyết định mới: Telegram là tùy chọn, mặc định tắt và chưa nghiệm thu gửi/nhận thật. Không tiếp tục tạo bot. Nền tảng chính hiện là [Email qua Gmail SMTP](../EMAIL-NOTIFICATION.md); tài liệu dưới giữ tham chiếu transport cũ, không là checklist bắt buộc release.

## Kiến trúc

ESP32/Wokwi → MQTT loopback → Collect kiểm tra session key, miền giá trị và heartbeat → output nội bộ thứ hai → Telegram service → HTTPS Bot API. Không subscribe `app/telemetry` để phát thông báo; không có đầu vào DEMO. Collect vẫn publish app/telemetry trên output đầu tiên như trước. Firmware và MQTT contract không đổi.

Service ở `node-red/services/telegram.cjs`; flow được sinh từ `node-red/tools/build-flows.mjs`. Có thông báo ngập ≥70%, bơm ON/OFF, hết nước tại 0% và trở về vùng an toàn ≤40%. Mỗi đợt ngập chỉ báo một lần, chỉ rearm khi về ≤40%; pump/dry chờ ổn định ≥600 ms qua các mẫu mới. Hỗ trợ HYSTERESIS, DRAIN và MANUAL vì đọc output pump thực, không suy ra output từ chiến lược. Nếu OFF và dry cùng xảy ra, gộp hai sự kiện trong một tin.

Chỉ đọc collect đã auth, heartbeat còn trong 30 giây, timestamp notification mới <10 giây. Bỏ seq lặp/đảo thứ tự trong cùng phiên; phiên auth mới reset watermark nhưng giữ state để hạn chế lặp khi reconnect. Bỏ các firmware tự khai `EMULATED`, `SIMULATED`, `FIXTURE`. Đây là ràng buộc pipeline, không phải cơ chế chứng thực phần cứng chống giả mạo. Không dùng emulator khi nghiệm thu thật.

Mỗi tin ghi rõ `[LIVE]`, device, nước %, pump, mode, strategy và thời điểm Node-RED nhận mẫu. Không tuyên bố đây là timestamp đồng hồ ESP32. Dashboard notices vẫn độc lập và được giữ nguyên.

## Cấu hình local an toàn

`node-red/.env` đã được Git ignore. Không đặt token/chat ID trong source, `.env.example`, command line, ảnh hoặc báo cáo.

1. Mở https://t.me/BotFather, dùng `/newbot`, đặt tên và username theo hướng dẫn Telegram.
2. Chép token trực tiếp vào `TELEGRAM_BOT_TOKEN=` trong `node-red/.env`. Không đưa vào URL trình duyệt hoặc chat Codex.
3. Mở bot mới trên Telegram, bấm Start và gửi một tin nhắn.
4. Tại `node-red`, chạy `node tools/telegram-config.mjs --discover`. Công cụ dùng HTTPS getUpdates, liệt kê tên chat local để chọn, rồi lưu Chat ID và `TELEGRAM_ENABLED=true` vào `.env`. Không in token hoặc chat ID.
5. Nếu đã có Chat ID, nhập trực tiếp `TELEGRAM_CHAT_ID=` và bật `TELEGRAM_ENABLED=true` trong file local. `--discover` không xóa webhook đã có; nếu bot dùng webhook khác cần phối hợp chủ bot.
6. Khởi động lại **QA Node-RED** bằng `npm run qa:start`, giữ broker nội bộ. Không chạy `npm start` với cấu hình mặc định công cộng để nghiệm thu này.

Kiểm tra cấu hình mà không lộ giá trị: `node tools/telegram-config.mjs --status`. Kiểm tra runtime bằng GET http://127.0.0.1:1881/qa/telegram-status: chỉ có trạng thái cấu hình, số gửi/lỗi, message ID gần nhất và mẫu trạng thái gần nhất; không có credential hay chat ID.

Tài liệu chính thức: [BotFather](https://core.telegram.org/bots/features#botfather), [Bot API/getUpdates/sendMessage](https://core.telegram.org/bots/api).

## Nghiệm thu thật

Không có nút gửi fixture/test message để đánh dấu PASS. Chạy Wokwi thật, nhận auth PASS và telemetry fresh; tạo các chuyển trạng thái nước/bơm trên circuit. Xác nhận Telegram nhận các sự kiện ngập, ON, OFF và hết nước, lặp nhiều collect không sinh spam. Kiểm tra HYSTERESIS/DRAIN/MANUAL. Lưu counter/message ID và xác nhận của người nhận; che credential và Chat ID trong ảnh.

`API_ACCEPTED` chỉ chứng minh Telegram API trả ok/message_id, chưa chứng minh người dùng đã đọc/nhìn thấy. Chỉ nghiệm thu Telegram PASS sau khi có xác nhận nhận tin thực tế. Các unit test dùng HTTP stub chỉ kiểm tra logic, không là bằng chứng gửi dịch vụ thật.

## Giới hạn

Đây là hệ thống demo local, queue tối đa 32 lần gửi, tuần tự; timeout 8 giây/lần. Không tự retry lỗi mạng mơ hồ để tránh tin trùng; counter DELIVERY_FAILED/QUEUE_FULL phải được theo dõi. Không có outbox bền vững, state dedup mất khi Node-RED restart; lần khởi động giữa một đợt ngập có thể gửi lại cảnh báo ngập. Không bảo đảm exactly-once khi Internet/Telegram lỗi. Chưa có credential nghĩa là BLOCKED cho gửi thật, không là PASS.
