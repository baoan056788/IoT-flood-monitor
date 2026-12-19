# Kết quả bàn giao V3

Bản thử nghiệm Local. Không dùng cho bơm thật. Xem [cách thử](V3.md) và [danh mục nguồn](MANIFEST.txt).

| Hạng mục | Kết quả |
|---|---|
| Web | 100/100, build Vite và tải lại Chrome đạt |
| Node-RED và Gateway | 53/53 |
| Python | 14/14 |
| ESP32 | esp32dev_qa build đạt, 36 kiểm tra tĩnh |
| C++ và chip | sensor và pump-control đạt, gồm khóa khô và phao dự phòng. WASM bỏ debug, 17/17 ca host đạt |
| Flutter | 8/8 widget, analyzer còn 3 thông báo deprecated. Chưa thử APK |
| DEMO | 0→30→42→48→30→24 cm cho tắt/tắt/bật/bật/bật/tắt. Hố khô và tiếp điểm ướt kiểm tra bằng test Web |
| Cảnh 3D | 60/61/90 cm đều đầy 100%, ngập 0/1/30 cm. floorWaterVisible false/true/true và Y 0,04/0,05/0,34 m |
| Quá tải | Vào 4,0, bơm 1,5, dư 2,5 L/s |
| LIVE trên phiên V3 gốc đã khởi động lại | MQTT và Web cùng seq 98/99/100, sensorSampleSeq khớp UART 67/68/69. Chưa chạy LIVE ở bản clone do trùng cổng |
| Chưa thử | Telegram thật, thiết bị thực, APK, cài mới LIVE trên máy khác |

**Lỗi LIVE đã ghi nhận trong lượt trước.** Đang bơm ở 48 cm trong Hysteresis, đặt ngay 30 cm. Bước nhảy có thể gây UNSTABLE và SENSOR_LOCK làm bơm tắt thay vì giữ bật. Thử hạ dần để đối chiếu. Giữ nguyên thuật toán. Không suy diễn từ DEMO sang LIVE.

Không đóng gói tài khoản, định danh máy, ảnh Telegram, hồ sơ triển khai cũ, nhật ký, dữ liệu SQLite, cache, SDK, license Wokwi và cấu hình riêng. Các bằng chứng gốc trong hồ sơ thiết kế chỉ lưu nội bộ. Dùng tài liệu ở gốc để chạy bản này.
