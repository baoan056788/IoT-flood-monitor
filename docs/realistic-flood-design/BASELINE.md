# Biên bản lịch sử trước lượt V3-FINAL

Các nhãn chờ, số lượng test và nhận xét về Wokwi trong tài liệu này thuộc lượt cũ. Xem [báo cáo hiện tại](08_TEST_AND_ACCEPTANCE_REPORT.md).

# 08 · Biên bản kiểm thử Local ngày 15/12/2026

**Kết luận PARTIAL_LOCAL_VALIDATION · FIELD_VALIDATION_PENDING.** Chưa đủ điều kiện nghiệm thu toàn hệ thống hay nghiệm thu mô phỏng hoàn chỉnh. Các phép thử dưới đây độc lập, không ghép thành một lượt LIVE.

## Baseline và rủi ro

Mốc so sánh nội bộ e0e14ef.

| Phân loại | Thành phần và nguy cơ | Kiểm tra |
|---|---|---|
| Giữ | Aedes, 4 dịch vụ, quyền, xác thực, retry, COM/UIA, history v1 | Sessions, role, LWT, ACK, timeout, SQLite đóng mở lại |
| Sửa | Hysteresis, Drain, Manual, API, KPI, Web 3D, Mobile, Telegram | Sai mốc, trùng tin, nhầm đầy với ngập, relay vượt khóa |
| Bổ sung | Chip UART, phao, hiệu chuẩn, mô hình lít, v2, ma trận host | Sai đơn vị, trễ, spike, mất mẫu, xung đột phao |
| Thay | Biến trở ADC, ánh xạ mặt sàn tùy ý, luật xả về sát 0 | Hình học, phép nghịch đảo, bảo toàn, dừng thấp |
| Nguy cơ hồi quy | Chuỗi Wokwi, nhận diện UIA theo ID, flow cũ, Mobile cũ, script đóng gói | Chưa cho triển khai khi thiếu E2E, APK, tải thực và đối chiếu phiên bản |

Lỗi gốc là dùng thang ADC như tỷ lệ nước chung, cảnh cũ bắt đầu ngập ở 10% và dung tích không theo đúng tiết diện. Một ngưỡng phần trăm từng đóng nhiều vai trò. Lệnh tay và Drain thiếu mốc nước dư có ý nghĩa vật lý.

## Kết quả có thể tái kiểm tra

| Nhóm | Trước | Sau và phạm vi |
|---|---|---|
| PlatformIO esp32dev_qa | Build được | Build thành công. 30 kiểm tra tĩnh so với 21 trước. Chưa chạy bin trên ESP32 |
| C++ | Luật bơm cũ qua | Hai chương trình host exit 0. Quét h 0–125, hai trạng thái trước, Manual, Drain, dải 41–43 và 23–25, phao bất đồng, mất tín hiệu, checksum, bước nhảy, quá hạn và cảnh báo nước dâng |
| Chip WASM | Chưa có | 17 điểm host (lưu nội bộ) gồm 10/25/50/70/100%, đầy, 1/10/30/40/65 cm trên sàn và vượt thang. 16 điểm hợp lệ sai số 0 cm tại mốc nguyên. h = 126 cm cho SENSOR_FAULT và FLOAT_BACKUP. Cột esp32Observed còn PENDING |
| Python | 10 | 13/13, gồm frame, ACK, stale, Pause/Resume, COM timeout, phục hồi và so sai số. Mock UIA. Tiến trình thật có heartbeat chờ Serial trong Local |
| Web | 97 | 97/97, gồm 1.596 cặp ngưỡng, 200 lượt reset/replay, cân bằng nước, độ cao, storm, Drain, MQTT WebSocket ngắt/nối. Build Vite thành công, chunk Three.js khoảng 643 kB có cảnh báo |
| Node-RED và cloud | 46 | 50/50. Pipeline Node-RED thật + Aedes + client mô phỏng thiết bị, 42/60/61/90 cm và STALE. Có kiểm tra đăng nhập, freshness, ACK, LWT, timeout, reconnect, quyền, history và Telegram |
| Flutter | 5 | 8/8 với độ rộng 320/390/430 dp, gồm hố đầy, vừa tràn, lỗi không vẽ thanh 0%. Analyzer có 3 thông báo info về import material.dart trên Flutter 3.50.3. APK (lưu nội bộ) bị chặn do thiếu Android SDK |
| Đồng bộ | — | Phiên Web và Basic (lưu nội bộ), client Dart thật (lưu nội bộ) qua HTTP loopback. Hai chiều 60 → 61 cm, relay ON/OFF, tái tạo client Dart, Viewer 403. Không phải thao tác trên màn hình Android |
| SQLite | — | DB riêng, quick_check trả ok. Tại thời điểm truy vấn 8 mẫu, 60 → 90 → 42 có 1 lần ngập, 1 phục hồi, 1 bật. Không tác động tệp lịch sử đang dùng |
| Telegram | — | Test sự kiện v2, hạn chế trùng, lỗi HTTP và hàng đợi bằng mock. Chưa gửi thật |
| Soak | — | 1.200,671 giây (lưu nội bộ), 18h10 ngày 15/12 giờ Việt Nam. 1.186/1.186 bản tin kiểm tra trên qa/volume, 51 kịch bản hoàn tất, khoảng vòng dài nhất 1.110 ms. Mỗi vòng đối chiếu V(h) và LIVE offline. Chỉ Shared DEMO, HTTP Gateway và Aedes TCP, không đo độ trễ LIVE hay số lần bật bơm. Chạy trong quá trình phát triển, chưa lặp toàn bộ trên bản phát hành |

