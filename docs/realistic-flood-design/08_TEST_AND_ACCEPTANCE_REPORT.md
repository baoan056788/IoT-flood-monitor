# 08 · Nghiệm thu V3-FINAL tại Local ngày 15/12/2026

**PARTIAL_LOCAL_VALIDATION** · WOKWI_UART_VERIFIED · ANDROID_VISUAL_ACCEPTANCE_PENDING · FIELD_VALIDATION_PENDING

> **Bổ sung sau V3-FINAL.** [Giải trình và kết quả đo lại trên mạch có điện trở GPIO26](FINAL_TEACHER_FEEDBACK_RESOLUTION.md) · Dữ liệu 20 phút (lưu nội bộ). Số liệu và điều kiện chờ dưới đây là của lượt trước.

Bản thử chạy trên nhánh feat/realistic-flood-sensor-redesign từ e0e14ef. [Biên bản trước V3-FINAL](BASELINE.md) lưu riêng để truy vết. Phạm vi đã quan sát gồm Wokwi, ESP32 mô phỏng, Controller Python, MQTT Aedes, Node-RED, Gateway, Chrome, mã Dart và SQLite. Không có Android SDK, APK hoặc AVD. Chưa thử thiết bị vật lý hay gửi Telegram thật. Không chốt REALISTIC_FLOOD_REDESIGN_PASS hay FULL_SYSTEM_PASS.

## Lỗi phát hiện và cách kiểm tra sau sửa

| Hiện tượng | Thay đổi | Minh chứng |
|---|---|---|
| Có xung kích nhưng không có TX | Khởi tạo chân RX chip, đăng ký callback cạnh xuống, gắn RX/TX thật vào UART chip. Đặt ngưỡng FIFO RX của ESP32 là 1 byte. Mở lại tab Wokwi để nạp đúng sơ đồ | Vết trước (lưu nội bộ), chẩn đoán bằng GPIO18/19 (lưu nội bộ), mạch (lưu nội bộ). Các thay đổi được thử cùng nhau, chưa cô lập duy nhất một nguyên nhân |
| Lẫn tuổi telemetry và tuổi mẫu | Cửa sổ 900–2600 ms, một khung mỗi lần kích, sampleSeq và tuổi mẫu riêng trong MQTT | UART (lưu nội bộ), [test C++](../../tests/firmware/sensor.test.cpp) |
| ±2 cm không phân biệt chắc chắn lớp ngập 1 cm | Tiếp điểm sàn độc lập, giữ cảnh báo nguy hiểm khi mất số đo, khoảng thể tích trên LIVE | Gạt tiếp điểm ở 90 cm (lưu nội bộ), mất UART trong AUTO (lưu nội bộ), vượt thang (lưu nội bộ) |
| Biên 12 đến 10 cm bị tiêu hết bởi sai số và trễ | Thử phao thấp 8 cm, vẫn khóa phần mềm ≤12 cm | [Tính biên, giao điểm Q–H và giới hạn](06_PUMP_CONTROL_AND_SAFETY.md) |
| Khi mưa, bước tự động liên tiếp giữ cổng khiến hai lệnh tạnh hết hạn | Nhường lượt cho lệnh chờ ngay sau ACK, giữ timeout COM và kiểm tra lại trước ghi | Lượt cũ (lưu nội bộ) phải gạt Wokwi, thử lại (lưu nội bộ) xác nhận tạnh ngay lần đầu |
| Lượt đầu không lưu được bản ghi kích hoạt tiếp điểm hoặc giữ cảnh báo | Bổ sung nhãn CONTACT_WET và DANGER_LATCH vào danh mục SQLite. Truy vấn lại dữ liệu sau khởi động dịch vụ. Không bù giả các hàng đã mất | [Test rollback giao dịch](../../node-red/cloud/history.test.mjs), so sánh sau sửa (lưu nội bộ) |
| Nhiều draw call ở thanh rãnh, ký hiệu dòng chảy | InstancedMesh theo vật liệu, đồng bộ pixel ratio của composer, giữ camera và mô hình | Trước (lưu nội bộ), sau (lưu nội bộ), LIVE (lưu nội bộ) |

## Wokwi và luồng dữ liệu

