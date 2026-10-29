# Smart Basement Digital Twin V2 — DEMO freeze

Ngày quyết định: **2026-10-29 (Asia/Bangkok)**.

## Quyết định nghiệm thu

**PASS — FROZEN cho phạm vi DEMO V2 và quy trình trình diễn đã kiểm thử.** Toàn bộ tiêu chí chức năng và ổn định bắt buộc đã đạt. Không còn tiêu chí bắt buộc thiếu bằng chứng trong phạm vi này. Quyết định thay thế trạng thái CONDITIONAL của các báo cáo trước khi hoàn thành runtime trên source cuối.

Phạm vi đóng băng: source hiện tại khớp toàn bộ **58 mục SHA-256** trong [manifest nghiệm thu](../web/qa/v2/final-verification/source-before.csv), gồm source, tests, assets, dependency manifests và firmware được ghi nhận. Đã đối chiếu lại hash khi ra quyết định: **0 thay đổi**. Không chạy lại tests/build vì bằng chứng hiện có còn áp dụng. Tài liệu QA mới không phải thay đổi chức năng. Không commit/push.

## Tính năng và tiêu chí đã nghiệm thu

| Tiêu chí bắt buộc | Kết quả và bằng chứng |
|---|---|
| Regression suite | PASS, 33/33, 0 fail; [tests.txt](../web/qa/v2/final-verification/tests.txt) |
| Production build | PASS, exit 0; [build.txt](../web/qa/v2/final-verification/build.txt). Cảnh báo chunk >500 kB được ghi ở Known Limitations |
| Full Demo | PASS: mưa → nước tăng → ≥70% bật bơm → xả → đúng 40% tắt bơm; các quan sát full-running/full-completion-check và replay trong trace |
| Guided Demo | PASS: đủ bảy checkpoint, NEXT STEP/Continue, hai lượt hoàn chỉnh trên source cuối |
| Hysteresis và đồng bộ | PASS: checkpoint quyết định 70,055% bật bơm; dashboard LED BẬT; Pump Activation có flow 1,998 theo đơn vị mô hình. Kết thúc đúng 40%, bơm OFF, flow 0 |
| Replay và Reset | PASS: sáu lượt Full và hai lượt Guided hoàn tất được ghi nhận trong phiên; Reset về 10%, ready, 00:00 |
| Pause/Resume | PASS: hai mẫu full-pause-hold-a/b cách nhau khoảng 5,2 giây thực giữ nguyên 64,010451%, đồng hồ 00:14; Resume chạy đến 40% OFF |
| Camera | PASS trong phạm vi hỗ trợ đã thử: bảy preset, chuyển góc, Manual Orbit bằng chuột, takeover và Resume Auto Camera; không phát hiện lỗi camera chặn trình diễn |
| Intake/pipe/outlet | PASS cho giải thích DEMO: pump/intake particles quan sát được, X-ray có pipe particles, outlet có tia xả; ảnh laptop và desktop được lưu. Độ nổi bật intake là hạn chế thẩm mỹ |
| Soak liên tục ≥600 giây | PASS: **309 mẫu**, 2,108–619,270 giây, khoảng quan sát **617,162 giây**, khoảng cách mẫu lớn nhất **2,017 giây**; cùng document, không reload/sửa source, có pause Guided và nhiều chu kỳ replay |
| Console/WebGL | PASS trong phiên ghi nhận: 0 warning/error; chỉ hai dòng debug kết nối Vite; không quan sát triệu chứng mất WebGL context |
| Source không thay đổi | PASS: manifest trước/sau và kiểm tra hash lúc chốt đều 0 khác biệt |

Nguồn chính: [runtime REPORT](../web/qa/v2/final-verification/runtime-20261029/REPORT.md), [báo cáo tổng và lịch sử](../web/qa/v2/final-verification/REPORT.md), [observations.json](../web/qa/v2/final-verification/runtime-20261029/observations.json), [soak-samples.json](../web/qa/v2/final-verification/runtime-20261029/soak-samples.json), [summary.json](../web/qa/v2/final-verification/runtime-20261029/summary.json), [console.json](../web/qa/v2/final-verification/runtime-20261029/console.json), [source-verification.json](../web/qa/v2/final-verification/runtime-20261029/source-verification.json).

Ảnh tiêu biểu: [70% và LED ON](../web/qa/v2/final-verification/runtime-20261029/laptop-70-on-led.jpg), [intake laptop](../web/qa/v2/final-verification/runtime-20261029/laptop-intake.jpg), [outlet laptop](../web/qa/v2/final-verification/runtime-20261029/laptop-outlet-on.jpg), [intake desktop](../web/qa/v2/final-verification/runtime-20261029/desktop-intake-on.jpg), [outlet desktop](../web/qa/v2/final-verification/runtime-20261029/desktop-outlet-on.jpg), [Manual Orbit](../web/qa/v2/final-verification/runtime-20261029/manual-orbit.jpg), [40% OFF cuối soak](../web/qa/v2/final-verification/runtime-20261029/soak-final.jpg).

## Kết quả hiệu năng và đánh giá tài nguyên

