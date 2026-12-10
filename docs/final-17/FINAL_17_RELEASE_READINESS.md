# FINAL 17 — Release readiness

Ngày kiểm tra: 08/12/2026 (UTC+7). Nhánh `feat/final-13-14-shared-history`, HEAD trước phát hành `e69f829`. Tài liệu này bổ sung cho kết quả FINAL 15 và FINAL 16.

## Web 3D

- Khắc phục nhãn mực nước và máy bơm chồng nhau. Hai nhãn giữ vị trí gần điểm neo 3D, được dịch vừa đủ để tách nhau và nằm trong vùng hiển thị.
- DEMO đạt 35/35 tổ hợp gồm 5 chiều rộng cửa sổ (390, 768, 1024, 1440, 1920 px) và 7 góc camera có sẵn. Khoảng cách nhỏ nhất giữa khung nhãn là 8 px. [Ảnh 1024 px](evidence/demo-1024-basement.png) · [Ảnh 390 px](evidence/demo-390-pump.png) · [Số đo](evidence/demo-labels.json).
- LIVE Cloud dùng dữ liệu ESP32/Wokwi ở 18%. Hai nhãn tách 8 px ở góc tầng hầm (1024 px) và 9,28 px ở góc máy bơm (768 px). [Ảnh tầng hầm](evidence/cloud-live-1024-basement.png) · [Ảnh máy bơm](evidence/cloud-live-768-pump.png).
- Bản Web tĩnh đã được cập nhật trên EC2 hiện tại. SHA-256 của `index.html` local và EC2 cùng là `e808c80d738772af0e496eb69031c6b9abedf8ed0bd64b17b9bb3294ddd7d7e2`. Nginx, Gateway và Node-RED vẫn active. Bản lưu của entry point ở `/var/backups/iot-final17-web.R3g8Gqdb`. Công thức chiều cao nước, asset GLB và bản Web local dự phòng được giữ nguyên.

## Độ trễ điều khiển môi trường

Hai lượt đo thành công dùng thao tác đổi mực nước dưới ngưỡng bật bơm. Thời điểm Serial lấy từ log Controller. Gateway và giao diện được quan sát theo chu kỳ.

| Nguồn lệnh | Bắt đầu thao tác → Controller thao tác Wokwi xong | Wokwi → Serial xác nhận | Serial → đọc thấy telemetry trên Gateway | Bắt đầu → công cụ đọc thấy xác nhận trên UI |
| --- | ---: | ---: | ---: | ---: |
| Web Cloud (18%) | 2,107 s | 0,216 s | 0,912 s | 6,140 s |
| Android Emulator (25,03%) | 1,609 s | 0,204 s | 0,910 s | 5,074 s |

Lượt Web phát sự kiện trong khoảng 2 ms. Lượt Android gồm thao tác kéo ADB 0,647 s và thời gian đọc cây giao diện. Cột cuối bao gồm thời gian polling giao diện và công cụ kiểm thử. Mốc đầu của Controller gộp thời gian Gateway tiếp nhận, Controller nhận lệnh và thao tác Wokwi. Hai lần thao tác Mobile trong lúc chạy đồng thời trình kiểm tra Web 3D hết thời gian chờ. Lượt đo riêng sau đó nhận xác nhận Serial và giao diện Mobile cập nhật. Mẫu hiện tại chưa đủ để kết luận độ trễ điển hình. Giữ nguyên timeout và cơ chế xác nhận.

[Số đo](evidence/environment-latency.json) · [Ảnh Android Emulator](evidence/mobile-live-confirmed.png).

## Lịch sử và thống kê

Dùng cùng cận 08:01:35 ngày 07/12 → 02:01:35 ngày 08/12 (UTC+7), thử riêng hai nguồn. Client Dart của Mobile gọi API thật bằng Basic Auth và phép kiểm Web gọi cùng endpoint bằng phiên Web. Toàn bộ phản hồi thống kê trùng khớp theo từng nguồn, gồm 8 KPI và các bucket dùng cho biểu đồ mực nước TB/cao nhất/thấp nhất và biểu đồ cột thời gian chạy bơm. Ở ứng dụng, lựa chọn khoảng tương đối sẽ có cận động theo lần bấm tải. SQLite hiện hữu chỉ được đọc trong phép đối chiếu này.

| Nguồn | Số mẫu | Bucket tổng | Bucket có quan sát |
| --- | ---: | ---: | ---: |
| LIVE | 18.910 | 19 | 12 |
| DEMO | 1.885 | 19 | 3 |

[Thống kê cận cố định](evidence/fixed-history.json) · [Đối chiếu LIVE](evidence/history-LIVE-client-match.json) · [Đối chiếu DEMO](evidence/history-DEMO-client-match.json).

## Hồi quy có chọn lọc