VS Code với Wokwi 5.0.0, Community License có sẵn, PlatformIO esp32dev_qa, chip WASM biên dịch từ C. Không cần Wokwi CLI trong lượt này. Serial ESP32 (lưu nội bộ) và các lệnh đã được Controller xác nhận (lưu nội bộ) dùng mạch cuối GPIO17 → RX chip, TX chip → GPIO16, GPIO32/33 cho phao, GPIO14 cho công tắc sàn và GPIO26 relay. Serial Monitor phát SUMP2, Controller nhận qua RFC2217 cổng 4000. Chỉ dữ liệu sau Collect được đưa lên Web LIVE. Node-RED Editor (lưu nội bộ) và bộ quan sát TCP MQTT cùng chạy trên máy. Không tìm thấy MQTT Explorer nên dùng client MQTT.js đăng ký topic ứng dụng.

Ví dụ đặt h = 42 cm. Python tính 604,8 L, gửi D1080 qua ENV. Phản hồi FF 00 6C 6B có checksum (255 + 0 + 108) mod 256 = 107. ESP32 giải mã d = 108 cm, h = 42 cm, đầy 70%, sàn 0 cm. Trạng thái relay phụ thuộc chế độ. MANUAL OFF có thể cùng tồn tại với 42 cm. Khi AUTO Hysteresis đi lên thì ON. [Căn cứ chọn xung](04_MEASUREMENT_AND_CALIBRATION.md).

### Mốc kiểm tra trực quan

| Ảnh Web LIVE | d (cm) | Đầy hố | Ngập sàn | V lý tưởng (L) |
|---|---:|---:|---:|---:|
| 0 cm (lưu nội bộ) | 150 | 0% | 0 | 0 |
| 42 cm (lưu nội bộ) | 108 | 70% | 0 | 604,8 |
| 60 cm (lưu nội bộ) | 90 | 100% | 0 | 864 |
| 61 cm (lưu nội bộ) | 89 | 100% | 1 cm | 1.682,1 |
| 70 cm (lưu nội bộ) | 80 | 100% | 10 cm | 9.045 |
| 90 cm (lưu nội bộ) | 60 | 100% | 30 cm | 25.407 |
| 126 cm đặt thử (lưu nội bộ) | 24, ngoài thang | — | — | — |

Các số V trong bảng là giá trị mô hình. Màn hình LIVE dùng cận theo sai số. Tại 60 cm, Y = 0,04 m và floorWaterVisible = false. Tại 61 cm, Y = 0,05 m và floorWaterVisible = true. Đây là mốc dựng hình. Đầu báo tiếp xúc (lưu nội bộ) được gạt riêng trong mô phỏng. Không ép giá trị công tắc theo h. Cờ khô khi h lớn trong thử nghiệm chủ ý minh họa hai kênh độc lập.

## Ca nghiệm thu

| Ca | Kết quả quan sát | Phạm vi |
|---|---|---|
| A · Mưa vừa | 60 mm/h, 1,2 L/s, ×4. Từ hố khô lên 42 cm ON, khi còn mưa hạ về 24 cm OFF | Log trước sửa nhường lượt (lưu nội bộ). Không dùng lượt này làm soak sau sửa |
| B · Drain | Lệnh đổi chiến lược được ACK. Dừng tại mức chỉ thị 12 cm, phao thấp còn cho phép. Lượt từ 35 cm có mức môi trường sau dừng 10,82 cm. Lần thử sát ngưỡng (lưu nội bộ), 17 cm chưa bật, 18 cm bật. Khi hạ, mẫu nhảy 13 → 11 cm rồi OFF, mức gốc ổn định 10,26 cm ở ×4 | Lệnh và phản hồi (lưu nội bộ), đo lại (lưu nội bộ) |
| C · Quá tải | 200 mm/h, 4 L/s, vẫn tăng khi bơm 1,5 L/s. Đi từ 59 qua 60 đến 61, đặt mới 89 rồi tăng đến 90. Kích báo nguy hiểm theo số đo làm tròn. Lượt khác từ 0 đến tràn, báo RISING_WITH_RELAY | Hai đoạn riêng (lưu nội bộ), lượt liên tục (lưu nội bộ). Không suy ra hiệu quả chống ngập tuyệt đối |
| D · Manual | Web bấm ON và OFF, Dart API gửi ON và OFF. Cả bốn ACK APPLIED. ON ở 0 cm bị IGNORED với LOW_STOP | Web ON (lưu nội bộ), OFF (lưu nội bộ), log Web (lưu nội bộ), Dart (lưu nội bộ), khóa khô (lưu nội bộ). Chưa thử trên Android |
| E · Lỗi | Sai checksum, thiếu byte, phản hồi muộn, im lặng và d = 24 cm. AUTO dùng phao khi cả hai tín hiệu cho phép. Manual khóa. Không biến giá trị lỗi thành 0 cm | Chuỗi UART (lưu nội bộ), thử 2,8 s (lưu nội bộ), Manual (lưu nội bộ), AUTO (lưu nội bộ) |
| F · Mất mạng | Dừng runtime Local có kiểm soát, ESP32 báo MQTT DISCONNECTED, vẫn ON ở 42, OFF tại 24. Dùng ENV trực tiếp trong khoảng Controller tắt. Khởi động lại broker và Controller, nhận telemetry mới | Serial (lưu nội bộ), kết nối lại (lưu nội bộ), phục hồi đo (lưu nội bộ) |

