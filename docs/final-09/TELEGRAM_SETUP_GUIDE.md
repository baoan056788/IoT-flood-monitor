# Thiết lập Telegram Bot cho đồ án

1. Mở Telegram trên điện thoại hoặc máy tính. Tìm tài khoản chính thức **@BotFather**, gửi `/newbot`, đặt tên hiển thị, rồi chọn username kết thúc bằng `bot`. Nên dùng bot riêng cho đồ án. [BotFather chính thức](https://t.me/BotFather) · [Hướng dẫn Telegram](https://core.telegram.org/bots/tutorial).
2. Mở cuộc chat với bot vừa tạo, nhấn **Start** hoặc gửi `/start`. Nếu cả nhóm nhận cảnh báo, tạo nhóm riêng, thêm bot và gửi `/start@TenBotCuaBan` trong nhóm. Chỉ chọn cuộc chat mà người có quyền đã xác nhận.
3. Mở `node-red/.env` bằng trình soạn thảo local. Giữ các biến sẵn có và thêm hoặc sửa bốn dòng bên dưới. Dán token trực tiếp sau dấu `=` trong file, rồi lưu. Dòng Chat ID có thể để trống ở bước này. Có thể thêm `TELEGRAM_BOT_USERNAME` với username công khai, bỏ dấu @, để hiện nút mở bot trên Web.

```dotenv
TELEGRAM_BOT_TOKEN=
TELEGRAM_CHAT_ID=
TELEGRAM_ENABLED=false
TELEGRAM_DEMO_ENABLED=false
```

4. Từ thư mục gốc của repo, chạy lần lượt các lệnh dưới đây. `--verify` gọi `getMe` và hiện username công khai. `--discover` hiện danh sách cuộc chat có update để bạn chọn bằng số thứ tự, sau đó lưu Chat ID vào `.env`. Nếu danh sách trống, gửi lại `/start` và chạy lại. Nếu bot đang có webhook, dùng bot riêng cho đồ án hoặc nhờ người quản lý cung cấp Chat ID để nhập local. Script giữ nguyên webhook. [Telegram Bot API](https://core.telegram.org/bots/api).

```powershell
git check-ignore node-red/.env
node node-red/tools/telegram-config.mjs --verify
node node-red/tools/telegram-config.mjs --discover
node node-red/tools/telegram-config.mjs --status
```

5. Khởi động lại **Node-RED QA của project** để đọc credential. Mở [Web local](http://127.0.0.1:5173/), bật **Bật cảnh báo Telegram**. Công tắc DEMO chỉ bật khi bạn muốn nhận tin mô phỏng. Hai công tắc trên Web được lưu riêng trong `node-red/.runtime/telegram-settings.json` và có ưu tiên sau khi đã lưu. Các biến bật/tắt trong `.env` dùng làm giá trị khởi tạo.
6. Khi card hiện **Sẵn sàng**, nhấn **Gửi thông báo thử** một lần. Web hiện **Gửi thành công** khi API trả xác nhận. Mở đúng cuộc chat trên điện thoại, kiểm tra tin **[THỬ]** và thời điểm đến. Chụp bằng chứng có thời gian nếu cần nghiệm thu và che định danh riêng tư. Tin thử giới hạn một lần mỗi phút.

Giữ token trong file local đã được Git bỏ qua và chỉ thao tác trên máy của bạn. Khi nghi token đã lộ, thu hồi trong BotFather rồi nhập token mới vào `.env` và restart Node-RED QA. Nếu API trả 401, kiểm tra bằng `--verify`. Nếu trả 400 hoặc 403, kiểm tra Chat ID, thao tác Start và quyền của bot trong nhóm.

## Tiếp tục phiên thiết lập ngày 06/12/2026

Bot @HUIT_Group03_FloodMonitorBot và chat riêng đã được cấu hình local. Phần mềm đã đối chiếu getMe, getChat và gửi thử. Nếu thay token, nhập trực tiếp token mới trong .env, chạy getMe và khởi động lại Node-RED QA.
