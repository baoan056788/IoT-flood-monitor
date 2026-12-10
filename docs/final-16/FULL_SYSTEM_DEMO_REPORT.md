# FINAL 16 — Diễn tập bảo vệ hệ thống IoT chống ngập

Lượt diễn tập ngày 08/12/2026, giờ Việt Nam. Kịch bản chạy trên Web Cloud, Wokwi và Android Emulator. Telegram Desktop dùng để đối chiếu tin thật, Python Controller chạy ngầm.

## Kết quả theo giai đoạn

| Bước | Kết quả | Bằng chứng |
| --- | --- | --- |
| 1. Kiểm tra hệ thống | PASS | Web Cloud phản hồi HTTPS, Gateway online, Wokwi có Serial mới, Relay/Tunnel và Controller Automatic hoạt động. |
| 2–3. DEMO chung → LIVE | PASS | Đặt 55% từ Mobile, Web 3D hiện 55,0%, Wokwi LIVE vẫn 0%. Sau khi trở về đầu Trang chủ Mobile, chuyển cả hai giao diện sang LIVE. |
| 4. Trạng thái ban đầu | PASS | 0%, không mưa, Auto Hysteresis 70/40, bơm tắt. |
| 5–7. Bật mưa, bơm tự bật, nước tiếp tục dâng | PASS | Mưa từ Mobile xuất hiện trên Web và Serial. Mẫu ON đầu tiên quan sát ở 73,89% (ADC 3026). LED Wokwi sáng và Web hiện bơm đang chạy. Giữ mưa thấy nước tăng đến 86,72% dù bơm vẫn ON. |
| 8–9. Tắt mưa, Hysteresis bơm rút | PASS | Mobile tắt mưa, Serial xác nhận ở 96,97%. Bơm vẫn chạy tại 68,62% và tắt tại 39,29% (ADC 1609). |
| 10. Auto Drain | PASS | Đổi chiến lược từ Mobile, ESP32 ACK, bơm bật ở 39,29% rồi dừng ở 0%. |
| 11. Manual | PASS | Đặt 80%, Serial nhận 79,95%. Auto Drain đã kéo xuống 63,44% trong lúc chuyển chế độ. Mobile bật và tắt bơm trong Manual, ESP32 ACK cả hai. Mực nước giảm đến 46,91% trước khi bơm tắt. |
| 12. Điều khiển ngược | PASS | Web đặt 32%, ADC 1309 và Mobile hiện 32,0%. Gạt trực tiếp GPIO25 trên Wokwi, Mobile đổi sang Auto. |
| 13. Telegram | PASS | Nhật ký ca chạy có đủ E01–E05. Telegram API xác nhận 14 tin với ID phân biệt. Đọc trực tiếp trên Telegram Desktop các tin E03, E05 và E02 của lượt diễn tập. |
| 14. Lịch sử và KPI | PASS | Cùng nguồn LIVE và bộ lọc **Hôm nay**, Web và Mobile hiện cùng 8 KPI. Hai giá trị nổi bật là 4 lần ngập và 7 lần bật bơm. Truy vấn cùng cận thời gian trả kết quả giống nhau. |
| 15. Viewer | PASS | API cho Viewer xem (200), từ chối lệnh môi trường và bơm (403), từ chối truy cập không đăng nhập (401). Kiểm tra quyền tại Gateway. |
| 16. Mất và phục hồi kết nối | PASS | Pause Wokwi, Web báo Offline, Mobile chờ dữ liệu, lệnh môi trường nhận 409. Sau Resume, ESP32 gửi telemetry mới và Controller trở lại Automatic. |
| 17. Bàn giao | PASS | Wokwi 0%, không mưa, Auto Hysteresis 70/40, bơm OFF; Web và Mobile nhận mẫu mới. |

## Độ trễ và điểm cần lưu ý khi trình diễn

- Bật mưa được quan sát ở Serial sau khoảng 6,18 giây và ở Gateway sau 6,70 giây. Tắt mưa được quan sát ở Serial sau 5,75 giây. Số đo tính từ lúc bắt đầu thao tác kiểm thử và bao gồm thời gian đọc giao diện, gửi lệnh và lấy mẫu. Phục hồi được xác nhận trong 4,05 giây kể từ lần thăm dò đầu tiên sau Resume.
- Hai nhãn nước và bơm có lúc chồng nhau khi cửa sổ Web ở nửa màn hình. Hiệu ứng mưa, mô hình và card trạng thái vẫn theo telemetry.
- Bộ chọn nguồn Mobile nằm đầu Trang chủ. Nếu đang cuộn xuống, vuốt về đầu trước khi chuyển DEMO/LIVE.
- Bộ lọc 60 phút dịch theo thời điểm làm mới. Lần mở Web và Mobile cách nhau làm một sự kiện cũ rời khỏi cửa sổ ở một màn hình. Sau khi chọn Hôm nay, cả tám KPI hiển thị giống nhau.

