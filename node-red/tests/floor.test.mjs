import test from "node:test";
import assert from "node:assert/strict";
import {createTransitions} from "../services/notification-events.cjs";
import {decodeMeasurement} from "../../web/src/measurement-contract.js";
import {measurement} from "../../web/src/water-model.js";

const good = {...measurement(60),schemaVersion:2,sensorValid:true,sensorStatus:"OK",
  sensorRawValue:90,sensorDistanceCm:90,pumpSafetyStatus:"READY",lowOK:true,highWet:true,
  sensorSampleSeq:1,sensorSampleAtMs:1000,sensorSampleAgeMs:1900,floorWet:false,dangerLatched:false};
test("fresh sample metadata and bounded public fields",()=>{
  assert.equal(decodeMeasurement({...good,key:"x"}).key,undefined);
  assert.equal(decodeMeasurement(good).sensorSampleSeq,1);
  for (const change of [{floorWet:1},{dangerLatched:"true"},{sensorSampleAgeMs:6001},
    {sensorSampleSeq:-1},{sensorSampleAtMs:undefined}])
    assert.equal(decodeMeasurement({...good,...change}),null);
});
test("contact, high backup and latched danger survive lost range without repeated alerts",()=>{
  const t=createTransitions();
  const bad={schemaVersion:2,sensorValid:false,sensorStatus:"INCOMPLETE",sensorRawValue:null,
    floodState:"SENSOR_FAULT",floorWet:true,lowOK:true,highWet:true,dangerLatched:true,
    pumpSafetyStatus:"FLOAT_BACKUP"};
  assert.equal(decodeMeasurement(bad).water,null);
  assert.deepEqual(t.observe({...good,highWet:false},1),["SUMP_FULL"]);
  assert.deepEqual(t.observe(bad,2),["SENSOR_FAULT","CONTACT_WET","HIGH_BACKUP","DANGER"]);
  assert.deepEqual(t.observe(bad,3),[]);
  t.observe({...good,waterHeightCm:91,floorWet:true},4);
  assert.deepEqual(t.observe({...good,floorWet:true},5),[]);
  assert.deepEqual(t.observe(good,6),["FLOOR_CLEAR"]);
});
