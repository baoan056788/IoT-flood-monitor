const {createTransitions}=require('./notification-events.cjs');

const runLifetime=10*60_000;
const sendWindow=60_000;
const maxMessages=10;
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function createDemoNotifications({now,current,deliveryState,enqueue}){
  const runs=new Map(),attempts=[];
  let revision;
  return sample=>{
    const s=sample, state=current();
    if(!s||typeof s.runId!=='string'||!uuid.test(s.runId)||!Number.isSafeInteger(s.seq)||s.seq<0||
      !Number.isFinite(s.water)||s.water<0||s.water>100||typeof s.pump!=='boolean'||typeof s.rain!=='boolean'||
      !['AUTO','MANUAL'].includes(s.mode)||(s.mode==='AUTO'&&!['HYSTERESIS','DRAIN'].includes(s.autoStrategy))||
      s.source!==undefined||s.deviceId!==undefined)return {error:'INVALID_DEMO_STATE'};
    if(s.schemaVersion===2 && (!Number.isFinite(s.waterHeightCm) || s.waterHeightCm<0 || s.waterHeightCm>346 ||
       Math.abs(s.water-Math.min(s.waterHeightCm/.6,100))>.01))return {error:'INVALID_DEMO_STATE'};
    if(s.revision!==state.revision)return {error:'REVISION_CONFLICT'};
    if(!state.enabled||!state.demoEnabled||deliveryState()!=='READY')return {result:'DISABLED_OR_UNAVAILABLE'};
    const at=now();
    if(revision!==state.revision){runs.clear();revision=state.revision;}
    for(const [id,run] of runs)if(at-run.at>=runLifetime)runs.delete(id);

    let run=runs.get(s.runId);
    if(!run){
      if(s.seq!==0||runs.size>=24)return {result:'BASELINE_REQUIRED'};
      run={seq:-1,at,transitions:createTransitions(0)};
      runs.set(s.runId,run);
    }
    if(s.seq<=run.seq)return {result:'DUPLICATE'};
    run.seq=s.seq;
    run.at=at;
    const p={source:'DEMO',revision:state.revision,water:s.water,rain:s.rain,pump:s.pump,
      mode:s.mode,autoStrategy:s.mode==='AUTO'?s.autoStrategy:null,receivedAt:new Date(at).toISOString()};
    if(s.schemaVersion===2) Object.assign(p,{schemaVersion:2,sensorValid:true,waterHeightCm:s.waterHeightCm,
      basementFloodDepthCm:Math.max(0,s.waterHeightCm-60),pumpSafetyStatus:s.pumpSafetyStatus});
    // Seq 0 chỉ tạo mốc cho lượt DEMO.
    const events=run.transitions.observe(p,at,{baseline:s.seq===0});
    if(!events.length)return {result:'NO_EVENT'};
    // Giới hạn số tin DEMO trong cửa sổ một phút.
    while(attempts.length&&at-attempts[0]>=sendWindow)attempts.shift();
    if(attempts.length>=maxMessages)return {result:'RATE_LIMITED'};
    attempts.push(at);
    return {result:enqueue(events,p)??'QUEUED'};
  };
}

module.exports={createDemoNotifications};
