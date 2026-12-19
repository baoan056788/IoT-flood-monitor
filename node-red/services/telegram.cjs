const {createEventService}=require('./notification-events.cjs');
const {createDemoNotifications}=require('./demo-notifications.cjs');
const {setTimeout: sleep}=require('node:timers/promises');

const labels={
 SUMP_FULL:'Hố thu đầy', CONTACT_WET:'Đầu báo sàn phát hiện nước',
 HIGH_BACKUP:'Phao cao tác động khi mất phép đo', DANGER:'Cảnh báo nguy hiểm · kiểm tra ngập cao', SENSOR_FAULT:'Lỗi cảm biến mức',
 RESIDUAL:'E04 · Dừng tại mức nước dư', FLOOR_CLEAR:'E05 · Nước đã rút khỏi sàn',
 RISING:'Mực nước tăng khi relay bật · Kiểm tra bơm và dòng vào',
 OVERLOAD:'Lưu lượng vào mô phỏng vượt khả năng bơm',
 'CẢNH BÁO NGẬP':'🚨 E01 · CẢNH BÁO NGẬP TẦNG HẦM',
 'Bơm BẬT':'🟢 E02 · MÁY BƠM ĐÃ BẬT',
 'Bơm TẮT':'⚪ E03 · MÁY BƠM ĐÃ TẮT',
 'Tầng hầm đã hết nước':'💧 E04 · ĐÃ BƠM HẾT NƯỚC',
 'Mực nước đã về vùng an toàn':'✅ E05 · HỆ THỐNG TRỞ VỀ AN TOÀN',
};
const timeFormat=new Intl.DateTimeFormat('vi-VN',{
 timeZone:'Asia/Ho_Chi_Minh',day:'2-digit',month:'2-digit',year:'numeric',
 hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23',
});
function localTime(date){
 const fields=Object.fromEntries(timeFormat.formatToParts(new Date(date)).map(({type,value})=>[type,value]));
 return fields.day+'/'+fields.month+'/'+fields.year+' '+fields.hour+':'+fields.minute+':'+fields.second+' (UTC+7)';
}
function formatMessage(events,p){
 if(p.source==='TEST')return '[THỬ] Kiểm tra thông báo Telegram của hệ thống IoT tầng hầm.\nThời gian: '+localTime(p.receivedAt);
 const demo=p.source==='DEMO';
 const mode=p.mode==='MANUAL'?'Thủ công':p.autoStrategy==='DRAIN'?'Auto Drain':p.autoStrategy==='HYSTERESIS'?'Hysteresis':'Tự động';
 return [
  demo?'[DEMO] Mô phỏng tầng hầm':'[LIVE] Giám sát tầng hầm',
  ...events.map(event=>labels[event]),
  'Thiết bị: '+(demo?'Mô phỏng Web':p.deviceId),
  p.schemaVersion===2 ? (p.sensorValid ? 'Từ đáy '+p.waterHeightCm.toFixed(1)+' cm · Ngập sàn '+p.basementFloodDepthCm.toFixed(1)+' cm' : 'Không có phép đo hợp lệ') :
  'Mực nước: '+p.water.toLocaleString('vi-VN',{maximumFractionDigits:2})+'%',
  p.floorWet?'Tiếp điểm sàn ướt':'',
  p.dangerLatched?'Đang giữ cảnh báo nguy hiểm':'',
  'Trạng thái mưa: '+(p.rain===true?'Có mưa':p.rain===false?'Không mưa':'Không có dữ liệu'),
  (p.schemaVersion===2?'Relay bơm: ':'Máy bơm: ')+(p.pump?'Đang bật':'Đang tắt'),
  'Chế độ: '+mode,
  'Thời gian: '+localTime(p.receivedAt),
  demo?'Thông báo từ mô phỏng.':events.includes('CẢNH BÁO NGẬP')?'Vui lòng kiểm tra tình trạng tầng hầm.':'',
 ].filter(Boolean).join('\n');
}
// Token xác thực Bot API, Chat ID chọn nơi nhận thông báo.
function createTelegramService({
 enabled=false,demoEnabled=false,store,token='',chatId='',username='',deviceId='esp32-01',
 fetchImpl=globalThis.fetch,now=Date.now,wait=sleep,timeoutMs=8000,
 onEvents,onAccepted,
}={}){
 const configured=/^\d+:[A-Za-z0-9_-]+$/.test(token)&&/^-?[1-9]\d{0,15}$/.test(chatId);
 const botUsername=/^[A-Za-z][A-Za-z0-9_]{1,28}bot$/i.test(username)?username:null;
 const current=()=>store?store.snapshot():{enabled,demoEnabled,revision:0};
 const deliveryState=()=>!configured?'NOT_CONFIGURED':process.env.NODE_TLS_REJECT_UNAUTHORIZED==='0'?'CONFIG_ERROR':current().storageError?'CONFIG_ERROR':!current().enabled?'DISABLED':'READY';
 let nextTestAt=0,rateUntil=0;
 const blocked=p=>{
  const state=current(), delivery=deliveryState();
  if(delivery!=='READY')return delivery;
  if(p.revision!==state.revision)return 'SETTINGS_CHANGED';
  if(p.source==='DEMO'&&!state.demoEnabled)return 'DEMO_DISABLED_OR_CHANGED';
  if(p.source==='LIVE'&&(!service.isCurrent(p)||(p.authorized&&!p.authorized())))return 'STALE_OR_SESSION_CHANGED';
  return null;
 };
 const service=createEventService({configured,deviceId,now,onEvents,skipReason:p=>deliveryState()!=='READY'?deliveryState():null,
  deliver:async(events,p)=>{
   const text=formatMessage(events,p);
   // Kiểm tra lại quyền khi lấy mẫu từ hàng đợi để gửi HTTPS.
   for(let attempt=0;attempt<3;attempt++){
    const reason=blocked(p);
    if(reason)return {skipped:reason};
    if(now()<rateUntil)return {failed:'RATE_LIMITED'};
    let response,body;
    try{
     response=await fetchImpl('https://api.telegram.org/bot'+token+'/sendMessage',{
      method:'POST',redirect:'error',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({chat_id:chatId,text}),signal:AbortSignal.timeout(timeoutMs),
     });
     try{body=await response.json();}catch{}
    }catch{
     // Trạng thái gửi chưa rõ, tránh thử lại gây trùng.
     return {unknown:'NETWORK_OR_TIMEOUT'};
    }
    if(response.ok&&body?.ok===true&&Number.isInteger(body.result?.message_id)){
     onAccepted?.(p,body.result.message_id);
     return {messageId:body.result.message_id};
    }
    const status=response.ok?body?.error_code:response.status;
    if(status===429){
     const after=body?.parameters?.retry_after;
     const delay=Number.isSafeInteger(after)&&after>=0?after*1000:1000*(attempt+1);
     rateUntil=now()+delay;
     if(attempt===2||delay>8000)return {failed:'RATE_LIMITED'};
     await wait(delay);
     continue;
    }
    if([400,401,403].includes(status))return {failed:'HTTP_'+status};
    if(status>=500&&status<=599){
     // Chỉ thử lại khi Telegram xác nhận từ chối.
     if(body?.ok!==false)return {unknown:'SERVER_RESPONSE_UNKNOWN'};
     if(attempt<2){await wait(250*2**attempt);continue;}
     return {failed:'TELEGRAM_SERVER_ERROR'};
    }
    if(body?.ok===false)return {failed:'TELEGRAM_REJECTED'};
    if(response.status>=400&&response.status<500)return {failed:'HTTP_CLIENT_ERROR'};
    return {unknown:'UNCONFIRMED_RESPONSE'};
   }
  },
 });
 const demo=createDemoNotifications({now,current,deliveryState,enqueue:service.enqueue});
 return {observe(p,authorized){
   if(!p||(authorized&&!authorized()))return [];
   return service.observe({...p,revision:current().revision,authorized});
  },observeDemo:demo,settled:service.settled,
  test(){
   const state=deliveryState();
   if(state!=='READY')return {result:state};
   if(now()<Math.max(nextTestAt,rateUntil))return {result:'RATE_LIMITED'};
   const result=service.enqueue(['TEST'],{source:'TEST',revision:current().revision,receivedAt:new Date(now()).toISOString()});
   if(result==='QUEUED')nextTestAt=now()+60_000;
   return {result};
  },
  status(){return {...service.status(),demo:service.demoStatus(),test:service.testStatus(),deliveryState:deliveryState(),transportConfigured:configured,botUsername};},
 };
}
module.exports={createTelegramService,formatMessage};
