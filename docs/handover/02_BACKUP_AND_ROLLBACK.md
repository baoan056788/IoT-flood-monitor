# Sao lưu và khôi phục

Đã lưu HEAD, trạng thái working tree, nội dung các file tracked và untracked không bị ignore, cùng manifest SHA-256 bên ngoài Git. Bản sao Windows gồm 480 file, 66.749.547 byte. SHA-256 của manifest là F3882FD01DB12EFDD3FCD30A56760C0765329640ACF36834EE783D2D537AFB68. Chủ máy lưu vị trí trong hồ sơ vận hành riêng.

| Bản sao trên EC2 | Kích thước | SHA-256 |
|---|---:|---|
| history.sqlite | 8.941.568 byte | 687c5284d19a1ec3d6ca0033d3b8386102612288a642e25fbfa95ad2b9fdc563 |
| configuration.tar.gz | 3.712 byte | 4242454f7307870f1677cfb9d3841d2e3c492886f754b73bd38eef8b1f826f2f |

Thư mục root-only trên EC2 là /var/backups/iot-team-handover/20261210-SspIO7, mode 0700. SQLite mở nguồn read-only, dùng SQLite Online Backup API để thu trạng thái nhất quán với WAL và đã chạy integrity_check trên bản sao. Archive mode 0600 gồm cấu hình dịch vụ, môi trường, proxy, timer, thông tin xác thực Web đã băm và cấu hình Telegram. Danh sách archive đọc thành công.

- **Windows** — Khôi phục file chọn lọc từ manifest hoặc checkout nhánh cũ trong thư mục riêng. Giữ một bản gốc riêng khi thao tác với thư mục runtime. Các file firmware có thể chứa mật khẩu thiết bị.
- **Cấu hình server** — Trước lần triển khai được duyệt, chủ dự án chụp một bản snapshot cấu hình và phiên bản mount/deployment mới. Khi rollback, giải nén archive vào thư mục root-only tạm, đối chiếu từng file, khôi phục file liên quan, chạy nginx -t và xác nhận dịch vụ. Chỉ reload/restart dịch vụ cần thiết trong cửa sổ đã duyệt.
- **SQLite** — Ưu tiên giữ database đang hoạt động khi rollback ứng dụng. Nếu buộc phải restore, dừng writer trong cửa sổ được duyệt, tạo backup mới, phục hồi vào đường dẫn tạm và chạy integrity_check trước khi thay thế đồng bộ DB/WAL/SHM. Giữ bản trước restore để đối soát các bản ghi sau thời điểm backup.
- **Bảo quản** — Bản backup EC2 cùng máy với production. Mất EC2 hoặc volume có thể làm mất bản sao. Chuyển bản mã hóa sang nơi do chủ dự án quản lý sau khi chủ dự án xác nhận đích lưu. Chưa diễn tập restore đè production.
