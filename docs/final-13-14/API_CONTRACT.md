# API Lịch sử & Thống kê

Dùng cookie Web hoặc HTTPS Basic Auth của Mobile. Operator và Viewer được đọc. Anonymous nhận HTTP 401 trong triển khai, Viewer không có quyền ghi lệnh. Các dữ liệu riêng tư trả `Cache-Control: no-store`.

| Endpoint GET | Dữ liệu |
| --- | --- |
| `/api/iot/history/telemetry` | `items` theo thời gian giảm dần, `nextCursor` cho trang tiếp |
| `/api/iot/history/events` | Nhật ký cùng cơ chế phân trang, có code, category, label, water và chi tiết |
| `/api/iot/history/statistics` | Mực nước mean/min/max, thời lượng ngập/bơm/mưa/offline, số lần ngập/bơm/phục hồi/offline, thời gian phục hồi trung bình, độ bao phủ và buckets |

`period` nhận `60m`, `today`, `24h`, `7d`, `30d`. Có thể chốt `from` và `to` UTC dạng ISO trong phạm vi tối đa 31 ngày. Mặc định `source=LIVE`, `device=esp32-01`. Phân trang 1–200 item, mặc định 30, dùng `cursor` từ trang trước. Events hỗ trợ `category` (flood, pump, rain, control, connection, telegram) và `q` tối đa 100 ký tự. Phản hồi lặp lại source, device, from/to và timezone để máy khách dùng chung cửa sổ. Bộ lọc sai trả 400; thiếu kho lịch sử trả 503.

Native Mobile dùng GET/PUT `/api/iot/notifications/settings` với quyền Operator và sử dụng revision/CSRF từ GET khi ghi. API Web Telegram dùng đường dẫn và phân quyền hiện có.
