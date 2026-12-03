#include "pump-control.h"
#include <cassert>
#include <iostream>

int main() {
    using S = AutoStrategy;
    assert(!pumpOutput(0, 0, true, false, false, S::DRAIN));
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
    assert(!pumpOutput(2000, 20, true, false, false, S::HYSTERESIS));
    assert(!pumpOutput(3000, 69, false, false, false, S::HYSTERESIS));
    assert(pumpOutput(3000, 70, false, false, false, S::HYSTERESIS));
    assert(pumpOutput(2000, 60, true, false, false, S::HYSTERESIS));
    assert(!pumpOutput(1500, 40, true, false, false, S::HYSTERESIS));
    assert(pumpOutput(0, 0, false, true, true, S::DRAIN));
    assert(!pumpOutput(4095, 100, true, true, false, S::DRAIN));
    std::cout << "PASS: firmware C++ pumpOutput, raw ADC 1, zero, 70/40, manual and strategy switches\n";
}