Đối chiếu trực tiếp 309 mẫu gốc, không chạy lại runtime. Phiên có khởi động ở High, sau đó Medium/Cân bằng, pixel ratio 1,25; viewport mặc định rồi 1920×1080 và 1366×768. Camera và trạng thái thay đổi. Đây là soak chức năng với rendering liên tục, không phải benchmark cố định camera/GPU.

| Chỉ số | Toàn trace, gồm khởi động (309 mẫu) | Sau giây 120 (250 mẫu) |
|---|---:|---:|
| FPS thấp nhất / trung bình / cao nhất | 8,54 / 91,14 / 100,20 | 56,67 / 91,75 / 100,20 |
| Trung bình p95 của từng cửa sổ | 15,09 ms | 13,38 ms |
| Trung bình p99 của từng cửa sổ | 17,73 ms | 16,05 ms |
| p95 cửa sổ xấu nhất | 511,50 ms | 30,40 ms |
| p99 cửa sổ xấu nhất | 511,50 ms | 39,70 ms |
| JS heap used min / mean / max | 54,15 / 72,30 / 140,71 MB | 54,15 / 72,98 / 99,30 MB |
| JS heap total min / mean / max | 94,08 / 129,22 / 166,43 MB | 127,11 / 134,53 / 141,27 MB |
| Draw calls min / mean / max | 661 / 941,35 / 2.733 | 661 / 931,75 / 1.721 |
| Submitted triangles min / mean / max | 1.253.003 / 2.071.046 / 5.982.690 | 1.253.003 / 2.064.683 / 3.617.415 |

MB dùng hệ thập phân. FPS là thống kê các cửa sổ khoảng hai giây, không phải FPS thấp nhất từng frame. Trung bình p95/p99 cửa sổ không phải percentile toàn phiên hoặc 1% low. Triangles/draw calls gồm các render pass, shadow/postprocessing, không phải số polygon duy nhất hay số tài nguyên bộ nhớ.

Mẫu đầu tại 2,108 giây, High, ghi 8,54 FPS và p95/p99 511,5 ms: có giật lúc khởi động. Không che mẫu này bằng thống kê warmup; nhóm nên đợi tải xong trước khi trình diễn. Không có tiêu chí bắt buộc bảo đảm 60 FPS mọi thời điểm; mẫu này không phủ định các luồng chức năng và soak đã đạt.

Geometry tăng theo chuỗi warmup **482 → 494 → 510 → 514 → 516 → 517** khi các view/hiệu ứng được sử dụng. Texture nằm trong 54–58 trong trace; đầu phiên 57, sau đó 58 và về 54 khi đổi viewport. Từ giây 140 trở đi, toàn bộ 240 mẫu giữ đúng **517 geometries / 54 textures**. Thay đổi texture trùng giai đoạn resize; không coi đó là phép đo VRAM hay chứng minh nguyên nhân cấp phát cụ thể.

JS heap có nhiều nhịp giảm, từ mẫu warm đầu 71,22 MB xuống mẫu cuối 62,50 MB; heap total cuối 136,03 MB, thấp hơn đỉnh khởi động 166,43 MB. Các trạng thái hoàn tất overview lặp lại ở khoảng 531/573/619 giây giữ **1.642 calls và 3.589.751 submitted triangles** với camera/trạng thái tương đương. Draw calls thay đổi theo cảnh/hiệu ứng, không cho thấy leo thang sau mỗi replay.

**Không thấy bằng chứng tăng tài nguyên bất thường kéo dài trong khoảng quan sát này.** Trace hỗ trợ PASS ổn định cho DEMO đã thử. Không khẳng định tuyệt đối không có memory leak; JS heap không phải VRAM hoặc bộ nhớ toàn tiến trình, và soak hơn 10 phút không thay cho profiling dài hạn.

## Known Limitations

- Intake particles nhỏ và nhạt dưới mặt nước, sự hội tụ khó nhìn ở một số góc. Đây là giới hạn thẩm mỹ/khả năng giải thích: pump state, LED, flow, hysteresis và outlet vẫn có bằng chứng đúng. Không phát hiện lỗi chức năng do intake. Ảnh tĩnh không chứng minh quỹ đạo hay độ chính xác chất lưu.
- Mô hình nước/flow và hình học minh họa chưa hiệu chuẩn thực địa; không nghiệm thu như mô phỏng chất lưu chính xác hoặc thiết bị đo an toàn thực tế.
- Camera PASS cho preset và thao tác hỗ trợ đã thử. Không chứng nhận mọi orbit/pan tùy ý, va chạm từng tam giác hoặc cây. Những mục này không phải điều kiện bắt buộc để freeze DEMO.
- **RTX 2050 chưa được kiểm chứng trong môi trường nghiệm thu**; không gán PASS hiệu năng cho GPU đó. Không biết danh tính GPU thực từ trace. Kết quả mixed-view/mixed-viewport không phải benchmark phần cứng có kiểm soát.
- Có giật khởi động nêu trên; không cam kết 60 FPS liên tục. Build còn cảnh báo vendor chunk >500 kB, không phải build failure.
- Một số ảnh fullPage:false cũ bị cắt theo bề mặt capture; dùng các ảnh full-page đã liên kết để đánh giá khung hình.
- Freeze này nghiệm thu DEMO. Kết nối broker, firmware thực và chuỗi end-to-end LIVE chưa được phiên DEMO này chứng nhận.

