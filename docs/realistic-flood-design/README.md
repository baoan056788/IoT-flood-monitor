# Thiết kế chống ngập tầng hầm · Bản phát triển

**Kết quả ngày 15/12/2026** · PARTIAL_LOCAL_VALIDATION · FIELD_VALIDATION_PENDING

Mốc cần nhớ là **60 cm từ đáy tương ứng đầy hố, 61 cm tương ứng ngập sàn 1 cm**. Cả hai đều có độ đầy hố bằng 100%. Nguyên mẫu đã thay mô hình ADC bằng đo khoảng cách và hai công tắc mức. Wokwi đã phát UART thực trong mô phỏng, ESP32 và Gateway đã nhận LIVE. Giao diện Android, Telegram thật và thiết bị vật lý còn chờ.

**[Giải trình 3–5 phút và bằng chứng mới trên mạch có điện trở GPIO26](FINAL_TEACHER_FEEDBACK_RESOLUTION.md)**

[Chạy thử](09_DEMO_SCRIPT.md) · [Xem bằng chứng](08_TEST_AND_ACCEPTANCE_REPORT.md) · [Giải trình 20 câu và 12 slide](10_TEACHER_FEEDBACK_RESOLUTION.md) · [Tệp thay đổi](CHANGES.md)

Web LIVE tại 61 cm (lưu nội bộ)

| Câu hỏi | Tài liệu |
|---|---|
| Công trình nào, nước đi đâu? | [01 · Mặt bằng và mặt cắt](01_REAL_WORLD_PROBLEM.md) |
| Vì sao chọn SEN0627? | [02 · So sánh năm công nghệ](02_SENSOR_SELECTION.md) |
| Cần mua gì, đấu vào đâu? | [03 · BOM, vị trí lắp và GPIO](03_INSTALLATION_AND_WIRING.md) |
| Đọc UART và xác định sai số ra sao? | [04 · Đo và hiệu chuẩn](04_MEASUREMENT_AND_CALIBRATION.md) |
| Tính phần trăm, ngập và thể tích thế nào? | [05 · Mô hình nước](05_PHYSICAL_WATER_MODEL.md) |
| Khi nào bơm bật, tắt, bị khóa? | [06 · Điều khiển và bảo vệ](06_PUMP_CONTROL_AND_SAFETY.md) |
| Dữ liệu đi qua hệ thống thế nào? | [07 · MQTT, dịch vụ và phiên bản dữ liệu](07_SYSTEM_ARCHITECTURE.md) |
| Đã chạy gì, còn thiếu gì? | [08 · Audit và kiểm thử](08_TEST_AND_ACCEPTANCE_REPORT.md) |
| Khởi động và trình diễn ra sao? | [09 · Kịch bản demo](09_DEMO_SCRIPT.md) |
| Giải đáp nhận xét của giảng viên ra sao? | [10 · Đối chiếu, vấn đáp và slide](10_TEACHER_FEEDBACK_RESOLUTION.md) |
| Khi nào được cập nhật AWS? | [11 · Tương thích, sao lưu và quay lui](11_DEPLOYMENT_AND_ROLLBACK.md) |
| Căn cứ từ đâu? | [Nguồn kỹ thuật](REFERENCES.md) |
