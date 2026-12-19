#include "pump-control.h"
#include <cassert>
#include <cstdio>
#include <cstring>
int main() {
    int h, b[4], low, high, rows=0;
    printf("groundTruthCm,expectedDistanceCm,hostUartHex,esp32Observed,heightCm,errorCm,sumpPct,floorCm,liters,relayHysteresisRising,state,result\n");
    bool prev=false;
    while(scanf("%d%d%d%d%d%d%d",&h,b,b+1,b+2,b+3,&low,&high)==7){
        RangeSensor sensor;
        for(int i:b) sensor.feed(i,3000);
        auto m=sensor.read(3100);
        auto decision=decide(m,low,high,prev,false,false,AutoStrategy::HYSTERESIS);
        prev=decision.on;
        printf("%d,%d,%02X%02X%02X%02X,PENDING,",h,150-h,b[0],b[1],b[2],b[3]);
        if(h>125){
            assert(!m.valid() && decision.on && strcmp(decision.status,"FLOAT_BACKUP")==0);
            printf(",,,,,");
        }else{
            assert(m.height==h && m.raw==150-h && decision.on==(h>=42));
            assert(fabs(m.liters()-(h<=60?h*14.4:864+818.1*(h-60)))<0.01);
            printf("%.0f,%.0f,%.2f,%.0f,%.1f,",m.height,m.height-h,m.fill(),m.depth(),m.liters());
        }
        printf("%d,%s,HOST_PASS\n",prev,m.state());
        rows++;
    }
    assert(rows==17);
}
