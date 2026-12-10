# FINAL 15 — Đồng bộ Mobile, Web 3D và Wokwi

Kiểm tra ngày 07–08/12/2026, giờ Việt Nam. Web và Gateway đã triển khai trên EC2 hiện có. APK Android 1.1.1 đã ký và cài trên Android Emulator.

## Đối chiếu chức năng

| Chức năng | Web | Mobile | Nguồn dữ liệu |
| --- | --- | --- | --- |
| Giám sát LIVE và biểu đồ | Dashboard và cảnh 3D | Trang chủ, mực nước, trạng thái, biểu đồ | ESP32 → MQTT → Node-RED/Gateway |
| Môi trường LIVE | Điều khiển mực nước, mưa, Auto/Manual | Các điều khiển tương ứng trên Trang chủ | Gateway → Controller → UI Automation Wokwi, xác nhận lại bằng Serial |
| Bơm, chiến lược, ngưỡng | Điều khiển hiện có | Điều khiển hiện có và phản hồi ACK | MQTT firmware. Bơm tay yêu cầu Operator và MANUAL thực tế |
| DEMO dùng chung | Tùy chọn Đồng bộ với Mobile | Bộ chọn LIVE/DEMO trên Trang chủ | Một phiên Gateway dùng lại Simulation Engine của Web |
| Guided và Camera | DEMO độc lập, 3D và camera hiện có | Ba tab, không có màn hình 3D | Trình duyệt Web |
| Lịch sử và thống kê | 8 KPI, 2 biểu đồ, nhật ký, CSV | 8 KPI, 2 biểu đồ và nhật ký gọn | Cùng API SQLite có bộ lọc DEMO/LIVE |
| Telegram | Cảnh báo LIVE và tùy chọn DEMO | Cùng cấu hình Node-RED | Một bộ phát phía Gateway cho mỗi phiên DEMO chung. LIVE dùng Node-RED hiện có |

## Vận hành