| Phạm vi | Kết quả FINAL 17 |
| --- | --- |
| Web | 86/86 tests. Build local và Cloud đạt. Cảnh báo kích thước chunk Three.js vẫn xuất hiện. |
| Mobile | `flutter analyze` không phát hiện vấn đề. 5/5 tests gồm bố cục 320–430 dp và quyền điều khiển LIVE. Giữ APK hiện tại vì chạy lại bản đóng gói chỉ cần thiết khi mã ứng dụng Mobile thay đổi. |
| Gateway và Node-RED | 10/10 và 34/34 tests. Bao gồm API lịch sử, đồng bộ DEMO, phân quyền, ACK và lọc sự kiện. |
| Python Controller | 7/7 tests, gồm các tình huống tạm dừng và nối lại dữ liệu. |
| Web / Mobile / Wokwi LIVE | Web và Android Emulator đều xác nhận điều chỉnh mực nước bằng Serial ở lượt đo riêng. Viewer đọc được trạng thái, bị từ chối điều khiển (403). Request không xác thực trả 401. |
| Hysteresis, Auto Drain, Manual, Telegram, mất/khôi phục kết nối | Dựa thêm trên bằng chứng runtime FINAL 16 cho các bước không lặp lại trong FINAL 17. |

[Diễn tập FINAL 16](../final-16/FULL_SYSTEM_DEMO_REPORT.md).

## APK qua HTTPS

[Trang tải APK](https://3-27-162-133.sslip.io/download/) · [Tải APK 1.1.1](https://3-27-162-133.sslip.io/download/IoT-Chong-Ngap-1.1.1.apk)

- Android `1.1.1` (build `3`), package `com.huit.group03.floodmonitor`, 50.986.882 byte. APK local qua `apksigner verify` với chữ ký v2.
- APK tải qua HTTPS và APK local cùng SHA-256 `05d0321497d30b1b71d4eda27560d993b651e48d64773a6aad63244825c0f3a9`.
- Điện thoại thật (Samsung A57): **chờ nghiệm thu**.

### Checklist nghiệm thu Samsung A57

Thực hiện với Wi-Fi rồi tắt Wi-Fi và lặp lại qua 4G/5G. Ghi phiên bản Android, giờ UTC+7, nguồn, kết quả và độ trễ quan sát được của mỗi lượt.

- [ ] Mở trang HTTPS và tải APK 1.1.1. Kiểm tra SHA-256 bằng máy tính hoặc công cụ đã tin cậy trước khi cài. Nếu Android hỏi, chỉ cho phép ứng dụng dùng để mở APK cài đặt, rồi tắt quyền đó sau khi cài.
- [ ] Đăng nhập Operator. Mở Trang chủ, Lịch sử, Cài đặt. Xác nhận trạng thái online, timestamp và nguồn LIVE, sau đó đổi sang DEMO để kiểm tra nhãn nguồn.
- [ ] Cùng người giữ Wokwi, tạo một thay đổi môi trường trong LIVE. Đối chiếu mực nước và mưa với Serial và Web. Thử Manual trong môi trường trình diễn, đối chiếu ACK và trạng thái bơm; trả về AUTO Hysteresis 70/40 ngay sau thử.
- [ ] Mở cùng nguồn và khoảng thời gian trên Web và Mobile. Đối chiếu 8 KPI và 2 biểu đồ. Với khoảng động, đối chiếu cận truy vấn trước khi ghi nhận khác biệt.
- [ ] Đăng nhập Viewer, xác nhận xem được dữ liệu lịch sử và nút điều khiển bị khóa. Bật chế độ máy bay ngắn rồi tắt để kiểm tra trạng thái mất kết nối và đồng bộ lại.
- [ ] Đưa hệ thống về LIVE, mực nước 0%, không mưa, Hysteresis 70/40, bơm OFF. Ghi lại lỗi và ảnh thật nếu có.

## Rà soát phát hành

- [Danh sách 81 tệp dự kiến commit](RELEASE_FILES.txt) bao gồm source đã tích lũy từ FINAL 13–16 và bản chỉnh FINAL 17. Git chưa stage, commit hoặc push.
- `git diff --check` đạt. Quét 182 tệp văn bản thay đổi theo mẫu token Telegram, khóa AWS, private key và App Password. Đã đối chiếu thêm 9 giá trị nhạy cảm sẵn có trong cấu hình local và không thấy chuỗi trùng trong 81 tệp dự kiến commit.
- Đã kiểm tra quy tắc ignore đối với `.env`, `secrets.h`, SSH key, APK, video, SQLite và sidecar, cache và môi trường ảo. Minh chứng local, dữ liệu runtime, tài liệu ôn tập và tệp ngoài danh sách vẫn ở máy local.
- [README khởi động](../../README.md) · [Vận hành Controller](../../tools/simulation-controller/README.md) · [Triển khai Cloud](../final-13-14/DEPLOYMENT_RUNBOOK.md) · [Build Mobile](../../mobile/README.md).

## Trạng thái bàn giao

Cloud LIVE và Wokwi đã trở về mực nước 0% (ADC 0), không mưa, AUTO Hysteresis 70/40, bơm OFF. Python Controller ở chế độ Automatic, sẵn sàng nhận lệnh. Telegram vẫn bật. Hệ thống được giữ hoạt động để kiểm tra trực tiếp. Hai gate còn mở là nghiệm thu Samsung A57 và duyệt commit/push.

[Trạng thái LIVE](evidence/final-live-state.json) · [Mở Web Cloud LIVE](https://3-27-162-133.sslip.io/?mobile=live).
