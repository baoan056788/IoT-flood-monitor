// Điều khiển bơm trên ESP32 và trao đổi MQTT với Node-RED.

#include <Arduino.h>
#include <ArduinoJson.h>
#include <PubSubClient.h>
#include <Preferences.h>
#include <WiFi.h>

#include "config.h"
#include "pump-control.h"

// Hai task dùng chung snapshot, một ô lệnh và một ô ACK.
struct SharedState {
    Measurement level;
    uint32_t sampleSeq;
    const char* safety;
    bool lowOK, highWet;
    bool raining;
    bool manualMode;
    bool pumpOn;
    bool manualPumpCommand;
    AutoStrategy autoStrategy;
    HysteresisThresholds thresholds;
    uint32_t sampleAt;
    bool floorWet, dangerLatched;
};

SharedState shared = {{}, 0, "INIT", false, false, false, false, false, false, AutoStrategy::HYSTERESIS, DEFAULT_THRESHOLDS, 0, false, false};

Preferences thresholdPreferences;
bool thresholdStorageReady = false;
constexpr char THRESHOLDS_KEY[] = "sump_v2";

enum class CommandType { PUMP_ON, PUMP_OFF, SET_STRATEGY, SET_THRESHOLDS };

struct PumpCommand {
    char id[64];
    CommandType type;
    AutoStrategy strategy;
    HysteresisThresholds thresholds;
};

struct PumpAck {
    char id[64];
    bool pump;
    AutoStrategy strategy;
    HysteresisThresholds thresholds;
    const char* rejection;
};

PumpCommand queuedCommand{};
PumpAck completedCommand{};
bool commandPending = false;
bool ackPending = false;
// Dùng khóa khi sao chép dữ liệu. Nhả khóa trước I/O.
portMUX_TYPE sharedMux = portMUX_INITIALIZER_UNLOCKED;

SharedState readShared() {
    portENTER_CRITICAL(&sharedMux);
    SharedState copy = shared;
    portEXIT_CRITICAL(&sharedMux);
    return copy;
}

// Ghi hai ngưỡng cùng một khóa NVS khi cặp giá trị đổi.
bool persistThresholds(HysteresisThresholds current, HysteresisThresholds requested) {
    if (current.pumpOnThreshold == requested.pumpOnThreshold &&
        current.pumpOffThreshold == requested.pumpOffThreshold) return true;
    const uint16_t packed = (requested.pumpOnThreshold << 8) | requested.pumpOffThreshold;
    return thresholdStorageReady && thresholdPreferences.putUShort(THRESHOLDS_KEY, packed) == sizeof(packed);
}

void addThresholds(JsonDocument& doc, HysteresisThresholds thresholds) {
    JsonObject pair = doc["thresholds"].to<JsonObject>();
    pair["pumpOnThreshold"] = thresholds.pumpOnThreshold;
    pair["pumpOffThreshold"] = thresholds.pumpOffThreshold;
}