- Chạy `deploy/final-11/Start-IoT-LIVE.ps1` trong workspace dự án. Mở Wokwi Cloud dùng biến trở và [Web Cloud](https://3-27-162-133.sslip.io/). Controller chạy ngầm, sử dụng cấu hình riêng trên máy và kết nối HTTPS ra ngoài.
- Trong LIVE, đăng nhập Operator, dùng **Môi trường Wokwi**. Slider gửi mức cuối khi thả. Controller chờ thao tác biến trở tự động đang diễn ra xác nhận xong, điều chỉnh linh kiện, đối chiếu với Serial rồi tiếp tục tính nước. Nút bơm tay bật khi ESP32 báo MANUAL và telemetry còn mới.
- Trong DEMO, chọn **DEMO** trên Mobile và **Đồng bộ với Mobile** trên Web. Một phiên chung hoạt động tối đa 30 phút kể từ thao tác cuối. Bỏ chọn đồng bộ để dùng Guided và Replay trong DEMO độc lập trên Web. Lịch sử SQLite ghi các phiên DEMO chung. Nhật ký của DEMO độc lập nằm trong trình duyệt.
- Khi Controller offline, các nút môi trường LIVE tự khóa. Nếu Wokwi kẹt MQTT sau khi Gateway restart, dùng **Developer: Reload Window** trong VS Code rồi mở lại **Wokwi: Start Simulator**. Sau khi Serial và MQTT có dữ liệu mới, nút điều khiển tự hoạt động lại.

## Kiểm tra bản build

- Web 84/84, production build thành công. Gateway/History/Auth 10/10. Node-RED 34/34. Python 7/7. Flutter analyze sạch, Flutter 5/5 ở khổ 320, 390 và 430 dp.
- Gateway, Node-RED, nginx và lịch tự dừng EC2 hoạt động. SHA-256 của các mô-đun Gateway, lịch sử và Web entry point khớp local/AWS. Sao lưu ứng dụng và SQLite trước khi cập nhật tại `/var/backups/iot-final15.Vj6y7u3X` và `/var/backups/iot-final15.klxzCdDD`. Sao lưu nginx và Web entry point của hai lượt cập nhật cuối tại `/var/backups/iot-final15-download.pQPfvMg1` và `/var/backups/iot-final15-web.gFg7oTIL`.
- APK 50.986.882 byte, hạ xuống qua HTTPS và đối chiếu SHA-256 thành công. `05d0321497d30b1b71d4eda27560d993b651e48d64773a6aad63244825c0f3a9`. [Trang tải APK](https://3-27-162-133.sslip.io/download/)

## Bằng chứng

- [Mobile LIVE tại 25%](evidence/mobile-live-25.png), [50%](evidence/mobile-live-50.png), [75%](evidence/mobile-live-75.png), [100%](evidence/mobile-live-100.png).
- [Mobile bật bơm trong MANUAL](evidence/mobile-manual-on.png). [Mobile nhận mực nước từ thao tác Web](evidence/web-to-mobile-live.png).
- [Mobile DEMO đặt mức 80%](evidence/mobile-demo-80.png). Chrome hiển thị cùng 80,0% trên mô hình 3D, mưa 75% và Manual. Nút Tạnh trên Web dừng hiệu ứng mưa. Giá trị LIVE vẫn là 39,39% trong lúc thử DEMO.
- [Bằng chứng SQLite của DEMO](evidence/demo-history-runtime.json). Lượt thử ghi 17 mẫu DEMO, một lần ngập, một lần phục hồi và mực nước tối đa 80%. Operator và Viewer nhận cùng kết quả với cùng cửa sổ truy vấn.

## Kết quả nghiệm thu runtime

| Ca | Kết quả | Quan sát |
| --- | --- | --- |
| 01. Mực nước từ Mobile | PASS | ADC 1025, 2050, 3070, 4095. Serial/Gateway lần lượt 25,03%, 50,06%, 74,97%, 100%. Có ảnh Mobile ở cả bốn mốc. Đối chiếu trực tiếp hình 3D trong Chrome ở 25,0%, 50,1%, 75,0% và 100,0%. Các mốc 25%, 75% và 100% được đặt lại từ Web trong MANUAL để giữ mặt nước ổn định. Tại 100%, nước dừng dưới sàn tầng trên. |
| 02. Mưa | PASS | Mobile bật GPIO27, Serial báo mưa và nước dâng từ 0%. Lệnh tắt qua Gateway được xác nhận qua Serial trong chu trình Hysteresis. |
| 03. Hysteresis | PASS | Ngưỡng 70/40. Bơm ON tại mẫu 70,57%, giữ ON tại 68,91% khi nước rút và OFF tại 39,58%. [Log runtime](evidence/wokwi-live-cycle.json) |
| 04. Auto Drain | PASS | Mobile nhận ACK đổi chiến lược khi còn nước. Bơm tự chạy rồi dừng ở 0%. [Trạng thái khô](evidence/live-drain-restored.png) |
| 05. Manual | PASS | Mobile chuyển GPIO25, bật/tắt bơm có ACK ESP32 và xác nhận Serial. Mực nước giảm khi bơm chạy, không mưa. |
| 06. Đồng bộ ngược | PASS | Web đặt 50%, xác nhận Serial ADC 2050 và Mobile cập nhật 50,06%. Kiểm tra riêng hai công tắc qua UI Automation trên đúng cửa sổ Wokwi. |
| 07. DEMO chung | PASS | Web chuyển Manual, Mobile nhận cùng chế độ và đặt 80%, Web 3D hiển thị đúng. Thử mưa 75%, tắt mưa, đổi chiến lược, bơm và ngưỡng qua phiên chung. ESP32 LIVE không đổi khi tác động DEMO. |
| 08. Lịch sử và Telegram | PASS trong lượt thử | SQLite lưu LIVE và DEMO riêng. LIVE ghi cảnh báo và phục hồi. Telegram Desktop nhận tin thật về Hysteresis tắt, Auto Drain bật và cạn 0%. DEMO chung có đúng một phản hồi nhận thành công từ Telegram API trong ca thử hai client cùng mở. [Bằng chứng DEMO Telegram](evidence/demo-telegram-runtime.json) |
| 09. An toàn | PASS trong phạm vi thử | Anonymous 401, Viewer 403, Controller offline 409 và điều khiển Mobile khóa trong khi telemetry vẫn mới. Test hồi quy bao phủ ACK sai, lệnh hết hạn và reconnect. [Ảnh Controller offline](evidence/mobile-controller-offline.png) |
| 10. Giao diện | PASS trên Emulator | Ba tab [Trang chủ](evidence/mobile-handoff.png), [Lịch sử](evidence/mobile-history.png) và [Cài đặt](evidence/mobile-settings.png). Widget tests ở 320, 390 và 430 dp. |

## Phạm vi xác minh

- Chưa thử trên điện thoại vật lý hoặc qua mạng di động độc lập. Đã chạy bản APK ký release trên Android Emulator và đã xác minh tải qua HTTPS từ máy kiểm thử.
- Trạng thái Wokwi lúc bàn giao là AUTO DRAIN, 0%, không mưa, bơm tắt. Gateway nhận được telemetry mới và Controller chạy ngầm. [Trạng thái bàn giao](evidence/handoff.json)
- Token Controller nằm trong cấu hình riêng của Windows và systemd trên EC2. APK được rà soát để tìm token Controller, mẫu Bot Token và private key trước khi tải lên.
- Các thay đổi nằm trong Gateway, phần đọc/ghi lịch sử, Python Controller, Web và Flutter. Workspace chưa commit hoặc push.
