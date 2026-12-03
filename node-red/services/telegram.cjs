const {createEventService}=require('./notification-events.cjs');
function createTelegramService({enabled=false,token='',chatId='',deviceId='esp32-01',fetchImpl=globalThis.fetch,now=Date.now}={}) {
 const configured=enabled&&/^\d+:[A-Za-z0-9_-]+$/.test(token)&&/^(?:-?\d+|@[A-Za-z0-9_]+)$/.test(chatId);
 return createEventService({configured,deviceId,now,deliver:async(events,p)=>{
  const text=['[LIVE] '+deviceId,...events,'Nước: '+p.water+'% | Bơm: '+(p.pump?'ON':'OFF')+' | '+p.mode+' '+(p.autoStrategy??''),p.receivedAt].join('\n');
  const r=await fetchImpl('https://api.telegram.org/bot'+token+'/sendMessage',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id:chatId,text}),signal:AbortSignal.timeout(8000)});
  const result=await r.json();if(!r.ok||result.ok!==true||!Number.isInteger(result.result?.message_id))throw Error('delivery failed');
  return {messageId:result.result.message_id};
 }});
}
module.exports={createTelegramService};
