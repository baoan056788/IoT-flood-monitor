#pragma once
#include <stdint.h>
#include <math.h>
#include <stdlib.h>

constexpr int EMPTY_DISTANCE_CM = 150;
constexpr float CAL_GAIN = 1, CAL_OFFSET_CM = 0;
struct Measurement {
    int raw;
    float height;
    const char *status;
    Measurement(int r=-1,float h=NAN,const char *s="NO_SIGNAL"):raw(r),height(h),status(s){}
    bool valid() const { return isfinite(height); }
    float fill() const { return valid() ? fminf(height / 60 * 100, 100) : NAN; }
    float depth() const { return fmaxf(height - 60, 0); }
    float liters() const { return fminf(height,60)*14.4f + depth()*818.1f; }
    const char *state() const {
        return !valid() ? "SENSOR_FAULT" : height >= 90 ? "DANGEROUS_FLOOD" :
            height > 60 ? "FLOOR_FLOODED" : height == 60 ? "SUMP_FULL" :
            height > 0 ? "WATER_IN_SUMP" : "DRY";
    }
};

class RangeSensor {
    uint8_t frame[4]{}, used = 0;
    uint32_t lastByte = 0, lastFrame = 0;
    bool armed = false, scheduled = false;
    uint32_t triggerAt = 0;
    int candidate = -1;
    Measurement value;
public:
    uint32_t sequence = 0;
    uint32_t timestamp() const { return lastFrame; }
    const uint8_t *bytes() const { return frame; }
    void beginCycle(uint32_t now) {
        scheduled = armed = true;
        triggerAt = now;
        used = 0;
    }
    void feed(uint8_t b, uint32_t now) {
        if (scheduled && (!armed || now-triggerAt < 900 || now-triggerAt > 2600)) return;
        if (now - lastByte > 300) used = 0;
        if (!used && b != 255) return;
        lastByte = now;
        frame[used++] = b;
        if (used != 4) return;
        used = 0;
        armed = false;
        lastFrame = now;
        ++sequence;
        int d = 256*frame[1] + frame[2];
        if (uint8_t(255 + frame[1] + frame[2]) != b) {
            candidate = -1;
            value = {-1, NAN, "CHECKSUM"};
            return;
        }
        float h = (EMPTY_DISTANCE_CM - d)*CAL_GAIN + CAL_OFFSET_CM;
        if (d < 25 || d > 800 || h < -2 || h > 125) {
            value = {d, NAN, "OUT_OF_RANGE"};
            candidate = -1;
            return;
        }
        // Require confirmation after a sudden jump.
        if (candidate >= 0 && abs(candidate-d) > 8) value = {d, NAN, "UNSTABLE"};
        else value = {d, fmaxf(0,h), "OK"};
        candidate = d;
    }
    Measurement read(uint32_t now) {
        if (armed && now-triggerAt > 2600) {
            armed = false;
            candidate = -1;
            value = {-1, NAN, used ? "INCOMPLETE" : "NO_SIGNAL"};
        } else if (value.valid() && now-lastFrame > 6000) {
            candidate = -1;
            value = {-1, NAN, "STALE"};
        }
        return value;
    }
};
