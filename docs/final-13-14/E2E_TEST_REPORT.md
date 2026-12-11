# Nghiệm thu FINAL 13–14

Ngày 07/12/2026 (UTC+7), ESP32 đang chạy trong Wokwi Cloud với biến trở GPIO34 và controller Python tự động. Web và Android dùng Gateway của EC2 hiện có.

| Ca | Kết quả và bằng chứng |
| --- | --- |
| Mưa, Hysteresis, Web và Mobile đồng bộ | PASS. Công tắc mưa làm nước tự dâng, E01 ở 72,14%, lên 100% khi bơm ON. Sau khi tạnh, bơm tắt ở 39,39%. [Mobile](evidence/mobile-live-flood.png) · [Web](evidence/web-live-flood.jpg) |
| Sửa ngưỡng từ Mobile | PASS. ESP32 ACK 65/35 và ACK trả 70/40. Nhật ký dùng chung có SENT và APPLIED tách riêng. [Ảnh ACK](evidence/mobile-threshold-ack.png) |
| Manual ON/OFF từ Mobile | PASS. Chuyển GPIO25 sang MANUAL và dùng switch Android. Cả hai kết quả APPLIED được lưu. Mực nước dừng ở 28,84% sau OFF. |
| Web đổi chiến lược, Mobile đồng bộ | PASS. Web nhận DRAIN APPLIED; Android hiển thị Auto Drain. Bơm tự rút về 0% rồi tắt. Đã trả Hysteresis 70/40. [Ảnh](evidence/mobile-drain-sync.png) |
| Telegram | PASS. Kho lịch sử có các phản hồi Bot API thật; Telegram Desktop nhận E03/E04 lúc 15:31:42 ở 0%. |
| Ghi lịch sử và tồn tại qua restart | PASS. Cùng khoảng UTC trước và sau restart có **320 mẫu, 36 bản ghi sự kiện** giống nhau. Android cài lại APK giữ phiên lưu cục bộ và đọc được lịch sử từ Cloud. Bản sao SQLite kiểm tra toàn vẹn thành công. |
| Reconnect và khoảng thiếu dữ liệu | PASS cho trường hợp quan sát. Kho sao lưu có 458 mẫu qua 3 phiên, không có nhóm device/source/session/seq trùng. Truy vấn báo 30,008 giây offline quan sát được. Replay trùng được thử ở unit test. |
| Phân quyền | PASS. Anonymous 401, Viewer đọc lịch sử 200 và gửi lệnh bị chặn 403. Operator/Viewer trả cùng thống kê cố định. |
| Web và Mobile dùng chung thống kê | PASS. Cookie Web và Basic HTTPS dùng bởi Mobile trả cùng 12 chỉ số cho một khoảng cố định. Web đã thử lọc ngập, tìm E05, phân trang và nhận tệp CSV; trình duyệt không ghi nhận lỗi JavaScript. [Kết quả](evidence/web-checks.json) |
| Bố cục Web đã chốt | PASS. Web LIVE hiển thị đúng 8 KPI theo thứ tự, 4 cột desktop, 2 biểu đồ và tooltip; lọc Kết nối vẫn có sự kiện, danh sách mặc định ẩn chúng. [Kết quả](evidence/web-layout-final.json) |
| Bố cục Mobile đã chốt | PASS trên APK 1.1.1. Ba tab và 8 KPI hiển thị trên Medium_Phone. Chạm vào cột bơm của mốc 15:30 cho 36,119 giây từ backend. [Lịch sử](evidence/mobile-history.png) · [Tooltip](evidence/mobile-pump-tooltip.png) |
| Tách DEMO khỏi LIVE | PASS. Chạy mô phỏng Web, mực nước DEMO tăng trong khi endpoint thiết bị vẫn ở 0%. Nguồn DEMO bị từ chối tại API lịch sử LIVE. |
| Trực quan 3D trong Android | PASS. WebView đăng nhập qua phiên Web riêng, dựng được mô hình và nhận bản tin LIVE 0%. [Ảnh](evidence/mobile-3d-live.png) |
| Phần cứng Android | Emulator PASS. Samsung A57 và mạng di động trên điện thoại thật **NOT TESTED**. |

Trong khung **15:20:23–15:32:42** giờ Việt Nam, độ bao phủ telemetry **86,5%**, mực nước trung bình **38,87%**, cao nhất **100%**, thấp nhất **0%**. Bơm hoạt động **4 phút 18 giây**, có mưa **3 phút 12 giây**, một lượt ngập và một lần phục hồi, ghép E01–E05 trong **3 phút 56 giây**. [Số liệu trước restart](evidence/cloud-history-before.json) · [Sau restart](evidence/cloud-history-after.json)

Kiểm tra riêng backend và Gateway **40/40** ban đầu; nhánh bổ sung worker và giới hạn phiên chạy lại **6/6** kiểm thử Gateway, lịch sử và auth. Web **84/84** và build production PASS. Flutter analyze sạch, widget/unit **5/5**, APK release ký v2 PASS. Kết quả fixture được dùng để kiểm tra logic, tách với bằng chứng Wokwi LIVE ở trên.