Pause (lưu nội bộ) trả telemetry null và ready false. Resume (lưu nội bộ) có mẫu mới. UIA thực gạt rain1 và mode1. Thử timeout (lưu nội bộ) với cửa sổ Win32 riêng chủ động chậm nhận COMError 0x80131505 sau 0,86 s, tạo lại COM và truy vấn thành công. Không chủ động gây treo VS Code. Test Python kiểm tra giữ heartbeat, tránh ghi lặp và nhường lệnh chờ.

## WebGL và tài nguyên

Chrome 158 chạy có cửa sổ với ANGLE D3D11, NVIDIA RTX 2050, viewport 1380 × 860, DPR thiết bị 1,25. Mỗi mức chất lượng chờ 4,5 s sau tải và lấy các cửa sổ đo khoảng 2 s trong 11 s tiếp. DEMO Manual mưa 50%, LIVE đang có nước trên sàn. Các mẫu ngắn có 0 lỗi JavaScript quan sát được.

| Nguồn | Chất lượng | FPS min / trung vị / max | Draw calls | Tam giác | p95 thời gian khung trung vị |
|---|---|---:|---:|---:|---:|
| DEMO trước | Cao | 100 / 113,6 / 116,4 | 1.304 | 4.254.616 | 11,35 ms |
| DEMO sau | Cao | 127,8 / 133,3 / 149,0 | 1.042 | 4.253.512 | 10,1 ms |
| DEMO trước | Tiết kiệm | 163,0 / 164,0 / 165,0 | 311 | 600.564 | 6,7 ms |
| DEMO sau | Tiết kiệm | 163,4 / 165,0 / 165,2 | 247 | 600.732 | 6,6 ms |
| LIVE | Cao | 78,3 / 124,6 / 131,0 | 1.029 | 4.275.208 | 11,1 ms |
| LIVE | Tiết kiệm | 163,5 / 164,5 / 165,1 | 241 | 615.436 | 6,9 ms |

Gộp 56 thanh và 12 dấu hướng dòng theo vật liệu, giảm số geometry DEMO từ 267 xuống 203. Chất lượng cao vẫn dùng bóng và AO, tiết kiệm tắt shadow và render trực tiếp với DPR 1. Biến động nước, mưa và dòng xả làm số đối tượng thay đổi. UI chính cập nhật cách nhau khoảng 180 ms. Theo dõi heap, texture và geometry theo cửa sổ. Chưa có trace GC hoặc profiler riêng cho từng shader.

**Giới hạn 30 FPS**. Hai lượt dài có khoảng tụt xuống gần 1 FPS ngay cả khi visibility báo visible và máy nhận GPU rời. Trong lượt cảm biến hoạt động, khi đưa Chrome lên trước, tốc độ về khoảng 165 FPS. Chưa chứng minh nguyên nhân duy nhất hay bảo đảm 30 FPS liên tục. Cần thử lại trên màn chiếu, giữ trang trình diễn ở trước, kiểm tra chế độ năng lượng và đối chiếu trace Chrome nếu tái diễn.

## Hồi quy và dữ liệu

