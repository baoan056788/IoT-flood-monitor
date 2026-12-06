#include "pump-control.h"
#include <cassert>
#include <iostream>

// Kiểm thử ADC 12 bit, ưu tiên MANUAL và Hysteresis.
int main() {
    using S = AutoStrategy;
    assert(!pumpOutput(0, 0, true, false, false, S::DRAIN));
    // Quét đủ 4096 mã ADC.
    assert(pumpOutput(1, 0, false, false, false, S::DRAIN));
    for (int raw=0;raw<=4095;raw++) {
        assert(pumpOutput(raw,raw*100.0f/4095,false,false,false,S::DRAIN)==(raw>0));
        assert(pumpOutput(raw,raw*100.0f/4095,true,true,false,S::DRAIN)==false);
        assert(pumpOutput(raw,raw*100.0f/4095,false,true,true,S::HYSTERESIS)==true);
    }
    for (int percent : {100, 70, 40, 10, 5, 1}) {
        assert(pumpOutput(42, static_cast<float>(percent), false, false, false, S::DRAIN));
    }
    assert(pumpOutput(2000, 20, false, false, false, S::DRAIN));
    // Thử sát ngưỡng, đúng ngưỡng và giữ trạng thái.
    assert(!pumpOutput(2000, 20, true, false, false, S::HYSTERESIS));
    assert(!pumpOutput(3000, 69, false, false, false, S::HYSTERESIS));
    assert(pumpOutput(3000, 70, false, false, false, S::HYSTERESIS));
    assert(pumpOutput(2000, 60, true, false, false, S::HYSTERESIS));
    assert(!pumpOutput(1500, 40, true, false, false, S::HYSTERESIS));
    assert(pumpOutput(0, 0, false, true, true, S::DRAIN));
    // Kiểm tra ngưỡng cấu hình, gồm cả hai biên 0 và 100.
    assert(!pumpOutput(4095, 100, true, true, false, S::DRAIN));
    for (HysteresisThresholds pair : { DEFAULT_THRESHOLDS, {50, 20}, {30, 10}, {90, 60}, {100, 0} }) {
        assert(validThresholds(pair));
        const float middle = (pair.pumpOnThreshold + pair.pumpOffThreshold) / 2.0f;
        assert(pumpOutput(4095, pair.pumpOnThreshold, false, false, false, S::HYSTERESIS, pair));
        assert(!pumpOutput(0, pair.pumpOffThreshold, true, false, false, S::HYSTERESIS, pair));
        assert(pumpOutput(500, middle, true, false, false, S::HYSTERESIS, pair));
        assert(!pumpOutput(500, middle, false, false, false, S::HYSTERESIS, pair));
        assert(pumpOutput(1, 0, false, false, false, S::DRAIN, pair));
        assert(!pumpOutput(4095, 100, true, true, false, S::HYSTERESIS, pair));
    }
    for (HysteresisThresholds invalid : { HysteresisThresholds{50, 50}, {20, 50}, {101, 0}, {70, -1} }) {
        assert(!validThresholds(invalid));
    }
    std::cout << "PASS: firmware C++ pumpOutput, raw ADC 1, zero, 70/40, manual and strategy switches\n";
}