Xem trích xuất test (lưu nội bộ) và [danh mục thay đổi](CHANGES.md). Web và Node đã thay một số kỳ vọng cũ theo nghĩa v2, không dùng riêng số lượng test để suy ra hết hồi quy.

## Ảnh chụp thật từ WebGL DEMO độc lập

Đầu đo và mức 42 cm (lưu nội bộ)

60 cm, sàn khô (lưu nội bộ)

61 cm, sàn ngập 1 cm (lưu nội bộ)

90 cm, ngập 30 cm (lưu nội bộ)

Mưa và bơm trong kịch bản quá tải (lưu nội bộ)

Trong phiên Vite độc lập không có backend thông báo ở 1881, trình duyệt báo lỗi kết nối cấu hình. Đã thử Gateway và Node-RED riêng. Đã refresh trang độc lập và chụp lại 42, 60, 61 và 90 cm sau khi dời trụ đỡ và sửa camera. Ảnh quá tải có trước lần chỉnh hình học giá đỡ. Thông số WebGL (lưu nội bộ) đo Y = 0,04 m và không hiển thị nước sàn tại h = 60 cm. Ở 61 cm, Y = 0,05 m và lớp nước sàn hiện. Trình duyệt tự động ghi nhận khoảng 0,7–2 FPS ở một số khoảng sau khi tải với chất lượng cao. Chưa xác nhận độ mượt trên máy trình diễn, cần kiểm tra GPU, thời gian tải và chế độ tiết kiệm trước khi bảo vệ.

## Chưa kiểm chứng và cách đóng từng mục

1. **WOKWI_E2E_PENDING.** Có extension VS Code 5.0.0, không có CLI/token khả dụng. Khi kiểm tra, cửa sổ thu nhỏ và công cụ báo phát hiện thao tác người dùng. Chưa có phiên Serial hay MQTT từ ESP32. Host dùng API stub gọi callback, không chạy scheduler Wokwi hoặc đo timing. Phải mở đúng worktree, kiểm tra nạp WASM, đường TX Monitor → ENV, UART2, relay, thứ tự mẫu, cắt tín hiệu rồi nối lại. Ghi đồng thời Serial và Collect đã lược bí mật tại từng dòng CSV. Thử Pause/Resume, dừng chạy lại controller, mất Wi-Fi và cấp nguồn lại. Chưa xác nhận UIA thật sau thay đổi.
2. **ANDROID_VISUAL_ACCEPTANCE_PENDING.** Không tìm thấy SDK/emulator. Cần build APK Local, thử trên emulator, đổi nguồn ở cả hai màn hình, refresh Web, đóng mở app, đổi mạng, xác nhận biểu đồ và chụp ảnh. Chưa nghiệm thu trực quan toàn bộ các bước này.
3. **TELEGRAM_DELIVERY_PENDING.** Chỉ thử thật một tin theo quy trình được phép với người nhận kiểm thử. Kiểm tra không lặp khi nối lại. Không dùng token thật trong CI.
4. **FIELD_VALIDATION_PENDING.** Cần khảo sát cao độ, kiểm tra tia và điện áp, phao, hiệu chuẩn có thước, nhãn máy, điểm Q–H, số lần đóng cắt, phản hồi bơm và thử mất điện. Không dùng nguyên mẫu cho bảo vệ người hoặc tài sản.