// Điều khiển GPIO26 mỗi 100 ms, kể cả khi mất mạng.
void controlTask(void*) {
    TickType_t lastWake = xTaskGetTickCount();
    RangeSensor sonar;
    RiseMonitor rising;
    uint32_t lastTrigger = millis() - 3000;
    for (;;) {
        const uint32_t now = millis();
        if (now-lastTrigger >= 3000) {
            sonar.beginCycle(now);
            digitalWrite(SONAR_TRIGGER, LOW);
            delayMicroseconds(100);
            digitalWrite(SONAR_TRIGGER, HIGH);
            lastTrigger = now;
        }
        const auto prior = sonar.sequence;
        for (int i=0; i<32 && Serial2.available(); ++i) sonar.feed(Serial2.read(), now);
        const Measurement level = sonar.read(now);
        if (prior != sonar.sequence) {
            const auto bytes = sonar.bytes();
            Serial.printf("UART %02X %02X %02X %02X seq=%u t=%u delay=%u %s\r\n",
                bytes[0], bytes[1], bytes[2], bytes[3], unsigned(sonar.sequence),
                unsigned(now), unsigned(now-lastTrigger), level.status);
        }
        const bool lowOK = digitalRead(LOW_FLOAT) == LOW;
        const bool highWet = digitalRead(HIGH_FLOAT) == LOW;
        bool raining = digitalRead(RAIN_PIN) == LOW;  // GPIO27 LOW: có mưa.
        bool manual = digitalRead(MODE_PIN) == LOW;  // GPIO25 HIGH: AUTO, LOW: MANUAL.

        portENTER_CRITICAL(&sharedMux);
        SharedState next = shared;
        const bool hasCommand = commandPending;
        const PumpCommand command = queuedCommand;
        portEXIT_CRITICAL(&sharedMux);

        // Luật đổi chiến lược và ngưỡng chỉ áp dụng trong AUTO.
        const char* rejection = nullptr;
        if (!manual || !next.manualMode) next.manualPumpCommand = false;
        if (hasCommand) {
            if (command.type == CommandType::SET_STRATEGY) {
                if (manual) rejection = "MANUAL_MODE";
                else next.autoStrategy = command.strategy;
            } else if (command.type == CommandType::SET_THRESHOLDS) {
                if (manual) rejection = "MANUAL_MODE";
                else if (next.autoStrategy != AutoStrategy::HYSTERESIS) rejection = "NOT_HYSTERESIS";
                else if (!validThresholds(command.thresholds)) rejection = "BAD_THRESHOLDS";
                else if (!persistThresholds(next.thresholds, command.thresholds)) rejection = "STORAGE_FAILED";
                else next.thresholds = command.thresholds;
            } else {
                if (!manual) rejection = "AUTO_MODE";
                else next.manualPumpCommand = command.type == CommandType::PUMP_ON;
            }
        }

        // Hysteresis dùng trạng thái bơm từ vòng trước.
        const bool previous = next.pumpOn;
        next.level = level;
        next.sampleSeq = sonar.sequence;
        next.sampleAt = sonar.timestamp();
        next.floorWet = digitalRead(FLOOR_WET) == LOW;
        if (level.height >= 90 || (highWet && level.raw >= 0 && level.raw < 25))
            next.dangerLatched = true;
        else if (level.valid() && level.height < 87) next.dangerLatched = false;
        next.lowOK = lowOK;
        next.highWet = highWet;
        next.raining = raining;
        next.manualMode = manual;
        const auto result = decide(level, lowOK, highWet, previous, manual,
                                   next.manualPumpCommand, next.autoStrategy, next.thresholds);
        next.pumpOn = result.on;
        next.safety = rising.update(result.on, level.height, now)
            ? "RISING_WITH_RELAY" : result.status;
        if (!result.on) next.manualPumpCommand = false;
        if (hasCommand && !rejection && command.type == CommandType::PUMP_ON && !result.on)
            rejection = result.status;
        digitalWrite(PUMP_PIN, next.pumpOn ? HIGH : LOW);  // GPIO26 HIGH bật LED, LOW tắt.

        portENTER_CRITICAL(&sharedMux);
        shared = next;
        if (hasCommand) {
            strlcpy(completedCommand.id, command.id, sizeof(completedCommand.id));
            completedCommand.pump = next.pumpOn;
            completedCommand.strategy = next.autoStrategy;
            completedCommand.thresholds = next.thresholds;
            completedCommand.rejection = rejection;
            commandPending = false;
            ackPending = true;
        }
        portEXIT_CRITICAL(&sharedMux);

        vTaskDelayUntil(&lastWake, pdMS_TO_TICKS(CONTROL_PERIOD_MS));  // Chờ mốc 100 ms tiếp theo theo tick FreeRTOS.
    }
}

