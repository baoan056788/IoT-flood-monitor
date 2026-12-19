# 07 · Kiến trúc và hợp đồng đo phiên bản 2

~~~text
1. Thiết bị   Python V(t) → ENV → chip sump → UART2 + phao → ESP32 → GPIO26
                  ↑                       Serial SUMP2 ←──────┘
2. Mạng       ESP32 ↔ Wi-Fi ↔ Aedes TCP ↔ MQTT/WebSocket
3. Dịch vụ    Authentication ⟷ Collect ⟷ Control ⟷ Keep_alive
              Node-RED → sự kiện/Telegram và SQLite ↔ Gateway Node.js
4. Ứng dụng   Web 3D ↔ Gateway ↔ Flutter
                         └── Shared DEMO riêng, tách LIVE
~~~

**Ba nguồn.** DEMO độc lập chạy Simulation ngay trong trình duyệt. Shared DEMO dùng engine chung ở Gateway, nguồn DEMO trong lịch sử, sensorStatus = MODEL. LIVE hiển thị mẫu ESP32 đã xác thực. Máy chủ có thể gửi yêu cầu thay đổi môi trường Wokwi, nhưng không cấp số đo LIVE. Nếu thiếu mẫu mới thì ứng dụng bỏ trạng thái trực tuyến cũ, không thay bằng nước DEMO. Lệnh điều khiển LIVE luôn cần firmware xét mode và khóa bảo vệ.

## Từ khe khí tới UART

[Controller](../../tools/simulation-controller/controller.py) giữ thể tích riêng, tính khe khí mm và gửi ASCII D kèm bốn chữ số rồi LF qua RFC2217 115200, Local 4000 hoặc cấu hình Cloud 4001. Ví dụ D1080 tương ứng h = 42 cm. Trong [mạch](../../diagram.json), TX của Serial Monitor nối ENV, GPIO17 chỉ kích đầu đo, TX của chip tới RX2. TX0 của ESP32 gửi một dòng SUMP2 mỗi giây gồm d, h, sensorStatus, pumpSafetyStatus, lowOK, highWet, mưa, relay, mode, strategy và số thứ tự khung. Mất tín hiệu có thể cho d = −1, h = nan trên dòng chẩn đoán, không dùng các giá trị đó làm số đo JSON.

Sau khi ghi, đợi số thứ tự khác, mẫu mới hơn, khoảng cách đã làm tròn và cả hai phao khớp. Không ghi đè khi chờ. Quá 9 s thì đồng bộ lại. Serial cũ hơn 3 s thì tạm dừng tích phân, không cộng dồn thời gian Pause. Trạng thái có heartbeat khoảng 1 s, groundTruthLiters và groundTruthCm mô tả môi trường sau bước hiện tại. sample là dữ liệu đọc. comparedGroundTruthCm dùng trạng thái trước khi tiến bước mới, errorCm = sample.height − comparedGroundTruthCm, để trống khi thiếu đối chiếu. Khởi tạo lại từ phép đo có thể mất phần lẻ, không dùng sai số ở điểm tái đồng bộ để hiệu chuẩn phần cứng.

[UI Automation](../../tools/simulation-controller/wokwi_input.py) chỉ gạt rain1 và mode1, kiểm tra đúng cửa sổ, AutomationId và trạng thái trước ghi. Kết nối COM tạo khi cần, giới hạn 850/1100 ms, xử lý COMError/OSError, bỏ đối tượng lỗi và dò lại. Khoảng đệm thăm dò 3 s chỉ áp dụng cho heartbeat. Lệnh chưa chắc đã ghi phải chờ quan sát lại, không gạt lần hai mù quáng. [Hàng đợi](../../node-red/cloud/simulation-control.mjs) SET_HEIGHT_CM yêu cầu d phản hồi. SET_WATER_LEVEL cũ còn đường tương thích ADC riêng. Giá trị quan sát của hàng đợi không tạo telemetry.

## MQTT và API

Gốc iot-flood-monitor/group03/{deviceId}/. Dùng auth/request, auth/result, collect, control, control/ack, keepalive. MQTT không retained cho mẫu và lệnh. Firmware điều khiển 100 ms độc lập vòng mạng, gửi Collect 2 s, heartbeat 10 s, thử lại MQTT và xác thực 5 s, Wi-Fi 10 s. Keep_alive xét LWT và hạn 30 s. Tuổi mẫu ứng dụng giới hạn 10 s, khác hạn UART 6 s. Operator gửi lệnh đúng chế độ, theo dõi reqId và ACK khớp. Viewer chỉ xem. ACK cho biết kết quả áp dụng lên relay hoặc cấu hình. Phiên hết hạn phải xác thực lại.

