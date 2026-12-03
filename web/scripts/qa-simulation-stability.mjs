import assert from 'node:assert/strict';
import {writeFile,mkdir} from 'node:fs/promises';
import {Simulation,DT} from '../src/simulation.js';
import {DemoDirector} from '../src/demo-director.js';
const results=[];
for(const scenario of ['hysteresis','drain','storm'])for(const guided of [false,true]){
  const s=new Simulation(),d=new DemoDirector();s.afterTick=state=>d.observe(state);
  let ticks=0,maxHistory=0,maxEvents=0;const heapBefore=process.memoryUsage().heapUsed;
  for(let cycle=0;cycle<1000;cycle++){
    s.start(scenario);d.reset(guided);let count=0;
    while(s.simulationStatus!=='completed'&&count++<5000){s.advance(DT);ticks++;if(d.waiting)d.next(s);assert.ok(s.waterLevel>=0&&s.waterLevel<=100);assert.equal(s.ledState,s.pumpState);}
    assert.equal(s.simulationStatus,'completed');assert.equal(s.waterLevel,scenario==='hysteresis'?40:0);assert.equal(s.pumpState,false);
    maxHistory=Math.max(maxHistory,s.history.length);maxEvents=Math.max(maxEvents,s.events.length);assert.ok(maxHistory<=600&&maxEvents<=100);
  }
  results.push({scenario,guided,cycles:1000,ticks,maxHistory,maxEvents,heapBefore,heapAfter:process.memoryUsage().heapUsed,result:'PASS'});
}
// Rates are sensor percentage points, so this is a level-balance assertion,
// not a claim that nonlinear illustrative model volume is hydraulically calibrated.
const balance=[];
for(const rain of [0,25,50,75,100]){
  const s=new Simulation();s.autoStrategy='DRAIN';s.setLevel(60);s.setRain(rain);s.play();s.advance(1);
  assert.equal(s.waterLevel,60+(8*rain/100-4));balance.push({rain,inflow:s.inflowRate,outflow:s.pumpOutflow,level:s.waterLevel});
}
const output=new URL('../../docs/final-07-08/evidence/simulation-stability.json',import.meta.url);
await mkdir(new URL('./',output),{recursive:true});await writeFile(output,JSON.stringify({at:new Date().toISOString(),result:'PASS',totalCycles:6000,results,balance,limitations:'Accelerated model test; not a wall-clock browser/GPU rendering soak and not physical flow/volume calibration.'},null,2)+'\n');
console.log('PASS 6000 completed Full/Guided reset cycles, all three scenarios; 5 rain balance cases.');
