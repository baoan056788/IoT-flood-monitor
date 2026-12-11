# IOT Final Local — báo cáo kiểm thử hồi quy

**LOCAL_FULL_SYSTEM_PARTIAL · VISUAL_ACCEPTANCE_PENDING**

Ngày 11/12/2026, giờ Việt Nam (UTC+7).

## Phiên bản và baseline

- Checkpoint trước khi chuẩn bị commit là `0c9a16fb5817593d51093c65f7af258352bb9a38` trên nhánh `feat/final-team-handover`. Working tree có các thay đổi về camera, thiết bị, thước, đồng hồ, nhãn, tài sản 3D và khởi động Controller.
- Bằng chứng được giữ trong thư mục runtime Local trên máy nghiệm thu. Supervisor dùng cấu hình và SQLite trong `%LOCALAPPDATA%\IoT-Final-Local`.
- Lúc đầu Aedes và Gateway nghe loopback ở 28870 và 8092, Node-RED ở 1880, Vite ở 5173. WebSocket Local kết nối được. Local Wokwi đang thu nhỏ và VS Code hiển thị tab `platformio.ini`. Controller báo chờ Serial mới và Node-RED báo OFFLINE. Sau khi đưa đúng tab Wokwi trở lại, simulator chạy, Serial cập nhật và MQTT có mẫu mới. Một Controller Local giữ kết nối 4000. Tiến trình ở 4001 dùng cấu hình Cloud riêng.
- Port 4000 bind `::`. Rule inbound riêng đang Enabled trên mọi profile, chặn TCP 4000 ngoài loopback IPv4/IPv6. Kiểm tra dựa trên policy đang thực thi và đường Serial loopback hoạt động.
- PID Vite thuộc checkout trên. HTTP trả module đã sửa với ETag và `Cache-Control: no-cache`. Quyền Browser Use đã lưu từ chối đọc `localhost:5173`, nên cache, HMR và asset thực nạp trong tab hiện hữu chưa được quan sát trực tiếp.

## Lỗi và bản sửa

1. **Mưa làm khung hình 3D dừng.** `scene.js` có mảng `positions` cho tọa độ hạt bên ngoài hàm `update()`. Thay đổi bố trí nhãn khai báo một `const positions` khác trong cùng hàm. Frame khô bỏ qua vòng lặp hạt. Frame có mưa đọc biến cục bộ trước khi khởi tạo và ném `ReferenceError: Cannot access 'positions' before initialization`. `requestAnimationFrame` kế tiếp được đặt ở cuối frame, nên lỗi khiến vòng vẽ dừng. Chạy lại chính đoạn nguồn gây lỗi cho thấy DEMO và LIVE đều ném lỗi, còn frame khô đi qua.
2. **Thẻ LIVE có thể hiển thị mẫu cũ khi vừa OFFLINE.** Lúc khởi động lại ESP32, `app/status` báo OFFLINE trong khi bộ đếm độ mới của mẫu `collect` vẫn còn hiệu lực. Cảnh 3D đã che giá trị, còn thẻ trạng thái lấy snapshot thô. `main.js` nay dùng cùng phép lọc như cảnh 3D cho dashboard và ngừng trình bày Collect như đang cập nhật khi thiết bị chưa ONLINE.

Thay đổi của lượt này gồm `web/src/scene.js`, `web/src/main.js`, `web/tests/scene-instrumentation.test.js`, `web/tests/live-visual.test.js` và báo cáo này. Bộ hạt và bố trí nhãn có biến và phạm vi riêng. Quy luật DEMO, mật độ minh họa cố định cho LIVE, mô hình 3D và hợp đồng MQTT giữ nguyên. Test chạy với đối tượng Three.js thật trong Node và kiểm tra tọa độ, draw range, cờ visible, chuyển mưa/khô và gói dữ liệu hết hiệu lực.

## Bằng chứng

