# Email Notification — Gmail SMTP / HUIT Nhóm 03

> Tài liệu lưu lịch sử FINAL 08. Xem [hướng dẫn Telegram hiện hành](final-09/TELEGRAM_SETUP_GUIDE.md) cho FINAL 09.


Nền tảng thông báo chính thức theo quyết định mới: **Email qua Gmail SMTP**. Telegram chỉ là tùy chọn, mặc định tắt; không triển khai ntfy. Đây là nền tảng thông báo tương đương về chức năng cảnh báo từ xa trong phạm vi đồ án. **Email đã PASS gửi và nhận thật trên Wokwi**: 8 thư trong đúng Gmail Inbox, E01–E05, HYSTERESIS/DRAIN/MANUAL, 0 lỗi SMTP; chống spam qua 20 mẫu mới trong 38,19 giây. Xem bằng chứng trong [báo cáo](final-07-08/REPORT.md). Kết quả này không thay thế gate browser/render còn thiếu.

## Kiến trúc và sự kiện

LIVE đi từ ESP32/Wokwi qua broker QA và Node-RED Collect đã xác thực, rồi dùng Nodemailer và Gmail SMTP. DEMO dùng endpoint HTTP local riêng và có trạng thái phát hiện sự kiện độc lập với LIVE.

Trong card **Thông báo Email**, bật **Gửi Email khi chạy DEMO** và bấm **Lưu cấu hình**. Tùy chọn mặc định tắt, dùng chung danh sách người nhận và chỉ có hiệu lực khi công tắc **Bật thông báo Email** cũng bật. Full Auto, Guided và chạy tự do phát sự kiện theo trạng thái mô phỏng. Thư mang tiền tố `[DEMO]`. Mô phỏng gửi ảnh chụp trạng thái theo chuyển đổi sự kiện, không phát MQTT. Node-RED chống phát lại theo phiên và giới hạn DEMO tối đa 10 lần đưa thư vào hàng đợi mỗi 60 giây.

| ID | Sự kiện | Điều kiện |
|---|---|---|
| E01 | Phát hiện ngập | water ≥70%, một lần mỗi đợt; rearm khi water ≤40% |
| E02 | Bơm bật | output pump telemetry đổi false→true, ổn định ≥600 ms qua mẫu mới |
| E03 | Bơm tắt | output pump telemetry đổi true→false, ổn định ≥600 ms |
| E04 | Tầng hầm hết nước | chuyển từ ướt sang water=0, ổn định ≥600 ms |
| E05 | Về vùng an toàn | sau đợt ngập, water ≤40% |

Hỗ trợ AUTO DRAIN, HYSTERESIS và MANUAL vì đọc output thực, không tự suy bơm từ ngưỡng. Không tự gửi sự kiện bật/tắt khi chỉ khởi động ở một trạng thái cố định; ngập hiện hữu lúc bắt đầu được cảnh báo. Các sự kiện cùng xác nhận trong một mẫu được gộp chung email. Seq trùng/đảo thứ tự bị bỏ trong cùng session; auth mới reset watermark nhưng giữ state để giảm lặp. Firmware tự khai EMULATED/SIMULATED/FIXTURE bị chặn tại wire Collect. Đây không phải chứng thực phần cứng chống giả mạo.

Chỉ Collect auth hợp lệ, heartbeat còn hạn 30 giây và timestamp nội bộ mới <10 giây mới vào service. Template có rain Boolean thật, mực nước %, pump, mode, strategy, thời điểm **Node-RED nhận mẫu**, nguồn LIVE. Không có cường độ mưa giả hoặc timestamp đồng hồ ESP32. HTML inline CSS, viewport cho mobile, plain text dự phòng; không ảnh bên ngoài. Ngập đỏ, bơm chạy xanh dương, an toàn/hết nước xanh lá. Không thêm sự kiện WARNING mới ngoài scope E01–E05.

## Cấu hình local

Chỉ dùng **Nodemailer** (pin 10.6.3), không cài node-red-node-email trùng chức năng. File `node-red/.env` đã Git ignore; thêm key còn thiếu, giữ nguyên cấu hình khác. Không commit file này hoặc nhập mật khẩu vào chat/lệnh/ảnh.

```dotenv
EMAIL_ENABLED=true
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
STARTTLS=true
SMTP_USER=
SMTP_APP_PASSWORD=
EMAIL_FROM=
EMAIL_TO=
TELEGRAM_ENABLED=false
```

Điền SMTP_USER bằng Gmail gửi. EMAIL_FROM phải cùng địa chỉ này. EMAIL_TO và EMAIL_ENABLED khởi tạo danh sách và trạng thái ở lần chạy đầu. SMTP_APP_PASSWORD dùng Gmail App Password. Bộ nạp chấp nhận khoảng trắng phân nhóm.

## Quản lý người nhận trên Web

Mở **Cài đặt → Cài đặt thông báo Email** tại Web local. Thêm, sửa hoặc xóa tối đa 10 địa chỉ và chọn trạng thái bật/tắt. **Lưu cấu hình** áp dụng sau khi API xác nhận. Các thao tác trước đó chỉ thay đổi bản nháp. Danh sách trống hoặc trạng thái tắt sẽ ngừng gửi.

