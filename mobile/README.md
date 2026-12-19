# IoT Chống Ngập · Flutter Android

Ứng dụng HUIT Nhóm 03 gồm Trang chủ LIVE/DEMO, Lịch sử và Cài đặt. Gateway mặc định là `https://gateway.example.invalid`. Dùng tài khoản Operator hoặc Viewer của hệ thống. Android secure storage lưu phiên kết nối theo cấu hình tự động. Chọn DEMO trên Trang chủ để tham gia phiên mô phỏng chung với Web Cloud, nơi hiển thị mô hình 3D.

```powershell
flutter pub get
flutter analyze
flutter test
flutter run
```

Build release với khóa ký Android của nhóm. Đặt đường dẫn keystore và mật khẩu trong biến môi trường `IOT_ANDROID_KEYSTORE` và `IOT_ANDROID_KEY_PASSWORD` ngoài Git, sau đó chạy `flutter build apk --release`. Có thể dùng `--dart-define=IOT_ORIGIN=https://...` để thay máy chủ mặc định; người dùng vẫn có thể sửa địa chỉ trong Cài đặt.

[Lịch sử và thống kê](../docs/final-13-14/API_CONTRACT.md) · [Bằng chứng UI](../docs/final-13-14/MOBILE_UI_REVIEW.md)
