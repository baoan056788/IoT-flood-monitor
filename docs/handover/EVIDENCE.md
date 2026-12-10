# Bằng chứng kiểm tra ngày 10/12/2026

Số liệu dưới đây được lấy từ lệnh đã chạy trong phiên bàn giao. Các test cách ly dùng dữ liệu giả, còn phép thử HTTPS, SSH, backup và đối chiếu hash chạy với AWS thật.

| Lệnh hoặc phép thử | Kết quả |
|---|---|
| npm test trong Web | 86 đạt, 0 lỗi |
| vite build | Thành công; cảnh báo chunk Three.js lớn hơn 500 kB |
| node --test tests/*.test.mjs cloud/*.test.mjs | 45 đạt, 0 lỗi. Bao gồm pipeline Node-RED/MQTT cách ly, quyền, ACK, SQLite, Telegram, điều khiển môi trường và phân quyền tài khoản thêm. |
| python -m unittest discover | 7 đạt, 0 lỗi |
| tests/firmware/validate.mjs | 21 điều kiện tĩnh đạt |
| pio run -e esp32dev_qa | Build thành công |
| Setup-Team-Environment.ps1 | Cài dependency từ cả hai npm lockfile, dựng venv với pyserial 3.5 và comtypes 1.5.0 |
| Initialize-Team-Config.ps1 | Xác thực SSH với host key đã ghim và có listener local, chạy 7 test Python. Build Cloud với dữ liệu giả tạo BIN 779.184 byte và ELF 11.807.864 byte. Không dùng firmware giả để publish LIVE. |
| Start/Check/Stop với -NoOpen | Từ chối khi thiếu xác nhận ca. Kiểm tra thấy tunnel, TCP relay và heartbeat cục bộ. Lần chạy Start thứ hai dùng phiên đang có. Stop đóng listener. |
| Open-NodeRED-Editor.ps1 -ProbeOnly | Từ chối mở Editor production khi phát hiện chưa bật mật khẩu Editor, tunnel probe đã đóng. |
| Node-RED Editor cách ly với adminAuth | Anonymous bị từ chối đọc flow. Tài khoản read đăng nhập và đọc được flow, bị từ chối Deploy. |
| flutter pub get, analyze, test | Cài gói thành công, analyze không báo issue, 5 widget tests đạt. Flutter doctor ghi nhận một số Android license chưa được chấp nhận. |
| HTTPS / và /download/ | 200 sau redirect cho Web, 200 trang tải, xác minh TLS thành công |
| GET /api/history anonymous | 401 |
| Đọc APK | 69 mục trong ZIP. Bản tải 50.986.882 byte, SHA-256 trùng EC2, apksigner xác minh chữ ký V2 và một signer. |
| SQLite | Snapshot kiểm tra toàn vẹn trả về ok; tar cấu hình liệt kê thành công. |
| Secret scan | Quét source ứng viên, 25 commit/461 blob lịch sử ban đầu, Web dist và nội dung giải nén APK theo mẫu nhận diện. Xác nhận mật khẩu thiết bị hiện hành tồn tại trong lịch sử. Web dist và APK không khớp các mẫu đã dùng. |

Log test đầy đủ từ fresh clone GitHub gồm Setup, Web/Vite, Node-RED/Gateway, firmware, Editor và Flutter được lưu trong thư mục kiểm chứng riêng trên Windows. [Đối chiếu hash sản phẩm](09_CLOUD_DEPLOYMENT.md) · [Checksum backup](02_BACKUP_AND_ROLLBACK.md)
