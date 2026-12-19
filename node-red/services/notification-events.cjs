// Bơm và trạng thái khô phải ổn định trước khi báo.
function createTransitions(debounceMs=600) {
  let contact=false, high=false, flood=false, full=false, danger=false, fault=false, overload=false, previousPump=false;
  const stable=new Map(),candidates=new Map();
  const changed=(key,value,at)=>{
    if(!stable.has(key)){stable.set(key,value);return false;}
    if(stable.get(key)===value){candidates.delete(key);return false;}
    if(!debounceMs){stable.set(key,value);return true;}
    const c=candidates.get(key);
    if(!c||c.value!==value){candidates.set(key,{value,at});return false;}
    if(at-c.at<debounceMs)return false;
    stable.set(key,value);candidates.delete(key);return true;
  };
  return {
    clearCandidates:()=>candidates.clear(),
    observe(p,at,{baseline=false}={}){
      // E01/E05 dùng cờ ngập. E02/E03 theo cạnh bơm, E04 khi nước về đúng 0%.
      const events=[];
      if(p.schemaVersion===2) {
        if(!p.sensorValid && !fault) events.push('SENSOR_FAULT');
        fault=!p.sensorValid;
        if(p.floorWet && !contact) events.push('CONTACT_WET');
        if(p.highWet && !high && fault) events.push('HIGH_BACKUP');
        contact=!!p.floorWet;
        high=!!p.highWet;
        if(p.dangerLatched && !danger) { events.push('DANGER'); danger=true; }
        if(!fault) {
          const h=p.waterHeightCm;
          if(h>=60 && !full) events.push('SUMP_FULL');
          if(h>60 && !flood) events.push('CẢNH BÁO NGẬP');
          if(h<=60 && flood && !contact) events.push('FLOOR_CLEAR');
          if(h>=90 && !danger) events.push('DANGER');
          if(h<=12.001 && previousPump && !p.pump) events.push('RESIDUAL');
          if(h>=60) full=true;
          if(h<57) full=false;
          if(h>=90) danger=true;
          if(h<87) danger=false;
          flood=h>60 || (flood && contact);
        }
        if(!overload && p.pumpSafetyStatus==='INFLOW_EXCEEDS_PUMP') events.push('OVERLOAD');
        if(!overload && p.pumpSafetyStatus==='RISING_WITH_RELAY') events.push('RISING');
        overload=['INFLOW_EXCEEDS_PUMP','RISING_WITH_RELAY'].includes(p.pumpSafetyStatus);
        previousPump=p.pump;
        if(changed('pump',p.pump,at)) events.push(p.pump?'Bơm BẬT':'Bơm TẮT');
        return baseline?[]:events;
      }
      if(p.water>=70&&!flood){flood=true;events.push('CẢNH BÁO NGẬP');}
      else if(flood&&p.water<=40){flood=false;events.push('Mực nước đã về vùng an toàn');}
      if(changed('pump',p.pump,at))events.push(p.pump?'Bơm BẬT':'Bơm TẮT');
      if(changed('dry',p.water===0,at)&&p.water===0)events.push('Tầng hầm đã hết nước');
      return baseline?[]:events;
    },
  };
}

// LIVE và từng lượt DEMO có bộ phát hiện riêng.
function createEventService({configured=false,deviceId='esp32-01',deliver,now=Date.now,skipReason=()=>null,onEvents}={}) {
  let last=null,session=null,lastSeq=-1,chain=Promise.resolve(),pending=0;
  const transitions=createTransitions();
  const counters=()=>({configured,sent:0,failed:0,unknown:0,detected:0,queued:0,blocked:0,dropped:0,lastResult:configured?'READY':'NOT_CONFIGURED',lastMessageId:null,lastError:null});
  const stats=counters(),demoStats=counters(),testStats=counters();
  const isCurrent=p=>{
    const age=now()-Date.parse(p.receivedAt);
    return p.session===session&&age>=0&&age<10000;
  };
  const send=async(events,p,stats)=>{
    stats.lastResult='SENDING';
    try{
      const result=await deliver(events,p);
      if(result?.skipped){
        stats.suppressed=(stats.suppressed??0)+1;
        stats.lastResult=result.skipped;
        return;
      }
      if(result?.unknown){stats.unknown++;stats.lastResult='DELIVERY_UNKNOWN';stats.lastError=result.unknown;return;}
      if(result?.failed){stats.failed++;stats.lastResult='DELIVERY_FAILED';stats.lastError=result.failed;return;}
      if(!Number.isInteger(result?.messageId)){
        stats.unknown++;stats.lastResult='DELIVERY_UNKNOWN';stats.lastError='UNCONFIRMED_RESPONSE';return;
      }
      stats.sent++;stats.lastResult='API_ACCEPTED';stats.lastMessageId=result.messageId;stats.lastError=null;
    }catch{
      stats.failed++;stats.lastResult='DELIVERY_FAILED';
      stats.lastError='DELIVERY_FAILED';
    }
  };
  const enqueue=(events,p)=>{
    if(!events.length)return 'NO_EVENT';
    const target=p.source==='DEMO'?demoStats:p.source==='TEST'?testStats:stats;
    target.detected+=events.length;
    const skipped=skipReason(p);
    if(skipped){
      target.suppressed=(target.suppressed??0)+1;
      return target.lastResult=skipped;
    }
    if(!configured){target.blocked++;return target.lastResult='NOT_CONFIGURED';}
    if(pending>=32){target.dropped++;return target.lastResult='QUEUE_FULL';}
    pending++;
    target.queued++;
    target.lastResult='QUEUED';
    const captured={...p};
    // Hàng đợi giới hạn và gửi bất đồng bộ với Collect.
    chain=chain.then(()=>send(events,captured,target)).finally(()=>{pending--;});
    return 'QUEUED';
  };
  return {
    observe(p){
      const at=now(),received=Date.parse(p?.receivedAt);
      if(!p||p.source!=='LIVE'||p.deviceId!==deviceId||!p.session||!Number.isFinite(received)||at-received<0||at-received>=10000||!Number.isInteger(p.seq)||(!(p.schemaVersion===2&&p.sensorValid===false&&p.water===null)&&(!Number.isFinite(p.water)||p.water<0||p.water>100))||typeof p.pump!=='boolean'||!['AUTO','MANUAL'].includes(p.mode))return [];
      // Đổi phiên đặt lại seq, vẫn giữ trạng thái để chống trùng.
      if(session!==p.session){session=p.session;lastSeq=-1;transitions.clearCandidates();}
      if(p.seq<=lastSeq)return [];lastSeq=p.seq;
      const events=transitions.observe(p,at);
      onEvents?.(p,events);
      last={at:new Date(at).toISOString(),seq:p.seq,mode:p.mode,autoStrategy:p.autoStrategy??null,water:p.water,pump:p.pump,rain:p.rain??null};
      enqueue(events,p);
      return events;
    },
    enqueue,isCurrent,
    status(){return {...stats,pending,last};},
    demoStatus(){return {...demoStats};},
    testStatus(){return {...testStats};},
    settled(){return chain;}
  };
}
module.exports={createEventService,createTransitions};