enum class AuthState { UNAUTH, PENDING, AUTHED };
const char* authStateName(AuthState s) {
    switch (s) {
        case AuthState::PENDING: return "PENDING";
        case AuthState::AUTHED: return "PASS";
        default: return "UNAUTH";
    }
}

WiFiClient wifiClient;
PubSubClient mqttClient(wifiClient);

AuthState authState = AuthState::UNAUTH;
char sessionKey[64] = "";
char mqttClientId[48];
uint32_t collectSeq = 0;

char topicAuthRequest[96];
char topicAuthResult[96];
char topicCollect[96];
char topicControl[96];
char topicControlAck[96];
char topicKeepalive[96];
char lwtPayload[64];

unsigned long lastAuthRequest = 0;
unsigned long lastCollect = 0;
unsigned long lastKeepalive = 0;
unsigned long lastMqttAttempt = 0;
unsigned long lastWifiAttempt = 0;
unsigned long lastSerialPrint = 0;

unsigned long elapsedSince(unsigned long since) { return millis() - since; }  // Phép trừ không dấu chịu được millis() quay vòng.

// Ghép topic từ namespace và mã thiết bị.
void buildTopics() {
    const char* base[] = {TOPIC_PREFIX, DEVICE_ID};
    snprintf(topicAuthRequest, sizeof(topicAuthRequest), "%s/%s/auth/request", base[0], base[1]);
    snprintf(topicAuthResult, sizeof(topicAuthResult), "%s/%s/auth/result", base[0], base[1]);
    snprintf(topicCollect, sizeof(topicCollect), "%s/%s/collect", base[0], base[1]);
    snprintf(topicControl, sizeof(topicControl), "%s/%s/control", base[0], base[1]);
    snprintf(topicControlAck, sizeof(topicControlAck), "%s/%s/control/ack", base[0], base[1]);
    snprintf(topicKeepalive, sizeof(topicKeepalive), "%s/%s/keepalive", base[0], base[1]);
    snprintf(lwtPayload, sizeof(lwtPayload), "{\"id\":\"%s\",\"status\":\"OFFLINE\"}", DEVICE_ID);
}

// PubSubClient phát JSON với QoS 0 và không retained.
bool publishJson(const char* topic, const JsonDocument& doc) {
    char buffer[1280];
    size_t length = serializeJson(doc, buffer, sizeof(buffer));
    if (length == 0 || length >= sizeof(buffer)) {
        Serial.println("JSON quá dài, không gửi");
        return false;
    }
    return mqttClient.publish(topic, reinterpret_cast<const uint8_t*>(buffer), length, false);
}

// Hủy khóa và lệnh chờ của phiên MQTT cũ.
void clearSession() {
    authState = AuthState::UNAUTH;
    sessionKey[0] = '\0';
    portENTER_CRITICAL(&sharedMux);
    commandPending = false;
    ackPending = false;
    completedCommand = {};
    portEXIT_CRITICAL(&sharedMux);
}

// Gửi định danh và thông tin xác thực qua auth/request.
void sendAuthRequest() {
    JsonDocument doc;
    doc["id"] = DEVICE_ID;
    doc["passwd"] = DEVICE_PASSWD;
    doc["fw"] = FW_VERSION;
    bool sent = publishJson(topicAuthRequest, doc);
    authState = AuthState::PENDING;
    lastAuthRequest = millis();
    Serial.println(sent ? "MQTT TX auth/request" : "MQTT TX auth/request FAILED");
}