## Tệp minh chứng

- [Nhật ký có mốc thời gian](evidence/timeline.jsonl)
- [DEMO 55% trên Mobile](evidence/01-demo-mobile.png) · [Nước dâng khi bơm chạy](evidence/04-rain-outpaces-pump.png) · [Hysteresis tắt bơm](evidence/05-hysteresis-off.png)
- [Auto Drain bơm cạn](evidence/06-auto-drain-dry.png) · [ACK bật bơm Manual](evidence/07-manual-pump-on.png) · [ACK tắt bơm Manual](evidence/08-manual-pump-off.png)
- [Web → Mobile](evidence/09-web-to-mobile.png) · [Wokwi → Mobile](evidence/10-wokwi-to-mobile.png) · [Lịch sử Hôm nay](evidence/12-history-today-mobile.png)
- [Mất telemetry](evidence/13-live-no-telemetry.png) · [Telemetry phục hồi](evidence/14-live-recovered.png) · [Trạng thái bàn giao](evidence/15-handoff-hysteresis.png)
- Video màn hình Android Emulator theo từng đoạn, không có âm thanh thuyết trình. [Đoạn 1](evidence/rehearsal-mobile-01.mp4) · [Đoạn 2](evidence/rehearsal-mobile-02.mp4) · [Đoạn 3](evidence/rehearsal-mobile-03.mp4)

Phạm vi diễn tập là Android Emulator. Chưa kiểm thử trên điện thoại thật. Kịch bản sử dụng bản đang triển khai và chỉ tạo báo cáo cùng minh chứng.

## Kịch bản và lời thuyết trình

| Cảnh | Thao tác | Lời thuyết trình |
| --- | --- | --- |
| 1. Giới thiệu và DEMO | Mở Wokwi, Web 3D, Android và Telegram. Trên Web chọn DEMO và bật **Đồng bộ với Mobile**. Trên Mobile chọn DEMO và đặt mức khoảng 55%. | “Mobile và Web 3D dùng chung một phiên mô phỏng. Tôi kéo mức nước trên Mobile, mô hình Web đổi theo. Cảm biến LIVE trong Wokwi vẫn ở 0%.” |
| 2. Chuyển sang thiết bị | Chọn LIVE trên Web và Mobile. Xác nhận 0%, không mưa, bơm tắt, Auto Hysteresis 70/40. | “Ở LIVE, Web và Mobile hiển thị dữ liệu từ ESP32. Lệnh môi trường thao tác trực tiếp vào linh kiện mô phỏng của Wokwi.” |
| 3. Nước dâng | Bật mưa trên Mobile. Chỉ vào công tắc mưa, biến trở, LED và Web 3D. Giữ mưa thêm vài mẫu sau khi bơm bật. | “Đến 70%, ESP32 tự bật bơm. Mưa vẫn đưa nước vào nhanh hơn lượng bơm ra, nên nước tiếp tục dâng dù LED bơm đang sáng.” |
| 4. Nước rút | Tắt mưa từ Mobile. Chờ bơm tắt khi nước xuống ≤40%. Chuyển Auto Drain khi còn nước và chờ về 0%. | “Hysteresis giữ bơm chạy giữa hai ngưỡng. Auto Drain bật lại khi còn nước và bơm đến cạn.” |
| 5. Điều khiển tay và hai chiều | Đặt 80%, chuyển Manual, bấm bật/tắt bơm và chờ ACK. Đặt mức từ Web, rồi thao tác công tắc trên Wokwi để Mobile cập nhật. | “ESP32 xác nhận lệnh bơm. Web, Mobile và Wokwi cùng phản ánh trạng thái thiết bị, dù thao tác bắt đầu từ đâu.” |
| 6. Bằng chứng vận hành | Mở Telegram và Lịch sử trên Web/Mobile. Chọn cùng bộ lọc LIVE và khoảng thời gian. Kiểm tra Viewer, thử mất kết nối rồi khôi phục. | “Telegram ghi sự kiện ngập, chạy bơm và hồi phục. Cả hai giao diện dùng cùng nguồn lịch sử. Viewer có quyền xem, lệnh điều khiển cần Operator.” |
| 7. Bàn giao | Trả về LIVE, Auto Hysteresis 70/40, 0%, không mưa, bơm tắt. Chờ telemetry mới trên cả hai màn hình. | “Thiết bị đang ở trạng thái khô và sẵn sàng cho lượt trình diễn tiếp theo.” |

Khi chuyển cảnh, giữ màn hình đến khi có mẫu Serial mới hoặc ACK. Nếu khó quan sát bơm và nhãn nước cùng lúc, đổi sang góc **Tầng hầm cắt lớp** hoặc mở rộng cửa sổ Web.