| Nhóm Collect v2 | Ý nghĩa |
|---|---|
| schemaVersion = 2, id, key, seq | Xác thực thiết bị ở dịch vụ, lọc key trước khi xuất app |
| sensorRawValue, sensorDistanceCm, sensorValid, sensorStatus | Số nguyên từ hai byte dữ liệu và khoảng cách đã xác nhận, cm. Raw có thể null |
| waterHeightCm, waterElevationCm, sumpFillPct, basementFloodDepthCm, basementHeightPct, waterVolumeLiters | Theo [hình học](05_PHYSICAL_WATER_MODEL.md), bỏ trường suy ra khi lỗi |
| lowOK, highWet, pumpSafetyStatus, floodState | Hai tiếp điểm, quyết định bảo vệ và phân loại nước độc lập |
| rain, pump, mode, autoStrategy, thresholds, uptime, rssi | Trạng thái cục bộ. pump là lệnh relay |

Firmware v2 bỏ water trên đường Collect. [Codec](../../web/src/measurement-contract.js) được nhúng vào [flows](../../node-red/tools/build-flows.mjs), kiểm tra trường, đơn vị và quan hệ số học với sai số làm tròn 0,01. Dữ liệu cấp ứng dụng có waterBasis = sumpFillPct và water = độ đầy hố hoặc null khi lỗi. V1 hoặc không gắn phiên bản chỉ có water theo thang cũ. Không gán cm cho v1. Phải nâng đồng bộ giao diện vì ứng dụng cũ có thể hiểu sai 100%. API chính gồm /api/iot/state, /command, /environment, /demo và /history/* dưới cùng tiền tố. Phiên Web dùng cookie và CSRF. Mobile dùng Basic qua HTTPS, ngoại lệ bản Local chỉ nhận loopback cố định.

## Lịch sử, KPI và thông báo

[SQLite](../../node-red/services/history.cjs) giữ nguyên telemetry v1, thêm measurements_v2 với fill nullable, metrics JSON, truy vấn hợp nhất gắn phiên bản. Khóa thiết bị, nguồn, phiên, seq loại trùng. Khoảng thống kê chứa v2 ưu tiên v2, legacySamples cho biết phần v1 tách ra. Hạn chế so sánh liên phiên bản.

- Mức trung bình là trung bình có trọng số thời gian hợp lệ. V2 tách meanHeightCm và meanWater theo % hố, maxHeightCm và maxWater là cực đại mẫu. Loại đoạn không có số đo khỏi trung bình. Không nội suy qua đổi phiên, khoảng trống >10 s hoặc đầu mút chưa quan sát.
- pumpMs và rainMs đo thời gian relay được lệnh bật và thời gian có tín hiệu mưa trên các khoảng được quan sát. pumpCount đếm cạnh OFF → ON. floodMs đo thời gian f > 0. FLOOR_ON và FLOOR_OFF chỉ đếm khi thấy chuyển trạng thái nối tiếp. Mở phiên giữa trận có thể thiếu lần bắt đầu. SUMP_FULL tách khỏi lượt ngập.
- [Sự kiện](../../node-red/services/notification-events.cjs) gồm chạm đầy, tràn, nguy hiểm, hết ngập, relay ON/OFF, dư nước, lỗi cảm biến, quá tải mô phỏng và nước tiếp tục dâng. Mốc đầy được tái kích khi xuống dưới 57 cm, nguy hiểm dưới 87 cm. Lọc seq và debounce relay, giới hạn hàng đợi và kiểm tra phiên trước gửi. Chưa có cơ chế loại mọi báo dao động ngay sát miệng hố. Telegram kiểm thử bằng đầu gửi giả lập, không dùng bot thật.

## Mở rộng tương thích schema v2

GPIO14 → floorWet là tiếp điểm độc lập. dangerLatched bật khi h hợp lệ ≥90 hoặc nhận d <25 cùng phao cao, giữ qua lỗi và chỉ nhả khi h hợp lệ <87. Cờ ở RAM, mất khi reset. Nếu khởi động với đầu chết, chỉ còn phao cao và tiếp điểm sàn để cảnh báo. Cần thiết bị độc lập nếu phải xác nhận đúng 30 cm trong mọi lỗi. floodState vẫn là SENSOR_FAULT khi mất phép đo. Tiếp điểm báo ướt, báo cao khi lỗi và cảnh báo nguy hiểm có đường sự kiện riêng. KPI độ sâu chỉ dùng mẫu hợp lệ. CONTACT_WET ghi sự kiện tại điểm đặt, tách khỏi thời gian ngập do độ sâu ước tính.

sensorSampleSeq tăng khi ghép đủ bốn byte, kể cả sai checksum. sensorSampleAtMs là thời điểm đọc theo uptime ESP32, sensorSampleAgeMs là tuổi tại lúc đóng gói. seq của Collect tăng riêng mỗi khoảng 2 s. Cần kết hợp sensorValid và trạng thái mạng. Phần mở rộng tùy chọn cho thiết bị v2 cũ. Collect lọc các trường, Gateway/Web giải mã hợp đồng chung, SQLite lưu metrics JSON. Telegram chạy mock khi nghiệm thu. Sự kiện chưa phải biên nhận gửi.