// Gửi snapshot, khóa phiên và số thứ tự qua Collect.
void sendCollect() {
    SharedState s = readShared();
    JsonDocument doc;
    doc["id"] = DEVICE_ID;
    doc["key"] = sessionKey;
    doc["seq"] = collectSeq++;
    const auto& m = s.level;
    doc["schemaVersion"] = 2;
    doc["sensorValid"] = m.valid();
    doc["sensorStatus"] = m.status;
    doc["pumpSafetyStatus"] = s.safety;
    doc["lowOK"] = s.lowOK;
    doc["highWet"] = s.highWet;
    doc["floorWet"] = s.floorWet;
    doc["dangerLatched"] = s.dangerLatched;
    doc["sensorSampleSeq"] = s.sampleSeq;
    if (s.sampleSeq) {
        doc["sensorSampleAtMs"] = s.sampleAt;
        doc["sensorSampleAgeMs"] = millis()-s.sampleAt;
    }
    doc["floodState"] = m.state();
    doc["sensorRawValue"] = nullptr;
    if (m.raw >= 0) doc["sensorRawValue"] = m.raw;
    if (m.valid()) {
        doc["sensorDistanceCm"] = m.raw;
        doc["waterHeightCm"] = m.height;
        doc["waterElevationCm"] = m.height-60;
        doc["sumpFillPct"] = m.fill();
        doc["basementFloodDepthCm"] = m.depth();
        doc["basementHeightPct"] = m.depth()/2.86f;
        doc["waterVolumeLiters"] = m.liters();
    }
    doc["rain"] = s.raining;
    doc["pump"] = s.pumpOn;
    doc["mode"] = s.manualMode ? "MANUAL" : "AUTO";
    doc["autoStrategy"] = strategyName(s.autoStrategy);
    addThresholds(doc, s.thresholds);
    doc["rssi"] = WiFi.RSSI();
    doc["uptime"] = millis() / 1000;
    if (!publishJson(topicCollect, doc)) Serial.println("MQTT TX collect FAILED");
    lastCollect = millis();
}

// Heartbeat ứng dụng báo ESP32 còn online cho Node-RED.
void sendKeepalive() {
    JsonDocument doc;
    doc["id"] = DEVICE_ID;
    doc["key"] = sessionKey;
    doc["uptime"] = millis() / 1000;
    if (!publishJson(topicKeepalive, doc)) Serial.println("MQTT TX keepalive FAILED");
    lastKeepalive = millis();
}

// PASS kèm khóa hợp lệ mở phiên trao đổi dữ liệu.
void handleAuthResult(const JsonDocument& doc) {
    const char* result = doc["result"] | "";
    const char* key = doc["key"] | "";
    const char* reason = doc["reason"] | "";
    if (strcmp(result, "PASS") == 0 && strlen(key) > 0 && strlen(key) < sizeof(sessionKey)) {
        strcpy(sessionKey, key);
        authState = AuthState::AUTHED;
        Serial.println("MQTT RX auth/result PASS");
        sendKeepalive();
        sendCollect();
        return;
    }
    clearSession();
    Serial.print("MQTT RX auth/result FAIL ");
    Serial.println(reason);
    lastAuthRequest = strcmp(reason, "SESSION_EXPIRED") == 0 ? millis() - AUTH_RETRY_MS : millis();  // Phiên hết hạn thì thử ngay, lỗi khác chờ.
}

// Gửi kết quả xử lý theo cmdId. Node-RED đối chiếu reqId của Web.
void sendControlAck(const PumpAck& result) {
    JsonDocument ack;
    ack["id"] = DEVICE_ID;
    ack["key"] = sessionKey;
    ack["cmdId"] = result.id;
    ack["applied"] = result.rejection == nullptr;
    ack["pump"] = result.pump;
    ack["autoStrategy"] = strategyName(result.strategy);
    addThresholds(ack, result.thresholds);
    if (result.rejection) ack["reason"] = result.rejection;
    publishJson(topicControlAck, ack);
    Serial.printf("MQTT control ACK: %s\r\n", result.rejection ? result.rejection : "APPLIED");
}

// Sao chép ACK dưới khóa rồi mới gửi MQTT.
void flushControlAck() {
    portENTER_CRITICAL(&sharedMux);
    const bool ready = ackPending;
    const PumpAck result = completedCommand;
    ackPending = false;
    portEXIT_CRITICAL(&sharedMux);
    if (!ready) return;
    sendControlAck(result);
    if (!result.rejection) sendCollect();
}

