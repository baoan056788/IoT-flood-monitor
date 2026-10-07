#include <Arduino.h>
#include <WiFi.h>
#include <PubSubClient.h>
#include <esp_system.h>
#include <string.h>

const int PUMP_PIN = 26;
const int WATER_PIN = 34;
const int RAIN_PIN = 27;
const int MODE_PIN = 25;

const float LOW_THRESHOLD = 40.0;
const float HIGH_THRESHOLD = 70.0;

const char* WIFI_SSID = "Wokwi-GUEST";
const char* WIFI_PASSWORD = "";
const char* MQTT_SERVER = "broker.hivemq.com";
const int MQTT_PORT = 1883;

const char* TOPIC_WATER = "basement/sensor/water";
const char* TOPIC_RAIN = "basement/sensor/rain";
const char* TOPIC_PUMP_STATE = "basement/pump/state";
const char* TOPIC_SYSTEM_STATUS = "basement/system/status";
const char* TOPIC_PUMP_CMD = "basement/pump/cmd";

const unsigned long MQTT_PUBLISH_INTERVAL = 2000;
const unsigned long MQTT_RECONNECT_INTERVAL = 5000;
const unsigned long SERIAL_PRINT_INTERVAL = 1000;

unsigned long lastMqttPublish = 0;
unsigned long lastMqttAttempt = 0;
unsigned long lastSerialPrint = 0;

bool pumpState = false;
bool manualPumpCommand = false;
char mqttClientId[48];
WiFiClient wifiClient;
PubSubClient mqttClient(wifiClient);

void updatePumpControl(float waterPercent, bool manualMode) {
    if (manualMode) {
        pumpState = manualPumpCommand;
    }
    else if (waterPercent >= HIGH_THRESHOLD) {
        pumpState = true;
    }
    else if (waterPercent <= LOW_THRESHOLD) {
        pumpState = false;
    }

    digitalWrite(PUMP_PIN, pumpState ? HIGH : LOW);
}

const char* getWaterStatus(float waterPercent) {
    if (waterPercent >= HIGH_THRESHOLD) {
        return "FLOOD";
    }
    if (waterPercent <= LOW_THRESHOLD) {
        return "SAFE";
    }
    return "WARNING";
}

void connectWiFi() {
    Serial.print("Connecting to WiFi...");
    WiFi.mode(WIFI_STA);
    WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

    int attempts = 0;
    while (WiFi.status() != WL_CONNECTED && attempts < 20) {
        delay(500);
        Serial.print(".");
        attempts++;
    }
    Serial.println();

    if (WiFi.status() == WL_CONNECTED) {
        Serial.println("WiFi connected");
        Serial.print("SSID: ");
        Serial.println(WIFI_SSID);
        Serial.print("IP Address: ");
        Serial.println(WiFi.localIP());
    }
    else {
        Serial.println("WiFi connection FAILED");
        Serial.println("Local sensor/pump control continues.");
    }
}

void mqttCallback(char* topic, byte* payload, unsigned int length) {
    Serial.println("----------------------------");
    Serial.println("MQTT RX");
    Serial.print("Topic   : ");
    Serial.println(topic);
    Serial.print("Payload : ");
    Serial.write(payload, length);
    Serial.println();

    char command[4]; // ON/OFF plus a terminating null byte.
    if (strcmp(topic, TOPIC_PUMP_CMD) != 0 || length >= sizeof(command)) {
        Serial.println("Command : INVALID");
        Serial.println("----------------------------");
        return;
    }

    memcpy(command, payload, length);
    command[length] = '\0';

    if (length == 2 && strcmp(command, "ON") == 0) {
        manualPumpCommand = true;
        Serial.println("Command : VALID ON");
    }
    else if (length == 3 && strcmp(command, "OFF") == 0) {
        manualPumpCommand = false;
        Serial.println("Command : VALID OFF");
    }
    else {
        Serial.println("Command : INVALID");
    }
    Serial.println("----------------------------");
}

void connectMQTT() {
    if (WiFi.status() != WL_CONNECTED || mqttClient.connected()) {
        return;
    }

    IPAddress mqttIp;
    if (WiFi.hostByName(MQTT_SERVER, mqttIp)) {
        Serial.print("MQTT Broker IP: ");
        Serial.println(mqttIp);
    }
    else {
        Serial.println("MQTT DNS FAILED");
        lastMqttAttempt = millis();
        return;
    }

    Serial.println("Connecting to MQTT...");
    if (mqttClient.connect(mqttClientId)) {
        Serial.println("MQTT connected");
        if (mqttClient.subscribe(TOPIC_PUMP_CMD)) {
            Serial.println("Subscribed:");
        }
        else {
            Serial.println("Subscribe FAILED:");
        }
        Serial.println(TOPIC_PUMP_CMD);
    }
    else {
        Serial.println("MQTT connection FAILED");
        Serial.print("State: ");
        Serial.println(mqttClient.state());
    }
    lastMqttAttempt = millis();
}

