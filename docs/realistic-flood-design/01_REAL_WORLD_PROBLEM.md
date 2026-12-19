# 01 · Một hầm để xe có dốc hở và một hố thu

**Phạm vi thiết kế ngày 15/12/2026.** Nhà ở có hầm để xe dưới cốt đường. Mưa từ dốc và sân lát 80 m² đổ xuống rãnh ngang chân dốc. Rãnh có giỏ chắn rác tháo được dẫn về hố. Sàn dự kiến tạo dốc cục bộ khoảng 1% về rãnh. Bơm chìm đẩy nước qua khớp tháo, van một chiều và van cô lập đến điểm xả được phép, có biện pháp chống chảy ngược. Cần khảo sát cao độ xả, khả năng thoát của cống, nước từ đường tràn vào và đường tràn khẩn cấp. Chưa có số đo công trình.

## Mặt bằng nguyên lý

~~~text
                 10,10 m theo trục X
       ┌──────────────────────────────────────────┐
       │ Tủ điều khiển ở vách khô, cáp đi cao    │
       │                                          │
8,10 m │                gốc (0,0)                 │
theo Z │                     ↘ hướng dốc          │
cảnh   │                               ┌─1,20 m─┐ │ → ống xả
       │  rãnh chắn ngang → giỏ lọc →  │       H│ │
       │  ═══════════════════════════  │ S  B  L│ │
       └───────↑───────────────────────┴────────┴─┘
          dốc từ sân              hố vuông 1,20 m
~~~

S là trục siêu âm, B là bơm, L/H là hai phao. Sơ đồ chỉ hướng thu và xả, không dùng để lấy kích thước thi công. Tâm hố trong cảnh ở X = 4,00 m và Z = 2,80 m. Trục đo lệch tâm hố (−0,31 m, +0,28 m). Chừa lỗ thông âm có bảo vệ qua nắp, tránh tia nước và các thanh ngang. Đặt bơm, dây phao, ống và giá đỡ ngoài chùm âm.

## Mặt cắt quy ước

~~~text
 z (cm)    h (cm)     mặt cắt qua hố và vùng sàn thông nước
 +314              tủ ESP32 ở vách khô tầng trên
 +286        346   ─────────────────────────── trần, cao 2,86 m trên sàn
  +90        150                       [S] ↓ trục đứng, H = 150 cm
  +65        125   · · · · · · · · · · · · · giới hạn gần d = 25 cm
  +30         90   ─────────────────────────── ngập nguy hiểm giả định
   +1         61   ─────────────────────────── sàn ngập 1 cm
    0         60   ════════════════╗       ╔══ miệng hố, đầy, độ sâu sàn 0
   −2         58                   ║     H ║   phao cao
  −18         42                   ║   ↓   ║   ON mặc định
  −36         24                   ║       ║   OFF mặc định
  −42         18                   ║       ║   ON Drain
  −48         12                   ║       ║   dừng thấp
  −52          8                   ║ L   B ║   phao thấp
  −55          5                   ║     ↑ ║   cửa hút giả định
  −60          0                   ╚═══════╝   đáy
                                   ← 1,20 m →
~~~

Giữ kích thước từ [mô hình Web](../../web/src/water-model.js) để phép đo và hình ảnh dùng chung một hệ quy chiếu. Sàn ở Y = 0,04 m, đáy −0,56 m, trần 2,90 m trong Three.js. Trục đứng vật lý z = 100(Y − 0,04) cm. Do đó hố chứa 864 L, lớn hơn ví dụ 600 L. Sàn hữu dụng giả định 81,81 m² đã gồm hình chiếu hố. Đây là mặt phẳng tương đương để tính thể tích. Nếu sàn dốc thật, vũng đầu tiên hình thành gần miệng hố, cần lập bảng diện tích theo cao độ và đo riêng từng khoang bị ngăn.

## Điều cần bảo vệ

- Ngập bắt đầu khi z > 0 tại hố. 30 cm là mốc báo động minh họa, không xác nhận nước thấp hơn an toàn với người, xe hay điện. Ngập tới trần là mốc hình học ngoài thang cảm biến.
- Rác có thể chặn rãnh trước khi hố đầy. Cần kiểm tra giỏ lọc, bổ sung đầu báo ở chân dốc và từng vùng không thông thủy nếu khảo sát thấy nước đọng. Cặn làm giảm dung tích, dầu và bọt làm sai tín hiệu.
- Tách tủ khỏi vùng ướt, dự kiến dây đi trên cao, chống ngưng tụ và có báo tại chỗ. Mất mạng vẫn cần AUTO tại ESP32. Mất điện cả cảm biến và bơm có thể dừng. Cần đánh giá nguồn dự phòng cho báo động và riêng cho tải động cơ, bơm dự phòng và quy trình ngăn người xuống hầm. Chưa triển khai các hạng mục dự phòng.
