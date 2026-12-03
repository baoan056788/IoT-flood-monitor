const crypto=require('node:crypto');
const {SettingsError}=require('./notification-settings.cjs');
function createSettingsApi({store,email,port=1881,origins=['http://127.0.0.1:5173','http://127.0.0.1:4173','http://localhost:5173','http://localhost:4173','http://127.0.0.1:1881']}={}){
 const csrfToken=crypto.randomBytes(32).toString('hex');
 const respond=(res,status,body)=>{res.statusCode=status;res.removeHeader('Access-Control-Allow-Origin');res.removeHeader('Access-Control-Allow-Credentials');res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');res.end(JSON.stringify(body));};
 const snapshot=()=>{const s=store.snapshot(),status=email.status();return {...s,csrfToken,events:['E01 — Ngập ≥70%','E02 — Bơm bật','E03 — Bơm tắt','E04 — Hết nước','E05 — Về vùng an toàn'],service:{state:status.deliveryState??status.lastResult,transportConfigured:status.transportConfigured??status.configured,sent:status.sent,failed:status.failed},recipientCount:s.recipients.length};};
 return async(req,res,next)=>{
  const path=String(req.url).split('?')[0];
  const demo=path==='/api/notifications/demo';
  if(!demo&&path!=='/api/notifications/settings')return next();
  let origin=req.headers.origin;try{if(!origin&&req.headers.referer)origin=new URL(req.headers.referer).origin;}catch{}
  const remote=req.socket?.remoteAddress,host=req.headers.host;
  if(!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(remote)||![`127.0.0.1:${port}`,`localhost:${port}`,`[::1]:${port}`].includes(host)||!origins.includes(origin)||req.headers['x-iot-admin']!=='1')return respond(res,403,{error:'FORBIDDEN',message:'Chỉ giao diện quản trị local hợp lệ được truy cập.'});
  if(!demo&&req.method==='GET')return respond(res,200,snapshot());
  if(req.method!==(demo?'POST':'PUT'))return respond(res,405,{error:'METHOD_NOT_ALLOWED'});
  const supplied=req.headers['x-csrf-token'];
  if(typeof supplied!=='string'||!/^[a-f0-9]{64}$/.test(supplied)||!crypto.timingSafeEqual(Buffer.from(supplied),Buffer.from(csrfToken)))return respond(res,403,{error:'CSRF',message:'Phiên quản trị đã hết hạn. Tải lại cấu hình.'});
  if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))return respond(res,415,{error:'JSON_REQUIRED',message:'Cần JSON hợp lệ.'});
  try{
   let data=req.body;
   if(!data){let text='';for await(const chunk of req){text+=chunk;if(Buffer.byteLength(text)>8192)throw new SettingsError('TOO_LARGE','Cấu hình quá lớn.',413);}data=JSON.parse(text);}
   if(Buffer.byteLength(JSON.stringify(data))>8192)throw new SettingsError('TOO_LARGE','Cấu hình quá lớn.',413);
   if(demo){
    const result=email.observeDemo(data);
    return respond(res,result.error==='REVISION_CONFLICT'?409:result.error?400:202,result);
   }
   store.save(data);return respond(res,200,snapshot());
  }catch(e){return respond(res,e instanceof SettingsError?e.status:400,{error:e instanceof SettingsError?e.code:'INVALID_JSON',message:e instanceof SettingsError?e.message:'Cấu hình JSON không hợp lệ.'});}
 };
}
module.exports={createSettingsApi};
