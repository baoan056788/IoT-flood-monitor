// Exercise the compiled chip against a minimal Chips API host, not Wokwi.
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const binary=readFileSync(new URL("../../sump.chip.wasm",import.meta.url));
const pins=[""], values={}, rows=[];
let receive, trigger, respond, packet;
const memory=()=>Buffer.from(instance.exports.memory.buffer);
const fn=ptr=>instance.exports.__indirect_function_table.get(memory().readUInt32LE(ptr));
const {instance}=await WebAssembly.instantiate(binary,{env:{
  pinInit(addr,mode){
    const bytes=memory(), name=bytes.toString("ascii",addr,bytes.indexOf(0,addr));
    pins.push(name); values[name]=Number(mode===2 || mode===17);
    return pins.length-1;
  },
  pinRead:i=>values[pins[i]],
  pinWrite(i,v){values[pins[i]]=v;},
  pinWatch(i,p){ assert.equal(pins[i],"RX"); trigger=fn(p+8);return 1; },
  attrInit:(p,v)=>v,attrRead:v=>v,
  uartInit(p){
    const baud=memory().readInt32LE(p+12);
    if(baud===115200) receive=fn(p+16);
    else assert.equal(baud,9600);
    return baud;
  },
  uartWrite(port,ptr,len){
    assert.equal(port,9600);
    packet=Array.from(memory().subarray(ptr,ptr+len));
    return 1;
  },
  timerInit(p){ respond=fn(p+4);return 1; },
  timerStart(id,delay){ assert.ok(delay>=900000 && delay<=2500000);respond(0); },
}});
instance.exports.chipInit();
for(const h of [0,6,10,12,15,18,24,30,42,58,60,61,70,90,100,125,126]){
  const d=150-h;
  for(const b of Buffer.from("D"+String(d*10).padStart(4,"0")+"\n")) receive(0,b);
  trigger(0,0,0);
  assert.deepEqual(packet,[255,0,d,d-1]);
  assert.equal(values.LOW_OK,Number(h<=8));
  assert.equal(values.HIGH_WET,Number(h<58));
  rows.push([h,...packet,1-values.LOW_OK,1-values.HIGH_WET].join(" "));
}
packet=null; values.ENABLE=0; trigger(0,0,0); assert.equal(packet,null);
console.log(rows.join("\n"));
