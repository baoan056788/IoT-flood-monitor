# FINAL 11C — Ổn định Web Cloud LIVE

**Kết luận tại thời điểm bàn giao: PARTIAL.** Kết nối LIVE qua tunnel đã có thể tự khôi phục. Kiểm thử mực nước, lệnh Manual và độ trễ giao diện đã có bằng chứng mới. Wokwi không giữ cặp ngưỡng tùy chỉnh qua Restart Simulator hoặc Stop/Start trong cấu hình đã thử. Bằng chứng Chrome DevTools Network/Console chưa bao phủ liên tục 15 phút.

## MQTT reconnect

Trên cấu hình cũ, ngắt tiến trình OpenSSH đang giữ cổng 28872 trong khoảng 34 giây. EC2 nhận LWT OFFLINE và tiếp tục phát trạng thái qua Node-RED. Serial ngừng in trạng thái mạng quanh lần ngắt, nhưng LED ở GPIO26 vẫn bật khi đưa biến trở lên khoảng 75% và tắt khi trả về 0%. Sau khi SSH đã lắng nghe, phiên Wokwi cũ vẫn không mở luồng MQTT mới. Nginx, Gateway, Node-RED và broker tiếp tục chạy.

Gián đoạn nằm trên đoạn Wokwi Gateway đến đầu nối TCP laptop khi listener của SSH biến mất cùng socket cũ. Phép thử A/B với cùng firmware và broker cho thấy giữ đầu nối laptop ổn định, kết thúc socket cũ và đợi đường SSH cho socket mới khôi phục được chu kỳ kết nối. Chưa có trace bên trong Wokwi/lwIP để kết luận lời gọi cụ thể đã chặn `networkTask`. Firmware đã có retry Wi-Fi/MQTT và cấp lại session key khi kết nối lại. Các thử nghiệm không cần sửa thuật toán, firmware đang chạy, bộ định thời Collect/Keep_alive hay MQTT contract. [Tài liệu chính thức về kết nối Wokwi với localhost](https://docs.wokwi.com/guides/esp32-wifi#connecting-to-your-local-machine)

Đường mới: Wokwi → `host.wokwi.internal:28872` → relay loopback → SSH loopback `28873` → Aedes EC2 `127.0.0.1:28870`. Relay không phân tích MQTT, không tự tạo bản tin và không phát lại dữ liệu của socket cũ. Supervisor chạy riêng trên laptop, chỉ mở loopback, dùng key và known_hosts hiện có, tự mở lại SSH hoặc relay nếu tiến trình thoát.

| Phép thử sau khi dùng relay cuối | Tunnel gián đoạn | Từ listener trở lại đến quan sát đủ Auth PASS, Collect, Keep_alive và ONLINE | Kết quả |
| --- | ---: | ---: | --- |
| Dài hơn timeout heartbeat | 36,042 giây | Khoảng 2,05 giây | PASS |
| Ngắn | 5,030 giây | Khoảng 2,05 giây | PASS |
| Ngắt lặp | 5,029 giây | Khoảng 2,04 giây | PASS |

Các lần thử ở trên giữ cùng phiên Wokwi. Cửa sổ Operator đã hiển thị Offline và khóa điều khiển khi đứt kết nối, sau đó báo “Thiết bị đã kết nối lại”. Thời gian dùng bước kiểm tra 2 giây, không phải số đo thời điểm thiết bị thực sự online tới từng mili giây. Có một lượt relay thử sớm khi mô phỏng chưa kết nối, giữ lại trong log và không tính vào ba lượt nghiệm thu. Trong lượt supervisor riêng, SSH tự đổi PID và lắng nghe lại sau 2,293 giây. Thiết bị xác thực lại và giữ cặp 65/35, không reset.

## NVS

Firmware mở namespace `pump-control` ở chế độ đọc/ghi và dùng key `thresholds`, kiểu `uint16_t`. Byte cao là ngưỡng bật, byte thấp là ngưỡng tắt. 65/35 được đóng gói thành `0x4123`. Firmware chỉ áp dụng cặp mới khi `putUShort` trả đủ 2 byte. Phiên bản Preferences đang build gọi `nvs_set_u16`, sau đó `nvs_commit` mới trả 2; lỗi trả 0. Khi boot, `getUShort` mặc định trả 0 nếu không có dữ liệu, và firmware chỉ nhận cặp hợp lệ, nếu không giữ 70/40. [Tài liệu Preferences của Espressif](https://docs.espressif.com/projects/arduino-esp32/en/latest/libraries/preferences.html)

| Tình huống | Quan sát |
| --- | --- |
| Mất MQTT khi ngắt SSH | Cloud xác thực lại, giữ 65/35 trong telemetry. |
| Software reset trong cùng mô phỏng | Bản QA tách biệt nhận Serial trigger và gọi `ESP.restart()`. Serial có `SW_CPU_RESET`, sau đó có thêm một lần watchdog boot. Lần boot sau đọc `0x4123`, ESP32 xác thực lại, seq về 0 và telemetry vẫn là 65/35. |
| Restart Simulator | Sau ACK 65/35, phiên mới báo 70/40 ngay từ seq 0. |
| Stop rồi Start Simulator | Ghi lại 65/35, nhận ACK, sau đó dừng và mở lại. Phiên mới báo 70/40 ngay từ seq 0. |

Bản QA chỉ thêm lệnh reset Serial và log NVS, giữ nguyên nhánh điều khiển, chạy broker loopback riêng 28874 và Serial 4002. Firmware Cloud và cấu hình Wokwi Cloud chính không bị thay. Lượt đối chứng ghi 0x4123, báo ghi 2 byte, đọc lại 0x4123 trước và sau software reset. Kết quả xác nhận lưu qua reset phần mềm trong cấu hình Wokwi thử nghiệm, còn chuyển sang phiên mô phỏng mới đã mất cặp ngưỡng. Không suy rộng kết quả Stop/Start sang phần cứng thật.

## Ma trận 12 kịch bản

| # | Kịch bản | Trạng thái | Bằng chứng |
| --- | --- | --- | --- |
| 01 | Khởi động Cloud | PASS | Giữ kết quả 11B. Log 11C xác nhận Wi-Fi, Auth PASS và mẫu mới. |
| 02 | Mực nước | PASS | Serial/Collect khớp năm mức. Card, biểu đồ và 3D đã được chụp ở từng mức. |
| 03 | Mưa | PASS | Giữ kết quả GPIO27 ở 11B. |
| 04 | Hysteresis mặc định | PASS | Giữ chu trình 11B. LED 11C phản ứng khi tunnel đứt. |
| 05 | Hysteresis tùy chỉnh và NVS | PARTIAL | Cloud ACK 65/35, qua mất tunnel; QA giữ ngưỡng qua software reset. Restart và Stop/Start Simulator trở về mặc định. |
| 06 | Auto Drain | PASS | Giữ ACK và chu trình ADC 0 → 4 → 1025 → 0 ở 11B. |
| 07 | Manual | PASS | Web Operator nhận ACK ON/OFF, LED sáng/tắt đúng. Firmware QA khi đang AUTO trả `applied:false` và `AUTO_MODE`, bơm giữ OFF. Không gửi lệnh sai chế độ qua broker production. |
| 08 | Telegram | PASS | Giữ bằng chứng nhận E01–E05 ở 11B. Cloud LIVE ở READY, DEMO tắt, không chạy lại chu trình gửi. |
| 09 | Mất và phục hồi kết nối | PASS | Ba lần Cloud tự xác thực và tiếp tục thu thập, cùng phiên Wokwi. |
| 10 | Operator/Viewer | PASS | Giữ kết quả hai phiên 11B. |
| 11 | Độ trễ thao tác đến giao diện | PASS | 10 lượt có giá trị mới nhìn thấy trên Chrome. Một lượt ngoài cửa sổ quan sát được ghi riêng. |
| 12 | Ổn định | PARTIAL | Broker có hơn 15 phút đo, có 921,122 giây WSS độc lập với 455 mẫu, không ghi nhận reconnect trong lượt đo. Không có bản ghi DevTools Network/Console liên tục toàn thời lượng. |

Các mốc ADC: 0 → 0%; 821 → 20,05%; 2050 → 50,06%; 3070 → 74,97%; 4095 → 100%.

## Độ trễ và ổn định

Mốc bắt đầu là trước lúc gọi điều khiển biến trở. Mốc kết thúc là lần đầu đọc được giá trị mới trên lớp trợ năng Chrome Operator. Hai mốc dùng cùng đồng hồ Windows; thời gian gồm thao tác công cụ, chuyển cửa sổ và bước đọc tầng UI. Đây là cận trên quan sát với bước đọc cỡ 1,1 giây, không phải thời điểm browser vẽ chính xác. WSS đối chiếu là subscriber Viewer độc lập trên cùng laptop, không đại diện timestamp riêng của tab Chrome.

| Đoạn đo | n | Trung bình | Median | P95 | Lớn nhất |
| --- | ---: | ---: | ---: | ---: | ---: |
| Thao tác đến Web hiện giá trị mới | 10 | 2.292,9 ms | 2.393,5 ms | 2.792 ms | 2.792 ms |
| Thao tác đến subscriber Viewer WSS | 10 | 1.579,8 ms | 1.855,5 ms | 2.302 ms | 2.302 ms |

Lượt đầu tại 20% chưa thấy giá trị mới trong cửa sổ đọc ban đầu. Lượt đó giữ nguyên trong dữ liệu thô và đánh dấu không xác định thời gian; các mẫu quan sát được giữ đầy đủ khi tính thống kê. Giá trị 20,05% sau đó được xác nhận qua Serial, Collect và ảnh UI.

Lượt broker sau bản sửa đo 901,438 giây, 448 mẫu app/telemetry, 90 Keep_alive và 180 trạng thái ONLINE, không có trạng thái OFFLINE. Chu kỳ Collect trung bình khoảng 2.017 ms, P95 2.040 ms, lớn nhất 2.140 ms. Không có nhảy seq trong cửa sổ đo. Trong cửa sổ này, broker tiếp tục nhận dữ liệu cả khi thay đổi mực nước và thử Manual. EC2 có khoảng 1,3 GiB RAM khả dụng ở mốc cuối.

Khoảng trống 11,007 giây của 11B nằm giữa seq 407 và 408. EC2 tiếp tục phát app/status và chưa báo OFFLINE. Cùng khoảng đó broker không nhận Collect mới. Log không có đủ thông tin để phân biệt Wokwi tạm chậm/phân lịch với đoạn mạng thiết bị. 11C không tái hiện khoảng trống tương tự trong cửa sổ broker trên.

## Bàn giao và chuyển nguồn cảnh báo

Cloud LIVE đang bật, DEMO Telegram Cloud tắt. Cấu hình Local giữ nguyên và broker Local tách khỏi broker EC2. Chuyển dự phòng theo nguyên tắc chỉ chạy một đường nhận sự kiện của thiết bị. Dừng simulator Cloud hoặc tắt nguồn Cloud trước khi đưa cùng thiết bị sang Local. Khi trở lại Cloud, dừng phiên thiết bị Local, kiểm tra tunnel/Cloud và bật LIVE ở Node-RED Cloud nếu đã tắt. Không đổi Bot Token/Chat ID.

Trước lượt kiểm tra trực quan hóa phát sinh, Wokwi Cloud và supervisor đang chạy, Chrome Operator ở LIVE, mực nước 0%, không mưa, AUTO 70/40 và bơm OFF.

Thay đổi trong repository gồm `deploy/final-11/wokwi-tcp-relay.mjs`, `deploy/final-11/Watch-CloudTunnel.ps1`, runbook và báo cáo/bằng chứng. Lượt ổn định ban đầu giữ nguyên source Web. Thay đổi trực quan hóa phát sinh được trình bày bên dưới. Firmware production, Mobile, dịch vụ Local và lịch dừng EC2 giữ nguyên. Không tạo tài nguyên AWS và không commit/push. Đã kiểm tra cú pháp Node/PowerShell và chạy supervisor/relay thật. [Runbook](START_STOP_RUNBOOK.md)

## Bổ sung — Cao độ mặt nước trên Web Cloud LIVE

LIVE trước đây đưa phần trăm hợp lệ vào thang cũ Y = −0,56 + 1,20 × p/100, nên 97,75% chỉ lên Y=0,613 m (sâu 0,573 m trên mặt chuẩn). `live.js` truyền p từ telemetry tới trạng thái Web và lịch sử biểu đồ. Điểm lệch nằm ở nhánh chọn thang hiển thị theo nguồn, dùng chung trong dựng mặt nước và các vạch thước 3D.

Đối chiếu POSITION trong `residence.glb`, mã dựng asset và hố thu của scene. Đỉnh slab Y=0,020 m, mặt chuẩn nước Y=0,040 m. Hố thu 1,20 × 1,20 m, đáy Y=−0,560 m, đầu hút Y=−0,510 m. Đáy dầm Y=3,250 m, mặt dưới soffit Y=3,430 m, đèn thấp nhất Y=3,1225 m. Giới hạn bề mặt giữ Y=2,900 m trong footprint 10,10 × 8,10 m. Kể cả đỉnh sóng Y=2,912 m, khoảng hở tới đèn thấp nhất là 0,2105 m. Đây là thang độ sâu trực quan của mô hình.

Hai chế độ dùng chung phép nội suy. Từ 0 đến 10%, Y tăng từ −0,560 lên 0,040 m và phần nước nằm trong hố thu. Từ 10 đến 25%, Y tăng đến 0,755 m, tức 25% dải ngập trên sàn. Từ 25% trở lên, Y = 0,040 + 2,860 × p/100. Thước đo trong 3D và khối nước nhận cùng cao độ. Công thức ADC, phần trăm gốc và các phép tính thể tích phục vụ điều khiển tiếp tục dùng dữ liệu cũ.

| Mốc mục tiêu | Y lý thuyết (m) | Độ sâu trên sàn (m) |
| ---: | ---: | ---: |
| 0% | −0,560 | 0 |
| 10% | 0,040 | 0 |
| 25% | 0,755 | 0,715 |
| 40% | 1,184 | 1,144 |
| 50% | 1,470 | 1,430 |
| 70% | 2,042 | 2,002 |
| 75% | 2,185 | 2,145 |
| 90% | 2,614 | 2,574 |
| 97,75% | 2,836 | 2,796 |
| 100% | 2,900 | 2,860 |

Web test **84/84** và Vite build PASS. EC2 phục vụ `index-C73n9zxS.js`, SHA-256 `2df9d97ce334712a285353ca17760e32dcbd66b91246f58c16841e4929f22faf`. Triển khai bằng hai tệp tĩnh, giữ bundle trước và sao lưu index tại `/var/backups/iot-final11c-water/index.html`. Xác minh HTTPS và ba dịch vụ vẫn active sau khi đổi index. [Web Cloud](https://3-27-162-133.sslip.io/)

### Đối chiếu trực tiếp Wokwi và Web Cloud

LED GPIO26 phản ánh lệnh bơm. Wokwi dùng biến trở GPIO34 để cấp tín hiệu cảm biến, nên LED bật không làm ADC tự giảm. Người thử giảm biến trở để mô phỏng nước rút trong LIVE; DEMO có mô hình cân bằng nước riêng.

| Mục tiêu | Mức quan sát | ADC Serial | MQTT app seq | Y ghi trong cảnh (m) | Bằng chứng Web |
| ---: | ---: | ---: | ---: | ---: | --- |
| 0% | 0,00% | 0 | 819 | — | |
| 10% | 9,96% | 408 | 867 | — | |
| 25% | 25,03% | 1025 | 884 | 0,755858 | |
| 40% | 39,98% | 1637 | — | 1,183428 | |
| 50% | 50,35% | — | — | 1,480010 | |
| 70% | 69,60% | 2850 | 1286 | 2,030560 | |
| 75% | 74,48% | 3050 | 1078 | 2,170128 | |
| 90% | 90,04% | 3687 | 1312 | 2,615144 | |
| 97,75% | 98,14% | 4019 | 1344 | 2,846804 | |
| 100% | 100,00% | 4095 | 1080 | 2,900000 | |

Các mốc lân cận lấy từ biến trở Wokwi. Mức 50,35% đã xác minh trong bản chạy Cloud ở card, biểu đồ và giá trị mặt nước. Tại thời điểm đó hai bộ ghi độc lập đang chuyển lượt nên không có mẫu Serial/MQTT tương ứng. Mốc 39,98% có Serial và ảnh/giá trị Web, thiếu bản ghi MQTT độc lập. Mức chính xác 97,75% được kiểm tra trong unit test; trong LIVE giữ ổn định 98,14%. Ảnh 100% cho thấy nước che quá nóc xe và nằm dưới tầng trên. Web Operator và Wokwi vẫn mở, AUTO HYSTERESIS 70/40, không mưa, bơm ON ở 98,14%.

Bằng chứng gốc của lượt nghiệm thu được lưu trong hồ sơ QA nội bộ.
