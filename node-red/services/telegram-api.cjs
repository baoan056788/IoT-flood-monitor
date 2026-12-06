const {randomBytes,timingSafeEqual}=require('node:crypto');
function createTelegramApi({store,telegram,port=1881,origins=[
 'http://127.0.0.1:5173','http://127.0.0.1:4173','http://localhost:5173','http://localhost:4173',
]}){
 const csrfToken=randomBytes(32).toString('hex');
 const respond=(res,status,body)=>{
  res.statusCode=status;
  res.removeHeader('Access-Control-Allow-Origin');
  res.removeHeader('Access-Control-Allow-Credentials');
  res.setHeader('Content-Type','application/json; charset=utf-8');
  res.setHeader('Cache-Control','no-store');
  res.end(JSON.stringify(body));
 };
 const snapshot=()=>{
  const {deliveryState:state,transportConfigured,botUsername,pending,...status}=telegram.status();
  const safeChannel=({lastResult,sent,failed,unknown,queued,detected})=>({lastResult,sent,failed,unknown,queued,detected});
  return {...store.snapshot(),csrfToken,botUsername,service:{state,transportConfigured,pending,
   live:safeChannel(status),demo:safeChannel(status.demo),test:safeChannel(status.test)}};
 };
 return async(req,res,next)=>{
  const route=String(req.url).split('?')[0];
  const method={'/api/notifications/settings':req.method==='GET'?'GET':'PUT',
   '/api/notifications/demo':'POST','/api/notifications/test':'POST'}[route];
  if(!method)return next();
  let origin=req.headers.origin;
  try{if(!origin&&req.headers.referer)origin=new URL(req.headers.referer).origin;}catch{}
  const local=['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket?.remoteAddress);
  const host=['127.0.0.1','localhost','[::1]'].some(name=>req.headers.host===name+':'+port);
  if(!local||!host||!origins.includes(origin)||req.headers['x-iot-admin']!=='1')return respond(res,403,{error:'FORBIDDEN'});
  if(req.method!==method)return respond(res,405,{error:'METHOD_NOT_ALLOWED'});
  if(method==='GET')return respond(res,200,snapshot());
  const supplied=req.headers['x-csrf-token'];
  if(typeof supplied!=='string'||!/^[a-f0-9]{64}$/.test(supplied)||
   !timingSafeEqual(Buffer.from(supplied),Buffer.from(csrfToken)))return respond(res,403,{error:'CSRF'});
  if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))return respond(res,415,{error:'JSON_REQUIRED'});
  try{
   let data=req.body;
   if(data===undefined){
    let text='';
    for await(const chunk of req){
     text+=chunk;
     if(Buffer.byteLength(text)>8192)return respond(res,413,{error:'TOO_LARGE'});
    }
    data=JSON.parse(text);
   }
   if(Buffer.byteLength(JSON.stringify(data))>8192)return respond(res,413,{error:'TOO_LARGE'});
   if(route.endsWith('/demo')){
    const result=telegram.observeDemo(data);
    return respond(res,result.error==='REVISION_CONFLICT'?409:result.error?400:202,result);
   }
   if(route.endsWith('/test')){
    if(!data||Array.isArray(data)||typeof data!=='object'||Object.keys(data).length)return respond(res,400,{error:'INVALID_TEST_REQUEST'});
    const result=telegram.test();
    return respond(res,result.result==='QUEUED'?202:result.result==='RATE_LIMITED'?429:409,result);
   }
   const error=store.save(data);
   if(error)return respond(res,error==='REVISION_CONFLICT'?409:error==='WRITE_FAILED'?500:400,{error});
   return respond(res,200,snapshot());
  }catch{return respond(res,400,{error:'INVALID_JSON'});}
 };
}
module.exports={createTelegramApi};
