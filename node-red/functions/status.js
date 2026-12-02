// Gửi app/status của mọi thiết bị mỗi 5 s. Web dựa vào nhịp này để biết Node-RED còn chạy:
// quá 10 s không có app/status thì web báo Node-RED mất kết nối.
const all = devices();
const msgs = Object.values(all).map(statusMsg);
return msgs.length ? [msgs] : null;