## Hướng dẫn chạy Full và Guided Demo

Từ PowerShell, dùng dependencies hiện có:

```powershell
Set-Location 'D:\HK2\IOT\DA_IoT\iot-flood-monitor\web'
npm run dev
```

Mở URL localhost mà Vite in ra (mặc định http://127.0.0.1:5173/). Đợi tài nguyên 3D tải xong, chọn **DEMO**, chất lượng **Cân bằng**, bật **AUTO CAMERA**. Không cần kết nối MQTT để trình diễn DEMO.

**Full:** chọn Full Auto Demo → CHẠY MÔ PHỎNG, giữ 1× cho phần thuyết trình. Quan sát mưa, nước tăng, ≥70% bơm/LED bật, mưa dừng và nước xả về 40% rồi tắt. Dùng Tạm dừng/Tiếp tục nếu cần; CHẠY LẠI khởi động chu trình mới. Reset trả trạng thái ban đầu.

**Guided:** chọn Guided Demo rồi CHẠY MÔ PHỎNG. Mô phỏng tự dừng lần lượt tại Rain Detection → Water Level Rising → Sensor Data → ESP32 Decision → Pump Activation → Water Drainage → Pump Deactivation. Dùng NEXT STEP hoặc Tiếp tục để qua từng checkpoint; kết thúc tại đúng 40% OFF.

Chọn preset để chủ động giải thích thiết bị hoặc kéo chuột để Manual Orbit. Thao tác camera chuyển sang điều khiển thủ công; bấm Resume Auto Camera để trả camera cho director. X-ray Pipe giúp minh họa dòng trong ống.

## Hướng dẫn trình diễn cho nhóm

1. Người vận hành chuẩn bị localhost, chờ tải xong, Medium, Toàn cảnh, DEMO và AUTO CAMERA; dùng Full một lượt để giới thiệu chuỗi hoạt động.
2. Người thuyết trình dùng Guided để giải thích cảm biến → ESP32 → pump/LED → ống xả. Nhấn mạnh hysteresis: ≥70% ON, ≤40% OFF, giữ trạng thái trước giữa hai ngưỡng.
3. Tại Pump Activation, dừng để quan sát Máy bơm/intake, bật X-ray nếu cần; chuyển Ống thoát nước để chỉ tia xả. Ưu tiên outlet và dashboard khi intake khó nhìn. Resume Auto Camera trước checkpoint tiếp theo.
4. Kết thúc ở 40% OFF, chỉ trạng thái pump/LED và biểu đồ; dùng Replay hoặc Reset để chuyển lượt. Tránh chỉnh slider thử nghiệm giữa bài vì thao tác này kết thúc kịch bản tự động.
5. Phân công một thành viên phụ trách phần cứng/MQTT cho giai đoạn LIVE riêng. Giữ source DEMO đã freeze làm mốc đối chiếu khi kiểm thử tích hợp.

## Ranh giới DEMO/LIVE và ưu tiên tiếp theo

DEMO dùng dữ liệu mô phỏng và controller 70/40 trên web; các thao tác Manual trong DEMO không phải lệnh điều khiển thiết bị thật. LIVE hiện đọc telemetry qua MQTT WebSocket, firmware đang cấu hình TCP broker.hivemq.com:1883. Browser cần endpoint ws:// hoặc wss:// đã xác minh; không dùng trực tiếp cổng TCP 1883 làm WebSocket.

Adapter web subscribe bốn topic hiện có: basement/sensor/water, basement/sensor/rain, basement/pump/state, basement/system/status. Không đổi topic/payload hay firmware trong quyết định này. Web không publish lệnh pump/cmd; firmware chọn AUTO/MANUAL bằng GPIO25. Mode và Wi-Fi không được publish riêng nên không suy diễn chúng từ dashboard. Dữ liệu từng topic chỉ được coi là fresh khi đang Connected và tuổi dưới 10 giây; mất kết nối/dữ liệu cũ phải được trình bày là không khả dụng.

**Ưu tiên tiếp theo: LIVE MQTT integration và kiểm thử end-to-end của nhóm.** Trình tự bàn giao: xác minh endpoint WebSocket cùng broker thực → kiểm tra subscribe/payload bốn topic → đối chiếu cảm biến thật với dashboard → kiểm tra firmware AUTO/MANUAL, pump và LED với nhóm phần cứng → kiểm tra ngắt kết nối, telemetry cũ và dữ liệu trở lại → lưu log/ảnh có timestamp làm bộ bằng chứng LIVE riêng. Xác minh đường điều khiển theo contract hiện hữu nếu nhóm cần; không mở thêm quyền điều khiển web trong phạm vi freeze DEMO.

Các bước LIVE trên là kế hoạch ưu tiên sau freeze, chưa phải kết quả PASS LIVE và không được gộp vào bằng chứng DEMO.