void publishMqttData(float waterPercent, bool isRaining) {
    if (!mqttClient.connected()) {
        return;
    }

    char waterPayload[16];
    snprintf(waterPayload, sizeof(waterPayload), "%.2f", waterPercent);
    const char* rainPayload = isRaining ? "1" : "0";
    const char* pumpPayload = pumpState ? "ON" : "OFF";

    bool waterSent = mqttClient.publish(TOPIC_WATER, waterPayload);
    bool rainSent = mqttClient.publish(TOPIC_RAIN, rainPayload);
    bool pumpSent = mqttClient.publish(TOPIC_PUMP_STATE, pumpPayload);
    bool statusSent = mqttClient.publish(TOPIC_SYSTEM_STATUS, "ONLINE");

    if (waterSent && rainSent && pumpSent && statusSent) {
        Serial.print("MQTT Publish: water=");
        Serial.print(waterPayload);
        Serial.print(" rain=");
        Serial.print(rainPayload);
        Serial.print(" pump=");
        Serial.print(pumpPayload);
        Serial.println(" status=ONLINE");
    }
    else {
        Serial.println("MQTT Publish FAILED: one or more messages not sent.");
    }
}

void setup() {
    pinMode(PUMP_PIN, OUTPUT);
    updatePumpControl(0.0, false); // Initialize Pump OFF before network setup.
    pinMode(WATER_PIN, INPUT);
    analogReadResolution(12);
    pinMode(RAIN_PIN, INPUT_PULLUP);
    pinMode(MODE_PIN, INPUT_PULLUP);

    Serial.begin(115200);
    delay(500);
    Serial.println("================================");
    Serial.println("IoT Basement Flood Monitor");
    Serial.println("P9 - AUTO / MANUAL PUMP CONTROL");
    Serial.println("================================");

    connectWiFi();
    String clientId = "basement-" + WiFi.macAddress() + "-" + String(esp_random(), HEX);
    clientId.toCharArray(mqttClientId, sizeof(mqttClientId));
    Serial.print("MQTT Client ID: ");
    Serial.println(mqttClientId);

    mqttClient.setServer(MQTT_SERVER, MQTT_PORT);
    mqttClient.setCallback(mqttCallback);
    wifiClient.setTimeout(10); // Seconds, in this ESP32 WiFiClient version.
    mqttClient.setSocketTimeout(15); // MQTT response timeout in seconds.
    connectMQTT();
}

void loop() {
    if (WiFi.status() == WL_CONNECTED) {
        if (mqttClient.connected()) {
            mqttClient.loop();
        }
        else if (millis() - lastMqttAttempt >= MQTT_RECONNECT_INTERVAL) {
            connectMQTT();
        }
    }

    int rawADC = analogRead(WATER_PIN);
    float waterPercent = (rawADC * 100.0) / 4095.0;
    bool isRaining = digitalRead(RAIN_PIN) == LOW;
    bool manualMode = digitalRead(MODE_PIN) == LOW;
    updatePumpControl(waterPercent, manualMode);

    if (mqttClient.connected() &&
        millis() - lastMqttPublish >= MQTT_PUBLISH_INTERVAL) {
        lastMqttPublish = millis();
        publishMqttData(waterPercent, isRaining);
    }

    if (millis() - lastSerialPrint >= SERIAL_PRINT_INTERVAL) {
        lastSerialPrint = millis();
        Serial.println("============================");
        Serial.print("Water ADC    : ");
        Serial.println(rawADC);
        Serial.print("Water Level  : ");
        Serial.print(waterPercent, 2);
        Serial.println(" %");
        Serial.print("Water Status : ");
        Serial.println(getWaterStatus(waterPercent));
        Serial.print("Rain Status  : ");
        Serial.println(isRaining ? "RAIN" : "NO_RAIN");
        Serial.print("Mode         : ");
        Serial.println(manualMode ? "MANUAL" : "AUTO");
        if (manualMode) {
            Serial.print("Manual Cmd   : ");
            Serial.println(manualPumpCommand ? "ON" : "OFF");
        }
        Serial.print("Pump         : ");
        Serial.println(pumpState ? "ON" : "OFF");
        Serial.print("WiFi         : ");
        Serial.println(WiFi.status() == WL_CONNECTED ? "CONNECTED" : "DISCONNECTED");
        Serial.print("MQTT         : ");
        Serial.println(mqttClient.connected() ? "CONNECTED" : "DISCONNECTED");
        Serial.println("============================");
        Serial.println();
    }

    delay(10);
}
