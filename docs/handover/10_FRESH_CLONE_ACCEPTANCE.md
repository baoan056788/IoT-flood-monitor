# Nghiệm thu clone độc lập

Đã git clone từ GitHub private vào thư mục khác trên cùng Windows tại SHA e69f8296e59fa55cb96f92560ccf581f6730553e. Sau đó đưa inventory source từ bản sao local vào nhánh bàn giao. Runtime thử nghiệm nằm riêng, dùng giá trị thiết bị giả. Probe SSH dùng thông tin được cấp của chủ dự án. Không mở Wokwi LIVE hoặc publish MQTT trong lần thử này.

~~~powershell
npm.cmd --prefix web ci
npm.cmd --prefix web test
npm.cmd --prefix web run build
npm.cmd --prefix node-red ci
Push-Location node-red
node --test tests/*.test.mjs cloud/*.test.mjs
Pop-Location
python -m unittest discover -s tools/simulation-controller/tests
node tests/firmware/validate.mjs
pio run -e esp32dev_qa
Push-Location mobile
flutter pub get
flutter analyze
flutter test
Pop-Location
~~~

[Kết quả chạy](EVIDENCE.md). Điều kiện nghiệm thu còn lại là tải phiên bản nhánh được duyệt từ GitHub, thực hiện cài đặt bằng danh tính thành viên trên laptop riêng, xác minh license Wokwi và chạy các mục LIVE A–I.
