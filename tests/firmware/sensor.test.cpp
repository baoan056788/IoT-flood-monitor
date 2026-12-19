#include "measurement.h"
#include <cassert>
#include <cstring>
#include <initializer_list>
int main() {
  RangeSensor s;
  auto inject=[&](uint32_t at){
    for(int b: {255,0,108,107}) s.feed(b,at);
  };
  s.beginCycle(100);
  inject(999);
  assert(!s.read(999).valid());
  inject(1000);
  inject(1200);
  assert(s.sequence==1 && s.timestamp()==1000);
  s.beginCycle(3100);
  inject(5600);
  assert(s.sequence==2 && s.timestamp()==5600);
  s.beginCycle(6100);
  s.feed(255,7200);
  assert(!strcmp(s.read(8701).status,"INCOMPLETE"));
  s.beginCycle(9100);
  inject(11900);
  assert(s.sequence==2 && !strcmp(s.read(11900).status,"NO_SIGNAL"));
  s.beginCycle(UINT32_MAX-400);
  inject(599);
  assert(s.sequence==3 && s.read(600).height==42);
  s=RangeSensor{};
  auto feedDistance=[&](int d, uint32_t now){
    for(int b: {255,0,d,d-1}) s.feed(b,now);
    return s.read(now);
  };
  s.feed(255,5);
  s.feed(0,10);
  s.feed(80,400);
  s.feed(79,401);
  assert(!s.read(401).valid());
  assert(feedDistance(150,450).height==0);
  assert(!strcmp(feedDistance(60,500).status,"UNSTABLE"));
  assert(feedDistance(60,550).height==90);
  assert(!strcmp(s.read(6551).status,"STALE"));
  assert(feedDistance(152,6552).height==0);
  assert(!strcmp(feedDistance(153,6600).status,"OUT_OF_RANGE"));
  s=RangeSensor{};
  assert(!s.read(0).valid());
  for(int d=150; d>=25; --d) {
    for (int b: {255,0,d,d-1}) s.feed(b, 1000);
    auto m=s.read(1001);
    assert(m.valid() && m.raw==d && m.height==150-d);
    if(d==89) assert(fabs(m.liters()-1682.1)<0.01);
  }
  assert(!s.read(7001).valid());
  for(int b: {255,0,24,23}) s.feed(b,8000);
  assert(!s.read(8000).valid());
  for(int b: {255,0,90,0}) s.feed(b,9000);
  assert(!s.read(9000).valid());
}
