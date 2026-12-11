# Công thức thống kê

Mọi chỉ số được tính tại Gateway từ cùng kho LIVE với bộ lọc `[from, to)`. UTC dùng cho lưu và truy vấn. Giao diện và bucket theo Asia/Ho_Chi_Minh. Bucket theo 5 phút cho phạm vi 60 phút, theo giờ đến 24 giờ, còn lại theo ngày.

- Xét cặp mẫu liên tiếp trong cùng phiên và cắt khoảng theo cửa sổ truy vấn. Chỉ tính khoảng dài tối đa 10 giây và có mẫu sau xác nhận quan sát. Không kéo dài trạng thái của mẫu cuối đến hiện tại.
- Nhân mực nước mẫu đầu khoảng với thời lượng hợp lệ, cộng rồi chia tổng thời lượng hợp lệ. Min/max lấy theo mẫu thật trong khung. KPI trung bình có thể trống dù đã có một mẫu.
- Thời lượng bơm và mưa là tổng các khoảng hợp lệ có giá trị ON/RAIN ở đầu khoảng. Số lần bơm bật đếm E02.
- Ngập bắt đầu ở E01 và kết thúc ở E05. Thời lượng ngập chỉ lấy phần giao với các đoạn telemetry có quan sát. Số lần ngập và phục hồi đếm sự kiện tương ứng. Thời lượng phục hồi trung bình ghép E01 với E05 đã xảy ra trong khoảng báo cáo, kể cả E01 trước thời điểm bắt đầu. Thời lượng này là thời gian đồng hồ giữa hai sự kiện đã ghi, gồm khoảng thiếu mẫu nếu có. Lượt chưa có E05 không đi vào trung bình.
- Số lần mất kết nối đếm OFFLINE. Thời lượng offline chỉ cộng cặp status liền nhau tối đa 12 giây mà mẫu đầu báo offline, không gán thời gian backend bị tắt là offline của thiết bị. Trả độ bao phủ telemetry và status riêng.
- Ngưỡng E01/E05 là 70/40. Thay đổi ngưỡng điều khiển Hysteresis không đổi ngưỡng cảnh báo. Không suy ra điện năng, thể tích hoặc lưu lượng vật lý.
