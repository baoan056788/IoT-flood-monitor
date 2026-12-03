# Sơ đồ dùng cho báo cáo và slide

## Bốn tầng MQTT và email

```mermaid
sequenceDiagram
  participant E as ESP32 Wokwi
  participant B as MQTT QA loopback
  participant N as Node-RED
  participant W as Web LIVE
  participant G as Gmail SMTP
  E->>B: auth/request
  B->>N: auth/request
  N->>B: auth/result PASS
  B->>E: Session key
  E->>B: collect and keepalive
  B->>N: Collect xác thực và đọc heartbeat
  N->>B: app/telemetry và app/status
  B->>W: Dữ liệu LIVE qua WebSocket
  W->>B: app/control/request
  B->>N: Yêu cầu điều khiển
  N->>B: control
  B->>E: Lệnh đã xác thực
  E->>B: control/ack
  B->>N: ACK firmware
  N->>B: app/control/result
  B->>W: Kết quả lệnh
  N->>G: E01–E05 qua TLS, người nhận từ JSON local
```

## Firmware

```mermaid
flowchart TD
  A[Đọc ADC GPIO34 và công tắc GPIO25] --> M{MANUAL?}
  M -- Có --> C[Output theo lệnh MANUAL hợp lệ]
  M -- Không --> S{AUTO strategy}
  S -- HYSTERESIS --> U{Mức nước ≥70%?}
  U -- Có --> ON[Bật GPIO26]
  U -- Không --> L{Mức nước ≤40%?}
  L -- Có --> OFF[Tắt GPIO26]
  L -- Không --> H[Giữ trạng thái]
  S -- DRAIN --> D{ADC thô >0?}
  D -- Có --> ON
  D -- Không --> OFF
```

## Mưa và dòng nước trong DEMO

```mermaid
flowchart LR
  R[Mưa 0–100%] --> I["Q vào = 8 × mưa / 100"]
  P[Trạng thái bơm] --> O["Q ra tối đa 4 điểm %/s"]
  I --> B["Mực nước mới = clamp(mực nước + (Q vào − Q ra) × 0,05)"]
  O --> B
  B --> G[Gauge và mô hình 3D]
```

## Cài đặt người nhận

```mermaid
flowchart LR
  UI[Cài đặt thông báo trên Web] --> API[API local kiểm tra Origin và CSRF]
  API --> S[JSON atomic và revision]
  C[Collect xác thực] --> E[E01–E05 và chống lặp]
  E --> Q[Queue]
  S --> Q
  Q --> T[Nodemailer SMTP envelope riêng tư]
  T --> G[Gmail Inbox]
```
