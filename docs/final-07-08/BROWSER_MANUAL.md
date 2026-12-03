# Nghiệm thu browser thủ công FINAL 08

Mở [trang QA](http://127.0.0.1:5173/qa/final-closure.html) trên Chrome/Edge. Trang chứa Web gốc và nút ghi bằng chứng. Mở browser trực tiếp vì điều khiển tự động bị chặn khi xác định URL.

Nếu dịch vụ chưa chạy, mở các terminal riêng tại thư mục tương ứng.

| Thư mục | Lệnh |
|---|---|
| node-red | `npm run qa:broker` |
| node-red | `npm run qa:start` |
| web | `npm run dev -- --host 127.0.0.1 --port 5173 --strictPort` |
| web | `node scripts/browser-evidence-server.mjs` |

1. Đợi cảnh 3D tải. Kiểm tra Console khi tải và bấm **Bắt đầu ghi**. Giữ tab hiển thị và cảnh 3D render ít nhất 610 giây. Giữ cả Wokwi và Chrome nhìn thấy nếu soak LIVE. Tạm dừng hoặc ẩn tab có thể làm gián đoạn khoảng đo.
2. Trong DEMO, chạy **Hysteresis 70%/40%** với **Full Auto Demo**, sau đó **Auto Drain cơ bản**. Thử **MANUAL** bằng nút bật/tắt trong Điều chỉnh thử nghiệm. Kéo thanh mưa và thử năm preset 0/25/50/75/100%.
3. Chạy **Mưa cực lớn và bơm cạn** với **Guided Demo**, bấm **NEXT STEP** qua từng checkpoint. Quan sát mực nước vượt ngưỡng ngập khi bơm ON, tạnh mưa, nước về 0% và bơm OFF. Thử góc camera, xoay, Reset camera, X-ray Pipe và Reset mô phỏng.
4. Chọn **LIVE** và kết nối `ws://127.0.0.1:28871/mqtt`. Dùng Wokwi thật. So sánh water, rain, pump, mode, strategy và freshness. Giữ biến trở cố định khi bơm chạy để kiểm tra mức LIVE giữ nguyên. Kiểm tra ACK khi đổi AUTO strategy và MANUAL ON/OFF với GPIO25 ở MANUAL. Nếu chỉ kiểm tra kết nối trình duyệt, dùng **Ngắt kết nối → Kết nối** và ghi đúng phạm vi. Kiểm tra thiết bị OFFLINE bằng lần thử thiết bị riêng, ngoài khoảng soak LIVE liên tục.
5. Mở **Cài đặt → Cài đặt thông báo Email**. Kiểm tra số lượng, trạng thái và E01–E05. Kiểm tra Thêm/Sửa/Xóa, xác nhận xóa và bản nháp. Chỉ lưu người nhận được phép, rồi trả cấu hình về danh sách vận hành. Bấm **Desktop** và **Mobile 390px** để kiểm tra bố cục. Chụp ảnh chỉ vùng Web cần minh chứng, che địa chỉ cá nhân trước khi lưu.
6. Chọn kết quả từng mục trong **Checklist quan sát thực tế**. Sau ít nhất 610 giây, bấm **Kết thúc & lưu**. File được lưu vào `docs/final-07-08/closure-20261203/evidence/browser/`. Trạng thái receiver ở [localhost:1883/status](http://127.0.0.1:1883/status).
7. Chạy `node scripts/verify-browser-closure.mjs <đường-dẫn-file-browser-JSON>` từ web. Đánh giá riêng khoảng render liên tục, checklist, console lúc khởi động, hash source và trạng thái LIVE. Các số liệu heap và tài nguyên đo được chỉ phản ánh lượt chạy.

Để kiểm tra cao độ DEMO, chọn góc **Tầng hầm cắt lớp**, tắt AUTO CAMERA, chọn **MANUAL**, tắt bơm và chọn mưa 0%. Tạm dừng rồi mở **Điều chỉnh thử nghiệm → Mức nước ban đầu**, đặt lần lượt 0, 25, 40, 50, 70, 85 và 100%. Đối chiếu gauge, biểu đồ, mặt nước và xe ở từng mốc. Chụp vùng 3D và giá trị mức nước. Tại 100%, thử AUTO DRAIN + mưa 100% và bỏ tạm dừng để kiểm tra 8 vào, 4 bơm ra, 4 dư. Chọn tạnh và chụp lần nữa khi nước về 0%, bơm tắt.
