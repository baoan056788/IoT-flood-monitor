# Release candidate FINAL 08

> Bản GitHub bàn giao source, test, tài liệu kỹ thuật và một số bản tóm tắt QA đã lọc. Các liên kết lịch sử đến ảnh, log và capture thô trỏ tới bằng chứng lưu ở workspace local.

> Cập nhật FINAL 09: [Giao diện cuối và trạng thái gate mới nhất](FINAL-UI-POLISH.md). Lượt sau đã xác nhận render soak và bật/tắt GPIO26 khi broker mất. Các dòng dưới ghi trạng thái trước đợt UI polish.

**TASK 07 PASS. TASK 08 PARTIAL.** Source đóng gói được cho QA local. Chờ browser và kết quả còn thiếu trước khi chốt release.

Web cuối bổ sung thang ngập DEMO và ghi nhận nước dư tại 100%. Xem [đo hình học, công thức và WL01–WL14](WATER_VISUALIZATION.md). Ảnh mốc và render soak cần đo lại trên phiên bản này.

| Kiểm tra | Kết quả và phạm vi |
|---|---|
| Firmware, 4 tầng MQTT, DEMO engine | Kết quả lịch sử đã PASS. Firmware/diagram và engine vẫn dùng source đã kiểm tra. |
| Serial thật | Đã ghi initialization firmware, Wi-Fi, MQTT/auth và trạng thái định kỳ qua RFC2217. Cặp ACK/collect tách riêng ở `before-mqtt-loss.json`. |
| L20 | INCONCLUSIVE. Broker QA đã dừng trong khi timer Wokwi chạy, nhưng LED khuất và Serial ngừng cập nhật. Lần khôi phục đầu chưa thấy collect. Wokwi ONLINE lại sau reload và khởi động riêng. |
| Email Inbox E01–E05 | 8 thư thực tế trên cấu hình trước quản lý danh sách. Chống spam 20 mẫu/38,19 giây. |
| EM01–EM15 | Phủ bằng test store/API/transport và runtime kiểm tra nhập danh sách cũ, tải lại, tắt, để trống, khôi phục và restart. |
| EM16 | Chờ kiểm tra Web Desktop và Mobile 390px thủ công. |
| EM17 | 28 test notification cũ nằm trong 33/33 test Node-RED PASS. Web 69/69 và build PASS. |
| EM18–EM19 | SMTP chấp nhận E02 từ Wokwi AUTO DRAIN 0,1% đến đúng một người nhận đã lưu. Chờ xác nhận Inbox cho thư mới. Xóa người nhận trước sự kiện bơm OFF/hết nước đã chặn gửi trong runtime thật. Khôi phục danh sách không phát lại. Kiểm thử nhiều hộp thư cần thêm địa chỉ được phép. [Bằng chứng SMTP](closure-20261203/evidence/recipients/wokwi-smtp.json). |
| EM20 | Runtime anti-spam lịch sử PASS, regression phát hiện sự kiện và queue PASS. |
| Browser và ≥600 giây render | Chờ người dùng chạy trên trang QA. Không có bằng chứng runtime hợp lệ tại lúc tạo báo cáo. |

## File bàn giao

- Source firmware, profile Wokwi QA, diagram, Web/GLB và các manifest package/lock.
- Node-RED flow và generator, service notification, API/store, template example rỗng, script QA và regression.
- README, kiến trúc, runbook, ma trận, [hướng dẫn browser](BROWSER_MANUAL.md), [sơ đồ](CLOSURE_DIAGRAMS.md), [nguyên liệu Word/PowerPoint](RELEASE_MATERIAL.md), evidence đã xác minh và hashes.
- Loại khỏi Git `.env`, `include/secrets.h`, `.runtime` (gồm địa chỉ người nhận), thư mục build, `node_modules`, log thô có dữ liệu riêng tư, ảnh chứa tài khoản và ảnh bắt nhầm cửa sổ. Video thực tế chưa có.

Ảnh circuit đã xác minh trong thư mục evidence lịch sử. Bảng chỉ mục nằm ở [ASSETS.md](closure-20261203/ASSETS.md). Không dùng ảnh lịch sử làm ảnh giao diện quản lý Email mới.

[Source hashes và hash firmware build](closure-20261203/evidence/source-hashes.json), [Git status](closure-20261203/evidence/git-status.txt), [manifest bằng chứng](closure-20261203/evidence/evidence-manifest.json), [kiểm tra credential](closure-20261203/evidence/credential-check.json). Phiên regression đầu đã ghi lại `evidence/pipeline.json` theo đường dẫn mặc định cũ. Test hiện ghi file mới trong thư mục runtime của từng lượt. Các bằng chứng Wokwi và Inbox vẫn ở thư mục riêng.

Khi bảo vệ, chạy broker/Node-RED/Web theo [runbook](RUNBOOK.md). Trình diễn DEMO độc lập trước, sau đó Wokwi LIVE, ACK và thiết lập Email. Chỉ tạo cảnh báo mới nếu đã xác nhận người nhận cho buổi trình diễn.
