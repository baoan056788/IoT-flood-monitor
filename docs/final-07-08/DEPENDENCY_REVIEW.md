# npm audit — đánh giá phạm vi local

Nguồn: `evidence/npm-audit.json`, lock hiện tại và bản phân tích đường dẫn `real-e2e-20261203/dependency-risk.json`. Không đổi dependency trong lượt FINAL 08-FINAL.

Audit ghi **26 package findings: 18 moderate, 8 high**, không phải 26 CVE độc lập. Tất cả đường dẫn bị ảnh hưởng trong lock hiện tại thuộc cây production; không được bỏ qua bằng cách gọi toàn bộ là dev dependency.

| Nhóm | Phạm vi/rủi ro thực tế |
|---|---|
| `ws` 7.x bên trong `@node-red/editor-api` và `@node-red/nodes` | Audit high về tiêu thụ bộ nhớ qua pong. Liên quan editor/websocket node khi có client gây hại; không chứng minh runtime hiện tại đã bị khai thác. |
| `tar`, `npm`, registry và các dependency liên quan archive/glob/minimatch | Có mặt trong production dependency Node-RED, nhưng nhiều đường khai thác cần thao tác cài package/palette hoặc xử lý archive/pattern không tin cậy. Không phải mỗi collect MQTT đều đi qua các đường này. |
| QA broker `aedes` 1.2.0 và root `ws` 8.23.1 | Khai báo làm công cụ QA trong devDependencies. Audit không flag đường dẫn hai package này; root ws còn có thể được hoist/dùng chung, không suy ra toàn bộ cây ws là dev-only. |

Profile nghiệm thu bind loopback broker, WS và Node-RED, không forwarding công cộng; giảm khả năng truy cập từ mạng nhưng không loại trừ rủi ro từ tiến trình/client local hoặc nội dung không tin cậy. Không dùng editor/palette để cài package lạ trong lúc nghiệm thu. Chưa đủ điều kiện triển khai public hoặc coi dependencies đã sạch.

Audit có đề xuất fix kiểu major, gồm đích Node-RED 1.3.7 khác xa baseline 5.0.10; không chạy `npm audit fix --force` hoặc downgrade để đổi số báo cáo. Cần một lượt nâng cấp/override có đánh giá compatibility và regression riêng sau nghiệm thu chức năng. Giữ nguyên mọi cảnh báo và file audit để nhóm review.
