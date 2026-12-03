// Thông số firmware Smart Basement Flood Monitor.
// Contract MQTT đầy đủ: docs/ARCHITECTURE.md.
#pragma once

#include <stdint.h>

// ---------- Phiên bản ----------
// Gửi trong auth/request (trường "fw"), Node-RED hiển thị lại trong app/status.
#define FW_VERSION "2.0.0-mqtt4"

// ---------- Chân GPIO ----------
// Output bơm (mô phỏng bằng LED). HIGH = bơm chạy.
constexpr int PUMP_PIN = 26;
// Input analog cảm biến mực nước (potentiometer trong Wokwi). ADC 12 bit: 0..4095.
constexpr int WATER_PIN = 34;
// Input số cảm biến mưa, INPUT_PULLUP: LOW = có mưa, HIGH = khô.
constexpr int RAIN_PIN = 27;
// Công tắc chế độ, INPUT_PULLUP: HIGH = AUTO, LOW = MANUAL.
constexpr int MODE_PIN = 25;

// ---------- Điều khiển bơm (AUTO) ----------
// Mực nước (%) <= ngưỡng này thì tắt bơm (trạng thái SAFE).
constexpr float LOW_THRESHOLD = 40.0f;
// Mực nước (%) >= ngưỡng này thì bật bơm (trạng thái FLOOD).
// Giữa hai ngưỡng (WARNING) bơm giữ trạng thái trước đó: đây là hysteresis,
// tránh bơm bật/tắt liên tục khi nước dao động quanh một ngưỡng.
constexpr float HIGH_THRESHOLD = 70.0f;
// Giá trị ADC lớn nhất (12 bit), dùng để đổi ADC sang %.
constexpr float ADC_MAX = 4095.0f;

// ---------- Mạng ----------
// Wi-Fi mô phỏng công khai của Wokwi, không mật khẩu. Không commit Wi-Fi thật.
constexpr const char* WIFI_SSID = "Wokwi-GUEST";
constexpr const char* WIFI_PASSWORD = "";
// Broker MQTT công khai: ai cũng đọc được topic, chỉ dùng cho demo.
#ifndef IOT_MQTT_SERVER
#define IOT_MQTT_SERVER "broker.hivemq.com"
#endif
constexpr const char* MQTT_SERVER = IOT_MQTT_SERVER;
// Cổng MQTT TCP không TLS.
#ifndef IOT_MQTT_PORT
#define IOT_MQTT_PORT 1883
#endif
constexpr uint16_t MQTT_PORT = IOT_MQTT_PORT;
// Gốc topic của nhóm. Topic đầy đủ = TOPIC_PREFIX/DEVICE_ID/<đuôi>.
// Phải trùng TOPIC_PREFIX trong node-red/tools/build-flows.mjs và web/src/live.js.
constexpr const char* TOPIC_PREFIX = "iot-flood-monitor/group03";
// Bộ đệm PubSubClient (byte) cho một gói MQTT gồm topic + JSON. Mặc định thư viện là 256.
constexpr uint16_t MQTT_BUFFER_SIZE = 512;
// MQTT keepalive (giây): broker coi ESP32 mất kết nối và phát LWT nếu quá 1,5 lần thời gian này
// không nhận được gói nào.
constexpr uint16_t MQTT_KEEPALIVE_S = 15;

// ---------- Chu kỳ (ms) ----------
// Control task đọc cảm biến và cập nhật bơm mỗi khoảng này.
constexpr uint32_t CONTROL_PERIOD_MS = 100;
// Gửi collect (dữ liệu cảm biến) mỗi khoảng này khi đã auth.
constexpr uint32_t COLLECT_INTERVAL_MS = 2000;
// Gửi keepalive mỗi khoảng này. Node-RED báo OFFLINE sau 3 chu kỳ không nhận được.
constexpr uint32_t KEEPALIVE_INTERVAL_MS = 10000;
// Chưa có PASS thì gửi lại auth/request sau khoảng này.
constexpr uint32_t AUTH_RETRY_MS = 5000;
// Thử kết nối lại MQTT sau khoảng này khi mất kết nối.
constexpr uint32_t MQTT_RECONNECT_MS = 5000;
// Gọi lại WiFi.reconnect() sau khoảng này khi mất Wi-Fi.
constexpr uint32_t WIFI_RETRY_MS = 10000;
// In trạng thái ra Serial (115200 baud) mỗi khoảng này.
constexpr uint32_t SERIAL_PRINT_MS = 1000;
// Network task nghỉ giữa hai vòng lặp, nhường CPU (giúp modem sleep có tác dụng).
constexpr uint32_t NETWORK_LOOP_DELAY_MS = 20;

// ---------- Tiết kiệm năng lượng ----------
// Tần số CPU (MHz). 80 là mức thấp nhất mà Wi-Fi còn hoạt động (mặc định 240).
constexpr uint32_t CPU_FREQ_MHZ = 80;
// Bật modem sleep (WIFI_PS_MIN_MODEM): radio Wi-Fi ngủ giữa các beacon của access point,
// vẫn giữ kết nối MQTT nên vẫn nhận được lệnh control. Không dùng light/deep sleep vì
// khi đó ESP32 mất kết nối và không nhận được lệnh.
constexpr bool WIFI_MODEM_SLEEP = true;

// ---------- Định danh thiết bị ----------
// include/secrets.h (không commit) chứa DEVICE_ID và DEVICE_PASSWD thật.
// Nếu chưa tạo, dùng giá trị demo trong secrets.example.h.
#if __has_include("secrets.h")
#include "secrets.h"
#else
#include "secrets.example.h"
#endif
