# FINAL 08-FINAL — ma trận Wokwi thật

Ngày 2026-12-03. Không tìm thấy định nghĩa L01–L20 cũ trong source docs hiện tại; bảng dưới ánh xạ 20 nhóm kiểm tra từ yêu cầu FINAL 08-FINAL, không khẳng định đây là nguyên văn numbering của TASK 01–06. Chỉ PASS trong phạm vi bằng chứng ghi rõ. Mọi JSON bên dưới thuộc `real-e2e-20261203/`, không là dữ liệu emulator.

| ID | Tiêu chí | Trạng thái | Bằng chứng / giới hạn |
|---|---|---|---|
| L01 | Wokwi QA/MQTT/auth/collect | PASS pipeline, NOT RUN Serial boot | `mqtt-read-only.json`, `real-restart-recovery.json`; config QA đúng, source hashes ban đầu khớp |
| L02 | HYSTERESIS nước thấp OFF | PASS | `drain-zero.json` là DRAIN; dùng `real-restart-recovery.json` cho HYSTERESIS 0,1% OFF |
| L03 | HYSTERESIS ≥70 ON | PASS | `hysteresis-high.json`, `wokwi-hysteresis-high-verified-0.png`: 74,97% ON |
| L04 | HYSTERESIS giảm 60 vẫn ON | PASS | `hysteresis-hold-60.json`: 60,02% ON |
| L05 | HYSTERESIS ≤40 OFF | PASS | `hysteresis-off-40.json`: 39,98% OFF |
| L06 | Đổi DRAIN qua firmware ACK | PASS adapter/pipeline | `strategy-drain.json`: APPLIED và telemetry DRAIN; chưa là bằng chứng click UI |
| L07 | DRAIN ADC=0 OFF | PASS | `drain-zero.json`, `drain-return-zero.json` |
| L08 | DRAIN ADC nhỏ >0 ON | PASS | `drain-small-adc.json`: 0,1%; `auto-drain-small-adc-led-on-0.png`. Telemetry không gửi ADC thô, không tuyên bố raw ADC chính xác bằng 1 |
| L09 | DRAIN nước 5/40/70/100 ON | PASS trong sai số biến trở | `drain-five.json` 4,98; `strategy-drain.json` 39,98; `drain-seventy.json` 69,99; `drain-full.json` 100 |
| L10 | DRAIN giảm dần về thấp vẫn ON, về 0 OFF | PASS | `drain-decreasing-low.json`, `drain-return-zero.json` |
| L11 | Có mưa, nước 0, DRAIN OFF | PASS | `return-auto-actuator.json`: AUTO/DRAIN/RAIN/0/OFF; ảnh `auto-drain-zero-rain-off-led-0.png` |
| L12 | Không mưa, có nước, DRAIN ON | PASS | `drain-wet-no-rain-final.json`: NO_RAIN/0,1/ON |
| L13 | Hai chiều HYSTERESIS ↔ DRAIN | PASS adapter/pipeline | `strategy-back-hysteresis.json`, `strategy-back-drain.json`, ACK APPLIED |
| L14 | Invalid strategy bị từ chối | PASS | `invalid-strategy.json`: REJECTED/BAD_STRATEGY tại Node-RED; không inject telemetry |
| L15 | MANUAL ON, GPIO26 và ACK | PASS adapter/pipeline + LED | `manual-on-dry.json`, `manual-on-dry-0.png`: MANUAL/0/ON, APPLIED |
| L16 | MANUAL OFF và ACK | PASS adapter/pipeline | `manual-off-dry.json`: MANUAL/0/OFF, APPLIED |
| L17 | GPIO25 trở lại AUTO | PASS | `return-auto-actuator.json`; nhấn actuator switch thật, không sửa GPIO bằng code |
| L18 | Heartbeat, stale, OFFLINE | PASS stop/silence scenario | `real-mqtt-stability.json`, `real-stop-start-auth.json`; status ONLINE có thể còn trong timeout khi telemetry đã stale |
| L19 | Reconnect, auth lại, đồng bộ state | PASS | `real-restart-recovery.json`: auth/result PASS, collect mới, ONLINE, mặc định HYSTERESIS sau boot |
| L20 | DRAIN cục bộ khi MQTT mất, firmware vẫn chạy | INCONCLUSIVE | [Lần thử thực](closure-20261203/evidence/CLOSURE_ATTEMPT.json). Broker QA dừng, timer Wokwi tiếp tục và biến trở đổi 0 → có nước → 0. Serial ngừng cập nhật và LED ngoài khung, nên thiếu chứng cứ GPIO26. Telemetry trở lại sau khi reload cửa sổ và khởi động lại Wokwi. |

## Gate ngoài L01–L20

- Email thực nhận: **PASS**. 8 thư E01–E05 trong đúng Gmail Inbox; HYSTERESIS/DRAIN/MANUAL và chống spam qua 38,19 giây/20 mẫu fresh. Gmail SMTP là nền tảng chính; Telegram tắt, không là gate bắt buộc. Bằng chứng tại mục Email trong REPORT.md.
- Browser đầy đủ và render soak ≥600 giây: NOT RUN/không hoàn tất. 611 giây MQTT không thay thế.
- Asset/firmware bảo toàn: kiểm tra bằng source comparison và Git diff; không rebuild firmware khi source không đổi.
- Node-RED service regression mới: 20/20 PASS; các log thất bại ban đầu được giữ, gồm flow chưa generate và test đếm nhầm số message khi OFF/dry được gộp. Test đã xác nhận nội dung cả hai sự kiện trong cùng tin, không che lỗi chức năng.

## Bằng chứng không được dùng để tuyên bố PASS

`wokwi-hysteresis-75-0.png` bắt nhầm cửa sổ foreground, không là circuit evidence. `return-auto-rain-dry.json` còn MANUAL; chỉ dùng `return-auto-actuator.json` cho trở lại AUTO. `drain-rain-dry.json`, `rain-switch-check.json`, `rain-dry-physical.json` vẫn NO_RAIN, không là bằng chứng rain ON. Giữ các file này để audit thao tác không thành công, không đổi tên hoặc sửa dữ liệu để đạt expected result.
