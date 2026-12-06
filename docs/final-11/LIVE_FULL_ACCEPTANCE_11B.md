# FINAL 11B — Nghiệm thu Web Cloud LIVE

**Trạng thái tổng thể: PARTIAL.** Web Cloud đã nhận telemetry Wokwi, cập nhật mô hình 3D và nhận ACK từ ESP32. Chưa đạt `LIVE_FULL_ACCEPTANCE_PASS` vì thử ngắt tunnel vẫn cần restart Wokwi để khôi phục và cặp ngưỡng 65%/35% không còn sau khi bấm Restart Simulator. Phép đo đủ 10 lần qua toàn bộ các mốc thời gian cũng chưa có.

## Nguyên nhân offline và khôi phục

Trên Chrome với tài khoản Operator, MQTT báo đã kết nối nhưng Web khóa lệnh và hiển thị thiết bị offline. Nginx ghi HTTP 101 cho `/mqtt`. Trong phép quan sát ban đầu tại broker EC2, sau khoảng 12,5 giây chỉ thấy 2 mẫu `app/status`, cả hai cho biết thiết bị offline. Heartbeat cuối lúc 20:43:35 UTC+7. Không có Collect mới. SSH tunnel đang lắng nghe đúng laptop `127.0.0.1:28872` và chuyển tới EC2 `127.0.0.1:28870`; Nginx, Gateway, Node-RED và timer đều active. Chuỗi quan sát xác nhận gián đoạn ở đường dữ liệu thiết bị. Chưa có bằng chứng xác định điều gì làm phiên Wokwi cũ ngừng gửi.

Mở lại simulator tại `%LOCALAPPDATA%/IoT-Final11/wokwi-cloud` đã khôi phục dữ liệu mà không cần thay đổi hay đăng nhập lại Web. Firmware Cloud dùng `host.wokwi.internal`. SHA-256 của BIN và ELF trong workspace Wokwi khớp bộ artifact Cloud đã build. Serial ghi Wi-Fi và MQTT CONNECTED, Auth PASS. Broker và Node-RED nhận Collect, xử lý Keep_alive và phát telemetry mới. Web đổi sang LIVE bình thường, hiển thị dữ liệu trên card, biểu đồ và mô hình.

## Thay đổi

- `web/src/main.js` tự mở kết nối khi chọn LIVE ở build có cấu hình Web Cloud. Nút Kết nối sử dụng cùng luồng xử lý.
- `web/src/threshold-controls.js` kết thúc trạng thái chờ của yêu cầu sau ACK APPLIED. Bản trước tiếp tục áp cặp ngưỡng đã xác nhận lên draft ở mỗi lần render, khiến người dùng khó chỉnh tiếp ngay sau ACK.
- Bản Vite đang triển khai dùng `assets/index-CkRB1Kyg.js`. Bản sao trang vào trước 11B nằm ở `/var/backups/iot-final11b/index-before-11b.html`, asset cũ vẫn còn để rollback.
- Build Web và 24 bài regression LIVE/Hysteresis đạt. Không chỉnh firmware, MQTT contract, Nginx, Node-RED flow, Mobile, timer AWS hay tài nguyên Cloud. Không commit/push.

## Ma trận nghiệm thu

