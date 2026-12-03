#pragma once

enum class AutoStrategy { HYSTERESIS, DRAIN };
constexpr float LOW_THRESHOLD = 40.0f;
constexpr float HIGH_THRESHOLD = 70.0f;

inline bool pumpOutput(int raw, float water, bool previous, bool manual, bool manualCommand,
                       AutoStrategy strategy) {
    if (manual) return manualCommand;
    if (strategy == AutoStrategy::DRAIN) return raw > 0;
    if (water >= HIGH_THRESHOLD) return true;
    if (water <= LOW_THRESHOLD) return false;
    return previous;
}

inline const char* strategyName(AutoStrategy strategy) {
    return strategy == AutoStrategy::DRAIN ? "DRAIN" : "HYSTERESIS";
}
