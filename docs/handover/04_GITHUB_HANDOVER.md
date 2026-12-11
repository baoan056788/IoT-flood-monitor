# Quyền GitHub và phát hành

Audit GitHub API xác nhận owner baoan056788 có Admin và Push. luan2311 và vawntien đều có Write và không có lời mời chờ. Endpoint branch protection trả 404, rulesets trả danh sách rỗng. [Kho private](https://github.com/baoan056788/IoT-flood-monitor)

Nhánh feat/final-team-handover đã được push vào repo private và mở draft Pull Request vào main. Kiểm tra branch, CI, review và mã không còn giá trị thiết bị hiện hành trong các blob mới trước khi merge. Chủ dự án giữ quyền review và merge. Lịch sử cũ đã chứa mật khẩu hiện hành. Đây là điều kiện chặn tag/Release nghiệm thu và phân phối các bản firmware có nhúng bí mật. [Draft PR #3](https://github.com/baoan056788/IoT-flood-monitor/pull/3)

Khi tạo bản chính thức, gắn tag sau fresh clone từ GitHub, kiểm thử trên laptop thành viên và xác nhận phiên bản AWS. APK release phải kèm SHA-256 và source SHA đã đối chiếu. Khi thu hồi quyền GitHub, xóa người dùng khỏi Collaborators, kiểm tra quyền thừa kế và đánh giá các credentials họ từng được cấp.