| # | Kịch bản | Trạng thái | Bằng chứng |
| --- | --- | --- | --- |
| 01 | Khởi động Cloud | PASS | Wokwi chạy profile Cloud, Serial xác nhận Wi-Fi/MQTT/Auth PASS, Node-RED nhận Collect/Keep_alive. Chrome Operator tự kết nối và vào LIVE. |
| 02 | Cảm biến mực nước | PARTIAL | Kiểm tra qua Serial và broker các mức 0, 20,05, 50,06, 74,97, 100 và 0%. Web có đường biểu đồ và ảnh cảnh 3D tại 75%. Chưa có đối chiếu riêng card, biểu đồ và mô hình 3D ở mỗi mức. |
| 03 | Cảm biến mưa | PASS | Cùng mực nước 0%, GPIO27 đổi `false → true → false`. Serial báo RAIN và Web hiện Có mưa rồi Không mưa. |
| 04 | Hysteresis 70/40 | PASS | 0 OFF → 50,06 OFF → 74,97 ON → 50,06 ON → 29,33 OFF → 0 OFF. LED sáng và Web báo ngập tại 75%. |
| 05 | Hysteresis 65/35 và NVS | PARTIAL | Web gửi 65/35, ACK APPLIED, giao diện và chú thích biểu đồ đổi. 66,47 ON → 43,98 ON → 29,33 OFF. UI chặn cặp 40/40, REST trả 400. Sau Restart Simulator, telemetry trở lại 70/40, nên duy trì qua thao tác này không đạt. Chưa tách được hành vi NVS firmware khỏi cách Wokwi khởi động lại mô phỏng. |
| 06 | Auto Drain | PASS | Chrome nhận ACK DRAIN APPLIED. 0% OFF → 0,10% ON → 25,03% ON → 0% OFF. Serial và MQTT cùng trạng thái. |
| 07 | Manual | PARTIAL | GPIO25 MANUAL mở nút. Web ON và OFF nhận APPLIED, bơm đổi đúng trên telemetry và Serial. LED được quan sát khi tắt. Trở về AUTO khóa cả hai nút, REST từ chối PUMP_ON với HTTP 409. Chưa xác minh riêng firmware từ chối lệnh bơm sai mode sau khi Gateway đã chặn. |
| 08 | Telegram Cloud | PASS | Một chu trình Cloud ngày 07/12 ghi 5 API_ACCEPTED, 0 lỗi, 0 tin thử, rồi Telegram Desktop hiển thị đủ E01/E02/E05/E03/E04 từ esp32-01. Trong đoạn giữ mực nước ở 74,97%, nhiều mẫu Collect trùng không tạo tin lặp. Cloud đã trả về cấu hình tắt sau thử nghiệm để bảo toàn Local. |
| 09 | Mất kết nối/phục hồi | PARTIAL | Gián đoạn đúng tunnel trong 33,05 giây. Node-RED báo offline, Chrome khóa lệnh, LED AUTO vẫn phản ứng. Sau khi tunnel lắng nghe lại, broker vẫn không thấy thiết bị trở lại trong phần còn lại của bản ghi đầu. Restart Wokwi sau đó mới khôi phục Collect và Auth PASS. |
| 10 | Hai vai trò | PASS | Chrome Operator hoạt động. Chrome ẩn danh Viewer nhận dữ liệu nhưng không hiện nút bơm, chiến lược, ngưỡng và Telegram. Thử quyền backend xác nhận REST và Telegram trả 403, WSS cấp ba topic đọc nhưng không ACK lệnh publish. Sau khi đăng xuất Viewer về /login, Chrome Operator vẫn đăng nhập LIVE và nhận telemetry mới. |
| 11 | Độ trễ | PARTIAL | Có thống kê nhịp Collect và thời gian giữa bản tin Collect với bản tin app/telemetry ở broker EC2. Chưa đủ 10 mẫu có cả thời điểm thao tác, ESP32 publish, WSS và UI. |
| 12 | Độ ổn định | PARTIAL | Theo dõi 921,399 giây với 453 Collect, 453 app/telemetry, 91 Keep_alive và 185 trạng thái ONLINE. Có một khoảng trống Collect 11,007 giây. Không có mẫu báo thiết bị offline trong lượt này, và Web Operator cuối lượt vẫn cập nhật. Chưa ghi đủ Network/Console DevTools xuyên suốt nên không xác nhận WSS liên tục hoặc không có lỗi JavaScript. |

## Độ trễ và nhịp thu thập

Đối chiếu ADC từ Serial cho thấy 0 → 0%, 821 → 20,05%, 2050 → 50,06%, 3070 → 74,97%, 4095 → 100%. Auto Drain bật tại ADC 4 tương ứng 0,10%, duy trì tại ADC 1025 tương ứng 25,03% và tắt tại ADC 0.

