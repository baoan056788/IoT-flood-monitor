#pragma once
#include "measurement.h"
enum class AutoStrategy { HYSTERESIS, DRAIN };
struct HysteresisThresholds { int pumpOnThreshold, pumpOffThreshold; };
constexpr HysteresisThresholds DEFAULT_THRESHOLDS{70, 40};
inline bool validThresholds(HysteresisThresholds t) {
    return t.pumpOffThreshold >= 25 && t.pumpOnThreshold <= 90 &&
           t.pumpOnThreshold - t.pumpOffThreshold >= 10;
}
inline const char* strategyName(AutoStrategy s) {
    return s == AutoStrategy::DRAIN ? "DRAIN" : "HYSTERESIS";
}
struct Decision { bool on; const char *status; };
inline Decision decide(const Measurement& m, bool lowOK, bool highWet, bool previous,
                       bool manual, bool command, AutoStrategy strategy,
                       HysteresisThresholds t = DEFAULT_THRESHOLDS) {
    if (!lowOK) return {false, highWet || m.height > 11 ? "FLOAT_CONFLICT" : "LOW_STOP"};
    if (!m.valid()) {
        // Independent float fallback only for AUTO. Manual OFF always wins.
        return highWet && !manual ? Decision{true,"FLOAT_BACKUP"} : Decision{false,"SENSOR_LOCK"};
    }
    if (m.height < 5 || (highWet && m.height < 55) || (!highWet && m.height > 61))
        return {false,"FLOAT_CONFLICT"};
    if (m.height <= 12) return {false,"LOW_STOP"};
    if (manual) return {command,"READY"};
    if (highWet) return {true,"HIGH_FLOAT"};
    if (strategy == AutoStrategy::DRAIN) return {previous || m.height >= 18, "READY"};
    if (m.height*100 >= t.pumpOnThreshold*60) return {true,"READY"};
    if (m.height*100 <= t.pumpOffThreshold*60) return {false,"HYSTERESIS_STOP"};
    return {previous,"READY"};
}

// Advisory only. No electrical or mechanical feedback is assumed.
class RiseMonitor {
    float minimum = NAN;
    uint32_t since = 0;
    bool warning = false;
public:
    bool update(bool on, float h, uint32_t now) {
        if (!on || !isfinite(h)) {
            minimum = NAN;
            warning = false;
        } else if (!isfinite(minimum) || h < minimum) {
            minimum = h;
            since = now;
            warning = false;
        } else if (now-since >= 12000 && h-minimum >= 5) warning = true;
        return warning;
    }
};
