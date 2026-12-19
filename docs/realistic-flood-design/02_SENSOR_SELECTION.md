# 02 · Chọn phép đo trước khi chọn linh kiện mô phỏng

Mục tiêu là đo liên tục từ đáy đến khi sàn ngập 30 cm, có hai phao kiểm tra giới hạn và tiếp điểm sàn riêng và đủ khoảng trống trong hố 1,20 m. Các nguồn chi tiết và bản vẽ ở [danh mục tài liệu](REFERENCES.md). Chi phí tương đối chỉ dùng sàng lọc. Dấu “chưa xác nhận” yêu cầu hỏi nhà cung cấp trước khi chốt mua.

| Phương án | Đại lượng, phạm vi và độ phân biệt | Ràng buộc lắp đặt, môi trường | Nguồn, tín hiệu, chi phí, Wokwi |
|---|---|---|---|
| Điện cực với Omron 61F | Dẫn điện giữa que, báo tại mốc đặt que. Độ lặp phụ thuộc độ dẫn, bám bẩn và khoảng cách. Không có góc tia | Nước bẩn dẫn điện tốt nhưng cặn, màng ẩm có thể nối giả. Vệ sinh, kiểm tra ăn mòn và cách điện | Dùng bộ điều khiển theo phiên bản, cách ly đầu ra tiếp điểm. Giá tùy bộ. Wokwi dùng công tắc |
| Phao mức, ví dụ cụm KSB Ama Drainer N | Lực nổi đổi trạng thái. Mốc và độ trễ cơ khí tùy kiểu và hành trình. Không có độ phân giải cm liên tục | Cần khoảng xoay hoặc dẫn hướng. Rác, sóng và bùn có thể kẹt phao. Thử nâng hạ, kiểm tra cáp và tiếp điểm | Chọn phao tiếp điểm khô riêng, đầu vào kéo lên 3,3 V. Chi phí tương đối thấp. Wokwi dùng chân số. Không lấy điện động cơ từ phao KSB đưa vào GPIO |
| Thủy tĩnh Endress+Hauser Waterpilot FMX21 | Đầu dò chìm, màng gốm. Chọn thang bao 0–0,9 m nước và dự phòng, kiểm tra span, sai số và ADC theo mã đặt hàng. Không phụ thuộc vùng mù âm | Chịu môi trường ngập theo cấu hình. Ít nhạy bọt. Cặn phủ màng, thay đổi mật độ, nước vào đường thông khí gây lệch. Phải nhấc đầu dò để bảo trì | Bản 4–20 mA cần nguồn vòng, bộ thu cách ly và ADC. Chi phí cao hơn cho cả vòng. Mô phỏng dòng và ADC riêng |
| Siêu âm DFRobot SEN0627 | Đo thời gian bay qua khí, 25–800 cm, ±2 cm, bước 1 cm, 15°. Chưa xác nhận độ lặp riêng | Đầu IP67, tránh ngập đầu, giọt ngưng, bọt, hơi và bề mặt xiên. Không ngâm đầu trong bùn. Lau mặt và kiểm tra tia | 3,3–5 V, dưới 15 mA, UART. Giá trang hãng 149 USD tại lúc tra, chưa gồm vận chuyển. Custom Chip |
| Radar VEGA VEGAPULS C 21 | Radar 80 GHz, xử lý tín hiệu phản xạ, tới 15 m, góc 8°, sai lệch công bố ≤2 mm. Cần kiểm tra cự ly tối thiểu, vùng gần và cấu hình echo của đúng phiên bản | Chùm hẹp, ít phụ thuộc nhiệt độ không khí. Vẫn cần tránh vật cản, bám dính và phản xạ giả, kiểm tra bọt và độ kín theo mã | Bản Modbus dùng nguồn DC theo manual và transceiver EIA-485 cách ly, phần mềm Modbus. Phải báo giá, cần giả lập thanh ghi |

Không gán tuổi thọ, cấp IP, độ lặp, độ phân giải hoặc sai số chưa được xác minh cho cả một nhóm thiết bị. Với mọi phương án, tuổi thọ thực phụ thuộc chu kỳ, độ kín cáp, hóa chất, vệ sinh và khả năng thay thế. Kiểm tra sau mưa lớn và thử định kỳ theo vận hành. Đầu IP67 không chứng nhận cả tủ hay mối nối ngập liên tục.

