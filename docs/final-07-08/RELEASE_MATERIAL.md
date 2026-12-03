# Nguyên liệu Word/PowerPoint — trạng thái thực tế

Đây là nguyên liệu báo cáo và thuyết trình cho release candidate. Xem [trạng thái từng gate](RELEASE_CANDIDATE.md) và [bộ sơ đồ](CLOSURE_DIAGRAMS.md).

## Bố cục báo cáo Word

1. Mục tiêu: phát hiện ngập, điều khiển bơm, dashboard 3D và thông báo từ xa.
2. Phần cứng: ESP32, biến trở GPIO34 đại diện water ADC, rain switch GPIO27 active-low, mode GPIO25 active-low, LED/output GPIO26. Rain hiện là Boolean, không phải cảm biến cường độ mưa định lượng.
3. Kiến trúc gồm Wokwi ESP32, broker QA, Node-RED bốn tầng, Web LIVE và Gmail SMTP. DEMO chạy độc lập.
4. Thuật toán: HYSTERESIS 70/40, DRAIN ADC>0/0, MANUAL GPIO25; điều khiển cục bộ ở control task. Mô hình DEMO Q_in/Q_out chuẩn hóa và lý do nước vẫn tăng khi bơm chạy.
5. MQTT contract: namespace mới, auth/key nội bộ, collect sạch cho app, ACK, keepalive/stale; liên kết ARCHITECTURE.md và AUTO-DRAIN-AND-RAIN.md.
6. Kiểm thử: tách build/native/unit, pipeline emulator lịch sử, E2E Wokwi thật và browser; bảng REAL_E2E_MATRIX.md.
7. Trình bày Gmail SMTP và E01–E05, 8 thư đã nhận ở lượt một địa chỉ, cơ chế chống lặp, Web quản lý tối đa 10 người nhận và JSON local bền vững. Ghi riêng nghiệm thu nhiều hộp thư còn thiếu.
8. Hiệu năng/ổn định: dùng đúng phạm vi đo; 611 giây MQTT không thay render soak; không khẳng định tuyệt đối không leak.
9. Giới hạn: ADC/volume chưa hiệu chuẩn, không cảm biến lưu lượng, không mô hình chất lưu vật lý, chưa benchmark RTX 2050, audit dependency còn findings.
10. Kết luận: trạng thái từng gate, phần còn thiếu và mức sẵn sàng release thực tế.

## Outline 10 slide

| Slide | Nội dung | Bằng chứng |
|---|---|---|
| 1 | Tên đề tài, nhóm, mục tiêu | Không ghi FULL PASS khi gate chưa hoàn tất |
| 2 | Circuit và GPIO | Ảnh circuit thật trong real-e2e-20261203 |
| 3 | Kiến trúc 4 tầng và DEMO/LIVE | ARCHITECTURE.md |
| 4 | HYSTERESIS 70/40 | JSON 74,97 ON / 60,02 ON / 39,98 OFF |
| 5 | AUTO DRAIN | Ảnh ADC nhỏ LED ON và nước 0 LED OFF |
| 6 | MANUAL và ACK | manual-on/off JSON + ảnh LED |
| 7 | Mưa và cân bằng nước DEMO | Demo trực tiếp, chỉ dùng ảnh nguồn tương ứng |
| 8 | Gmail LIVE và danh sách người nhận | Bằng chứng Inbox đã ẩn địa chỉ, bảng kết quả API và sơ đồ Email |
| 9 | Kết quả và stability | Ma trận gate, không gộp MQTT soak với render |
| 10 | Known limitations và hướng phát triển | Dependency review, hiệu chuẩn, outbox/độ tin cậy |

## Kịch bản trình diễn nhóm

Người 1 giới thiệu circuit và gạt water/rain/mode trong Wokwi. Người 2 quan sát Serial, MQTT và Node-RED. Người 3 trình diễn Web LIVE, ACK và danh sách Email. Chỉ chạy một ESP32 trên mỗi device ID. Giới thiệu DEMO, sau đó trình diễn HYSTERESIS, DRAIN và MANUAL theo thứ tự. Xác minh mẫu mới trước khi giải thích LED. Khi mất mạng, chỉ ra freshness và OFFLINE.