| Mã | Vị trí trong runtime hiện có |
|---|---|
| E1 | `full-regression-demo-geometry.log`, `full-regression-web.log`, `full-regression-web-build.log` |
| E2 | `full-regression-runtime.log`, `full-regression-mqtt-15min.jsonl`, `full-regression-soak-summary.log`, `full-regression-final-live.log`, `full-regression-final-gates.log`, `full-regression-final-state.log` |
| E3 | `full-regression-wokwi-rain.jpg`, `full-regression-wokwi-final.jpg`, `full-regression-mobile-live.png`, `full-regression-mobile-offline.png` |
| E4 | `full-regression-history.log`, `full-regression-kpi.log`, `full-regression-auth.log`, `full-regression-node.log` |
| E5 | `full-regression-offline.log`, `full-regression-display-recovery.log` |
| E6 | `full-regression-flutter.log`, `full-regression-firmware-build.log`, stdout C++ và Python |

Ảnh Android khi xả cho thấy LIVE 43,1%, không mưa, bơm ON, AUTO Hysteresis. Ảnh Wokwi khi gạt công tắc ghi nhận Serial RAIN, Wi-Fi/MQTT CONNECTED và Auth PASS. Ảnh chụp từ các phiên có sẵn trên máy.

## Ma trận nghiệm thu

