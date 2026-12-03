function createTransitions(debounceMs=600) {
  let flood=false;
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
      const events=[];
      if(p.water>=70&&!flood){flood=true;events.push('CẢNH BÁO NGẬP');}
      else if(flood&&p.water<=40){flood=false;events.push('Mực nước đã về vùng an toàn');}
      if(changed('pump',p.pump,at))events.push(p.pump?'Bơm BẬT':'Bơm TẮT');
      if(changed('dry',p.water===0,at)&&p.water===0)events.push('Tầng hầm đã hết nước');
      return baseline?[]:events;
    },
  };
}

// LIVE/Telegram retain their own transition state. Email can also enqueue DEMO events.
function createEventService({configured=false,deviceId='esp32-01',deliver,now=Date.now,acceptedResult='API_ACCEPTED',skipReason=()=>null}={}) {
  let last=null,session=null,lastSeq=-1,chain=Promise.resolve(),pending=0;
  const transitions=createTransitions();
  const counters=()=>({configured,sent:0,failed:0,blocked:0,dropped:0,lastResult:configured?'READY':'NOT_CONFIGURED',lastMessageId:null,lastError:null});
  const stats=counters(),demoStats=counters();
  const send=async(events,p,stats)=>{
    try{const result=await deliver(events,p);if(result?.skipped){stats.suppressed=(stats.suppressed??0)+1;stats.lastResult=result.skipped;return;}stats.sent++;stats.lastResult=acceptedResult;stats.lastMessageId=result?.messageId??null;stats.lastError=null;}
    catch(e){stats.failed++;stats.lastResult='DELIVERY_FAILED';stats.lastError=['EAUTH','ETIMEDOUT','ETLS','ECONNECTION','ESOCKET','EDNS','EENVELOPE','EREJECTED'].includes(e?.code)?e.code:'DELIVERY_FAILED';}
  };
  const enqueue=(events,p)=>{
    if(!events.length)return;
    const statsForSource=p.source==='DEMO'?demoStats:stats;
    const skipped=skipReason(p);
    if(skipped){statsForSource.suppressed=(statsForSource.suppressed??0)+1;statsForSource.lastResult=skipped;}
    else if(!configured){statsForSource.blocked++;statsForSource.lastResult='NOT_CONFIGURED';}
    else if(pending>=32){statsForSource.dropped++;statsForSource.lastResult='QUEUE_FULL';}
    else{
      pending++;
      const captured={...p};
      chain=chain.then(()=>send(events,captured,statsForSource)).finally(()=>{pending--;});
    }
  };
  return {
    observe(p){
      const at=now(),received=Date.parse(p?.receivedAt);
      if(!p||p.source!=='LIVE'||p.deviceId!==deviceId||!p.session||!Number.isFinite(received)||at-received<0||at-received>=10000||!Number.isInteger(p.seq)||!Number.isFinite(p.water)||p.water<0||p.water>100||typeof p.pump!=='boolean'||!['AUTO','MANUAL'].includes(p.mode))return [];
      if(session!==p.session){session=p.session;lastSeq=-1;transitions.clearCandidates();}
      if(p.seq<=lastSeq)return [];lastSeq=p.seq;
      const events=transitions.observe(p,at);
      last={at:new Date(at).toISOString(),seq:p.seq,mode:p.mode,autoStrategy:p.autoStrategy??null,water:p.water,pump:p.pump,rain:p.rain??null};
      enqueue(events,p);
      return events;
    },
    enqueue,
    status(){return {...stats,pending,last};},
    demoStatus(){return {...demoStats};},
    settled(){return chain;}
  };
}
module.exports={createEventService,createTransitions};
