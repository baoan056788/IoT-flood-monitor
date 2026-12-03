// Smart Basement Flood Monitor — firmware ESP32, kiến trúc 4 tầng MQTT.
//
// Hai FreeRTOS task:
//   control task  đọc cảm biến, chạy hysteresis AUTO theo cấu hình hoặc lệnh MANUAL, xuất GPIO26.
//                 Không đụng tới mạng nên bơm vẫn hoạt động khi mất Wi-Fi/MQTT/Node-RED.
//   network task  Wi-Fi, MQTT và 4 tầng topic: authentication, collect, control, keep_alive.
// Thông số: include/config.h. Contract MQTT: docs/ARCHITECTURE.md.

#include <Arduino.h>
#include <ArduinoJson.h>
#include <PubSubClient.h>
#include <Preferences.h>
#include <WiFi.h>

#include "config.h"
#include "pump-control.h"

// ===================== Trạng thái dùng chung giữa hai task =====================

struct SharedState {
    int rawAdc;               // giá trị ADC thô GPIO34 (0..4095)
    float waterPercent;       // mực nước % = rawAdc * 100 / 4095
    bool raining;             // true khi GPIO27 ở LOW
    bool manualMode;          // true khi GPIO25 ở LOW (MANUAL)
    bool pumpOn;              // trạng thái output GPIO26 hiện tại
    bool manualPumpCommand;   // lệnh bơm cuối cùng nhận qua MQTT, dùng khi MANUAL
    AutoStrategy autoStrategy;
    HysteresisThresholds thresholds;
};

SharedState shared = {0, 0.0f, false, false, false, false, AutoStrategy::HYSTERESIS, DEFAULT_THRESHOLDS};

Preferences thresholdPreferences;
bool thresholdStorageReady = false;
constexpr char THRESHOLDS_KEY[] = "thresholds";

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
// Khóa ngắn bảo vệ `shared`; chỉ giữ trong vài lệnh gán, không gọi hàm chậm bên trong.
portMUX_TYPE sharedMux = portMUX_INITIALIZER_UNLOCKED;

SharedState readShared() {
    portENTER_CRITICAL(&sharedMux);
    SharedState copy = shared;
    portEXIT_CRITICAL(&sharedMux);
    return copy;
}

const char* waterStatus(float waterPercent) {
    if (waterPercent >= FLOOD_THRESHOLD) return "FLOOD";
    if (waterPercent <= SAFE_THRESHOLD) return "SAFE";
    return "WARNING";
}

// Một giá trị NVS chứa cả hai ngưỡng, tránh lưu nửa cấu hình.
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

// ===================== Control task =====================

void controlTask(void*) {
    TickType_t lastWake = xTaskGetTickCount();
    for (;;) {
        int raw = analogRead(WATER_PIN);
        float water = raw * 100.0f / ADC_MAX;
        bool raining = digitalRead(RAIN_PIN) == LOW;
        bool manual = digitalRead(MODE_PIN) == LOW;

        portENTER_CRITICAL(&sharedMux);
        SharedState next = shared;
        const bool hasCommand = commandPending;
        const PumpCommand command = queuedCommand;
        portEXIT_CRITICAL(&sharedMux);

        const char* rejection = nullptr;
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

        const bool previous = next.pumpOn;
        next.rawAdc = raw;
        next.waterPercent = water;
        next.raining = raining;
        next.manualMode = manual;
        next.pumpOn = pumpOutput(raw, water, previous, manual, next.manualPumpCommand, next.autoStrategy, next.thresholds);
        digitalWrite(PUMP_PIN, next.pumpOn ? HIGH : LOW);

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

        if (next.pumpOn != previous) {
            const char* reason = manual ? "MANUAL command" : next.autoStrategy == AutoStrategy::DRAIN
                ? (next.pumpOn ? "ADC wet" : "ADC dry")
                : "Hysteresis";
            Serial.printf("Pump %s: %s (ADC %d)\n", next.pumpOn ? "ON" : "OFF", reason, raw);
        }
        vTaskDelayUntil(&lastWake, pdMS_TO_TICKS(CONTROL_PERIOD_MS));
    }
}

// ===================== Network task: MQTT 4 tầng =====================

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
char sessionKey[64] = "";   // key Node-RED cấp khi PASS; rỗng khi chưa auth
char mqttClientId[48];      // client id MQTT, duy nhất mỗi lần khởi động
uint32_t collectSeq = 0;    // trường "seq" của collect, tăng mỗi tin

// Topic đầy đủ, ghép từ TOPIC_PREFIX/DEVICE_ID lúc khởi động.
char topicAuthRequest[96];
char topicAuthResult[96];
char topicCollect[96];
char topicControl[96];
char topicControlAck[96];
char topicKeepalive[96];
char lwtPayload[64];        // payload LWT {"id":...,"status":"OFFLINE"}