| Test ID | Thành phần | Kịch bản | Kết quả mong đợi | Kết quả thực tế | Evidence | Trạng thái |
|---|---|---|---|---|---|---|
| ENV-01 | Local stack | Kiểm tra broker, WS, Gateway, Node-RED, SQLite, Vite, Controller, Wokwi và APK | Đúng Local, có dữ liệu thật | Các listener đúng cổng. ADB reverse 8092, APK Local 1.1.1 build 3. MQTT xác thực và phát mẫu mới | E2–E6 | PASS |
| RAIN-01 | DEMO độc lập | 0/25/50/75/100% | Hạt và mực nước thay đổi theo cường độ | Sau 2 giây mô phỏng, nước 0/4/8/12/16%; 0/400/800/1200/1600 hạt, tọa độ được cập nhật. Quan sát trên Web còn chờ | E1 | PARTIAL |
| RAIN-02 | DEMO dùng chung | Đổi cường độ qua Web session và Mobile Basic | Hai client nhận đúng giá trị | Bốn cường độ đúng ở cả hai API, nước tăng trong phiên chung. Giao diện Web/Mobile chưa thao tác lại | E2 | PARTIAL |
| RAIN-03 | LIVE Wokwi | Gạt rain1 bật và tắt | Serial, MQTT, Web snapshot và cảnh dùng cùng boolean | Bật seq 11, tắt seq 19 sau lần khởi động lại. Từ gạt đến snapshot lần lượt khoảng 0,53 và 0,61 giây. Nước 0% lúc bật và 61,68% ở mẫu tắt. Cần quan sát khung hình 3D | E2, E3 | PARTIAL |
| RAIN-04 | LIVE từ xa | Bật qua Mobile Basic, tắt qua Web session | Controller nhận lệnh, ESP32 xác nhận | APPLIED, mẫu seq 334 và 346 đổi đúng. Controller Automatic, không thấy tự đảo công tắc trong phiên | E2 | PASS |
| DEMO-01 | Shared DEMO | Pause, Resume, Reset, chạy lại Storm, tốc độ 4×, tách LIVE | Thời gian dừng/chạy đúng, trạng thái DEMO riêng | Gateway chạy đúng các ca qua API. LIVE vẫn khô và AUTO khi kết thúc DEMO | E2 | PASS |
| DEMO-02 | Shared DEMO | Hysteresis, 65/35, Auto Drain, Manual | Bơm theo chiến lược và ngưỡng | Hysteresis ON 73,4%, giữ ON 60,8%, OFF 40%; ngưỡng thử 65/35 tắt ở 35%; Manual xả, Auto Drain về 0%. Khôi phục 70/40 | E2 | PASS |
| DEMO-03 | DEMO độc lập | Điều khiển Web và trường hợp biên | UI chạy và hiển thị nhất quán | Có các test mô hình/ngưỡng/trường hợp biên. Chưa thao tác trên trình duyệt | E1 | BLOCKED |
| LIVE-01 | Hysteresis 70/40 | 0% → mưa → bật bơm → tạnh → tắt bơm | Bật từ 70%, giữ giữa hai ngưỡng, tắt tại 40% | OFF 37,05%; ON 76,14%; khô 62,66% vẫn ON; OFF 39,19% | E2, E3 | PASS |
| LIVE-02 | Auto Drain | Xả lượng nước còn lại | Bơm ON khi còn nước và OFF lúc khô | Từ 39,19% ON xuống 0% OFF | E2 | PASS |
| LIVE-03 | Manual / Control | GPIO25 MANUAL, bật qua Web, tắt qua Mobile, trả AUTO | ACK hợp lệ và đúng telemetry | APPLIED cả hai lệnh. Mẫu 22,88% đang xả rồi 20,83% đã OFF. Khi ở AUTO, Gateway từ chối PUMP_ON với 409, mẫu sau vẫn OFF. Kiểm tra nút trên Web còn chờ | E2 | PASS |
| LIVE-04 | Ngưỡng tùy chỉnh | Đặt 65/35 rồi trả 70/40 | Firmware áp dụng cả hai cặp | 66,96% ON, 34,70% OFF; telemetry cuối xác nhận 70/40 | E2 | PASS |
| BUS-01 | Aedes / Node-RED | Auth, Collect, Control, Keep_alive | Bốn flow chạy qua broker | Thấy auth/request và auth/result khi ESP32 khởi động lại, dữ liệu Collect ra app/telemetry, ACK và APPLIED, keepalive và trạng thái PASS. Editor trực quan vẫn chờ | E2, E4 | PASS |
| OFF-01 | Pause/Resume | Mất mẫu có kiểm soát tại Wokwi | Dữ liệu cũ hết hiệu lực, OFFLINE rồi ONLINE | Thiếu mẫu hiện `null` khoảng 9,3 giây sau Pause. OFFLINE sau khoảng 21,8 giây. Resume phục hồi snapshot trong khoảng 0,75 giây. Hai API trả telemetry null khi offline | E2, E3, E5 | PASS |
| OFF-02 | ESP32 restart | Khởi động lại MQTT client và xác thực | Phục hồi ở phiên thiết bị mới | Sau bản sửa, khi OFFLINE ở seq 69, giá trị trên đường truyền còn 0% nhưng trạng thái hiển thị có nước/mưa/bơm null. ONLINE trở lại ở seq 0 | E5 | PASS |
| OFF-03 | Browser recovery | Refresh LIVE, chuyển DEMO/LIVE, kiểm tra socket/timer | Giao diện phục hồi và không trùng subscription | Quyền trang Local từ chối quan sát | E5 | BLOCKED |
| WEB3D-01 | Camera, thước, đồng hồ, thiết bị, nhãn, hiệu ứng | Các preset, xoay/zoom, 10 mức nước, 3 mức chất lượng | Hiển thị đúng và không bị che bất hợp lý | Có kiểm tra hình học, đồng hồ, ngưỡng và nhãn qua suite. Chưa xác nhận ảnh WebGL, độ rõ của hạt, dòng chảy, camera hoặc chất lượng hiển thị | E1 | BLOCKED |
| UI-01 | Web UI và Mobile | Điều hướng, điều khiển, layout, lịch sử | Trải nghiệm hai giao diện nhất quán | Quan sát được ảnh Android LIVE và thiếu kết nối. Browser Use từ chối Web, desktop interaction từ chối điều khiển emulator trong lượt này. Flutter qua ba độ rộng kiểm thử | E3, E6 | PARTIAL |
| HIST-01 | SQLite, thống kê, sự kiện | So hai API và đối chiếu raw SQLite | Cùng dữ liệu khi cùng nguồn/thời gian | `quick_check=ok`. 21:50:00–21:51:45, DEMO 31 mẫu và 22 sự kiện, LIVE 52 mẫu và 8 sự kiện. Hai API cho JSON giống nhau từng nguồn. Cả 8 KPI, số mẫu và thời lượng bơm theo bucket khớp truy vấn SQLite độc lập | E4 | PASS |
| HIST-02 | KPI và biểu đồ | Đối chiếu giao diện cùng kỳ | KPI, biểu đồ và bộ lọc hiển thị đúng | Có đối chiếu nguồn dữ liệu, còn chờ nghiệm thu giao diện | E3, E4 | PARTIAL |
| TELE-01 | Telegram | Transport, cờ thông báo, chống trùng, nguồn DEMO/LIVE | Dịch vụ sẵn sàng và bảo toàn cấu hình | READY với transport đã cấu hình. Tạm tắt gửi trong kịch bản dài rồi khôi phục cả hai cờ ban đầu. Suite dịch vụ kiểm tra E01–E05 và chống trùng. Không gọi endpoint TEST. SQLite ghi một lần gửi LIVE tự nhiên lúc 21:56:09 sau thao tác đưa nước về 0% | E2, E4 | PARTIAL |
| AUTH-01 | Tài khoản | Anonymous, Viewer, Operator, logout | Viewer đọc nhưng không ghi, phiên cũ mất hiệu lực | Anonymous 401, Viewer đọc 200 và ghi 403, Operator logout 200, phiên cũ và API sau logout 401. Nút đăng xuất trên Chrome chưa quan sát | E4 | PASS |
| PERF-01 | Local MQTT | Theo dõi 15 phút có các ca DEMO và LIVE | Broker và Gateway duy trì hai kết nối quan sát, đo nhịp telemetry | 426 mẫu LIVE ở mỗi đường TCP và WS. Không có mẫu trùng liên tiếp theo seq/uptime hoặc khoảng gián đoạn từ 5 giây ngoài các ca có chủ đích | E2 | PASS |
| PERF-02 | Màn hình Web / Mobile | Soak giao diện, đổi preset và nguồn, WebGL, FPS | Đo tốc độ khung hình và bộ nhớ giao diện | Không có quyền theo dõi tab Web hoặc điều khiển emulator. Chỉ đo CPU/RAM tiến trình Local và dữ liệu qua MQTT | E2 | BLOCKED |