// Kiểm tra khóa phiên và tham số trước khi nhận lệnh.
void handleControl(const JsonDocument& doc) {
    const char* key = doc["key"] | "";
    if (authState != AuthState::AUTHED || strcmp(key, sessionKey) != 0) {
        Serial.println("MQTT RX control bị bỏ: sai key hoặc chưa auth");
        return;
    }

    const char* id = doc["cmdId"] | "";
    PumpCommand command{};
    if (id[0] == '\0' || strlen(id) >= sizeof(command.id)) return;
    strlcpy(command.id, id, sizeof(command.id));

    const char* cmd = doc["cmd"] | "";
    const char* rejection = nullptr;
    if (strcmp(cmd, "SET_STRATEGY") == 0) {
        command.type = CommandType::SET_STRATEGY;
        const char* strategy = doc["autoStrategy"] | "";
        if (strcmp(strategy, "DRAIN") == 0) command.strategy = AutoStrategy::DRAIN;
        else if (strcmp(strategy, "HYSTERESIS") != 0) rejection = "BAD_STRATEGY";
    } else if (strcmp(cmd, "SET_THRESHOLDS") == 0) {
        command.type = CommandType::SET_THRESHOLDS;
        const JsonVariantConst pair = doc["thresholds"];
        if (!pair["pumpOnThreshold"].is<int>() || !pair["pumpOffThreshold"].is<int>()) {
            rejection = "BAD_THRESHOLDS";
        } else {
            command.thresholds = { pair["pumpOnThreshold"].as<int>(), pair["pumpOffThreshold"].as<int>() };
            if (!validThresholds(command.thresholds)) rejection = "BAD_THRESHOLDS";
        }
    } else if (strcmp(cmd, "PUMP_ON") == 0) {
        command.type = CommandType::PUMP_ON;
    } else if (strcmp(cmd, "PUMP_OFF") == 0) {
        command.type = CommandType::PUMP_OFF;
    } else {
        rejection = "BAD_CMD";
    }

    // Xử lý trùng cmdId và nhận lệnh khi ô chờ rảnh.
    portENTER_CRITICAL(&sharedMux);
    const SharedState current = shared;
    const bool duplicatePending = commandPending && strcmp(id, queuedCommand.id) == 0;
    const bool duplicateCompleted = strcmp(id, completedCommand.id) == 0;
    const PumpAck previousAck = completedCommand;
    const bool busy = commandPending || ackPending;
    if (!rejection && !busy && !duplicateCompleted) {
        queuedCommand = command;
        commandPending = true;
    }
    portEXIT_CRITICAL(&sharedMux);

    if (duplicatePending) return;
    if (duplicateCompleted) {
        sendControlAck(previousAck);
        return;
    }
    if (rejection || busy) {
        PumpAck result{};
        strlcpy(result.id, id, sizeof(result.id));
        result.pump = current.pumpOn;
        result.strategy = current.autoStrategy;
        result.thresholds = current.thresholds;
        result.rejection = rejection ? rejection : "BUSY";
        sendControlAck(result);
    }
}

// Phân loại trước vì publish có thể ghi đè bộ đệm PubSubClient.
void mqttCallback(char* topic, byte* payload, unsigned int length) {
    bool isAuthResult = strcmp(topic, topicAuthResult) == 0;
    bool isControl = strcmp(topic, topicControl) == 0;
    if (!isAuthResult && !isControl) return;

    JsonDocument doc;
    DeserializationError error = deserializeJson(doc, reinterpret_cast<const char*>(payload), length);  // Đọc đúng chiều dài payload và sao chép chuỗi.
    if (error) {
        Serial.print("MQTT RX JSON lỗi: ");
        Serial.println(error.c_str());
        return;
    }
    if (isAuthResult) handleAuthResult(doc);
    else handleControl(doc);
}

