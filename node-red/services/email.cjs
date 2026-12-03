const {createEventService}=require('./notification-events.cjs');
const {emailTemplate,TITLE}=require('./email-template.cjs');
const {createDemoNotifications}=require('./demo-notifications.cjs');
function emailConfig(env=process.env,{requireRecipient=true}={}){
 const address=v=>typeof v==='string'&&/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(v);
 const user=env.SMTP_USER||'',from=env.EMAIL_FROM||user,to=env.EMAIL_TO||'',password=(env.SMTP_APP_PASSWORD||'').replace(/\s/g,'');
 const host=env.SMTP_HOST||'smtp.gmail.com',port=Number(env.SMTP_PORT||587),enabled=env.EMAIL_ENABLED==='true';
 const ready=host==='smtp.gmail.com'&&[587,465].includes(port)&&env.STARTTLS!=='false'&&address(user)&&from===user&&(!requireRecipient||address(to))&&/^[A-Za-z0-9]{16}$/.test(password);
 return {enabled,configured:enabled&&ready,ready,from,to,options:{host,port,secure:port===465,requireTLS:port===587,
  auth:{user,pass:password},tls:{rejectUnauthorized:true,minVersion:'TLSv1.2'},
  connectionTimeout:10000,greetingTimeout:10000,socketTimeout:15000,logger:false,debug:false,disableFileAccess:true,disableUrlAccess:true}};
}
function withDeadline(operation,transport,ms=20000){
 let timer;return Promise.race([Promise.resolve().then(operation),new Promise((_,reject)=>{timer=setTimeout(()=>{try{transport.close?.();}catch{}const e=new Error('SMTP timeout');e.code='ETIMEDOUT';reject(e);},ms);})]).finally(()=>clearTimeout(timer));
}
function createEmailService({env=process.env,createTransport,now=Date.now,deadlineMs=20000,settingsStore}={}){
 const config=emailConfig(env,{requireRecipient:!settingsStore}),transportConfigured=settingsStore?config.ready:config.configured;let transport;const receipts=[];
 if(transportConfigured)transport=(createTransport||require('nodemailer').createTransport)(config.options);
 const current=()=>settingsStore?settingsStore.snapshot():{enabled:config.enabled,recipients:[{email:config.to}],storageError:null};
 const deliveryState=()=>{const state=current();return state.storageError?'CONFIG_ERROR':!state.enabled?'DISABLED':!state.recipients.length?'NO_RECIPIENTS':!transportConfigured?'SMTP_NOT_CONFIGURED':'READY';};
 const service=createEventService({configured:transportConfigured,deviceId:env.DEVICE_ID||'esp32-01',now,acceptedResult:'SMTP_ACCEPTED',
 skipReason:()=>settingsStore&&['CONFIG_ERROR','DISABLED','NO_RECIPIENTS'].includes(deliveryState())?deliveryState():null,deliver:async(events,p)=>{
  const state=current();
  if(state.storageError)return {skipped:'CONFIG_ERROR'};
  if(!state.enabled)return {skipped:'DISABLED'};
  if(p.source==='DEMO'&&(!state.demoEnabled||p.revision!==state.revision))return {skipped:'DEMO_DISABLED_OR_CHANGED'};
  if(!state.recipients.length)return {skipped:'NO_RECIPIENTS'};
  const recipients=state.recipients.map(r=>r.email);
  const content=emailTemplate(events,p);
  // BCC semantics: only the SMTP envelope carries recipients. No Bcc header to strip.
  const destination=settingsStore?{to:'undisclosed-recipients:;',envelope:{from:config.from,to:recipients}}:{to:config.to};
  const result=await withDeadline(()=>transport.sendMail({from:{name:TITLE,address:config.from},...destination,...content}),transport,deadlineMs);
  if(!Array.isArray(result.accepted)||!recipients.every(address=>result.accepted.some(a=>String(a).toLowerCase()===address.toLowerCase()))||result.rejected?.length){const e=new Error('SMTP recipient rejected');e.code='EREJECTED';throw e;}
  const messageId=typeof result.messageId==='string'?require('node:crypto').createHash('sha256').update(result.messageId).digest('hex').slice(0,20):null;
  receipts.push({source:p.source,acceptedAt:new Date(now()).toISOString(),receivedAt:p.receivedAt,messageId,recipientCount:recipients.length,events:[...events],water:p.water,rain:p.rain??null,pump:p.pump,mode:p.mode,autoStrategy:p.autoStrategy??null});
  if(receipts.length>20)receipts.shift();
  return {messageId};
 }});
 const demo=createDemoNotifications({now,current,deliveryState,enqueue:service.enqueue});
 return {observe:service.observe,observeDemo:demo,settled:service.settled,status(){const state=current();return {...service.status(),demo:service.demoStatus(),transportConfigured,deliveryState:deliveryState(),enabled:state.enabled,demoEnabled:state.demoEnabled??false,recipientCount:state.recipients.length,storageError:state.storageError,receipts:[...receipts]};}};
}
module.exports={createEmailService,emailConfig,withDeadline};