## Bộ test và build

| Suite | Kết quả chạy mới |
|---|---:|
| Web | 96/96 |
| Node-RED và Gateway, gồm Telegram | 46/46 |
| Python Controller | 10/10 |
| Flutter | 5/5 |
| Firmware C++ | 1/1 |
| Firmware static validation | 21 kiểm tra |

Tổng **158 test**, cộng **21 kiểm tra tĩnh**. Build Vite production và PlatformIO `esp32dev_qa` thành công. Vite cảnh báo chunk Three.js vượt 500 kB sau minify.

## Soak và trạng thái bàn giao

Theo dõi TCP và WebSocket Local từ **21:49:15 đến 22:04:15**, đủ 900,009 giây. Có **426** mẫu Collect, **426** mẫu app/telemetry ở mỗi đường TCP và WS, **189** gói app/status ở mỗi đường, **90** keepalive, **6** lệnh có ACK và **3** lượt yêu cầu/kết quả xác thực. Hai trình quan sát giữ kết nối, không tự reconnect. Ngoài các ca Pause và hai lần khởi động lại ESP32 có chủ đích, khoảng cách giữa hai mẫu WebSocket có P95 **2,105 giây**, tối đa **2,515 giây**. Khoảng trống lớn nhất khi thử Pause là **35,124 giây**.