Trong 16 lần thao tác có thể ghép đúng mực nước với Collect, thời gian từ lúc gọi công cụ đổi biến trở tới lúc EC2 quan sát Collect có trung bình 2.212,6 ms, median 2.104 ms, P95 và lớn nhất 3.248 ms. Hai đồng hồ laptop/EC2 chưa được đo độ lệch và mốc thao tác có chi phí của công cụ, vì vậy đây là số liệu tham khảo của một đoạn. Mẫu Viewer đo bằng cùng đồng hồ laptop ghi nhận WSS từ một subscriber độc lập ở mốc +2.414 ms, giao diện được quan sát ở +3.053 ms. Chưa đủ dữ liệu để công bố P95 cảm biến–giao diện hoặc thời gian ESP32 publish–giao diện.

## ACK từ firmware

| Lệnh Web | reqId | Kết quả |
| --- | --- | --- |
| PUMP_ON | `web-mxbwwsg4-1-o2xdi2oq` | APPLIED |
| PUMP_OFF | `web-mxbwx1ds-2-7so1kxei` | APPLIED |
| SET_STRATEGY DRAIN | `web-mxbwxkgk-3-yulb3co6` | APPLIED |
| SET_STRATEGY HYSTERESIS | `web-mxbwy3fm-4-30auuddu` | APPLIED |
| SET_THRESHOLDS 65/35 | `web-mxbwyqz9-5-prykdvkn` | APPLIED |

## Bằng chứng

-,,.
-,.
-,,.
-,,,,.

## Ổn định và trạng thái bàn giao

Lượt quan sát từ 00:00:22 đến 00:15:43 ngày 07/12 theo giờ Việt Nam. Chu kỳ Collect trung bình 2.038,5 ms, median 2.018 ms, P95 2.040 ms và lớn nhất 11.007 ms (seq 407 → 408). Hai bản tin Collect và app/telemetry trên cùng đồng hồ EC2 cách nhau trung bình 1,13 ms, median 1 ms, P95 2 ms và lớn nhất 38 ms. Đây là khoảng cách giữa hai bản tin tại broker, không bao gồm thời gian phát ở ESP32 hay render ở Chrome. Keep_alive vẫn đến trong lượt quan sát. Hai ảnh chụp tài nguyên cuối lượt ghi EC2 dùng 530–557 MiB RAM trên 1.905 MiB, Node-RED khoảng 132 MiB RSS và load average 0,00. Số liệu tài nguyên là ảnh chụp thời điểm.

Bàn giao với Wokwi và SSH tunnel đang chạy. Chrome Operator đang mở Web LIVE, hiển thị 0%, AUTO/HYSTERESIS 70/40, không mưa và bơm tắt. Phiên Viewer thử nghiệm đã đăng xuất. Telegram Cloud đã tắt lại sau chu trình nghiệm thu, cấu hình cảnh báo Local được bảo toàn.

## Khởi động sau khi mở lại laptop

1. Kiểm tra EC2 theo [runbook hiện có](START_STOP_RUNBOOK.md). Xác nhận DNS/IPv4 nếu instance đã stop/start.
2. Mở SSH forward `127.0.0.1:28872 → 127.0.0.1:28870` của EC2 với key và known_hosts hiện có. Kiểm tra listener `28872` trước khi chạy Wokwi.
3. Mở `%LOCALAPPDATA%/IoT-Final11/wokwi-cloud` trong VS Code và chọn **Wokwi: Start Simulator**. Nếu sau khi phục hồi tunnel simulator hiện hữu vẫn không gửi heartbeat, dùng **Restart the simulation** và xác minh Serial báo Auth PASS.
4. Mở [Web Cloud](https://3-27-162-133.sslip.io/), đăng nhập Operator, chọn **LIVE** và đợi “Telemetry đang cập nhật”. Kiểm tra AUTO, Hysteresis 70/40, mực nước 0%, Không mưa và bơm tắt trước khi trình diễn.

Bằng chứng gốc của lượt nghiệm thu được lưu trong hồ sơ QA nội bộ.