// Mốc millis() của lần làm gần nhất.
unsigned long lastAuthRequest = 0;
unsigned long lastCollect = 0;
unsigned long lastKeepalive = 0;
unsigned long lastMqttAttempt = 0;
unsigned long lastWifiAttempt = 0;
unsigned long lastSerialPrint = 0;

unsigned long elapsedSince(unsigned long since) { return millis() - since; }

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

// PubSubClient chỉ publish được QoS 0; không bao giờ retained.
bool publishJson(const char* topic, const JsonDocument& doc) {
    char buffer[384];
    size_t length = serializeJson(doc, buffer, sizeof(buffer));
    if (length == 0 || length >= sizeof(buffer)) {
        Serial.println("JSON quá dài, không gửi");
        return false;
    }
    return mqttClient.publish(topic, reinterpret_cast<const uint8_t*>(buffer), length, false);
}

void clearSession() {
    authState = AuthState::UNAUTH;
    sessionKey[0] = '\0';
    portENTER_CRITICAL(&sharedMux);
    commandPending = false;
    ackPending = false;
    completedCommand = {};
    portEXIT_CRITICAL(&sharedMux);
}

// (1a) Gửi id + mật khẩu để xin session key.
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

// (2a) Gửi dữ liệu cảm biến.
void sendCollect() {
    SharedState s = readShared();
    char water[12];
    snprintf(water, sizeof(water), "%.2f", s.waterPercent);  // 2 chữ số thập phân
    JsonDocument doc;
    doc["id"] = DEVICE_ID;
    doc["key"] = sessionKey;
    doc["seq"] = collectSeq++;
    doc["water"] = serialized(water);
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

// (4a) Báo còn sống.
void sendKeepalive() {
    JsonDocument doc;
    doc["id"] = DEVICE_ID;
    doc["key"] = sessionKey;
    doc["uptime"] = millis() / 1000;
    if (!publishJson(topicKeepalive, doc)) Serial.println("MQTT TX keepalive FAILED");
    lastKeepalive = millis();
}

// (1d) Kết quả auth từ Node-RED.
void handleAuthResult(const JsonDocument& doc) {
    const char* result = doc["result"] | "";
    const char* key = doc["key"] | "";
    const char* reason = doc["reason"] | "";
    if (strcmp(result, "PASS") == 0 && strlen(key) > 0 && strlen(key) < sizeof(sessionKey)) {
        strcpy(sessionKey, key);
        authState = AuthState::AUTHED;
        Serial.println("MQTT RX auth/result PASS");
        sendKeepalive();  // để Node-RED báo ONLINE ngay
        sendCollect();
        return;
    }
    clearSession();
    Serial.print("MQTT RX auth/result FAIL ");
    Serial.println(reason);
    // Key hết hạn (vd Node-RED khởi động lại): auth lại ngay. Lỗi khác: chờ AUTH_RETRY_MS.
    lastAuthRequest = strcmp(reason, "SESSION_EXPIRED") == 0 ? millis() - AUTH_RETRY_MS : millis();
}

// Task điều khiển xuất GPIO26 trước khi network task gửi ACK.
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
    Serial.printf("MQTT control ACK: %s\n", result.rejection ? result.rejection : "APPLIED");
}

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

void mqttCallback(char* topic, byte* payload, unsigned int length) {
    // So topic trước: topic và payload nằm trong bộ đệm của PubSubClient,
    // sẽ bị ghi đè khi publish ack bên dưới.
    bool isAuthResult = strcmp(topic, topicAuthResult) == 0;
    bool isControl = strcmp(topic, topicControl) == 0;
    if (!isAuthResult && !isControl) return;

    JsonDocument doc;  // const char* input → ArduinoJson sao chép chuỗi, an toàn sau khi bộ đệm đổi
    DeserializationError error = deserializeJson(doc, reinterpret_cast<const char*>(payload), length);
    if (error) {
        Serial.print("MQTT RX JSON lỗi: ");
        Serial.println(error.c_str());
        return;
    }
    if (isAuthResult) handleAuthResult(doc);
    else handleControl(doc);
}

void connectMqtt() {
    lastMqttAttempt = millis();
    Serial.println("Connecting to MQTT...");
    // LWT: broker tự gửi lwtPayload vào topic keepalive nếu ESP32 mất kết nối đột ngột.
    if (!mqttClient.connect(mqttClientId, topicKeepalive, 1, false, lwtPayload)) {
        Serial.print("MQTT connection FAILED, state ");
        Serial.println(mqttClient.state());
        return;
    }
    Serial.println("MQTT connected");
    mqttClient.subscribe(topicAuthResult, 1);
    mqttClient.subscribe(topicControl, 1);
    clearSession();  // phiên MQTT mới luôn auth lại
    sendAuthRequest();
}

