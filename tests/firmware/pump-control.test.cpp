#include "pump-control.h"
#include <cassert>
#include <array>
int main() {
    RiseMonitor rise;
    assert(!rise.update(true,40,100));
    assert(!rise.update(true,45,2000));
    assert(rise.update(true,45,12100));
    assert(!rise.update(false,45,12200));
    using S=AutoStrategy;
    for(int h=0;h<=125;h++) {
        Measurement m{150-h,float(h),"OK"};
        for(int prev=0;prev<2;prev++) {
            auto run=[&](S strategy,bool manual,bool cmd) {
                return decide(m,h>8,h>=58,prev,manual,cmd,strategy).on;
            };
            assert(run(S::HYSTERESIS,false,false)==(h>=42 || (prev && h>24)));
            assert(run(S::DRAIN,false,false)==(h>=18 || (prev && h>12)));
            assert(run(S::DRAIN,true,true)==(h>12));
            assert(!run(S::HYSTERESIS,true,false));
        }
    }
    assert(!decide({},false,true,true,false,false,S::DRAIN).on);
    assert(decide({},true,true,false,false,false,S::DRAIN).on);
    assert(!decide({},true,false,true,true,true,S::DRAIN).on);
    assert(!decide({120,30,"OK"},true,true,true,false,false,S::DRAIN).on);
    bool on=false;
    int transitions=0;
    for(int h : std::array<int,12>{41,42,41,43,42,41,25,24,25,23,24,25}){
        const bool next=decide({150-h,float(h),"OK"},true,false,on,false,false,S::HYSTERESIS).on;
        transitions += next!=on;
        on=next;
    }
    assert(!on && transitions==2);
    assert(!decide({},true,true,true,true,true,S::DRAIN).on);
    assert(!decide({88,62,"OK"},true,false,true,false,false,S::DRAIN).on);
    assert(!decide({92,58,"OK"},false,true,true,true,true,S::DRAIN).on);
    assert(!validThresholds({90,81})&&!validThresholds({91,30})&&!validThresholds({50,24}));
}