API GET/PUT cùng origin qua Vite và Node-RED QA loopback. API kiểm tra Origin, header quản trị, CSRF và revision. Phạm vi tin cậy là người dùng và ứng dụng local trên máy này. JSON lưu tại `node-red/.runtime/notification-settings.json` bằng ghi file tạm rồi đổi tên. File và dấu khởi tạo đều được Git ignore. File hỏng hoặc bị mất sau khởi tạo dẫn tới trạng thái lỗi và danh sách trống. Có thể lưu cấu hình hợp lệ mới từ UI để phục hồi.

Khi bắt đầu gửi một thư, Nodemailer lấy danh sách đã lưu gần nhất. SMTP envelope có danh sách người nhận, còn header chỉ hiện `undisclosed-recipients`. Người nhận vừa xóa có thể còn nhận thư đã bắt đầu xử lý. Các sự kiện xảy ra khi danh sách trống/tắt không được phát lại lúc bật. Email không can thiệp bơm hoặc dashboard notices. Chỉ mở Web và Node-RED theo profile loopback cho API quản trị này.

Port 587 bắt buộc STARTTLS (`requireTLS=true`); có thể chọn 465 dùng TLS trực tiếp. TLS certificate validation luôn bật, TLS tối thiểu 1.2. Không hỗ trợ host tùy ý hoặc port không mã hóa. Không cần bật POP/IMAP để gửi SMTP. Chưa triển khai OAuth2 trong lượt này.

## Bước Google do người dùng tự làm

1. Vào tài khoản Gmail cá nhân/riêng đồ án; bật 2-Step Verification nếu chưa có. Đây là thao tác xác thực cá nhân, Codex không thay đổi bảo mật tài khoản.
2. Mở https://myaccount.google.com/apppasswords và tạo App Password “HUIT IoT Node-RED”.
3. Nhập trực tiếp vào `.env`, không gửi mật khẩu qua chat.
4. Nếu Google không cho tạo App Password (chính sách quản lý, Advanced Protection, hoặc cấu hình tài khoản không hỗ trợ), ghi rõ blocker trước khi chọn phương án khác. Không bypass hoặc bật “less secure apps”.

Nguồn chính thức: [Google App Passwords](https://support.google.com/mail/answer/185833), [Google SMTP settings](https://support.google.com/mail/answer/7104828), [Nodemailer SMTP](https://nodemailer.com/smtp).

## Công cụ kiểm tra không lộ giá trị

Chạy trong `node-red`:

```powershell
node tools/email-config.mjs --status
node tools/email-config.mjs --probe-tls
node tools/email-config.mjs --verify
```

`--status` chỉ hiện Boolean cấu hình. `--probe-tls` kiểm tra kết nối/TLS thật tới Gmail, không auth hoặc gửi thư. `--verify` kiểm tra SMTP/auth thật, **không gửi email**; không coi verify thành công là thư đã nhận. Tool nạp `.env` cùng quy tắc env shell ưu tiên như settings.js, không in username, người nhận, password hoặc raw lỗi SMTP.

Khởi động lại đúng QA bằng `npm run qa:start` sau khi lưu `.env` (dừng tiến trình QA cũ trước, giữ broker 28870/28871). Không chạy profile Node-RED mặc định công cộng. Endpoint chỉ đọc local: http://127.0.0.1:1881/qa/email-status, có sent/failed/blocked/dropped/pending, trạng thái cuối và fingerprint message ID; không lộ email/credential. `SMTP_ACCEPTED` vẫn chưa xác nhận Inbox.

## Nghiệm thu thật E01–E05

Không chạy emulator. Wokwi QA phải đang chạy và fresh/auth PASS. Tạo các chuyển trạng thái bằng biến trở/công tắc thật, gửi strategy/manual qua pipeline hiện có nếu cần. Ghi nhận E01, E02, E03, E04, E05 và kiểm tra đủ các chế độ. Chờ nhiều collect giống nhau để xác minh không thêm email. Đối chiếu số event email được gộp, không yêu cầu mỗi event luôn một email riêng.

Sau mỗi lần gửi: xác nhận `SMTP_ACCEPTED`, rồi kiểm tra **thư xuất hiện thật trong hộp thư đích**; phân biệt Inbox với Spam và chỉ “accepted”. Lưu xác nhận người nhận hoặc bằng chứng UI đã che dữ liệu nhạy cảm. Không đưa credential hoặc địa chỉ tài khoản vào báo cáo. Chỉ PASS Email khi có cả gửi thật và nhận thật.

## Timeout/queue và giới hạn

Queue FIFO tối đa 32 lần gửi, không gửi mỗi packet. Connection/greeting timeout 10 giây, socket timeout 15 giây, deadline tổng 20 giây; cố đóng transport khi quá deadline. AUTH/network/rejection chỉ hiện code whitelist, logger/debug SMTP tắt. Không tự retry lỗi không rõ kết quả để tránh gửi trùng. Timeout có thể xảy ra sau khi server đã nhận thư: không suy ra chắc chắn không gửi hoặc tự resend. Kiểm tra Inbox trước khi thực hiện lại một đợt nghiệm thu.

State dedup và queue không bền vững qua restart; ngập đang xảy ra lúc restart có thể báo lại. Không có exactly-once delivery hoặc đảm bảo Internet/Gmail luôn sẵn sàng. Khi QUEUE_FULL/DELIVERY_FAILED cần xem trạng thái và xử lý thủ công. Gmail quota/chính sách có thể hạn chế gửi.

Unit tests dùng transport stub/MIME stream chỉ kiểm tra logic và định dạng, không được dùng làm bằng chứng SMTP/Inbox thật. [Preview HTML offline](final-07-08/email-20261203/email-template-preview.html) có watermark rõ và không phải email đã gửi.