void printStatus() {
    SharedState s = readShared();
    Serial.println("============================");
    Serial.printf("Water ADC    : %d\n", s.rawAdc);
    Serial.printf("Water Level  : %.2f %%\n", s.waterPercent);
    Serial.printf("Water Status : %s\n", waterStatus(s.waterPercent));
    Serial.printf("Rain Status  : %s\n", s.raining ? "RAIN" : "NO_RAIN");
    Serial.printf("Mode         : %s\n", s.manualMode ? "MANUAL" : "AUTO");
    Serial.printf("Auto strategy: %s, effective: %s\n", strategyName(s.autoStrategy),
                  s.manualMode ? "MANUAL" : s.autoStrategy == AutoStrategy::DRAIN ? "AUTO_DRAIN" : "AUTO_HYSTERESIS");
    if (s.manualMode) Serial.printf("Manual Cmd   : %s\n", s.manualPumpCommand ? "ON" : "OFF");
    Serial.printf("Pump         : %s\n", s.pumpOn ? "ON" : "OFF");
    Serial.printf("WiFi         : %s\n", WiFi.status() == WL_CONNECTED ? "CONNECTED" : "DISCONNECTED");
    Serial.printf("MQTT         : %s\n", mqttClient.connected() ? "CONNECTED" : "DISCONNECTED");
    Serial.printf("Auth         : %s\n", authStateName(authState));
    Serial.println("============================");
    lastSerialPrint = millis();
}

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
            mqttClient.loop();  // nhận auth/result, control → gọi mqttCallback
            if (authState != AuthState::AUTHED) {
                if (elapsedSince(lastAuthRequest) >= AUTH_RETRY_MS) sendAuthRequest();
            } else {
                flushControlAck();
                if (elapsedSince(lastCollect) >= COLLECT_INTERVAL_MS) sendCollect();
                if (elapsedSince(lastKeepalive) >= KEEPALIVE_INTERVAL_MS) sendKeepalive();
            }
        }
        if (elapsedSince(lastSerialPrint) >= SERIAL_PRINT_MS) printStatus();
        vTaskDelay(pdMS_TO_TICKS(NETWORK_LOOP_DELAY_MS));
    }
}

// ===================== Khởi động =====================

void setup() {
    pinMode(PUMP_PIN, OUTPUT);
    digitalWrite(PUMP_PIN, LOW);  // bơm tắt trước khi làm gì khác
    pinMode(WATER_PIN, INPUT);
    analogReadResolution(12);
    pinMode(RAIN_PIN, INPUT_PULLUP);
    pinMode(MODE_PIN, INPUT_PULLUP);

    Serial.begin(115200);
    delay(500);
    setCpuFrequencyMhz(CPU_FREQ_MHZ);
    Serial.println("================================");
    Serial.println("IoT Basement Flood Monitor");
    Serial.println("FW " FW_VERSION " - MQTT 4 layers");
    Serial.printf("Device ID: %s, CPU %lu MHz\n", DEVICE_ID, static_cast<unsigned long>(getCpuFrequencyMhz()));
    Serial.println("================================");

    thresholdStorageReady = thresholdPreferences.begin("pump-control", false);
    if (thresholdStorageReady) {
        const uint16_t packed = thresholdPreferences.getUShort(THRESHOLDS_KEY, 0);
        const HysteresisThresholds stored = { packed >> 8, packed & 0xff };
        if (validThresholds(stored)) shared.thresholds = stored;
    }
    buildTopics();
    // Control task chạy trước mạng: bơm hoạt động ngay cả khi Wi-Fi chưa kết nối.
    xTaskCreatePinnedToCore(controlTask, "control", 4096, nullptr, 2, nullptr, 1);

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

    snprintf(mqttClientId, sizeof(mqttClientId), "%s-%08lx", DEVICE_ID, static_cast<unsigned long>(esp_random()));
    mqttClient.setServer(MQTT_SERVER, MQTT_PORT);
    mqttClient.setCallback(mqttCallback);
    mqttClient.setBufferSize(MQTT_BUFFER_SIZE);
    mqttClient.setKeepAlive(MQTT_KEEPALIVE_S);
    mqttClient.setSocketTimeout(15);  // giây chờ phản hồi của broker
    wifiClient.setTimeout(10);        // giây, với WiFiClient của bản ESP32 này

    xTaskCreatePinnedToCore(networkTask, "network", 8192, nullptr, 1, nullptr, 1);
}

void loop() {
    vTaskDelete(nullptr);  // mọi việc nằm trong control task và network task
}
