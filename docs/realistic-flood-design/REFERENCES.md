# Nguồn kỹ thuật và phạm vi sử dụng

Tra cứu ngày 15/12/2026. Thông số thiết bị lấy theo tài liệu hãng liên kết dưới đây. Các kích thước hầm, mưa thiết kế, mức nguy hiểm, vị trí gá, khóa an toàn, lưu lượng bơm và cách mô phỏng là quyết định hoặc giả định của nguyên mẫu.

## Đo mức và lựa chọn thiết bị

- [DFRobot SEN0627, Tech Specs và pinout](https://wiki.dfrobot.com/sen0627/) cho khoảng đo, sai số, bước, tần số, góc, nguồn, bù nhiệt, IP và màu dây. [Trang sản phẩm](https://www.dfrobot.com/product-2855.html) dùng cho giá niêm yết tham khảo, không phải báo giá tại Việt Nam.
- [DFRobot UART Reference](https://wiki.dfrobot.com/sen0627/docs/18084) cho định thời, khung và checksum. [Bản vẽ SEN0627](https://dfimg.dfrobot.com/wiki/17605/SEN0627_ultrasonic-ranging-sensor_dimension_V1.0.jpg) cho kích thước và ren. Cần xác nhận biên điện áp logic riêng.
- [DFRobot SEN0208](https://wiki.dfrobot.com/sen0208/) và [A01NYUB](https://www.dfrobot.com/product-1934.html) dùng để so góc tia và khả năng gặp thành hố.
- [OMRON, Level Controllers Technical Guide](https://www.ia.omron.com/data_pdf/guide/33/levelapparatus_tg_e_8_2.pdf) trình bày phát hiện mức bằng độ dẫn và điện cực.
- [KSB, Ama Drainer N](https://live-commerce-proxy-e2e-sales.ksb.com/rest/v2/ksb/users/anonymous/odata/disfile?application=PDF&checksum=a6a4ac4cc838120c48c7eaa2a9d266fcc776ffcbee67ad063b19c7e9c112f816&documentNumber=2337.51&documentPart=EN&documentType=YTO&documentVersion=05&extension=PDF&mimetype=application%2Fpdf&salesOrg=1072) minh họa điều khiển phao trong bơm thoát nước. Không dùng làm thông số cho hai phao rời chưa chọn mã.
- [Endress+Hauser, Waterpilot FMX21](https://www.endress.com/en/field-instruments-overview/level-measurement/Waterpilot-FMX21) cho cảm biến áp suất cột nước, màng gốm và lựa chọn tín hiệu.
- [VEGA, VEGAPULS C 21 Modbus](https://www.vega.com/api/sitecore/DocumentDownload/Handler?documentContainerId=1006749&documentGroupId=58355&fileExtension=pdf&languageId=2&softwareVersion=&version=13-11-2024) cho nguyên lý radar, thông số và giao tiếp trên bản Modbus.

## Bơm và mưa

- [Grundfos UNILIFT KP, hướng dẫn lắp đặt và vận hành, trang 12](https://api.grundfos.com/literature/Grundfosliterature-1663853.pdf#page=12) mục 4.3 cho bản M, mức tự mồi, giám sát chạy khô và kích thước đầu xả. [Tài liệu KP 150/250/350](https://api.grundfos.com/literature/Grundfosliterature-1663851.pdf#page=13) cho môi chất. [Danh mục 50 Hz](https://api.grundfos.com/literature/Grundfosliterature-6400728.pdf#page=51) chỉ dùng đối chiếu dòng sản phẩm. Chưa có điểm Q–H xác nhận của KP 250-M tại công trình.
- [FHWA HEC-22, Urban Drainage Design Manual](https://www.fhwa.dot.gov/engineering/hydraulics/pubs/10009/10009.pdf#page=55) giải thích phương pháp hợp lý. [McHenry County, bảng hệ số dòng chảy](https://www.mchenrycountyil.gov/home/showpublisheddocument/8770/635761054909770000#page=72) dùng tham khảo mặt bê tông. Không áp dụng các bảng này như quy chuẩn địa phương.

## Vi điều khiển và mô phỏng

- [Espressif, ESP32 DevKitC V4](https://docs.espressif.com/projects/esp-dev-kits/en/latest/esp32/esp32-devkitc/user_guide.html) cho nguồn và chân khả dụng tùy module.
- [Wokwi Supported Hardware](https://docs.wokwi.com/getting-started/supported-hardware) và [HC-SR04](https://docs.wokwi.com/parts/wokwi-hc-sr04) phân biệt phần tử có sẵn và giao thức cần mô phỏng.
- [Wokwi Automation Scenarios](https://docs.wokwi.com/wokwi-ci/automation-scenarios) cho phương án CI khi có môi trường phù hợp. [Custom Chips to WASM](https://docs.wokwi.com/guides/custom-chips-to-wasm) và [Chips API header](https://wokwi.com/api/chips/wokwi-api.h) dùng biên dịch chip.
- [Wokwi project configuration](https://docs.wokwi.com/vscode/project-config), [Serial Monitor](https://docs.wokwi.com/guides/serial-monitor) và [Relay Module](https://docs.wokwi.com/parts/wokwi-relay-module) dùng dựng mạch. Phải kiểm tra thực nghiệm đường ENV, mức tác động và NO/NC khi chạy.
