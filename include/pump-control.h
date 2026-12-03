#pragma once

enum class AutoStrategy { HYSTERESIS, DRAIN };
struct HysteresisThresholds {
    int pumpOnThreshold;
    int pumpOffThreshold;
};
constexpr HysteresisThresholds DEFAULT_THRESHOLDS{70, 40};
constexpr float FLOOD_THRESHOLD = 70.0f;
constexpr float SAFE_THRESHOLD = 40.0f;

inline bool validThresholds(HysteresisThresholds value) {
    return value.pumpOffThreshold >= 0 && value.pumpOffThreshold < value.pumpOnThreshold
        && value.pumpOnThreshold <= 100;
}

inline bool pumpOutput(int raw, float water, bool previous, bool manual, bool manualCommand,
                       AutoStrategy strategy, HysteresisThresholds thresholds = DEFAULT_THRESHOLDS) {
    if (manual) return manualCommand;
    if (strategy == AutoStrategy::DRAIN) return raw > 0;
    if (water >= thresholds.pumpOnThreshold) return true;
    if (water <= thresholds.pumpOffThreshold) return false;
    return previous;
}

inline const char* strategyName(AutoStrategy strategy) {
    return strategy == AutoStrategy::DRAIN ? "DRAIN" : "HYSTERESIS";
}
