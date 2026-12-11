# Danh tính và quyền AWS

| Vai trò | Phạm vi đề xuất |
|---|---|
| Chủ dự án | Cấp và thu hồi quyền, xem audit, phê duyệt deploy, start/stop và rollback. |
| Thành viên xem | DescribeInstances và DescribeInstanceStatus tại Sydney nếu cần xem AWS. Web/Mobile dùng tài khoản Viewer riêng. |
| luan2311 | Phạm vi vận hành được duyệt gồm xem EC2, Start/Stop đúng instance đồ án và xem trạng thái/đếm cảnh báo dịch vụ qua SSH riêng. Chờ xác nhận ánh xạ danh tính và cấp quyền thật. |
| vawntien | Cùng phạm vi được duyệt. Chờ xác nhận ánh xạ danh tính và cấp quyền thật. |
| Người sửa flow | Chủ dự án xác định riêng. Quyền Deploy trong Node-RED có ảnh hưởng production. |

[Mẫu IAM policy](../../deploy/final-11/aws-operator-policy.example.json) giới hạn quyền Start/Stop bằng instance ARN và region. Điền account ID đã xác minh trước khi dùng. Hai hành động Describe sử dụng Resource * vì EC2 không hỗ trợ giới hạn instance cho các action này. Giới hạn theo region vẫn cho thấy metadata các instance Sydney mà tài khoản có quyền liệt kê. Nếu phạm vi đó không phù hợp, bỏ hai Describe action và cung cấp trạng thái từ nguồn vận hành do chủ dự án quản lý. [Tham chiếu quyền EC2](https://docs.aws.amazon.com/service-authorization/latest/reference/list_ec2.html)

Chủ tài khoản kiểm tra **IAM Identity Center → Settings** để xác định đã có organization instance và MFA. Khi có, tạo/cấp danh tính bằng email đã xác nhận, đặt MFA, tạo permission set tùy chỉnh với policy đã điền account ID rồi dùng **AWS accounts → Assign users or groups**. Có thể tách Describe và Start/Stop thành hai permission set. Nếu Identity Center không khả dụng, dùng IAM user riêng với MFA và chỉ cấp quyền console hoặc phiên tạm theo phạm vi đã duyệt. Không phát hành access key mặc định.

Sau khi chủ dự án định danh người dùng, xác nhận bằng một phiên AWS riêng. Dùng IAM Access Analyzer validate-policy và kiểm tra chính sách hiệu lực cho Describe, Start/Stop đúng instance và các ca từ chối như TerminateInstances, RunInstances, IAM, billing, sửa Security Group, Start/Stop instance khác. Với Start/Stop chỉ dùng DryRun. Dùng AWS CLI sau khi đã đăng nhập profile cá nhân:

~~~powershell
aws sts get-caller-identity --profile iot-member
aws ec2 describe-instance-status --instance-ids i-0a8fcd50075d9a083 --include-all-instances --region ap-southeast-2 --profile iot-member
aws ec2 start-instances --instance-ids i-0a8fcd50075d9a083 --dry-run --region ap-southeast-2 --profile iot-member
aws ec2 stop-instances --instance-ids i-0a8fcd50075d9a083 --dry-run --region ap-southeast-2 --profile iot-member
~~~

Chủ dự án đã duyệt phạm vi Start/Stop đúng i-0a8fcd50075d9a083 cho cả hai thành viên. Cần đối chiếu email với username và xác minh danh tính quản trị AWS có quyền cấp Identity Center hoặc IAM. Phiên tác vụ hiện có SSH của chủ dự án. Việc xác minh danh tính AWS và cấp permission set còn chờ. Chạy Access Analyzer trên bản JSON đã thay account ID trước khi gán. Rollback bằng cách gỡ assignment, thu hồi phiên theo cơ chế danh tính đang dùng và thử phiên mới.
