// Mẫu định danh thiết bị. Để dùng giá trị riêng: sao chép thành include/secrets.h
// (đã có trong .gitignore) rồi sửa. Hai giá trị phải trùng DEVICE_ID / DEVICE_PASSWD
// trong node-red/.env, nếu không Node-RED sẽ trả auth FAIL.
#pragma once

// Mã thiết bị: segment thứ 3 của mọi topic và trường "id" trong payload.
#define DEVICE_ID "esp32-01"
// Mật khẩu gửi trong auth/request. Broker công khai nên mật khẩu đi dạng rõ:
// chỉ dùng giá trị demo, không dùng mật khẩu thật.
#define DEVICE_PASSWD "public-local-qa-fixture"
