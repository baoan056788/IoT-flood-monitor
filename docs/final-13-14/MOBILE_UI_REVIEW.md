# Duyệt giao diện Mobile

Material 3 dùng header xanh đậm, nền xanh xám nhạt, card trắng và ba tab **Trang chủ**, **Lịch sử**, **Cài đặt**. Giao diện dùng số liệu thực từ API; màn hình Lịch sử chỉ có một ngày có dữ liệu vì hệ thống mới bắt đầu lưu. Các chức năng trên mockup như chỉnh Collect và xóa lịch sử không xuất hiện trong app.

Màn hình Lịch sử chốt lưới 2 cột × 4 hàng, biểu đồ đường mực nước và biểu đồ cột thời gian chạy bơm. Chạm điểm hoặc cột để xem thời gian và giá trị. Khoảng thiếu dữ liệu để trống. Sự kiện kết nối xem qua bộ lọc **Kết nối**.

- [Đăng nhập](evidence/mobile-login.png) · [Trang chủ](evidence/mobile-home.png) · [Lịch sử](evidence/mobile-history.png) · [Biểu đồ lịch sử](evidence/mobile-history-charts.png) · [Cài đặt](evidence/mobile-settings.png)
- [Mobile LIVE 100%](evidence/mobile-live-flood.png) · [Web LIVE 100%](evidence/web-live-flood.jpg) · [Web Lịch sử & Thống kê](evidence/web-history.png)
- [Mốc mực nước trên Mobile](evidence/mobile-history-tooltip.png) · [Tooltip thời gian bơm trên Mobile](evidence/mobile-pump-tooltip.png)
- [ESP32 xác nhận ngưỡng 65/35](evidence/mobile-threshold-ack.png) · [Mobile nhận chiến lược Auto Drain từ Web](evidence/mobile-drain-sync.png)

Widget test chạy ở 320, 390 và 430 dp. Android Emulator Medium_Phone cài APK release và đã dùng cho thao tác thực. Samsung A57 chưa có trong danh sách thiết bị kết nối để nghiệm thu.
