# 04 · Từ thời gian phản xạ đến số đo

**Chuẩn đo.** H = 150 cm từ mặt phát đến đáy. Thiết bị suy khoảng cách khe khí d = vt/2 từ thời gian đi và về của sóng 40 kHz, với v phụ thuộc nhiệt độ. Thiết bị có bù nhiệt, chênh nhiệt dọc đường âm và lớp ngưng vẫn có thể làm sai phép đo. ESP32 nhận d theo cm đã được xử lý, không đo thời gian Echo.

[UART của hãng](https://wiki.dfrobot.com/sen0627/docs/18084) dùng kích cạnh xuống. Chu kỳ chọn 3 s lớn hơn 2,5 s, xung thấp 100 µs. Khoảng chờ trả lời 0,9–2,5 s. [Firmware](../../src/main.cpp) thăm dò UART2 theo chu kỳ 100 ms, không đợi blocking suốt thời gian này. Khung 9600 8N1 là FF, byte cao, byte thấp, tổng ba byte đầu lấy 8 bit thấp. d = 256 × cao + thấp. Ví dụ FF 00 6C 6B cho d = 108 cm, suy ra h = 42 cm.

## Xử lý và giới hạn

[RangeSensor](../../include/measurement.h) tách khung sau khoảng ngắt >300 ms. NO_SIGNAL khi chưa nhận, CHECKSUM khi sai tổng, STALE sau hơn 6 s không có khung mới, OUT_OF_RANGE khi ngoài 25–800 cm hoặc h ngoài [−2,125] cm. Độ cao âm trong 2 cm dung sai khô được đưa về 0. Bước nhảy d >8 cm so với ứng viên trước báo UNSTABLE cho tới khi có mẫu gần ứng viên mới. Không loại được echo giả ổn định. Không tự coi đầu đo bị ngập sẽ luôn trả mã lỗi.

Khi hợp lệ, x = H − d, h = max(0, gain × x + offset). Hiện gain = 1, offset = 0. Nếu lỗi, chiều cao và các đại lượng suy ra để trống, floodState = SENSOR_FAULT. Raw có thể còn nếu nhận khung có tổng kiểm tra đúng. Vùng đo hữu ích tới h = 125 cm, tức sàn ngập 65 cm. Không thể kết luận độ sâu tới trần từ đầu này.

## Quy trình đối chiếu

1. Dùng bể thử có thước tham chiếu độc lập. Cố định gá, xác nhận thẳng đứng và thông tia. Đo lại đáy, mặt sàn và H từ đúng mặt phát. Ghi nhiệt độ, điều kiện bề mặt, số hiệu thiết bị và độ không đảm bảo của thước.
2. Khi khô đo đáy, sau đó tăng mức lần lượt 6, 8, 10, 12, 15, 18, 24, 30, 42, 58, 60, 61, 70, 90 và 100 cm trên đồ gá an toàn. Đo chiều giảm qua các mốc đóng cắt. Không tạo ngập thật tại công trình. Ghi ít nhất 10 khung ổn định tại mỗi mức theo quy trình đề xuất. Đo riêng điểm tác động và nhả phao.
3. Hiệu chuẩn hai điểm với x₁, x₂ là giá trị trung bình chưa cắt ngưỡng, y₁, y₂ là thước. gain = (y₂ − y₁)/(x₂ − x₁), offset = y₁ − gain × x₁. Loại bộ dữ liệu nếu x₁ = x₂. Kiểm lại bằng các điểm độc lập. Nếu đổi hệ số, đồng bộ cả bộ giải mã backend, controller, test và phiên bản dữ liệu trước phát hành. V2 hiện kiểm tra đúng bộ mặc định.
4. Lưu từng dòng theo mẫu CSV (lưu nội bộ) kèm thời gian, chiều tăng/giảm, số thứ tự Serial và điều kiện thử. Sai số e = h đo − h chuẩn. Báo trung bình, độ lệch chuẩn, max |e|, tỷ lệ mất mẫu và độ trễ. Thử lại khi bơm rung, có bọt, hơi, trượt gá, che tia, rút tín hiệu và phao bất đồng.
5. Tách ba kết quả. Trên host tại điểm nguyên yêu cầu đúng 4 byte và sai số 0 cm. Đầu vào mm của chip làm tròn gần nhất gây tối đa 0,5 cm so với khe khí đã lượng tử mm. Khi chạy Wokwi đối chiếu chính khung ESP nhận và Serial, không dùng kết quả host điền thay. Trên bàn thật đối chiếu giới hạn ±2 cm của hãng trong điều kiện áp dụng và lập ngân sách cộng sai số gá, H và chuẩn. Chưa có dữ liệu để chứng nhận.

Chỉ riêng ±2 cm đã tương ứng khoảng ±3,33 điểm phần trăm hố và ±28,8 L bên dưới miệng, hoặc ±1.636,2 L phía trên. Ngay tại h = 60 cm, dải 58–62 cm tương ứng 835,2–2.500,2 L, bất đối xứng. Hiển thị 1 cm ngập là phân lớp theo giá trị danh định. Muốn xác nhận ngập sớm cần đầu báo sàn độc lập.

## Chọn xung và xác định độ mới

[Ví dụ Arduino của DFRobot](https://wiki.dfrobot.com/sen0627/docs/18085) gửi 0x55 bằng SoftwareSerial. Ở 9600 baud một bit dài khoảng 104 µs. Theo [biểu đồ giao tiếp](https://wiki.dfrobot.com/sen0627/docs/18084), RX nhận cạnh xuống với độ rộng xung khuyến nghị 10 µs đến 2 ms. Vì vậy chọn một xung GPIO17 nghỉ HIGH, LOW 100 µs. Phản hồi bốn byte mất khoảng 4,17 ms. Mạch dùng GPIO16 cho RX2. Kiểm tra xung và mức điện thực trước khi chốt thiết kế.

Mỗi lần kích mở một cửa sổ. ESP32 chỉ chấp nhận một khung hoàn chỉnh ở 900–2600 ms tính đến lúc đọc, gồm biên thăm dò 100 ms sau T2 tối đa. Bỏ khung lặp trong cùng cửa sổ và khung ngoài hạn. Quá hạn với một phần khung → INCOMPLETE, không nhận → NO_SIGNAL. STALE là hàng rào bổ sung nếu giá trị hợp lệ còn giữ quá 6 s. Hai chu kỳ có cùng d vẫn là hai phép đo. Giao thức không mang ID của lần kích nên không thể phân biệt một khung cực muộn rơi đúng cửa sổ kế tiếp. Không dùng seq MQTT thay cho số thứ tự mẫu.

Trong mô phỏng, riêng chân ENV cho phép F0000 trở về bình thường, F0001 mất khung, F0002 sai checksum, F0003 chỉ hai byte, F0004 trả sau 2,8 s. Gửi LF kết thúc, giữ mỗi trạng thái qua ít nhất ba lần kích. Đây là kích thích lỗi ở bàn thử, không đi trên RX của SEN0627. Không mở đồng thời hai client RFC2217.

Độ chính xác công bố ±2 cm và độ phân giải 1 cm khác nhau. Khoảng [h−2,h+2] giới hạn phía dưới ở 0, truyền qua hàm V đơn điệu và làm tròn ra ngoài tới lít. Tại h = 60, khoảng thể tích 835–2.501 L. Tại h = 61, độ ngập suy ra có thể 0 đến 3 cm. Đầu báo tiếp xúc cung cấp thông tin riêng. Đây là minh họa độ nhạy với sai số công bố, chưa bao gồm lắp đặt, sóng, cặn hay sai mốc. Sát vùng mù có thể mất hẳn kết quả.
