# 03 · Lắp đặt, vật tư và giao tiếp

## BOM đề xuất

| SL | Vật tư | Mục đích và kiểm tra trước lắp |
|---:|---|---|
| 1 | ESP32 DevKitC V4 WROOM | Chọn bản có IO16 và IO17 tự do, tránh WROVER dành chân cho PSRAM |
| 1 | DFRobot SEN0627, gá cứng và đai ốc | [Bản vẽ](https://dfimg.dfrobot.com/wiki/17605/SEN0627_ultrasonic-ranging-sensor_dimension_V1.0.jpg) cho miệng Ø43,56 mm, đoạn trước 43,70 mm, cổ 7,8 mm, ren NPS 3/4–14 dài 14,40 mm, đai ốc 34,8 × 4,9 mm. Lấy mốc mặt phát, không lấy đỉnh ren |
| 2 | Phao tiếp điểm khô riêng, gá chỉnh mức | Phao nam châm đóng tiếp điểm khi nước nâng phao. [TE Connectivity VS](https://www.te.com/en/product-CAT-LLS0069.html) minh họa nguyên lý. Mốc 8 và 58 cm do nhóm đặt. Chưa chọn mã, cần thử nước bẩn, hành trình, dòng nhỏ, chiều đóng và cách điện |
| 1 bộ | Omron F03-16PS, K7L-AT50, giao tiếp số cách ly | Đặt tại điểm trũng trên sàn, thử độ dẫn và đứt dây |
| 1 + 1 | Tiếp điểm mưa và công tắc AUTO/MANUAL | Báo có mưa và chọn quyền điều khiển tại chỗ |
| 1 | Grundfos UNILIFT KP 250-M tham chiếu | Xác minh nguồn, nhãn máy, đường đặc tính, điều khiển ngoài và điểm làm việc trước lựa chọn cuối |
| 1 bộ | Giỏ lọc, nắp chịu tải có đường âm thoáng, ống đẩy, khớp tháo, van, gá và dây nâng | Xác minh không cản tia hoặc phao. Bảo trì không kéo dây điện |
| 1 bộ | Nguồn điều khiển cách ly, ổn áp 3,3 V, giao tiếp bảo vệ, tủ, đầu siết, cáp tín hiệu | Kiểm tra công suất khi Wi-Fi phát, độ kín, chiều dài cáp, xung nhiễu và chênh thế đất |
| 1 bộ | LED đỏ, 220 Ω, điện trở kéo xuống 10 kΩ, driver relay tương thích logic 3,3 V, contactor và bảo vệ động cơ do chuyên môn chọn | Wokwi dùng LED và relay không tải. Công trường cần thiết kế điện riêng, phản hồi dòng hoặc lưu lượng nếu cần xác nhận bơm |

## Đường tín hiệu mức thấp

~~~text
SEN0627 TX xanh lá ── [kiểm tra/chuyển mức] ──→ GPIO16 RX2
SEN0627 RX xanh dương ← [giao tiếp phù hợp] ─── GPIO17 phát xung
Phao thấp / cao ── tiếp điểm về GND ─────────→ GPIO32 / GPIO33
Mưa / mode ─────── tiếp điểm về GND ─────────→ GPIO27 / GPIO25
F03-16PS → K7L-AT50 → [cách ly 3,3 V] ────→ GPIO14
GPIO26 ─→ LED đỏ → 220 Ω → GND
       ├→ 10 kΩ → GND, giữ OFF khi boot
       └→ ngõ vào driver relay → lệnh điều khiển cách ly
~~~

| GPIO ESP | Kiểu | Mức tác động trong [diagram.json](../../diagram.json) |
|---|---|---|
| 14 | INPUT_PULLUP | SIM FLOOR WET, chân 2 công tắc floor1, chân 3 về GND. LOW báo ướt. Tín hiệu độc lập với độ cao đặt |
| 16 | UART2 RX | TX sonar, 9600 8N1 |
| 17 | OUTPUT nghỉ HIGH | RX sonar, LOW 100 µs mỗi 3 s |
| 23 | UART2 TX dự trữ | Không đấu, tránh vô tình chiếm GPIO17 |
| 32 | INPUT_PULLUP | LOW khi h > 8 cm cho phép xét bơm. Hở dây thì dừng |
| 33 | INPUT_PULLUP | LOW khi h ≥ 58 cm. Hở dây có thể bỏ sót cao |
| 27 | INPUT_PULLUP | LOW có mưa |
| 25 | INPUT_PULLUP | LOW Manual, hở AUTO |
| 26 | OUTPUT | HIGH lệnh ON, LED và IN của relay NPN. Kiểm tra cực tính COM/NO trước khi nối tải |
| TX0 | Serial 115200 | Sang RX của Serial Monitor. TX của Monitor đi chân ENV của chip trong mô phỏng |

Mạch mô phỏng dùng 3V3 cho sonar, GND chung phía logic và 5V cho module relay. Công tắc loss đưa ENABLE về GND để cắt trả lời UART, mức cao để hoạt động. Không có điện lưới trong sơ đồ. LED với Vf giả định 2 V lấy khoảng 6 mA.

**Điểm dừng trước đấu thật.** [Hãng](https://wiki.dfrobot.com/sen0627/docs/18084) cho nguồn 3,3–5 V và UART, chưa có đủ biên VOH/VIL cho tổ hợp cụ thể. Thử nguồn 3,3 V ổn định và đo biên TX/RX bằng thiết bị đo trước khi nối ESP32. Không đưa tín hiệu 5 V vào GPIO. Nếu khác miền điện áp dùng bộ đệm hoặc chuyển mức hai đường đúng chiều, xác nhận cả xung kích. Với cáp dài cần đánh giá nhiễu, cách ly và chống xung. [Pinout ESP32](https://docs.espressif.com/projects/esp-dev-kits/en/latest/esp32/esp32-devkitc/user_guide.html).

Lắp đầu vuông góc mặt nước ở z = +90 cm, có mái chắn không che miệng, giữ khô đầu nối, chừa lối tháo. Kiểm tra phản xạ đáy khô, mặt nước, rác, lưới và rung khi khởi động. Thử từng phao bằng tay độc lập. Tách nguồn tải khỏi logic. Cần người có chuyên môn xác định chống điện giật, nối đất, bảo vệ ngắn mạch, quá tải, cô lập bảo trì, khóa chạy khô độc lập và thử mất điện. Hai phao hiện đi chung MCU, chưa tạo chuỗi an toàn độc lập khi MCU hỏng.

K7L dùng nguồn 12–24 VDC và giao tiếp ngõ ra phù hợp tải. Kỹ thuật viên cần xác nhận cách ly, mức logic và cực tính trước khi kết nối. Cấm cấp nguồn đó trực tiếp vào GPIO. Công tắc ghi **SIM FLOOR WET** trên Wokwi chỉ đại diện trạng thái nhị phân. Chip tổng hợp hai phao theo khe khí, còn tiếp điểm sàn do người thử gạt riêng. Logic analyzer ảo nối lần lượt D0–D7 với kích, UART, ENABLE, sàn, mode, phao thấp, phao cao và relay. Dừng Wokwi để lưu .pio/sump.vcd.

### Kiểm tra khởi động relay

Trước khi thêm relayBias, logic analyzer ảo ghi GPIO26 HIGH từ lúc cấp nguồn đến 1,4794 s, khi chương trình đặt chân OUTPUT LOW. Sau bổ sung điện trở 10 kΩ về GND, hai sự kiện khởi tạo cùng thời điểm 0 kết thúc ở LOW. Không có khoảng HIGH hữu hạn trước lệnh bơm. Đã thử lại chuyển mức ON/OFF. Đây là kết quả nút logic mô phỏng. Nó không xác nhận trạng thái tiếp điểm điện thực. Cần xác minh trình tự cấp nguồn, cực tính driver và khóa mặc định OFF khi reset bằng phần cứng độc lập trước lắp đặt.
