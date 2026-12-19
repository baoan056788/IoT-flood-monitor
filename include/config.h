// Thông số firmware. Contract MQTT ở docs/ARCHITECTURE.md.
#pragma once

#include <stdint.h>

#define FW_VERSION "3.0.0-sen0627"

constexpr int PUMP_PIN = 26;  // GPIO26 xuất mức số cho LED bơm.
constexpr int SONAR_RX = 16;
constexpr int SONAR_TRIGGER = 17;
constexpr int FLOOR_WET = 14;
constexpr int LOW_FLOAT = 32;
constexpr int HIGH_FLOAT = 33;
constexpr int RAIN_PIN = 27;  // GPIO27 INPUT_PULLUP, LOW báo mưa.
constexpr int MODE_PIN = 25;  // GPIO25 INPUT_PULLUP, HIGH chọn AUTO.

constexpr const char* WIFI_SSID = "Wokwi-GUEST";
constexpr const char* WIFI_PASSWORD = "";
#ifndef IOT_MQTT_SERVER
// Profile QA thay broker công khai bằng host.wokwi.internal.
#define IOT_MQTT_SERVER "broker.hivemq.com"
#endif
constexpr const char* MQTT_SERVER = IOT_MQTT_SERVER;
#ifndef IOT_MQTT_PORT
#define IOT_MQTT_PORT 1883  // MQTT TCP mặc định, QA dùng 28870.
#endif
constexpr uint16_t MQTT_PORT = IOT_MQTT_PORT;
// Namespace chung với Node-RED và Web.
constexpr const char* TOPIC_PREFIX = "iot-flood-monitor/group03";
constexpr uint16_t MQTT_BUFFER_SIZE = 1536;
constexpr uint16_t MQTT_KEEPALIVE_S = 15;  // Keepalive MQTT, tách với heartbeat ứng dụng.

constexpr uint32_t CONTROL_PERIOD_MS = 100;  // Nhịp đọc GPIO và cập nhật bơm.
constexpr uint32_t COLLECT_INTERVAL_MS = 2000;  // Khoảng phát mẫu Collect đã xác thực.
constexpr uint32_t KEEPALIVE_INTERVAL_MS = 10000;  // Nhịp heartbeat ứng dụng, Node-RED báo offline sau 30 giây.
constexpr uint32_t AUTH_RETRY_MS = 5000;
constexpr uint32_t MQTT_RECONNECT_MS = 5000;
constexpr uint32_t WIFI_RETRY_MS = 10000;
constexpr uint32_t SERIAL_PRINT_MS = 1000;
constexpr uint32_t NETWORK_LOOP_DELAY_MS = 20;

constexpr uint32_t CPU_FREQ_MHZ = 80;
constexpr bool WIFI_MODEM_SLEEP = true;  // Ngủ modem nhưng vẫn giữ kết nối Wi-Fi.

// Ưu tiên cấu hình thiết bị tại máy nếu có.
#if defined(IOT_LOCAL_QA_FIXTURE)
#include "secrets.example.h"
#elif __has_include("secrets.h")
#include "secrets.h"
#elif defined(IOT_REQUIRE_LOCAL_SECRETS)
#error "Provision the local firmware credentials before building the Cloud profile."
#else
#include "secrets.example.h"
#endif
