# 11 · Chuẩn bị phát hành và quay lui

**Đang giữ bản mới ở Local.** Không có thay đổi AWS, tài nguyên, dữ liệu vận hành, tài khoản, bot, khóa hay bản phát hành trên kho chung. Không chạy các lệnh Cloud trong bản hướng dẫn Local.

## Điều kiện để xem xét triển khai

1. Đóng các mục chờ phần mềm ở [biên bản](08_TEST_AND_ACCEPTANCE_REPORT.md), chạy lại regression và soak toàn chuỗi trên đúng gói ứng viên. Wokwi, Serial, phao, LED, UIA và ACK đã thử ở Local. Cần đóng các mục còn chờ của Android, soak đầy đủ và Telegram được phép. Nếu dùng cho công trình phải hoàn tất thử hiện trường.
2. Lập manifest có phiên bản thiết bị, schema, SHA-256, SDK, lockfile, flows và kho dữ liệu. Đã có build QA và Web, thiếu APK, firmware Cloud với cấu hình cấp riêng và bản ký phát hành. Không dùng secrets.example.h của QA cho LIVE. Không đưa firmware chứa bí mật lên kho công khai.
3. Kiểm tra nguồn cấp, quyền rollback, người trực và khoảng bảo trì. Chờ phê duyệt riêng trước khi tác động hệ thống đang chạy. Script install.sh hiện là khởi tạo mới, chặn cài đè. Không dùng như công cụ nâng cấp.

## Bộ thành phần phải đi cùng nhau

| Cặp thành phần | Rủi ro khi lệch phiên bản | Cách phòng |
|---|---|---|
| Firmware v2 và Collect cũ | Thiếu water cố ý nên bị loại | Triển khai bộ đọc hai phiên bản trước. Kiểm tra vật lý với dữ liệu thử |
| Firmware cũ và dịch vụ mới | Chỉ có phần trăm ADC, ngưỡng cũ có thể bị từ chối | Hiển thị v1 theo nghĩa cũ, khóa điều khiển khi chưa xác nhận tương thích |
| V2 và giao diện cũ | Có thể hiểu 100% hố là cảnh báo chung, xử lý null sai | Đồng bộ Web và APK, buộc phiên cũ tải lại, kiểm tra phiên bản trước mở quyền |
| Gateway và Web | Gateway nhập module trực tiếp từ web/src | Đóng gói cả mã dùng chung, web/dist và các dependency. Kiểm tra kết nối Aedes/WSS |
| Wokwi và Python | ADC cũ không tạo SUMP2, sai cổng hoặc thiếu chip | Đóng gói diagram, chip JSON/WASM và firmware cùng toml. Local 4000, Cloud 4001. Script Initialize-Team-Config đã chỉnh đóng gói, chỉ kiểm tra cú pháp |
| SQLite và cảnh báo | KPI trộn v1/v2 hoặc phát lại cạnh cũ | Chạy migration trên bản sao, tách nguồn và phiên. Vô hiệu gửi trong lúc replay thử |

## Sao lưu và đổi phiên bản sau phê duyệt

- Tạo bản sao nhất quán SQLite bằng API backup hoặc .backup trong cửa sổ bảo trì. Không chỉ chép tệp chính khi còn WAL. Đối chiếu PRAGMA quick_check, số dòng từng nguồn, min/max thời gian, sự kiện, khóa trùng và khả năng mở lại. Lưu kèm phiên bản ứng dụng, flows hiện hoạt, cấu hình dịch vụ, Nginx, thông tin quyền, APK, firmware, gói Wokwi và controller cũ trong vùng hạn chế. Chưa sao lưu production.
- Tạo bản staging riêng từ bản sao dữ liệu đã được phép. Kiểm tra telemetry v1 giữ nguyên giá trị và số dòng, bảng measurements_v2 nhận cả mẫu lỗi, KPI tách nguồn, không gửi Telegram. So sánh cấu hình tùy biến editor với flows sinh từ mã. Local dùng flows-sump-v2.json để tránh ghi đè flow cũ, bản đã tồn tại cần đối chiếu lại trước mỗi lần nâng.
- Trong cửa sổ được duyệt, tạm khóa ghi lệnh từ xa, duy trì phương án vận hành tại chỗ. Cập nhật dịch vụ và storage có thể đọc cả hai phiên bản, cập nhật Web và APK, sau đó chuyển đồng bộ chip, controller và firmware. Xác minh auth, mẫu v2, trạng thái sau reconnect, ACK đúng relay, lỗi cảm biến, Viewer 403, lịch sử, nguồn DEMO riêng và cảnh báo. Chỉ mở điều khiển khi hết sai khác.

## Quay lui

Nếu không còn mẫu hợp lệ, cảnh báo sai, lệnh sai chế độ, sai trạng thái relay, lỗi lịch sử hoặc thông tin đăng nhập, dừng chuyển đổi và khóa lệnh. Giữ giám sát tại chỗ. Chụp bản sao dữ liệu mới trước thao tác. Quay bộ thiết bị, simulator, controller về cùng phiên bản cũ trước khi hạ backend. Khôi phục gói giao diện và dịch vụ cũ đồng bộ. Không flash phiên bản ADC cho thiết bị UART thật thiếu phần cứng tương ứng. Nếu không tương thích, cô lập thiết bị và chuyển quy trình ứng cứu tại chỗ.

Giữ bảng v2 và sự kiện mới nguyên vẹn. Thử bộ đọc cũ trên bản sao, khi cần dùng bản sao lưu độc lập và lưu phần chênh để đối soát, không xóa hay quy đổi ngược. Kiểm tra lại login, khóa Viewer, trình tự thời gian, số hàng v1, trạng thái bơm và tin trùng. Ghi biên bản, không chạy lệnh phá hủy Git hay ghi đè lịch sử.

## Thử quay lui trên bản sao QA

Dùng API backup của SQLite, phục hồi vào tệp khác rồi chạy bộ đọc e0e14ef và bộ đọc v2 (lưu nội bộ) trên bản phục hồi. Mẫu thực QA có 1.800 dòng v2, không có v1. Bộ đọc cũ không thấy các độ cao v2. Thêm duy nhất một fixture 73% bằng bộ ghi cũ trên bản sao. Khi đọc lại, dữ liệu còn 1 dòng v1 và 1.800 dòng v2, integrity_check = ok, hàng cũ không có chiều cao suy diễn. Không thay đổi cơ sở dữ liệu nguồn. Đây là thử tương thích, chưa thực hiện rollback production.
