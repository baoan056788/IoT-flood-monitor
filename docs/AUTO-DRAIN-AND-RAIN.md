# AUTO DRAIN và mưa thay đổi

## Hai trục điều khiển

GPIO25 quyết định AUTO khi HIGH và MANUAL khi LOW. Firmware khởi động với HYSTERESIS. Trong AUTO, Web LIVE có thể gửi yêu cầu SET_STRATEGY để chọn HYSTERESIS hoặc DRAIN. Đổi chiến lược trong MANUAL bị từ chối, chiến lược đã xác nhận tiếp tục dùng khi quay về AUTO. Bật/tắt thủ công chỉ áp dụng khi GPIO25 đang MANUAL. Firmware kiểm tra lại GPIO ngay tại control task, sau khi Node-RED kiểm tra trạng thái gần nhất.

| Chế độ hiệu dụng | Hành vi |
|---|---|
| AUTO HYSTERESIS | Bật ở ≥70%, tắt ở ≤40%, giữ trạng thái trước giữa hai ngưỡng |
| AUTO DRAIN | ADC thô lớn hơn 0 bật bơm. ADC bằng 0 tắt, độc lập tín hiệu mưa |
| MANUAL | GPIO26 nhận trạng thái từ lệnh ON/OFF hợp lệ gần nhất |

Giữ phân vùng SAFE ≤40%, WARNING >40% và <70%, FLOOD ≥70%. Có nước dưới 40% có thể làm bơm chạy ngay trong AUTO DRAIN. Sơ đồ Wokwi giữ GPIO34 ADC, GPIO27 mưa active-low, GPIO25 mode active-low và GPIO26 LED qua 220 Ω. Công tắc mưa chỉ cung cấp Boolean. LED mô phỏng ngõ ra bơm. Biến trở cần chỉnh bằng tay khi muốn mô phỏng nước rút. Đầu hút thực tế, nhiễu ADC, hiệu chuẩn và bảo vệ chạy khô cần thiết kế riêng trước khi nối bơm vật lý.

## MQTT

Giữ tiền tố, thiết bị, auth bằng phiên, heartbeat, QoS và cấu trúc topic baseline. Firmware chạy control task 100 ms và network task độc lập. Command được đưa vào mailbox sau khi kiểm tra key. Control task quyết định từ GPIO mới đọc, cập nhật GPIO26 rồi công bố kết quả cho network task gửi ACK. Một lệnh đang xử lý chặn lệnh khác. ACK trùng gần nhất được phản hồi mà không lặp việc đổi trạng thái. Node-RED so ACK với cmdId và trường autoStrategy đã yêu cầu. Web hiển thị riêng APPLIED và strategy từ collect hợp lệ mới nhất.

| Suffix | Publisher → subscriber | Trường liên quan | QoS phát | Retain |
|---|---|---|---:|---|
| auth/request, auth/result | ESP32 ↔ Node-RED | id, fw, dữ liệu auth đã lược trong log | 0/1 | false |
| collect | ESP32 → Node-RED | mode AUTO/MANUAL, autoStrategy HYSTERESIS/DRAIN (tùy chọn với payload cũ), water, rain, pump, key | 0 | false |
| app/telemetry | Node-RED → Web | strategy nếu firmware gửi, số đo đã xác thực và receivedAt | 0 | false |
| app/control/request | Web → Node-RED | reqId, cmd SET_STRATEGY, autoStrategy. PUMP_ON/OFF dùng payload cũ | 1 | false |
| control | Node-RED → ESP32 | cmdId, cmd, key, autoStrategy khi đổi | 1 | false |
| control/ack | ESP32 → Node-RED | cmdId, applied, pump, autoStrategy, reason tùy chọn | 0 | false |
| app/control/result | Node-RED → Web | reqId, status SENT/APPLIED/IGNORED/REJECTED/TIMEOUT, autoStrategy khi ACK đổi strategy thành công | 1 | false |
| keepalive, app/status | ESP32 → Node-RED → Web | heartbeat 10 s, LWT OFFLINE, Node-RED timeout 30 s | 0 thường, Will 1 | false |

Node-RED tiếp tục có bốn nhóm Authentication, Collect, Control, Keep_alive. Hệ thống từ chối strategy lạ, mode không phù hợp, thiết bị offline hoặc chưa auth, và chỉ phát APPLIED khi ACK đúng. Firmware cũ có telemetry thiếu strategy vẫn được xem và điều khiển MANUAL theo contract cũ. Web không gửi strategy đến firmware cũ. RAM context và thông báo cục bộ không cung cấp lịch sử bền vững.

## DEMO và LIVE

DEMO dùng tick 50 ms với Q_in = 8 × cường độ mưa / 100 và Q_out yêu cầu bằng 4 khi bơm ON. Cả hai lưu lượng là điểm phần trăm mực nước mỗi giây mô phỏng. Q_out thực tế bị giới hạn theo nước có thể rút trong tick. W_next = clamp(W + (Q_in − Q_out) × 0,05, 0, 100). Trong AUTO DRAIN mô hình lý tưởng hết ở 0%. Trong HYSTERESIS tích phân dừng đúng ở 40%. MANUAL giữ phần còn dưới cao độ đầu hút theo mô hình đã bàn giao. Nước có thể tiếp tục dâng khi bơm bật ở 75%/100% mưa, giảm khi tạnh mưa. Ở mưa nhẹ sát 0%, tick có thể luân phiên ướt và khô, phù hợp quy tắc lý tưởng ADC. Thông báo bơm và khô/ướt chờ ổn định 600 ms để tránh lặp, còn state bơm và mực nước phản ánh trực tiếp mô hình.

| Mưa | Q_in | Xu hướng khi bơm đủ nước, dưới giới hạn 100% |
|---:|---:|---|
| 0% | 0 | −4 điểm %/s |
| 25% | 2 | −2 điểm %/s |
| 50% | 4 | Cân bằng |
| 75% | 6 | +2 điểm %/s |
| 100% | 8 | +4 điểm %/s |

Thanh kéo và preset làm thay đổi lưu lượng ngay trong DEMO. 1×/2×/4× chỉ tăng số tick theo đồng hồ, không đổi tham số nước. Thao tác mưa hoặc mode khi chạy kịch bản chuyển sang tự do và giữ mực nước. Pause và ẩn tab không áp dụng bước thời gian của khoảng dừng dài. Guided/Full Auto đều có Hysteresis, Auto Drain cơ bản và mưa cực lớn. Mưa cực lớn dừng nguồn mưa khi kịch bản đạt 75% và bơm đến 0%. Mật độ hạt và dòng nước vào tăng theo mưa; hiệu ứng xả cần lưu lượng thực sự dương.

LIVE dùng rain Boolean để bật cảnh mưa minh họa và không có slider/lưu lượng giả. Web không tích phân hoặc ước lượng mức nước LIVE. Khi telemetry còn mới, bơm ON và mức nước lớn hơn 0, đường ống hiển thị hiệu ứng minh họa; pumpOutflow vẫn null vì không có cảm biến lưu lượng. Hiệu ứng tắt khi bơm OFF, nước bằng 0 hoặc dữ liệu stale/disconnected. Simulation DEMO không gửi MQTT. Thông báo ngập, bơm, an toàn, strategy và online/offline xuất hiện tại dashboard đang mở theo chuyển trạng thái, không dùng Telegram hay đẩy tin ra ngoài.

Nguồn chính: include/pump-control.h, src/main.cpp, node-red/functions/control-request.js, node-red/functions/control-ack.js, node-red/functions/collect.js, web/src/live.js, web/src/simulation.js, web/src/water-model.js, web/src/notifications.js.