- Build QA (lưu nội bộ), 36 đối chiếu tĩnh cuối (lưu nội bộ), C++ sensor/pump (lưu nội bộ), 17 mốc host WASM (lưu nội bộ). Cột ESP32 trong ma trận host không đại diện bằng chứng Wokwi.
- 14 Python (lưu nội bộ), 97 Web (lưu nội bộ), 53 Node-RED và Gateway (lưu nội bộ) qua. Vite (lưu nội bộ) build thành công, còn cảnh báo kích thước chunk Three.js.
- Flutter 8/8 (lưu nội bộ) ở 320, 390 và 430 dp. Analyzer (lưu nội bộ) còn 3 thông tin deprecation. Doctor (lưu nội bộ) và build APK (lưu nội bộ) báo thiếu Android SDK. Có Flutter 3.50.3, Dart 3.14.3, JDK 21 và Gradle cache. Không tìm được sdkmanager, emulator hay AVD. ADB đi kèm phần mềm ASUS không thay được SDK. Giữ chờ và không tải theo yêu cầu. Chưa xác nhận login, Shared DEMO, LIVE, lịch sử hay giao diện trực tiếp trên Android.
- SQLite dùng measurements_v2 bên cạnh telemetry v1. Test mở lại, giữ % cũ, không suy cm, khoảng lỗi không tính vào số phút ngập, h = 60 không sinh FLOOR_ON. Các lần ghi SUMP_FULL sau tái nhận mẫu không phải KPI số lần tràn sàn. Cảnh báo tiếp điểm không thay thế độ sâu. Telegram chỉ mock, đã kiểm tra sự kiện mới, chặn lặp, ngân sách và hàng đợi. Không thay bot hay người nhận, không gửi thật.

## Hai lượt LIVE và dữ liệu nguồn

Lượt thử lỗi verified (lưu nội bộ) dài 1.208,662 s. Trong 597 Collect thuộc cửa sổ, 511 báo NO_SIGNAL vì để ENABLE ngắt lâu. 54 khung UART hợp lệ, 2 ngoài thang, 1 UNSTABLE. Trung vị FPS xấp xỉ 1. Lượt này kiểm tra giữ cảnh báo và đường truyền trong lỗi kéo dài. Không dùng để chứng minh 20 phút đo liên tục.

Lượt stable (lưu nội bộ) từ 22:24:18 đến 22:44:26 UTC+7, dài **1208.216 s**. Tên tệp chỉ phân biệt lần chạy. Kết quả có gián đoạn, chưa chốt PASS. Không cộng thời gian của hai lượt.

| Hạng mục | Dữ liệu đo |
|---|---|
| Khung ESP32 (lưu nội bộ) | 370 khung, 370 OK, 0 sai checksum. Chu kỳ trung vị 3000 ms theo ESP32. Độ trễ đọc trung vị 1000.0 ms |
| MQTT (lưu nội bộ) | 553 Collect, seq 1336–1888. 372 số thứ tự phép đo hợp lệ khác nhau trong MQTT. Relay ON ở 164 bản tin |
| Controller (lưu nội bộ) | Heartbeat được Gateway ghi nhận ở 1043/1043 lần dò, kể cả lúc Serial tạm mất. So được 365 seq với dữ liệu gốc trước bước tính tiếp, trị tuyệt đối sai số trung vị 0.26 cm, lớn nhất 0.5477 cm. Sai số này thuộc mô hình có lượng tử hóa, không thay thử ±2 cm thực |
| Gateway và Web (lưu nội bộ) | 962/1043 lần đọc online. Gateway tạm khóa khi mode giữa Collect và status chưa đồng bộ hoặc mẫu đã cũ. 547 seq chung với MQTT, 0 lần lệch trường đối chiếu |
| Dart API (lưu nội bộ) | 739/803 lần đọc online, 545 seq chung với MQTT, 0 lần lệch. Kiểm tra client Dart không xác nhận màn hình Android |
| SQLite | 553 seq chung, 0 lần lệch. 1 cạnh tràn, 2 cạnh rút, 0 sự kiện nguy hiểm theo độ sâu. Chi tiết các mã trong JSON. Telegram thật 0 tin |
| Chrome tiết kiệm | 1.0 / 144.0 / 165.2 FPS nhỏ nhất / trung vị / lớn nhất. Có 92/602 cửa sổ dưới 30 FPS. 0 lỗi JavaScript thu được |
| Tài nguyên | CPU toàn hệ thống trung vị 57.7%, RAM trống thấp nhất 16 MiB. JS heap đầu/cuối 87.21/69.1 MiB. NVIDIA (lưu nội bộ) lấy 87 mẫu từ giữa lượt, mức sử dụng GPU trung vị 39%. Chưa loại trừ rò rỉ dài hạn |

