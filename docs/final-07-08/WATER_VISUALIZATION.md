# Hiển thị cao độ nước trong Web 3D

## Đối chiếu GLB và hình học

Three.js dùng trục Y thẳng đứng. Đã đọc node transform và POSITION của `residence.glb` và `suv.glb`, đối chiếu với `build-assets.py` và phép đặt xe trong `architectural-assets.js`.

| Hình học | Cao độ hoặc kích thước mô hình |
|---|---|
| Sàn kết cấu, đường chuẩn hiển thị | Đỉnh slab danh định Y=0,02 m. Mặt chuẩn của mesh nước giữ Y=0,04 m để tách mặt sàn. |
| Hố thu | Lòng 1,20 × 1,20 m, tâm X/Z=(4, 2,8), đáy Y=−0,56 m theo liner/sump cut. Đầu hút Y=−0,51 m. |
| Khối nước sàn | 10,10 × 8,10 m, X=±5,05 và Z=±4,05 m. Mép trong tường trái/phải khoảng X=−5,10/+5,125 m; mặt tường sau Z≈−4,14 m, mép trong curb Z≈4,15 m. |
| Dầm và trần | Mặt dưới dầm thấp Y=3,25 m, đèn xuống tới Y≈3,1225 m. Mặt dưới soffit danh định Y=3,43 m. |
| SUV và bơm | SUV dài 4,55 m sau scale hiện có, đáy Y=0,03 m, nóc bounding box khoảng Y=1,77 m. Bơm có gốc (4, −0,48, 2,8). Vị trí, kích thước và mesh giữ nguyên. |
| Dốc, cửa cắt lớp và thoát nước | Trục dốc bên trái X≈−6,95 m nằm ngoài mesh nước. Tâm tấm dốc cao nhất/thấp nhất lần lượt Y=3,35/0,305 m; lưới thu ở Y≈0,32 m. Mép cắt phía trước có curb thấp, dùng để thấy nội thất trong cảnh. GLB không mô tả một bể kín hay đường thoát tràn đủ để tính năng lực thoát thực. |

Giới hạn DEMO **Y=2,90 m** là giới hạn trực quan của khoang cắt lớp, cao hơn nóc xe và thấp hơn đèn, dầm và tầng trên. Đỉnh sóng tối đa Y=2,912 m. Khối nước chỉ nằm trong footprint khoang. Không dựng luồng tràn lên dốc hay qua tường.

## Công thức và mốc so sánh

Với p giới hạn trong [0,100], công thức cũ là **Y = −0,56 + 1,20 × p/100**. Sàn bắt đầu hiện nước trên 50%, mức 100% chỉ sâu 0,60 m trên mặt chuẩn.

DEMO mới dùng hai đoạn liên tục. Từ 0 đến 10%, **Y = −0,56 + 0,60 × p/10** cho hố thu. Từ 10 đến 100%, **Y = 0,04 + 2,86 × (p−10)/90**. Sóng giảm biên độ khi lớp nước rất mỏng. 0% ẩn cả nước trong hố thu và nước trên sàn. Gauge không gian và mặt nước dùng cùng công thức. Gauge phần trăm, biểu đồ và thuật toán bơm cùng đọc p.

| p | Y cũ (m) | Y DEMO mới (m) | Sâu trên sàn DEMO (m) |
|---:|---:|---:|---:|
| 0% | −0,560 | −0,560 | 0 |
| 25% | −0,260 | 0,517 | 0,477 |
| 40% | −0,080 | 0,993 | 0,953 |
| 50% | 0,040 | 1,311 | 1,271 |
| 70% | 0,280 | 1,947 | 1,907 |
| 85% | 0,460 | 2,423 | 2,383 |
| 100% | 0,640 | 2,900 | 2,860 |

LIVE dùng p nguyên từ collect và giữ công thức minh họa cũ. Chiều sâu 3D trong LIVE chưa được hiệu chuẩn. Các phép tính thể tích cũ trong model giữ vai trò tham chiếu của mô hình điều khiển, trong đó có mức dư đầu hút MANUAL. Thang hình học DEMO mới tách khỏi phép tính đó. Ngưỡng 70/40, AUTO DRAIN và MANUAL giữ nguyên ý nghĩa điều khiển phần trăm.

## Cân bằng khi đạt giới hạn

Ở mỗi bước Δt=0,05 giây, **dư = max(0, (Q vào − Q bơm) × Δt − (100−p))**. Mức sau bước bằng p cộng chênh lệch lượng vào/ra và trừ dư. Web hiện tốc độ dư của bước và tổng dư từ lúc reset. Tại 100% với mưa 100% và bơm ON, Q vào 8, Q bơm 4 và dư 4 điểm phần trăm/giây. Khi tạnh, dư về 0 và AUTO DRAIN rút đến 0%. Dư là phần vượt sức chứa chuẩn hóa của DEMO. Chưa có vị trí xả tràn hay lưu lượng thể tích thực.

## Nghiệm thu theo phạm vi

| Gate | Bằng chứng |
|---|---|
| WL01–WL05 | Cao độ và giới hạn PASS ở test dữ liệu. Còn quan sát nước quanh bánh và thân xe trên browser. |
| WL06–WL08 | PASS test cân bằng qua bước chạm trần, tràn liên tục, DRAIN về 0 và regression 70/40. |
| WL09–WL10 | Gauge/mesh dùng chung hàm và lịch sử ghi ngay khi chỉnh p. Đã kiểm tra biên tọa độ và biên độ sóng. Còn đối chiếu bằng ảnh/WebGL. |
| WL11 | PASS regression LIVE contract và quy đổi cũ. Chờ kiểm tra Web LIVE bằng Wokwi trên bản cuối. |
| WL12 | Email và API có kết quả regression và Wokwi từ lượt trước. Nav Settings vẫn giữ nút quản lý người nhận. Chờ browser regression giao diện. |
| WL13–WL14 | PASS regression kịch bản và build. Guided/Full/Reset trực quan chờ kiểm tra browser. |

[Test và build](water-visualization-20261203/). Lượt này chưa có ảnh trước/sau đúng các mức yêu cầu. Không dùng ảnh cũ ở mức khác hoặc ảnh dựng làm bằng chứng. Thực hiện [quy trình browser](BROWSER_MANUAL.md) cho Web cuối, thu ảnh mốc nước và render soak riêng.
