# FINAL 09 — Giao diện Smart Basement Flood Monitor

Ngày kiểm tra 03/12/2026. Baseline nội bộ trên nhánh `feat/iot-final-auto-drain-rain-intensity`, HEAD `67c32ee`, đối chiếu thêm bằng SHA-256 với worktree FINAL 08 sau chỉnh thang nước. Web đang phục vụ tại [dashboard local](http://127.0.0.1:5173/).

## Trước và sau

| Khu vực | Trước | FINAL 09 |
|---|---|---|
| Tổng quan | Cảnh 3D, thông số, điều khiển và thông tin kỹ thuật cùng cạnh tranh diện tích | Cảnh Three.js chiếm khoảng 64% desktop, biểu đồ ngay bên dưới. Cột phải chứa trạng thái, điều khiển và Email. Hai cột chuyển thành một ở tablet/mobile. |
| 3D | Nhiều nhãn cảm biến, đường ống và điều khiển rời | Mặc định ưu tiên nhãn mực nước và máy bơm. Giải thích hệ thống mở lại nhãn kỹ thuật. Góc nhìn, reset, nhà và chất lượng dùng chung toolbar. Auto Camera và X-ray Pipe ở menu nâng cao. |
| Điều khiển | Thông số và nút điều khiển phân tán | Hysteresis, Auto Drain và Thủ công chung một nhóm. Mưa theo 0–100%, đồng bộ năm preset. Chạy/tạm dừng/đặt lại có một vị trí. Nước vào, bơm ra, chênh lệch và tràn dư dùng đơn vị điểm phần trăm mỗi giây mô phỏng. |
| LIVE | Kết nối và dữ liệu kỹ thuật nằm trên luồng chính | Cài đặt gom endpoint, kết nối, ngắt kết nối và chẩn đoán. Tổng quan phân biệt kết nối MQTT với trạng thái thiết bị. LIVE dùng dữ liệu nhận được và timestamp thực. |
| Dữ liệu | Nhật ký kỹ thuật nằm trong dashboard chính, hai nút cùng mở rộng danh sách | Tab Dữ liệu có bảng thời gian, sự kiện, nguồn, giá trị và trạng thái. Các hàng ghi nguồn SIMULATED hoặc LIVE. Dùng một nút mở rộng danh sách. |
| Email | Thiết lập nằm trong phần mở rộng | Một card với toggle, bộ đếm tối đa 10, thêm/sửa/xóa, lỗi cạnh input và một nút lưu. Tải lại ở menu phụ. Trong DEMO, card ghi rõ cấu hình dành cho thông báo LIVE. |

Nền sáng `#F4F7FA`, chữ `#142338`, teal `#168C78`, cảnh báo cam/đỏ theo trạng thái và nút xóa. Card trắng, viền mảnh, bo góc và icon nét từ bộ Lucide đã có. Font hệ thống hỗ trợ tiếng Việt. Ghi chú QA, địa chỉ host và số liệu render nằm trong phần kỹ thuật hoặc tài liệu vận hành. FPS, bộ nhớ và draw calls vẫn được recorder đọc qua chỉ số render.

Ảnh mẫu được dùng cho bố cục, màu sắc và thứ tự ưu tiên. Dashboard sử dụng mô hình GLB thật và các đơn vị dữ liệu của dự án. [Ảnh 3D lịch sử trước FINAL 09](evidence/storm-flood-pump-on.jpg) và [tổng quan FINAL 09](ui-polish-20261203/desktop-overview.jpg).

## Thay đổi source và bảo toàn baseline

| File | Thay đổi |
|---|---|
| `web/src/main.js` | Bố cục, điều hướng, trạng thái nguồn, camera toolbar, thẻ điều khiển, biểu đồ và bảng sự kiện. |
| `web/src/dashboard.css` | Design system, grid responsive, card, trạng thái, focus và bố cục quản lý Email. File mới. |
| `web/src/style.css` | Bỏ import font từ xa. |
| `web/src/email-settings.js` | Trình bày và xác thực form hiện có, giữ endpoint/store. |
| `web/src/scene.js` | Hiển thị callout máy bơm và điều kiện hiện nhãn kỹ thuật. |
| `web/src/water-instrumentation.js` | Thu gọn readout. Vạch và khung thước kỹ thuật hiện khi bật Giải thích hệ thống. |

SHA-256 đối chiếu 110 mục baseline. 105 mục khớp, 5 file UI thay đổi và 1 CSS mới. Chênh lệch ngoài phạm vi là 0. Firmware, diagram, GPIO, mô phỏng và mapping nước, asset GLB, adapter MQTT, flow/auth Node-RED, SMTP và lưu người nhận đều khớp baseline. `git diff --check` exit 0. Git báo thiết lập LF/CRLF hiện hữu ở README và Wokwi. Bốn file UI đã track có tổng +215/−129 dòng so với HEAD, trong đó có thay đổi từ milestone trước. Thống kê FINAL 09 dựa trên baseline theo hash. `node-red/.env` được Git ignore. [Manifest SHA-256](ui-polish-20261203/source-hashes.json).

## Kiểm tra responsive

| Viewport | Grid | Chiều rộng tài liệu | Kết quả |
|---|---|---:|---|
| 1920 × 1080 | Hai cột | 1905 px | Canvas và card Email có mặt |
| 1440 × 900 | Hai cột | 1425 px | Canvas và card Email có mặt |
| 1366 × 768 | Hai cột | 1351 px | Canvas và card Email có mặt |
| 768 × 900 | Một cột | 753 px | Canvas và card Email có mặt |
| 390 × 844 | Một cột | 375 px | Canvas và card Email có mặt |

Trên cả năm viewport, `scrollWidth` của tài liệu và body bằng chiều rộng tài liệu. Các card cột phải xếp một hàng dọc, kể cả khi chuyển sang một cột trên tablet/mobile. Bản ghi chỉ chứa kích thước và số lượng người nhận. [Số đo DOM](ui-polish-20261203/responsive.json) · [Ảnh Mobile 390 px](ui-polish-20261203/mobile-demo.jpg).

## Regression và bằng chứng browser

- Web **71/71 PASS**. Production build **PASS**, có cảnh báo kích thước chunk Three.js. Node-RED **33/33 PASS**. [Web tests](ui-polish-20261203/web-tests.txt) · [Build](ui-polish-20261203/web-build.txt) · [Node-RED tests](ui-polish-20261203/node-red-tests.txt).
- DEMO trên browser hiển thị ở cả [0%](ui-polish-20261203/desktop-demo-0.jpg) và [100%](ui-polish-20261203/desktop-demo-100.jpg). Ở [Auto Drain + mưa cực lớn](ui-polish-20261203/desktop-auto-drain-flood.jpg), bơm đang chạy tại 100%, nước vào 8,0, bơm ra 4,0 và tràn dư 4,0 điểm phần trăm/giây mô phỏng. [Số đo từ dashboard](ui-polish-20261203/browser-flow.json).
- Full Auto Hysteresis kết thúc tại 40% và tắt bơm. Guided dừng tại Rain Detection, rồi Next Step chuyển đến Water Level Rising ở 25%. Chạy tự do kiểm chứng MANUAL bật/tắt, pause/resume và Auto Drain về đúng 0,0% rồi tắt. Năm preset trả về 25/50/75/100/0% và đánh dấu lựa chọn. Biểu đồ trả cùng mực nước tại marker mới nhất. [Bản ghi các thao tác DEMO](ui-polish-20261203/browser-demo-controls.json).
- Tab Dữ liệu hiển thị đủ năm cột và bản ghi SIMULATED từ mô phỏng. Trong LIVE offline, browser hiển thị MQTT kết nối và thiết bị offline, để trống mực nước/bơm. Sau khi Wokwi chạy lại, subscriber nhận 8 mẫu mới, auth PASS. UI hiển thị 0%, bơm tắt, AUTO/HYSTERESIS và marker có timestamp thực. Chuyển DRAIN từ web nhận ACK APPLIED của ESP32. [Ảnh LIVE fresh](ui-polish-20261203/desktop-live-fresh.jpg) · [Mẫu browser](ui-polish-20261203/browser-live-fresh.json) · [ACK](ui-polish-20261203/browser-live-drain-ack.json) · [Mẫu broker](ui-polish-20261203/wokwi-restart-mqtt-readonly.json) · [Ảnh LIVE offline](ui-polish-20261203/desktop-live.jpg).
- API quản lý Email qua dashboard **HTTP 200**. Browser xác minh email sai định dạng, thêm/sửa/xóa thử trên bản nháp và hộp thoại xác nhận xóa. Tắt Email, lưu, reload thấy trạng thái đã tắt, rồi khôi phục bật. Danh sách gốc vẫn có 1 người nhận. Dùng bằng chứng API trước để đối chiếu quản lý danh sách đã lưu và kiểm tra origin. [Bản ghi thao tác](ui-polish-20261203/browser-email-management.json) · [Ảnh đã che địa chỉ](ui-polish-20261203/email-management-redacted.jpg) · [GET sau khôi phục](ui-polish-20261203/email-api-restored.json) · [API quản lý người nhận](closure-20261203/evidence/recipients/runtime-api.json).

## Render soak

**PASS** theo verifier. Có 614,07 giây render liên tục, 309 mẫu trong 616,08 giây thu thập và 24.546 lượt callback RAF quan sát. Điều kiện đo gồm DEMO, chất lượng Cân bằng, canvas 769 × 543 CSS px, DPR 1,25. Counter trong lúc đo bằng 0 đối với lỗi console, ngoại lệ, promise rejection, context loss và lỗi WebGL.

| Chỉ số | Kết quả đo |
|---|---:|
| FPS | 32,20–77,93 |
| Frame time p95 từng cửa sổ | 16,50–72,90 ms |
| Frame time p99 từng cửa sổ | 17,60–230,50 ms |
| JS heap | 54,60–161,62 MB |
| Geometry / texture | 468 / 49 cố định |
| Draw calls | 1.612 cố định |

Heap dao động và có các lần giảm. Trung vị 30 mẫu đầu khoảng 74,69 MB, 30 mẫu cuối khoảng 70,06 MB. Trong phạm vi lượt đo, chuỗi này và các bộ đếm đồ họa chưa cho thấy tăng tài nguyên kéo dài. Có đỉnh frame time ngắn. Phép đo dùng cảnh DEMO, chất lượng Cân bằng trên môi trường hiện tại, không đủ để kết luận tuyệt đối về memory leak hoặc hiệu năng mọi máy/cấu hình. [Kết quả verifier](ui-polish-20261203/render-soak-summary.json) · [309 mẫu gốc](ui-polish-20261203/render-soak-browser.json).

Console của tab automation ghi lỗi `MutationObserver.observe` khi trang QA nạp iframe và trước khi recorder bắt đầu. Log không kèm stack để quy nguồn. Tab dashboard trực tiếp báo 0 lỗi console ở lượt kiểm tra riêng. [Hướng dẫn trang QA](BROWSER_MANUAL.md).

## Phạm vi nghiệm thu và gate release

| Gate | Kết quả hiện tại |
|---|---|
| UI01–04, UI08, UI14, UI16, UI21–23 | Có bằng chứng bố cục, navigation, canvas, Auto Drain tại 100%, Email và viewport. |
| UI07, UI09–15 | Full Hysteresis, Guided/Next Step, Manual, pause/reset, preset, biểu đồ, chạy tự do và Auto Drain về 0 có bằng chứng browser. Regression bao phủ các nhánh tính toán và chiến lược. |
| UI05 | Đã chọn camera bơm, reset và thao tác X-ray/Giải thích qua toolbar. Chưa đo lại mọi góc camera và chưa xác nhận nút Toàn màn hình trong browser này. |
| UI06, UI19–20 | PASS trong phạm vi đã thử. Web nhận telemetry fresh từ Wokwi thật, nhận ACK DRAIN, hiển thị trạng thái offline khi dữ liệu mất và kết nối lại WebSocket sau khi mở lại broker. |
| UI17–18 | PASS UI draft/validation và toggle lưu/reload. Lưu danh sách và restart đã có bằng chứng runtime API trước FINAL 09. |
| UI24–25 và ≥600 giây render | PASS trong lượt render liên tục và dashboard trực tiếp. Lỗi khởi động trang QA được ghi riêng ở trên. |
| L20 — điều khiển cục bộ | PASS. Broker được xác nhận mất cả cổng TCP và WebSocket. Firmware tiếp tục chạy AUTO DRAIN, LED GPIO26 sáng khi tăng biến trở và tắt khi đưa về 0. [Broker stop](ui-polish-20261203/wokwi-l20-broker-stop.json) · [Serial baseline](ui-polish-20261203/wokwi-l20-serial.json) · [LED ON, 02:37](ui-polish-20261203/wokwi-l20-on.png) · [LED OFF, 02:57](ui-polish-20261203/wokwi-l20-off.png). |
| Reconnect của cùng phiên Wokwi sau khi dừng broker | Chưa đạt. Web tự kết nối lại broker, nhưng subscriber ghi 0 telemetry fresh ở cả hai cửa sổ 16 giây và 45 giây. Serial còn nhận dòng trong lượt L20 nhưng không nhận được chuyển trạng thái đủ để chứng minh tái auth. [Reconnect browser](ui-polish-20261203/browser-l20-web-reconnect.json) · [Probe 45 giây](ui-polish-20261203/wokwi-l20-recovery-extended.json). |
| Email thực tế của danh sách quản lý | Bản trước đã xác nhận 8 thư Gmail Inbox. Với danh sách mới, SMTP chấp nhận E02 từ Wokwi và lần xóa người nhận đã chặn gửi. Inbox của E02 mới chưa xác nhận. Kiểm thử nhiều hộp thư chờ địa chỉ thứ hai được phép. [Receipt được lọc](closure-20261203/evidence/recipients/wokwi-smtp.json). |

Sau lượt L20, đã mở lại broker QA và khởi động phiên Wokwi mới qua VS Code. Terminal hiển thị boot, nhưng probe cuối vẫn chưa thấy telemetry fresh. Dashboard vẫn chạy và DEMO hoạt động độc lập. [Probe sau khi mở phiên mới](ui-polish-20261203/wokwi-post-l20-window-reload-confirmed.json).

**Quyết định — release candidate có điều kiện.** Giao diện, regression, render soak và điều khiển GPIO26 cục bộ đã qua các lượt kiểm tra nêu trên. Hai hạng mục kỹ thuật còn lại là tự khôi phục telemetry trong cùng phiên Wokwi sau khi dừng broker và xác nhận Inbox của thư E02 từ danh sách quản lý. Kiểm thử nhiều hộp thư chờ địa chỉ thứ hai được phép. Cách chạy broker/Wokwi và demo ở [RUNBOOK](RUNBOOK.md). [Danh mục bằng chứng](ui-polish-20261203/evidence-manifest.json).