**Phương án thủy tĩnh dự phòng.** Với đầu đo ở cao độ z₀, áp suất tương đối P = ρg(z − z₀), z = z₀ + P/(ρg), dùng Pa, kg/m³, m/s² và m. Nếu z₀ cao hơn đáy để tránh bùn thì có đoạn thấp không đo được. Cần cáp thông khí khô hoặc trừ áp suất khí quyển đồng thời. Với nước 1.000 kg/m³, cột 0,9 m xấp xỉ 8,83 kPa. Sai số mật độ 2% gây sai số chiều cao xấp xỉ 2%. Đây là ứng viên tốt nếu hơi hoặc bọt gây mất echo kéo dài.

## Quyết định cho nguyên mẫu

Chọn [DFRobot SEN0627](https://wiki.dfrobot.com/sen0627/) và hai phao riêng. Trên vùng cần bảo vệ, khe khí giảm từ 150 xuống 60 cm, còn cách biên gần 35 cm tại báo động. Nếu coi 15° hãng công bố là góc toàn phần, bán kính lớn nhất 150 tan(7,5°) ≈ 19,75 cm, nhỏ hơn khoảng đến thành gần nhất 29 cm. Biên chỉ khoảng 9 cm, cần thử cả nắp và sai lệch lắp. SEN0208 loại 60° và A01NYUB có loa 55° cho bán kính tương ứng khoảng 87 và 78 cm tại đáy, dễ gặp thành. HC-SR04 trên Wokwi dùng Trigger/Echo, không chứng minh độ kín hay giao thức của SEN0627.

Lựa chọn này vừa đủ cho điều khiển mức trong hố, tích hợp UART đơn giản, giảm tiếp xúc bùn. Không đủ để khẳng định chắc chắn ngập 1 cm. Bổ sung đầu báo sàn tại điểm thấp, thử với rãnh tắc và kiểm tra echo tại chỗ. Phao cao ở h = 58 cm chỉ báo sát tràn. Chưa chốt mã phao, đặc tính cơ, điện áp logic UART và sai số toàn hệ thống.

## Tương đương mô phỏng

Không thấy SEN0627 tích hợp trong [danh mục Wokwi](https://docs.wokwi.com/getting-started/supported-hardware). [Chip](../../sump.chip.c) nhận khe khí mm, làm tròn tới cm, chờ cạnh xuống và phát 4 byte sau 950 ms. Hai chân số dùng chung môi trường. Mô hình không mô phỏng âm học, nhiễu điện, độ trễ phao, nhiệt độ, sai lệch cơ hay hỏng độc lập thực. [Thử trên máy](08_TEST_AND_ACCEPTANCE_REPORT.md) xác nhận WASM và bộ giải mã C++. Đã đối chiếu chân trên Wokwi và ghi lại UART thực trong mô phỏng (lưu nội bộ).

## Đánh giá ba vị trí và giới hạn đo

| Phương án | Hình học và quyết định |
|---|---|
| A · H = 150 cm | Giữ mặt phát ở cao độ +90 cm so với sàn, trên hố, cách tâm theo X −31 cm và Z +28 cm. Giới hạn gần d = 25 cm tại h = 125 cm, sàn ngập 65 cm. Từ h > 125 chưa chạm đầu nhưng đã vào vùng mù. Từ h = 150 có nguy cơ ngập đầu. IP67 không bảo đảm đo xuyên nước |
| B · H = 250 cm | Trần còn 96 cm. Giới hạn lý thuyết h = 225 cm. Tại đáy, bán kính danh định 32,9 cm vượt khoảng 29 cm đến thành. Tại miệng hố, bán kính 25 cm. Cần dời gá, trụ, khảo sát tia với đường ống và bơm, khó tiếp cận hơn. Để đo tới h = 346 cần H ≥ 371 cm, vượt trần nếu đặt trực tiếp bên trong |
| C · A cộng bảo vệ riêng | Chọn cho mô hình. Hai phao giám sát hố. Tiếp điểm báo nước cục bộ ở sàn. Nếu cần xác nhận mức cao khi mất đầu chính từ lúc khởi động, cần thêm đầu cao độc lập tại z = +30 cm hoặc radar thứ hai. Phao 58 cm không định lượng được mức này |

**Kiểm tra khoảng trống.** Trong [cảnh 3D](../../web/src/scene-devices.js), trục ở (3,69 m, 3,08 m). Từ trục tới mép trụ là 26 − 1,25 = 24,75 cm. Tới tâm [bơm và ống đứng](../../web/src/scene.js) là √(31² + 28²) ≈ 41,77 cm. Trừ bán kính đế bơm 14,3 cm hoặc ống 4,4 cm còn 27,47 hoặc 37,37 cm. So với tia rộng nhất 19,75 cm, các khoảng dư lần lượt khoảng 5,0 cm ở trụ, 7,7 cm ở bơm, 17,6 cm ở ống và 9,25 cm ở thành gần nhất. Ở miệng hố, bán kính lý tưởng 90 tan(7,5°) ≈ 11,85 cm. Đường âm qua nắp phải chừa thêm dung sai gá và nghiêng.

Hãng ghi “Angle 15°” nhưng không cho biên dạng phản xạ theo mục tiêu trong bảng thông số. Nếu 15° là nửa góc thì bán kính đáy đạt 40,2 cm, có thể gặp thành và trụ. Cần thử echo đáy khô và từng cao độ trước khi duyệt vị trí lắp thật. Dây đi lên trên miệng phát rồi về phía trụ. Vị trí phao ở phía đối diện, bơm và đường đẩy phải nằm ngoài vùng quét. Tia thực có búp phụ. Kiểm tra từng vị trí bằng thước, mặt nước tĩnh, sóng do dòng vào, bọt, cặn, nắp và lúc bơm chạy. Bố trí gá tháo được từ lối bảo trì.

## Đầu báo ngập sàn

| Công nghệ | Ưu điểm | Giới hạn |
|---|---|---|
| Đầu điểm [Omron F03-16PS](https://www.ia.omron.com/data_pdf/cat/f03-16ps_ds_e_4_2_csm528.pdf?id=568#page=1) | Điện cực SUS304 gắn cố định, thay rời, phù hợp vị trí trũng đã biết | Chỉ phát hiện nước dẫn điện chạm đủ điện cực tại chỗ |
| Điện cực que với rơ-le mức | Có thể bố trí nhiều cao độ trong hố | Cần đầu chung, gá và vệ sinh. Khó giữ khe đo nhỏ sát sàn, điện cực PCB để DC liên tục có nguy cơ ăn mòn |
| Cáp [TraceTek TT1000](https://cdn.chemelex.com/Product%20Documents/Installation%20Manuals/RAYCHEM-IM-H53813-TraceTecTTC1-EN.pdf#page=7) | Theo dõi dọc tuyến nước vào, hữu ích khi có nhiều điểm trũng | Bảo vệ khỏi bánh xe, kẹp cáp và bẩn. Cần bộ giám sát tương thích |
| Phao cơ | Dễ kiểm tra bằng tác động cơ, không phụ thuộc độ dẫn | Hành trình và không gian nổi không phù hợp lớp nước mỏng. Dùng tại hố |

Chọn F03-16PS với [K7L-AT50](https://www.ia.omron.com/products/family/564/specification.html), loại thường tương thích đầu điểm, kích thích xoay chiều, ngõ ra transistor. Đặt sát mặt sàn bên cạnh rãnh tại vị trí thấp đã khảo sát, ngoài vệt bánh và tránh tia nước bắn. Thử dải 0 (0–250 kΩ) với điện trở chuẩn 100 kΩ làm điểm điều chỉnh ban đầu. Mục tiêu tác động khi điện trở cầu nước giảm qua ngưỡng chỉnh. Ghi điện trở khô, ướt, độ sâu lúc tác động và nhả, thời gian đáp ứng bằng nước tại chỗ. Chọn lại ngưỡng nếu không phân biệt được cặn ẩm với nước, thử lại sau vệ sinh. [Hướng dẫn hãng](https://www.ia.omron.com/data_pdf/cat/k7l_n211-e1_6_7_csm1050158.pdf?id=1819#page=18) lưu ý lượng nhỏ có thể không được phát hiện. Không cam kết ngưỡng 1 mm hay 1 cm. Đầu báo khô không loại trừ ngập ở chỗ khác hoặc đứt dây.
