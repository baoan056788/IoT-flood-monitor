#pragma once

enum class AutoStrategy { HYSTERESIS, DRAIN };
struct HysteresisThresholds {
    int pumpOnThreshold;
    int pumpOffThreshold;
};
constexpr HysteresisThresholds DEFAULT_THRESHOLDS{70, 40};  // Mặc định khi NVS chưa có cặp hợp lệ.
constexpr float FLOOD_THRESHOLD = 70.0f;  // Mốc cảnh báo cố định, độc lập ngưỡng bơm.
constexpr float SAFE_THRESHOLD = 40.0f;

// Cặp ngưỡng hợp lệ khi 0 ≤ OFF < ON ≤ 100.
inline bool validThresholds(HysteresisThresholds value) {
    return value.pumpOffThreshold >= 0 && value.pumpOffThreshold < value.pumpOnThreshold
        && value.pumpOnThreshold <= 100;
}

// Chọn trạng thái GPIO26. Mưa chỉ dùng để giám sát.
inline bool pumpOutput(int raw, float water, bool previous, bool manual, bool manualCommand,
                       AutoStrategy strategy, HysteresisThresholds thresholds = DEFAULT_THRESHOLDS) {
    if (manual) return manualCommand;  // MANUAL dùng lệnh bơm đã lưu.
    if (strategy == AutoStrategy::DRAIN) return raw > 0;  // Auto Drain bật khi ADC thô dương.
    if (water >= thresholds.pumpOnThreshold) return true;  // Chạm ngưỡng trên thì bật.
    if (water <= thresholds.pumpOffThreshold) return false;  // Chạm ngưỡng dưới thì tắt.
    return previous;  // Trong dải Hysteresis, giữ đầu ra trước.
}

inline const char* strategyName(AutoStrategy strategy) {
    return strategy == AutoStrategy::DRAIN ? "DRAIN" : "HYSTERESIS";
}
