# Runbook trình diễn Telegram trong DEMO và LIVE

Dùng ba terminal riêng từ thư mục gốc của repo. Nếu chưa cài dependency, chạy `npm ci --prefix node-red` và `npm ci --prefix web` trước.

```powershell
npm --prefix node-red run qa:broker
npm --prefix node-red run qa:start
npm --prefix web run dev
```

| Thành phần | Địa chỉ QA |
| --- | --- |
| Web | http://127.0.0.1:5173/ |
| Node-RED | http://127.0.0.1:1881/ |
| MQTT TCP cách ly | 127.0.0.1:28870 |
| MQTT WebSocket cách ly | ws://127.0.0.1:28871/mqtt |
| Wokwi QA, khi có simulator và gateway phù hợp | host.wokwi.internal:28870 |

## Trình diễn DEMO

1. Cấu hình và xác nhận nhận tin thử trước. Chọn DEMO rồi bật cả hai công tắc của card. [Thiết lập Bot](TELEGRAM_SETUP_GUIDE.md).
2. Chọn **Auto Drain — Mưa cực lớn và bơm cạn** → **Full Auto Demo** → **Chạy mô phỏng**. Quan sát mưa, mực nước, bơm và biểu đồ. Đợi hệ thống xả tới khô. Kịch bản chạy các chuyển trạng thái tự động.
3. Đối chiếu tin **[DEMO]** với E01–E05. Nhiều sự kiện cùng một mẫu có thể nằm trong cùng tin. Khi mực nước hoặc bơm đứng yên, đếm số tin và xác minh không phát sinh lặp.
4. Dùng kịch bản Hysteresis để trình diễn bật/tắt theo ngưỡng và phục hồi. Dùng chạy tự do + Thủ công để trình diễn đổi trạng thái bơm. Kiểm tra chỉ xuất hiện sự kiện hợp lệ với kịch bản. Reset tạo lượt mới, mẫu đầu làm mốc và không phát tin.

## Trình diễn LIVE

1. Chọn **LIVE** và kết nối đến WebSocket QA. Chạy profile Wokwi QA của đúng workspace. Chờ dashboard xác nhận phiên hợp lệ, thiết bị ONLINE và Collect hiện giá trị mới.
2. Quan sát GPIO34, trạng thái công tắc mưa, LED/bơm và thông báo **[LIVE]** trong chat đã cấu hình. Đưa nước lên ≥70%, hạ tới ≤40% và về 0% để quan sát các cạnh sự kiện liên quan. Kiểm tra bơm đổi trạng thái theo chế độ đang chạy.
3. Giữ nguyên trạng thái qua nhiều chu kỳ để đối chiếu chống trùng. Ngắt và kết nối lại đúng simulator QA, xác nhận trạng thái cũ không sinh thêm cảnh báo. Ghi nhận log nguồn, giờ local và ảnh trong chat nếu có bằng chứng thật.
4. Lưu bằng chứng với nguồn ghi rõ là DEMO, Wokwi hay ESP32 vật lý. Xác nhận màn hình điện thoại riêng với trạng thái API. Mọi thử nghiệm điều khiển dùng broker QA cách ly.

## Ghi nhận bằng chứng gửi thật

Đối chiếu lần lượt tin thử Web, xác nhận API có message ID, tin trong chat riêng trên Telegram Desktop và tin trên điện thoại. Ghi riêng số tin và số mã sự kiện vì một tin có thể gộp nhiều mã. Với LIVE, ghi nguồn thực tế của telemetry và tình trạng auth/Collect.

Kết quả ngày 06/12/2026 có đủ E01–E05 cho DEMO Auto Drain và LIVE Wokwi Hysteresis. Tin DEMO gộp E03 và E04 trong cùng một thông báo. [Kết quả đối chiếu API và Telegram Desktop](evidence/telegram-real-delivery-20261206.json).
