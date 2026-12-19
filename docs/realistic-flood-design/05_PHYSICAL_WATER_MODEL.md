# 05 · Độ đầy, độ sâu và cân bằng nước

[Hàm gốc Web](../../web/src/water-model.js) và [controller](../../tools/simulation-controller/controller.py) dùng cm cho h, lít cho V. Một lớp nước dày 1 cm trên 1 m² bằng 10 L.

| Trường | Định nghĩa |
|---|---|
| waterHeightCm | h tính từ đáy. Điểm 0 là đáy khô |
| waterElevationCm | z = h − 60. Ở trạng thái khô đây là mốc đáy quy ước |
| sumpFillPct | min(100, max(0, 100h/60)). 100% tại miệng và mọi mức cao hơn |
| basementFloodDepthCm | f = max(0, h − 60) |
| basementHeightPct | 100f/286, tỷ lệ chiều cao, đạt 100% khi nước tới trần |
| waterVolumeLiters | V = 14,4 min(h,60) + 818,1 f với h ≥ 0 |

Trên Web, “Đầy hố thu” dùng sumpFillPct. Trường water của API v2 là bí danh tương thích của cùng tỷ lệ. Nhãn “% chiều cao hầm” dùng basementHeightPct. Thể tích LIVE hiển thị dải lít ứng với sai số ±2 cm, còn API trả ước tính danh định. Tỷ lệ thể tích hình học bằng 100 × V(h) / V(346) với 0 ≤ h ≤ 346, chỉ dùng để giải trình. Mẫu số là V(346) = 234.840,6 L. Hình học này bỏ qua cột, bơm, xe và bùn. Ngập nguy hiểm giả định ở f = 30 cm chỉ chiếm 10,49% chiều cao hầm.

| h cm | z cm | Đầy hố % | f cm | V lít | floodState |
|---:|---:|---:|---:|---:|---|
| 0 | −60 | 0 | 0 | 0 | DRY |
| 12 | −48 | 20 | 0 | 172,8 | WATER_IN_SUMP |
| 24 | −36 | 40 | 0 | 345,6 | WATER_IN_SUMP |
| 30 | −30 | 50 | 0 | 432 | WATER_IN_SUMP |
| 42 | −18 | 70 | 0 | 604,8 | WATER_IN_SUMP |
| 60 | 0 | 100 | 0 | 864 | SUMP_FULL |
| 61 | 1 | 100 | 1 | 1.682,1 | FLOOR_FLOODED |
| 70 | 10 | 100 | 10 | 9.045 | FLOOR_FLOODED |
| 90 | 30 | 100 | 30 | 25.407 | DANGEROUS_FLOOD |

## Tính theo thời gian

Với V ≤ 864 thì h = V/14,4. Phía trên, h = 60 + (V − 864)/818,1. Hai phía bằng nhau tại 864 L. Cùng lưu lượng ròng, tốc độ dâng trong hố lớn gấp 818,1/14,4 ≈ 56,81 lần trên sàn.

[DEMO](../../web/src/simulation.js) tính V tiếp = V + (Q vào − Q ra − Q vượt dung tích) × Δt. Mỗi bước 0,05 s mô phỏng. Giới hạn lượng hút trong bước cuối để dừng ở mức tắt, không hút âm. Khi chạm trần, phần vượt dung tích tách vào overflowTotal. Đặt mực nước bằng tay hoặc reset tạo điều kiện đầu mới. Thời gian trình diễn mặc định ×20, kịch bản storm ×60. Ví dụ 10 s thực ở ×20 bằng 200 s mô phỏng. Đổi tốc độ không thay đổi công suất.

**Nước vào.** Áp dụng dạng đơn vị của [phương pháp hợp lý](https://www.fhwa.dot.gov/engineering/hydraulics/pubs/10009/10009.pdf#page=55) với mưa đều, truyền dòng tức thời và không có trữ nước trên sân. Q = i × 80 × 0,9 / 3600 L/s vì 1 mm trên 1 m² là 1 L. Chọn C = 0,9 cho bề mặt lát theo [khoảng tham khảo cho bê tông](https://www.mchenrycountyil.gov/home/showpublisheddocument/8770/635761054909770000#page=72). Web quy 100% thanh mưa thành 200 mm/h, tức 4 L/s. Python Local mặc định 60 mm/h khi mưa, tức 1,2 L/s. Biến IOT_SIM_RAIN_MM_H=200 trước khởi động Local tạo tải 4 L/s. Cấu hình ngoài Local dùng 100 mm/h (2 L/s). Controller dùng tốc độ ×4, giới hạn khoảng giữa hai mẫu 6 s trước nhân tốc độ. Công tắc chỉ báo ướt. Các cường độ dùng để thử tải, chưa có đường IDF hay chu kỳ lặp theo địa điểm.

**Nước ra.** Giả định bơm cho 1,5 L/s, tương đương 5,4 m³/h ở tổng cột áp dự kiến 5–6 m. Đã đối chiếu [đường Q–H đúng mã](06_PUMP_CONTROL_AND_SAFETY.md), còn chờ đo tại hiện trường. Mưa 60 mm/h cho 1,2 L/s nên giảm 0,3 L/s khi bơm. Cân bằng ở 75 mm/h. Mưa 200 mm/h làm tăng 2,5 L/s dù đã bật. Từ 42 đến 60 cm còn khoảng 104 s ở tải này khi bơm hoạt động đúng giả định. Thêm 1 cm trên sàn mất 327,24 s.

Python dùng relay ở mẫu trước và chờ xác nhận UART. Trễ đọc, lượng tử hóa, lấy mẫu rời rạc có thể làm mức dừng thực vượt qua mốc đặt. Khi mất đồng bộ, controller tái khởi tạo từ mẫu đo, không bảo đảm bảo toàn lượng dưới một bước đo qua lần khởi động lại. Kiểm tra cân bằng liên tục áp dụng cho từng đoạn mô phỏng không bị đặt lại.

Tại h = 60, cả giới hạn trái và phải của V đều bằng 864 L. Đạo hàm thay từ 14,4 sang 818,1 L/cm vì mặt nước mở rộng từ 1,44 lên toàn bộ 81,81 m², đã bao gồm hình chiếu miệng hố. Không cộng miệng hố lần hai. Ở 90 cm, đầy hố 100%, chiều cao ngập 10,49%, tỷ lệ thể tích chỉ khoảng 10,82%. Sàn cần phẳng, hố thông thủy. Đối với sàn dốc và vật chiếm chỗ phải đo diện tích hữu dụng theo cao độ và tích phân lại.
