# Bắt đầu tại đây

**IoT Nhóm 03 · Local V3 · Cảnh báo ngập tầng hầm và tự động bơm**

## 1. Xem nhanh trên Windows

1. Cài [Node.js 22 LTS cho Windows](https://nodejs.org/dist/latest-v22.x/) bằng bộ cài x64.msi. Nếu đã có Node 22, nhấp CHECK-SETUP.cmd để kiểm tra.
2. Vào [Releases](https://github.com/baoan056788/IoT-flood-monitor/releases), chọn bản V3 và tải **IoT-Nhom03-DEMO-Windows-….zip**. Nhấp phải → Extract All. Mở thư mục vừa giải nén.
3. Nhấp đúp **START-DEMO.cmd**. Giữ cửa sổ lệnh mở. Trình duyệt sẽ mở [Web DEMO](http://127.0.0.1:5298/). Chọn Hysteresis rồi bấm bắt đầu. Khi xong, nhấp **STOP.cmd**.

Gói DEMO đã có mô hình 3D, không cần đăng nhập, Wokwi, Python hay Flutter. Máy cần trình duyệt Chrome/Edge hỗ trợ WebGL2. Lần đầu có thể tải cảnh chậm. Chọn chất lượng thấp nếu máy yếu. Dữ liệu được mô phỏng trong trình duyệt. LIVE, đồng bộ Mobile, lịch sử máy chủ và Telegram cần dịch vụ riêng. Nút Telegram không gửi được tin trong gói này.

Nếu tải **Source code** hoặc clone Git, START-DEMO.cmd cần Internet và npm để cài và build lần đầu. Sau khi sửa Web, chạy lại `npm.cmd --prefix web run build`. Có thể kiểm tra ZIP bằng `Get-FileHash .\IoT-Nhom03-DEMO-Windows-*.zip` rồi so với CHECKSUMS.txt trên Release.

## 2. Chạy LIVE với Wokwi từ mã nguồn đầy đủ

1. Tải **Source code (zip)** của cùng Release, giải nén vào đường dẫn ngắn, ví dụ `D:\IoT\Nhom03`. Cài Node.js 22 kèm npm, [Git for Windows](https://git-scm.com/download/win), [Python 3.13](https://www.python.org/downloads/windows/) có Add to PATH, [PowerShell 7](https://github.com/PowerShell/PowerShell/releases) và [VS Code](https://code.visualstudio.com/). Mở lại cửa sổ sau khi cài. Chạy CHECK-SETUP.cmd. Các lệnh node, npm.cmd, python, git, pwsh, code phải hoạt động.
2. Nhấp **START-LIVE.cmd** khi chưa bật Wokwi. Cần Internet. Setup kiểm tra và cài extension PlatformIO IDE và Wokwi, cài các gói, tạo môi trường Python, build esp32dev_qa rồi mở VS Code, Web và Node-RED. Không khởi động thêm controller. Chỉ chạy script từ nguồn đã kiểm tra.
3. Mở [đăng nhập](http://localhost:5173/login/). Dùng **operator** để điều khiển hoặc **viewer** để xem. Mật khẩu riêng do máy tự tạo trong `.runtime\live\local-accounts.json`. Mở bằng Notepad, không gửi tệp hoặc quay màn hình chứa mật khẩu. Chọn LIVE.
4. Trong VS Code mở đúng thư mục chứa wokwi.toml. Ctrl+Shift+P → **Wokwi: Request a New License** nếu chưa có giấy phép cá nhân. Làm theo trình duyệt, cho phép mở lại VS Code, chờ kích hoạt. Ctrl+Shift+P → **Wokwi: Start Simulator**. Giữ tab Simulator hiện và xem Serial trong terminal Wokwi ở 115200 baud. Không mở thêm Serial Monitor chiếm cổng 4000.
5. Chờ Auth PASS, MQTT CONNECTED và ONLINE. Kiểm tra ít nhất ba số seq mới tăng trên Serial và Web, đối chiếu với MQTT và controller như [hướng dẫn V3](docs/V3.md). Chỉ có chữ MQTT đã kết nối vẫn có thể thiếu dữ liệu thiết bị.
6. Dừng Simulator trong VS Code rồi nhấp **STOP.cmd** ở đúng thư mục. Tài khoản và SQLite được giữ lại. STOP gửi yêu cầu dừng cả DEMO và LIVE do thư mục này tạo.

**Phạm vi** · Đây là bản thử nghiệm mô phỏng một hố thu. Chưa nghiệm thu thiết bị thật. Xem [sơ đồ, công tắc, cách thử và xử lý lỗi](docs/V3.md), [kết quả](docs/RESULTS.md) và [hồ sơ thiết kế trong bản nguồn](docs/realistic-flood-design/README.md). Các báo cáo cũ trong hồ sơ phản ánh từng lượt thử riêng.