// Đăng ký topic nhận rồi xin phiên mới sau reconnect.
void connectMqtt() {
    lastMqttAttempt = millis();
    Serial.println("Connecting to MQTT...");
    // Broker phát LWT khi ESP32 mất kết nối đột ngột.
    if (!mqttClient.connect(mqttClientId, topicKeepalive, 1, false, lwtPayload)) {  // LWT QoS 1, không retained.
        Serial.print("MQTT connection FAILED, state ");
        Serial.println(mqttClient.state());
        return;
    }
    Serial.println("MQTT connected");
    mqttClient.subscribe(topicAuthResult, 1);
    mqttClient.subscribe(topicControl, 1);
    clearSession();
    sendAuthRequest();
}

void printStatus() {
    SharedState s = readShared();
    Serial.println("============================================");
    Serial.printf("SUMP2 %d %.2f %s %s %d %d %s %s %s %s %u\r\n",
        s.level.raw, s.level.height, s.level.status, s.safety, s.lowOK, s.highWet,
        s.raining ? "RAIN" : "NO_RAIN", s.pumpOn ? "ON" : "OFF",
        s.manualMode ? "MANUAL" : "AUTO", strategyName(s.autoStrategy), static_cast<unsigned>(s.sampleSeq));
    Serial.printf("Rain Status   : %s\r\n", s.raining ? "RAIN" : "NO_RAIN");
    Serial.printf("Mode          : %s\r\n", s.manualMode ? "MANUAL" : "AUTO");
    Serial.printf("Auto strategy : %s, effective: %s\r\n", strategyName(s.autoStrategy),
                  s.manualMode ? "MANUAL" : s.autoStrategy == AutoStrategy::DRAIN ? "AUTO_DRAIN" : "AUTO_HYSTERESIS");
    if (s.manualMode) Serial.printf("Manual Cmd    : %s\r\n", s.manualPumpCommand ? "ON" : "OFF");
    Serial.printf("Pump          : %s\r\n", s.pumpOn ? "ON" : "OFF");
    Serial.printf("WiFi          : %s\r\n", WiFi.status() == WL_CONNECTED ? "CONNECTED" : "DISCONNECTED");
    Serial.printf("MQTT          : %s\r\n", mqttClient.connected() ? "CONNECTED" : "DISCONNECTED");
    Serial.printf("Auth          : %s\r\n", authStateName(authState));
    Serial.println("============================================");
    lastSerialPrint = millis();
}

// Khôi phục Wi-Fi rồi MQTT, xử lý lệnh và gửi dữ liệu theo lịch.
void networkTask(void*) {
    for (;;) {
        if (WiFi.status() != WL_CONNECTED) {
            if (authState != AuthState::UNAUTH) clearSession();
            if (elapsedSince(lastWifiAttempt) >= WIFI_RETRY_MS) {
                lastWifiAttempt = millis();
                WiFi.reconnect();
            }
        } else if (!mqttClient.connected()) {
            if (authState != AuthState::UNAUTH) clearSession();
            if (elapsedSince(lastMqttAttempt) >= MQTT_RECONNECT_MS) connectMqtt();
        } else {
            mqttClient.loop();
            if (authState != AuthState::AUTHED) {
                if (elapsedSince(lastAuthRequest) >= AUTH_RETRY_MS) sendAuthRequest();
            } else {
                flushControlAck();
                if (elapsedSince(lastCollect) >= COLLECT_INTERVAL_MS) sendCollect();  // Phát telemetry mỗi 2 giây.
                if (elapsedSince(lastKeepalive) >= KEEPALIVE_INTERVAL_MS) sendKeepalive();  // Phát heartbeat ứng dụng mỗi 10 giây.
            }
        }
        if (elapsedSince(lastSerialPrint) >= SERIAL_PRINT_MS) printStatus();
        vTaskDelay(pdMS_TO_TICKS(NETWORK_LOOP_DELAY_MS));
    }
}

