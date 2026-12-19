# Giải trình phương pháp đo mực nước tầng hầm

**Kết luận trong mô phỏng** · **PASS phương pháp đo** · **PARTIAL nghiệm thu toàn hệ thống**. Dữ liệu đối chiếu (lưu nội bộ) · Soak (lưu nội bộ) · Giới hạn đo (lưu nội bộ)

Giảng viên yêu cầu giải thích cảm biến nào phù hợp, cách lắp và ý nghĩa của phần trăm nước. Thang ADC cũ thiếu mốc vật lý. Từ bản V3, **100% trên đồng hồ nghĩa là nước chạm miệng hố thu**. Độ sâu trên sàn có đơn vị cm riêng.

## Lời trình bày 3–5 phút

**1 · Bài toán.** Thưa thầy cô, nhóm em xét một hầm để xe dài 10,1 m, rộng 8,1 m, cao 2,86 m. Khi mưa, nước từ sân và dốc đi qua rãnh, giỏ chắn rác rồi vào hố thu 1,2 × 1,2 × 0,6 m. Nhóm muốn bơm trước khi nước tràn lên sàn. Nếu rác chặn rãnh, sàn có thể ướt dù hố còn trống. Vì vậy phải quan sát riêng cả hai nơi.

**2 · Lắp và đo.** Nhóm chọn [DFRobot SEN0627](https://wiki.dfrobot.com/sen0627/) vì đo liên tục qua không khí, tránh nhúng đầu dò vào cặn. Hãng công bố bước 1 cm, sai số ±2 cm, góc 15°, có bù nhiệt và IP67. Nhóm đặt mặt phát thẳng xuống, cách đáy 150 cm. Khi hố khô, khoảng cách tới đáy là 150 cm. Khi sàn ngập 30 cm, khoảng cách còn 60 cm. Cả hai nằm trong dải 25–800 cm.

```text
                MẶT CẮT · h tính từ đáy, đơn vị cm
346 ───────────────────────────── trần
150              [SEN0627]        cao hơn sàn 90 cm
                     ↓ d          đo khe khí
125 · · · · · · · · · · · · · ·  giới hạn gần, d = 25
 90 ───────────────────────────── cảnh báo giả định, sàn ngập 30
 60  rãnh → [F03] ╔═══════╗       mặt sàn, hố vừa đầy
 58               ║     H ║       phao cao
 42               ║       ║       bật Hysteresis
 24               ║       ║       tắt Hysteresis
 18 / 12          ║       ║       bật / dừng Auto Drain
  8               ║ L   B ║       phao thấp, B là bơm
  0               ╚═══════╝       đáy hố
```

Đầu dò phát sóng 40 kHz rồi đo thời gian đi và về. Khoảng cách d bằng vận tốc âm nhân thời gian ấy chia hai. Cứ 3 giây ESP32 kéo GPIO17 xuống thấp khoảng 100 µs. Đầu dò gửi bốn byte sau 0,9–2,5 giây qua [UART 9600 8N1](https://wiki.dfrobot.com/sen0627/docs/18084) về GPIO16. Ví dụ tại 42 cm (lưu nội bộ), khung `FF 00 6C 6B` cho d = 108 cm. Byte cuối là tổng ba byte đầu lấy 8 bit thấp. Sau kiểm tra, ESP32 tính h = 150 − 108 = 42 cm. Chia cho chiều sâu hố 60 cm, ta được 70%.

**3 · Đọc màn hình.** Khi khô, h bằng 0 và hố đầy 0%. Ở 60 cm (lưu nội bộ), hố chứa 864 lít, đồng hồ chỉ 100% và sàn còn khô theo mô hình. Tăng lên 61 cm (lưu nội bộ), đồng hồ vẫn 100% nhưng sàn ngập danh định 1 cm. Một lớp nước dày 1 cm trên toàn bộ sàn phẳng tương đương 818,1 lít. Tổng lúc này là 1.682,1 lít.

Với sai số ±2 cm, riêng số đo 61 cm chưa xác nhận được tràn. Tại điểm thấp gần rãnh, nước dẫn điện nối hai điện cực [Omron F03-16PS](https://www.ia.omron.com/data_pdf/cat/f03-16ps_ds_e_4_2_csm528.pdf?id=568). [K7L-AT50](https://www.ia.omron.com/products/family/564/specification.html) báo khô hoặc ướt qua giao tiếp cách ly tới GPIO14. Hai [phao tiếp điểm](https://www.te.com/en/product-CAT-LLS0069.html) tại 8 và 58 cm kiểm tra mức thấp và cao trong hố. Mã phao cụ thể còn chờ chọn.

**4 · Điều khiển và giới hạn.** Khi h đạt 42 cm, hệ thống bật bơm, còn 259,2 lít dự phòng trước tràn. Bơm chạy đến 24 cm rồi tắt. Auto Drain bật ở 18 cm và dừng từ 12 cm trở xuống để còn nước quanh cửa hút. Nếu mưa đưa vào 4 lít mỗi giây mà bơm chỉ thoát 1,5 lít mỗi giây, nước vẫn tăng 2,5 lít mỗi giây. Lúc đó cần cảnh báo.

Tại 90 cm (lưu nội bộ), sàn ngập 30 cm, đã đạt ngưỡng nguy hiểm nhóm đặt dù chỉ bằng 10,49% chiều cao hầm. Đầy tới trần theo hình học là h = 346 cm. Đầu đo hiện tại chỉ đo danh định tới h = 125 cm, tức 65 cm trên sàn. Khi vượt thang, Web bỏ số đo và báo lỗi. Wokwi cho phép kiểm tra tín hiệu và cách tính. Nhóm còn phải thử mặt nước, bọt, ngưng tụ, phao và bơm thật.

## Công thức và bằng chứng để trả lời câu hỏi

Với d hợp lệ, gain = 1, offset = 0, mọi chiều dài dưới đây tính theo cm. [Firmware](../../include/measurement.h) → [Collect và API](../../web/src/measurement-contract.js) → [Web](../../web/src/water-model.js).

| Đại lượng | Cách tính và ý nghĩa |
|---|---|
| h · waterHeightCm | 150 − d từ đáy. Dung sai đáy d = 151–152 quy về 0. Khung lỗi không suy ra chiều cao |
| Đầy hố · sumpFillPct | clamp(100h/60, 0, 100). Trường water của API v2 cùng nghĩa |
| Ngập sàn · basementFloodDepthCm | f = max(h − 60, 0) |
| % chiều cao hầm · basementHeightPct | 100f/286. Đạt 100% khi tới trần |
| V · waterVolumeLiters | 14,4 min(h,60) + 818,1 f. Mỗi cm nhân diện tích tương ứng 1,44 hoặc 81,81 m² rồi nhân 10 L/m². API cho giá trị danh định, Web LIVE hiện khoảng ứng với h ± 2 cm |
| % thể tích hình học | 100V/234.840,6 với cả hố và hầm rỗng tới trần. Ở 90 cm là 10,82%. Chỉ dùng giải thích, bỏ qua xe, cột, cặn và độ dốc |

**Vị trí (lưu nội bộ).** Trục lệch tâm hố theo X −31 cm, Z +28 cm. Giả sử 15° là góc toàn phần, bán kính ở đáy 19,75 cm, nhỏ hơn khoảng tới trụ 24,75 cm, bơm 27,47 cm, thành 29 cm và ống đứng 37,37 cm. Cần kiểm tra nắp, góc thực, giọt bám và phản xạ khi bơm chạy. [Kiểm tra hình học](02_SENSOR_SELECTION.md) · [Vị trí và GPIO](03_INSTALLATION_AND_WIRING.md).

**Thử LIVE.** Môi trường Python → [Custom Chip Wokwi](../../sump.chip.c) → UART → ESP32 → MQTT → Node-RED → Gateway → Web. Chip làm tròn khe khí và tạo hai phao lý tưởng từ cùng mực nước. Công tắc sàn được gạt riêng. Không mô phỏng sóng âm, độ dẫn điện hay động cơ.

| h đặt (cm) | d (cm) | Hố | Sàn (cm) | V (L) | seq MQTT |
|---:|---:|---:|---:|---:|---:|
| 0 (lưu nội bộ) | 150 | 0% | 0 | 0 | 671 |
| 24 (lưu nội bộ) | 126 | 40% | 0 | 345,6 | 687 |
| 42 | 108 | 70% | 0 | 604,8 | 701 |
| 60 | 90 | 100% | 0 | 864 | 715 |
| 61 | 89 | 100% | 1 | 1.682,1 | 723 |
| 90 | 60 | 100% | 30 | 25.407 | 739 |
| 125 (lưu nội bộ) | 25 | 100% | 65 | 54.040,5 | 1422 |
| Vượt thang (lưu nội bộ) | 24 thô | — | — | — | 1476 |

Hai dòng cuối thuộc lượt riêng. Từ 125 cm, cho mưa tiếp trong Manual. Khi môi trường đạt khoảng 125,551 cm, chip trả d = 24 cm sau làm tròn và ESP32 báo OUT_OF_RANGE. Không lấy 150 − 24 làm số đo hợp lệ.

Cùng d = 60 cm, tín hiệu sàn đổi từ khô ở seq 739 sang ướt ở seq 742 (lưu nội bộ). Ở 0 cm vẫn có thể báo sàn ướt (lưu nội bộ), như khi rãnh tắc. Sáu mốc đầu dùng Manual, relay tắt để giữ mức. Bản ghi AUTO (lưu nội bộ) xác nhận Hysteresis 42/24 và Drain 17 tắt → 18 bật. Khi mất UART ở mức cao, AUTO dùng phao (lưu nội bộ), giữ cảnh báo và không điền 0 cm. [Grundfos KP-M, mục 4.3](https://api.grundfos.com/literature/Grundfosliterature-1663851.pdf#page=12) nêu mức 3 cm để tự mồi và hút xuống 1,5 cm. Với bơm đặt sát đáy, các ngưỡng cao hơn hai mốc này. Nhóm chọn ngưỡng dựa trên [biên nước dư và đường bơm KP 250 M1](06_PUMP_CONTROL_AND_SAFETY.md). Chưa xác nhận lưu lượng, giới hạn chu kỳ hoặc hiệu quả chống chạy khô tại công trình.

**Độ ổn định.** [Lượt 20 phút trên mạch cuối](08_TEST_AND_ACCEPTANCE_REPORT.md) có 596 bản tin MQTT liên tiếp, thiếu một dòng log UART và hai lần API chờ đồng bộ. Web DEMO quá tải (lưu nội bộ) và LIVE quá tải lượt trước (lưu nội bộ) là các thử nghiệm riêng. Android và kiểm chứng vật lý vẫn chờ.