Khoảng cách lớn nhất giữa hai khung Serial theo máy là **98.118 s**. Có 17 status báo offline, 0 lần uptime giảm. Không có bộ đếm reconnect TCP của ESP32 nên không đồng nhất số status offline với số lần thiết bị kết nối lại. Tại seq UART 600 → 601, đồng hồ ESP32 chỉ tiến 3 s. Khi đưa Wokwi lên trước, dữ liệu trở lại, không cần reset. Lệnh theo dõi Drain trong script đã hết thời gian. Ca độc lập sau đó xác nhận ngưỡng và khóa mức thấp. Kiểm tra riêng broker bằng cách dừng và mở lại dịch vụ ghi nhận một lần phục hồi có chủ đích.

Script đo và cách tái lập (lưu nội bộ). CSV controller chứa cả giá trị gốc sau cập nhật và tham chiếu trước bước. Đối chiếu chỉ so các seq chung trên một phiên, mỗi seq cảm biến chọn lần so đồng bộ đầu tiên. Các bản tin mất hay không được poll không đưa vào số lần lệch. Không dùng số ngày cài đặt, mật khẩu hoặc khóa phiên trong bằng chứng.

### Logic analyzer và lần sửa cuối

Tệp VCD GPIO16/17 (lưu nội bộ) và bảng giải mã (lưu nội bộ) bao gồm cả kiểm thử cố ý gây lỗi, nhiều hơn cửa sổ 20 phút. [Chương trình đọc VCD](../../tests/firmware/decode_scope.py) lấy mẫu giữa bit 9600 8N1. Bỏ mức ban đầu tại t = 0 khi tính xung. Có 1.338 lần kích, trung vị chu kỳ 3.000 ms. Xung LOW đo được 110,425–119,313 µs, trung vị 114,375 µs gồm chi phí GPIO. Có 784 lượt TX, trong đó 2 khung sai tổng, 2 khung thiếu và 6 lần trả muộn 2.800 ms trong ca chèn lỗi. Độ trễ bình thường tới bit đầu 950 ms. Có khoảng cắt ENABLE chủ ý. Dữ liệu phao trong VCD là mức điện, 0 ứng với tín hiệu tác động. Cột relay ở thời điểm bit đầu có thể chưa phản ánh cập nhật điều khiển sau khi nhận đủ khung.

Trong lượt stable, log Serial thiếu dòng seq cảm biến 487 giữa 486 và 488. VCD có FF 00 95 94 ở trigger 3.145.998.218.213 ns và MQTT ghi d = 149 cm cho seq 487. Tính riêng số khung đọc được từ nhật ký và số seq trong MQTT vì biên cửa sổ, việc phát lại mẫu và thiếu dòng log. Khoảng 22:35:33 trùng lúc máy chỉ còn 16 MiB RAM khả dụng theo phép đo hệ thống. Chưa xác định tiến trình gây áp lực bộ nhớ. JS heap không tăng liên tục. Một lần OFFLINE và một lần ONLINE xuất hiện trong SQLite. Hai lần FLOOR_OFF có cả cạnh rút của trạng thái ngập từ trước khi mở cửa sổ.

**Khác biệt cuối sau soak**. Cả hai lượt 20 phút dùng sơ đồ trước điện trở (lưu nội bộ). Sau khi phát hiện khoảng HIGH lúc boot đã bổ sung kéo xuống GPIO26 10 kΩ. VCD sau sửa (lưu nội bộ) ghi LOW ngay tại t = 0, HIGH tại 21,099 s và LOW tại 33,099 s. Giải mã (lưu nội bộ) có 15 khung hợp lệ và MQTT (lưu nội bộ) xác nhận 42 cm ON, 24 cm OFF. Đã khởi động lại lần nữa và kiểm tra kết nối ở 0 cm. Chưa lặp 20 phút trên sơ đồ thêm điện trở. Firmware và WASM không đổi ở bước này.

Đối chiếu SHA-256 (lưu nội bộ) · Kiểm tra quay lui (lưu nội bộ) · Sơ đồ và Serial Wokwi (lưu nội bộ) · Authentication (lưu nội bộ)

## Điều kiện còn chờ

Giữ ANDROID_VISUAL_ACCEPTANCE_PENDING, TELEGRAM_DELIVERY_PENDING và FIELD_VALIDATION_PENDING. Chưa có căn cứ đóng nghiệm thu Android hoặc toàn hệ thống. Thiết bị thực cần thẩm định tại chỗ, xác định ngưỡng tiếp điểm bằng nước thực, cột áp và số lần đóng cắt, khảo sát vật cản, xác nhận điện áp và bảo vệ cơ điện bởi kỹ thuật viên. Không thử lưới điện. Không thay production, không AWS, commit, push hay merge.

