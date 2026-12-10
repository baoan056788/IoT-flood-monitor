# SSH và Node-RED Editor

Giữ SSH hiện tại trong đợt bàn giao, vì SSM Agent đang chạy nhưng chưa xác minh managed node và Session Manager. Đường truyền LIVE dùng SSH local forwarding tới 127.0.0.1:28870. Editor hiện nghe 127.0.0.1:1881 và chưa bật xác thực ứng dụng. Script Editor từ chối phiên nếu endpoint xác thực chưa báo credentials.

Từng thành viên tạo key với passphrase và chỉ gửi file .pub cho chủ dự án:

~~~powershell
ssh-keygen -t ed25519 -f "$env:USERPROFILE/.ssh/iot-member-ed25519"
~~~

Nạp khóa bằng ssh-agent cá nhân nếu dùng passphrase. Chủ dự án chia sẻ host key và ED25519 fingerprint qua kênh độc lập. Initialize tự so sánh fingerprint và SSH luôn bắt buộc StrictHostKeyChecking=yes.

Phạm vi đề xuất để duyệt trên i-0a8fcd50075d9a083 là một user Linux riêng mỗi người, không sudo, khóa public riêng, tắt agent/X11/PTY/remote forwarding và chỉ cho phép local forwarding tới broker riêng. Ví dụ key options cho producer, áp dụng sau khi chủ dự án kiểm tra bằng sshd -t và thử deny:

~~~text
restrict,port-forwarding,permitopen="127.0.0.1:28870",command="/usr/sbin/nologin" ssh-ed25519 <member-public-key>
~~~

Chủ dự án giới hạn thêm ở Match User hoặc Match Group với AllowTcpForwarding local. Trước khi cấp Editor, dùng Node-RED adminAuth với tài khoản riêng, quyền read cho thành viên và * dành cho chủ dự án. Gateway còn gọi một số endpoint loopback cũ. Đưa Editor thành viên qua listener loopback dành riêng chỉ chuyển tiếp giao diện/Admin API cần thiết và chặn /qa/ cùng /api/notifications/ ở listener đó. Cấp forwarding riêng tới cổng listener này sau khi thử đăng nhập, đăng xuất, quyền đọc và từ chối Deploy. Cập nhật EditorPort theo cổng đã duyệt. [Xác thực Node-RED](https://nodered.org/docs/user-guide/runtime/securing-node-red)

Trong repo, NODE_RED_EDITOR_USERS_FILE có thể trỏ tới JSON local chứa mảng username, password là bcrypt hash và permissions là read hoặc *. Tạo hash qua node-red admin hash-pw. Xác thực này chỉ có hiệu lực khi cấu hình và phiên bản tương ứng được chủ dự án triển khai.

Rollback quyền bằng cách vô hiệu khóa/user và kết thúc riêng phiên SSH thành viên liên quan, kiểm tra khóa cũ bị từ chối, gỡ quyền Editor và thu hồi phiên ứng dụng. Kiểm tra lần lượt để giữ nguyên tunnel và producer hiện tại.
