# Python Simulation Controller · SEN0627

Xem [khởi động Local](../../docs/realistic-flood-design/09_DEMO_SCRIPT.md) và [giao thức SUMP2](../../docs/realistic-flood-design/07_SYSTEM_ARCHITECTURE.md). Launcher Local đặt IOT_LOCAL_DEMO_DIR để chọn Serial RFC2217 cổng 4000, tách runtime và chọn đúng cửa sổ Wokwi. Profile Cloud dùng 4001, chưa được nghiệm thu hoặc triển khai cho v2.

Controller nhận trạng thái ESP32 qua Serial, tích phân lít theo thời gian, đặt khe khí mm ở chân ENV và chờ mẫu mới. ESP32 điều khiển relay. UI Automation chỉ dùng cho công tắc rain1 và mode1. Giữ một tab Wokwi Simulator hiển thị đúng workspace. Khi mất Serial cần đợi mẫu mới. Xem status.json và runtime.jsonl trong thư mục controller của runtime. Sai số chỉ có nghĩa khi có phép đối chiếu đồng bộ.

Lệnh kiểm tra từ gốc dự án là python -m unittest discover -s tools/simulation-controller/tests -v. Muốn xem bảng debug, khởi động Local với -DebugController. Khi đóng bảng, launcher có thể dừng cả phiên Local. Dùng Stop-IoT-Local.ps1 để kết thúc có chủ đích.


Local mặc định 60 mm/h khi công tắc mưa bật. Đặt biến môi trường IOT_SIM_RAIN_MM_H=200 trước khi khởi động dịch vụ để thử quá tải 4 L/s. Local ghi thêm controller/uart.log với thời gian máy, byte UART, seq, uptime, độ trễ và trạng thái. Phao thấp cho phép xét bơm khi h > 8 cm. Tiếp điểm sàn GPIO14 là đầu vào mô phỏng riêng, không thuộc hai công tắc Controller điều khiển. Khi có lệnh mới trong lúc chờ xác nhận UART, Controller nhường lượt ngay sau ACK để tránh lệnh bị hết hạn.