[Danh mục thay đổi](CHANGES.md) · [Bảng giải trình](10_TEACHER_FEEDBACK_RESOLUTION.md) · [Hướng dẫn mở demo](09_DEMO_SCRIPT.md) · [Quay lui](11_DEPLOYMENT_AND_ROLLBACK.md)

## Kiểm tra tập trung trên mạch đã kéo xuống GPIO26

Phiên đo 23:09:50–23:29:59 UTC+7 ngày 15/12/2026 (lưu nội bộ) dài **1.208,969 s**. Đã đối chiếu hash diagram.json, firmware QA, WASM và flows với bản sau sửa relay. Giữ Wokwi hiển thị cùng Chrome LIVE, chất lượng tiết kiệm, viewport 1106 × 686, Intel UHD. Trình duyệt thử riêng tắt giảm tốc khi cửa sổ bị che, giải phóng phản hồi API sau khi đọc. Không chạy thêm Dart. Đây là điều kiện đo, không chỉnh bộ dựng hình.

| Quan sát | Kết quả |
|---|---|
| Serial (lưu nội bộ) | 401 dòng UART hợp lệ, không sai checksum, khoảng cách trung vị 3,001 s. Thiếu dòng 798 giữa 797 và 799 nên khoảng lớn nhất 5,990 s. SUMP2 có 798, d = 126 cm, MQTT seq 1179–1180 cũng có mẫu đó. Không chèn thêm dòng vào log |
| MQTT sau Collect (lưu nội bộ) | 596 seq liên tiếp 670–1265, 403 số thứ tự mẫu liên tiếp kể cả mẫu từ trước biên đầu. 242 status đều online. 596 lần kiểm công thức, 593 đối chiếu UART và 596 SQLite, không sai trên các cặp chung. So 399 khung với môi trường trước bước mới, sai lệch mô phỏng lớn nhất 0,5422 cm |
| Web và Gateway (lưu nội bộ) | 1.044 lần đọc. Controller kết nối đủ, Gateway sẵn sàng 1.042 lần. Hai lần tạm ẩn lúc 23:14:40,913 và 23:14:42,068 nằm giữa Collect 812 chuyển AUTO và status tiếp theo. [Gateway](../../node-red/cloud/gateway.mjs) đòi hỏi mode đồng nhất. 595 seq chung, không lệch. 604 cửa sổ đo từ 68,7 đến 138,3 FPS, trung vị 131,0. Không lỗi JS |
| Ổn định | RAM trống tối thiểu 4.514 MiB. Lượt trước chỉ 16 MiB, seq 600 → 601 cách nhau 98,118 s trên máy nhưng 3 s trên ESP32. Lần này khoảng dài nhất giữa bản ghi trạng thái SUMP2 của Controller là 1,341 s. Chưa cô lập được nguyên nhân lần trước hoặc chứng minh mọi máy luôn ổn định |

**Kết luận.** PASS luồng đo mô phỏng. PARTIAL nếu yêu cầu log chẩn đoán đầy đủ và API sẵn sàng ở mọi lần đọc. Chuỗi h = 0–126 trên host (lưu nội bộ) chạy WASM, bộ giải mã và điều khiển C++, đối chiếu phép tính JS cho từng cm. Mỗi điểm dựng lại bộ đọc. Kiểm tra bước nhảy và timing dùng lượt LIVE riêng.

Sau soak, chỉ sửa nhãn, làm tròn và cảnh báo Web. Cửa sổ thử biên (lưu nội bộ) riêng trên cùng phiên Wokwi gồm cả bước đặt lớn, ngắt tín hiệu và vượt thang. Lần thử biên đầu dừng vì script chờ bơm bật khi đang MANUAL OFF. Đã sửa điều kiện kiểm thử, khởi động lại lượt đo từ 0 cm, giữ nguyên điều khiển ESP32. 100 test Web (lưu nội bộ) đạt. DEMO quá tải (lưu nội bộ) chạy riêng sau sửa xu hướng. Lệnh khởi động lại Local để chuyển mưa lên 200 mm/h bị môi trường chặn. Dữ liệu LIVE quá tải 4 L/s thuộc lượt trước (lưu nội bộ), không ghép vào lượt 20 phút mới.
