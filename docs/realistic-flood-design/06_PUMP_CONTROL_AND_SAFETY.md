# 06 · Điều khiển cục bộ và giới hạn bảo vệ

**Máy tham chiếu** là Grundfos UNILIFT KP 250-M điều khiển ngoài. [Hướng dẫn KP, trang 9 và 12–13](https://api.grundfos.com/literature/Grundfosliterature-1663853.pdf#page=12) nêu đầu xả Rp 1¼, giới hạn hạt cỡ 10 mm và mức khởi động tối thiểu 30 mm, hút xuống 15 mm cho bản M theo điều kiện hướng dẫn. Kiểm tra phiên bản 50 Hz phù hợp điện lưới và mã chính xác khi khảo sát. Không lấy đường cong 60 Hz hoặc bản có phao tích hợp làm cam kết cho 250-M. Chỉ dùng tham chiếu cho nước thoát đã chắn rác, không chọn cho bùn đặc, nước thải có sợi hay môi trường nguy hiểm.

Đề xuất ống xả cỡ DN32 để bắt đầu tính toán. Với đường kính trong giả định 32 mm và 1,5 L/s, vận tốc khoảng 1,87 m/s. Cần đo cột áp tĩnh và tính H hệ = Δz + (λL/D + ΣK) v²/(2g) theo chiều dài, đường kính trong, co, van một chiều và điều kiện đầu ra. Giao điểm với đường bơm và phép đo thể tích/thời gian mới quyết định Q thực. Kiểm tra chống chảy ngược, tắc, tản nhiệt, số lần khởi động cho phép và giới hạn chạy liên tục.

## Ngưỡng mặc định

- Hysteresis dùng ON ≥42 cm (70%) và OFF ≤24 cm (40%), giữa hai mốc giữ lệnh cũ. Mỗi dải chứa 259,2 L, còn 259,2 L dự phòng trước tràn. Cả khi bơm chưa lên lưu lượng, ở 4 L/s còn 64,8 s lý tưởng để phản ứng. Cấu hình nguyên theo % hố yêu cầu OFF ≥25, ON ≤90 và cách nhau ≥10 điểm. Giới hạn phần mềm không thay kiểm tra chu kỳ.
- Auto Drain tự bật ở 18 cm, dừng khi còn 12 cm (172,8 L). Mốc dừng cao hơn cửa hút giả định 5 cm tính từ đáy một khoảng 7 cm, dành biên cho sai số, trễ và cặn. Phao thấp ngắt ở 8 cm. Mốc do nhóm thiết kế, không phải trị số bảo hành. Không chạy khô thử.
- Với 0 < Qin < Qb, chu kỳ lý tưởng T = ΔV/Qin + ΔV/(Qb − Qin). Nhanh nhất khi Qin = 0,75 L/s, Hysteresis khoảng 5,21 lần/giờ, Drain với ΔV = 86,4 L khoảng 15,63 lần/giờ. Chưa có bảo đảm số lần cho phép của đúng động cơ. Hiện chưa có khóa thời gian chạy/nghỉ tối thiểu, đặc biệt lưu ý khi chỉnh dải hẹp hoặc phao rung.

## Quyết định của [ESP32](../../include/pump-control.h) theo thứ tự ưu tiên

| Điều kiện | Kết quả và hành động |
|---|---|
| Phao thấp hở, kể cả đứt dây | OFF. LOW_STOP hoặc FLOAT_CONFLICT nếu phao cao ướt hoặc h > 11 cm |
| Đầu chính mất, quá hạn, sai checksum, nhảy lớn hoặc quá thang | Chỉ AUTO cùng lowOK và highWet mới ON theo FLOAT_BACKUP. Phao cao nhả thì dừng khi vẫn mất đầu chính. Các trường hợp còn lại OFF, SENSOR_LOCK khi lowOK. Báo lỗi, không hiển thị 0% |
| lowOK nhưng h < 5 cm, hoặc highWet khi h < 55, hoặc phao cao khô khi h > 61 | OFF, FLOAT_CONFLICT. Biên 3 cm là giả định dung sai. Kiểm tra phao và đầu chính ngay, có nguy cơ ngập khi khóa |
| h ≤ 12 cm hợp lệ | OFF, LOW_STOP kể cả Manual. Lệnh ON bị từ chối và xóa khi đã khóa |
| MANUAL sau các khóa | Dùng lệnh đã xác thực. Không cưỡng bức bật bằng phao cao trong Manual. Người trực xử lý báo cao. Rời Manual xóa lệnh |
| AUTO và highWet hợp lệ | ON, HIGH_FLOAT. Nếu không có mức cao dùng chiến lược đã chọn |
| Mất Internet, MQTT, Gateway | Vòng điều khiển tại chỗ vẫn chạy. Không có lệnh từ xa mới. Manual có thể giữ ON đến khi chạm khóa. Mất nguồn thì bơm dừng, khi khởi động lại ngõ ra LOW, đọc ngưỡng NVS và đánh giá lại |
| Lệnh ON nhưng bơm không chạy, tắc hoặc quá tải | Không có phản hồi dòng, lưu lượng hay tiếp điểm phụ. Không thể kết luận động cơ chạy. Khi relay bật và h tăng ≥5 cm so với cực tiểu trong giai đoạn kéo dài ≥12 s, báo RISING_WITH_RELAY. Trên sàn cảnh báo này có thể chậm. DEMO biết Q nên báo INFLOW_EXCEEDS_PUMP khi có căn cứ |

Khi nước tiếp tục dâng, phát cảnh báo, ngăn người xuống hầm, gọi người phụ trách xử lý nguồn nước vào, kiểm tra nguồn, rác và đường xả theo quy trình an toàn. Khảo sát bơm trực/dự phòng, báo mức cao độc lập, bảo vệ chạy khô bằng phần cứng và nguồn dự phòng. Mô hình chưa kiểm chứng kẹt tiếp điểm, đứt dây đồng thời, nhiễu do động cơ hay lưu lượng bơm thật.

## Điểm làm việc tham chiếu

Dùng [bản trích Grundfos Product Centre, đồ thị trang 4](https://www.anglianpumping.com/app/uploads/2023/03/012K7100_Unilift_KP_250_M_1.pdf#page=4) mã **012K7100 UNILIFT KP 250 M 1**, 1 × 230–240 V, 50 Hz, P1 480 W, 2,2 A, IP68, độ sâu lắp tối đa 2 m. Đọc xấp xỉ từ đường cong, sai số đọc đồ thị cần tính đến.

| Q (L/s) | 0 | 0,5 | 1 | 1,5 | 2 | 2,5 | 3 |
|---|---:|---:|---:|---:|---:|---:|---:|
| H bơm (m) | 7,5 | 7,1 | 6,4 | 5,35 | 4,1 | 2,7 | 0,8 |

Giả định Δz = 3,30 m tại mực tham chiếu, ống trong 32 mm dài 10 m, λ = 0,025, ΣK = 3,8 kể cả cục bộ và van. Tại Q = 0,0015 m³/s, v ≈ 1,865 m/s, tổn thất khoảng 2,06 m, H hệ ≈ 5,36 m. Do đó dùng 1,5 L/s cố định cho mô phỏng. Mực hạ làm tăng Δz, tổn thất thay theo lưu lượng và cặn. Không đồng thời dùng Q cực đại và cột áp khóa van. Kiểm tra lại đường xả khi nước ngoài dâng.

## Biên dự phòng và rủi ro

- Tốc độ hạ lớn nhất trong hố theo giả định là 1,5 / 14,4 ≈ 0,104 cm/s khi không có dòng vào. Ngân sách trễ một chu kỳ 3 s cộng 2,5 s phản hồi và 0,1 s điều khiển cho mức hạ 0,58 cm. Nếu dừng Drain ở chỉ thị 12 cm, mức thực xấu theo giả định còn 12 − 2 − 0,58 ≈ 9,42 cm. Ngưỡng phao cũ 10 cm có thể tác động trước. Chọn **8 cm trong mô hình**, còn 1,42 cm cho sai lệch phao và độ trễ khác. Ở 8 cm, mặt nước cao hơn cửa hút giả định 3 cm. Tốc độ ×4 chỉ dùng trình diễn, không nhân biên an toàn thật. Cần kiểm tra vị trí đế, giới hạn khởi động và ngập động cơ. Các mốc 30/15 mm trong hướng dẫn không chứng minh khả năng chạy liên tục hay chịu khô.
- Phao cao 58 cm còn 28,8 L trước miệng, tương ứng 7,2 s ở 4 L/s khi bơm chưa hút, 11,52 s nếu đã hút 1,5 L/s. Vòng đọc 100 ms tiêu thụ 0,4 L trong ca xấu, chưa tính cơ khí, dao động và thời gian lên lưu lượng. Đặt thấp hơn nếu tổng trễ và sai lệch phao vượt dự phòng. Ưu tiên gọi bơm từ 42 cm.
- Quá tải 4 L/s làm tăng 2,5 L/s dù relay ON. Hai máy cùng 1,5 L/s vẫn thiếu 1 L/s trước khi tính tổn thất chung. Chọn lại năng lực từng máy theo đường hệ, dự trữ N+1, chống chảy ngược, báo mất dòng và nguồn dự phòng đủ chịu khởi động. Thiết kế contactor, bảo vệ điện và khóa cơ độc lập cần kỹ thuật viên xác nhận. Không thử điện lưới.