Trong 24 lần lấy mẫu tiến trình từ 21:51:47 đến 22:03:20, working set Gateway/Aedes ở 44,1–62,4 MiB, Node-RED 41,0–48,8 MiB, Vite 31,0–46,6 MiB và Controller 15,2–26,5 MiB. Bốn tiến trình lần lượt dùng thêm 72,75 / 1,62 / 1,83 / 34,46 CPU-giây. Private memory đầu/cuối đổi lần lượt +1,0 / +0,1 / +3,2 / 0,0 MiB. Khoảng đo này không chứng minh tình trạng rò rỉ dài hạn. FPS, WebGL console, bộ nhớ tab và soak giao diện Mobile chưa được đo.

LIVE giữ **0%, không mưa, AUTO Hysteresis 70/40, bơm OFF**. Wokwi Local chạy và Serial báo Wi-Fi/MQTT CONNECTED, Authentication PASS. Node-RED và Gateway báo ONLINE, Controller Automatic. Shared DEMO đang tạm dừng ở 0% và không mưa. Telegram READY, hai cờ thông báo LIVE và DEMO đã trả về giá trị bật ban đầu. MQTT Explorer hiện có nhưng không tìm thấy profile cho broker Local 28870. Dữ liệu MQTT được đối chiếu bằng subscriber Local chỉ đọc.

## Kiểm tra trực tiếp còn chờ

Tab [Web Local](http://localhost:5173/) đã mở. Có thể tải lại trang để khởi động vòng vẽ mới sau phiên bản từng bị lỗi. [Node-RED Local](http://127.0.0.1:1880/)

1. Trong DEMO độc lập, chọn mưa 25%, 50%, 75% và 100%, chạy và xác nhận hạt/nước tăng dần. Tắt mưa rồi kiểm tra khung hình tiếp tục cập nhật. Lặp lại khi bật đồng bộ Mobile.
2. Trong LIVE, gạt rain1 trên Wokwi hoặc dùng ô Mưa của Operator trên Web. Đối chiếu Serial, thẻ trạng thái, checkbox, hạt, nước chảy và cảm biến 3D. Gạt về khô sau khi kiểm tra.
3. Mở preset Tủ điều khiển và Thước/đầu dò, kiểm tra đồng hồ, thước, bơm khi xả và bật/tắt nhãn. Lặp lại khi chuyển nguồn và chất lượng. Đối chiếu KPI, lịch sử và bốn flow trong Editor.

## Hồi quy sau khi tinh gọn giao diện

- Tổng quan giữ mô hình 3D và biểu đồ. Thanh điều hướng có bốn mục và dùng bốn cột ở kích thước nhỏ. Biểu đồ giữ hai trục, chú thích Mực nước và các đường tham chiếu. Card Telegram giữ trạng thái kết nối, trạng thái gửi và hai công tắc. API phía máy chủ giữ nguyên.
- Bộ test chạy lại đạt **159/159** gồm Web 97, Node-RED/Gateway 46, Python Controller 10, Flutter 5 và C++ firmware 1. Firmware đạt **21 kiểm tra tĩnh**. Build Web production và PlatformIO Local thành công. Test mới xác nhận card Telegram tải trạng thái và lưu được cả hai công tắc sau khi bỏ các điều khiển cũ.
- Lượt chạy Local mới xác nhận Shared DEMO, tài khoản, đăng xuất, bốn flow Node-RED và thống kê Web/Mobile cùng nguồn. LIVE nhận lệnh mưa từ hai API, bật bơm ở 70,18%, giữ ON tại 61,29%, tắt tại 39,78%, rồi Auto Drain về 0%. Manual nhận ACK bật/tắt và xả từ 79,95% xuống 48,96%. Ngưỡng 65/35 đã áp dụng và được trả về 70/40. LIVE trở lại 0%, không mưa và bơm OFF. Khôi phục cấu hình Telegram ban đầu sau kiểm thử, giữ thao tác gửi thử ngoài lượt này.
- Browser Use tiếp tục từ chối origin Web Local. **VISUAL_ACCEPTANCE_PENDING** áp dụng cho bố cục responsive, thao tác menu, console và WebGL trên trình duyệt. Kết quả mã nguồn và các bộ test không thay cho nghiệm thu trực quan.

AWS và ZIP bàn giao giữ nguyên.
