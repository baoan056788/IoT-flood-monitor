import test from "node:test";
import assert from "node:assert/strict";
import { Simulation, DT } from "../src/simulation.js";
import { WATER, CAPACITY, waterSurfaceHeight, waterWaveAmplitude, heightCm, volumeLiters, measurement } from "../src/water-model.js";
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6, a+" != "+b);

test("physical surface, volume inverse and floor visibility agree across the lip",()=>{
  for(let i=0;i<=3460;i++){
    const h=i/10, m=measurement(h), y=waterSurfaceHeight(m.sumpFillPct,h);
    near(y,WATER.bottom+h/100);
    near(heightCm(volumeLiters(h)),h);
    assert.equal(y>WATER.floor,h>60);
    if(h>60)assert.ok(y-waterWaveAmplitude(y)>=WATER.floor-1e-10);
  }
  near(volumeLiters(60),864);
  near(volumeLiters(61),1682.1);
  near(volumeLiters(90),25407);
  near(measurement(346).basementHeightPct,100);
});
test("sump overflow spreads onto the floor, ceiling excess is explicitly metered",()=>{
  const s=new Simulation();
  s.autoStrategy="DRAIN";
  s.setHeight(60);
  s.setRain(100);
  s.tick();
  near(s.volume,864+2.5*DT);
  near(s.overflowTotal,0);
  near(s.waterHeightCm,60+2.5*DT/818.1);
  s.setHeight(346);
  s.tick();
  near(s.volume,CAPACITY);
  near(s.overflowTotal,2.5*DT);
  s.setRain(0);
  s.tick();
  near(s.volume,CAPACITY-1.5*DT);
  near(s.overflowRate,0);
  s.reset();
  near(s.overflowTotal,0);
});