// Khởi tạo GPIO, đọc NVS và chạy điều khiển trước khi nối mạng.
void setup() {
    pinMode(PUMP_PIN, OUTPUT);  // Cấu hình GPIO26 làm đầu ra số.
    digitalWrite(PUMP_PIN, LOW);  // Giữ bơm tắt lúc khởi động.
    pinMode(FLOOR_WET, INPUT_PULLUP);
    pinMode(LOW_FLOAT, INPUT_PULLUP);
    pinMode(HIGH_FLOAT, INPUT_PULLUP);
    pinMode(RAIN_PIN, INPUT_PULLUP);  // Kéo lên nội cho công tắc mưa.
    pinMode(MODE_PIN, INPUT_PULLUP);  // Kéo lên nội, mặc định AUTO.

    Serial.begin(115200);
    Serial2.begin(9600, SERIAL_8N1, SONAR_RX, 23);
    Serial2.setRxFIFOFull(1);
    pinMode(SONAR_TRIGGER, OUTPUT);
    digitalWrite(SONAR_TRIGGER, HIGH);
    delay(500);
    setCpuFrequencyMhz(CPU_FREQ_MHZ);
    Serial.println("================================");
    Serial.println("IoT Basement Flood Monitor");
    Serial.println("FW " FW_VERSION " - MQTT 4 layers");
    Serial.printf("Device ID: %s, CPU %lu MHz\r\n", DEVICE_ID, static_cast<unsigned long>(getCpuFrequencyMhz()));
    Serial.println("================================");

    // Cặp ngưỡng NVS không hợp lệ thì giữ mặc định.
    thresholdStorageReady = thresholdPreferences.begin("pump-control", false);
    if (thresholdStorageReady) {
        const uint16_t packed = thresholdPreferences.getUShort(THRESHOLDS_KEY, 0);
        const HysteresisThresholds stored = { packed >> 8, packed & 0xff };  // Byte cao là ON, byte thấp là OFF.
        if (validThresholds(stored)) shared.thresholds = stored;
    }
    buildTopics();
    xTaskCreatePinnedToCore(controlTask, "control", 4096, nullptr, 2, nullptr, 1);  // Core 1, stack 4096 byte, ưu tiên 2.

    WiFi.mode(WIFI_STA);
    WiFi.setSleep(WIFI_MODEM_SLEEP ? WIFI_PS_MIN_MODEM : WIFI_PS_NONE);
    WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
    lastWifiAttempt = millis();
    Serial.print("Connecting to WiFi");
    for (int i = 0; i < 20 && WiFi.status() != WL_CONNECTED; i++) {
        delay(500);
        Serial.print(".");
    }
    Serial.println(WiFi.status() == WL_CONNECTED ? " connected" : " FAILED, sẽ thử lại");

    // Thêm số ngẫu nhiên để giảm trùng MQTT client ID.
    snprintf(mqttClientId, sizeof(mqttClientId), "%s-%08lx", DEVICE_ID, static_cast<unsigned long>(esp_random()));
    mqttClient.setServer(MQTT_SERVER, MQTT_PORT);
    mqttClient.setCallback(mqttCallback);
    mqttClient.setBufferSize(MQTT_BUFFER_SIZE);
    mqttClient.setKeepAlive(MQTT_KEEPALIVE_S);
    mqttClient.setSocketTimeout(15);  // Thời hạn socket MQTT, tính bằng giây.
    wifiClient.setTimeout(10);  // Thời hạn WiFiClient, tính bằng giây.

    xTaskCreatePinnedToCore(networkTask, "network", 8192, nullptr, 1, nullptr, 1);  // Core 1, stack 8192 byte, ưu tiên 1.
}

// Hai task đã đảm nhiệm toàn bộ vòng vận hành.
void loop() {
    vTaskDelete(nullptr);
}
