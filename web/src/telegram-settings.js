const statusLabel={
 NOT_CONFIGURED:'Chưa cấu hình', CONFIG_ERROR:'Lỗi cấu hình local', DISABLED:'Đã tắt',
 READY:'Sẵn sàng', QUEUED:'Đang chờ gửi', SENDING:'Đang gửi', API_ACCEPTED:'Gửi thành công',
 DELIVERY_FAILED:'Gửi thất bại', DELIVERY_UNKNOWN:'Chưa rõ đã gửi', QUEUE_FULL:'Hàng đợi đã đầy',
};
const methodHeaders={ "X-Iot-Admin":"1" };
export function mountTelegramSettings({refreshIcons,onSettings}={}){
 const panel=document.createElement('section');
 panel.className='card telegram-settings';
 panel.innerHTML='<div class="section-title"><h3><i data-lucide="send"></i>Thông báo Telegram</h3></div>'+
  '<p data-status role="status">Đang tải cấu hình…</p><p data-delivery></p>'+
  '<label class="telegram-switch">Bật cảnh báo Telegram<input type="checkbox" role="switch" data-enabled disabled></label>'+
  '<label class="telegram-switch">Gửi Telegram khi chạy DEMO<input type="checkbox" role="switch" data-demo disabled></label>'+
  '<div class="telegram-actions"><button type="button" data-test disabled>Gửi thông báo thử</button>'+
  '<a data-bot hidden target="_blank" rel="noopener noreferrer">Mở Telegram Bot</a></div>'+
  '<p data-message aria-live="polite"></p><details><summary>Hướng dẫn cấu hình Bot</summary>'+
  '<p>Tạo Bot bằng BotFather, mở cuộc trò chuyện và nhấn Start. Thiết lập token và Chat ID trong tệp .env cục bộ của Node-RED, rồi khởi động lại runtime.</p>'+
  '<p>Xem <code>docs/final-09/TELEGRAM_SETUP_GUIDE.md</code> trong project.</p></details>';
 const $=selector=>panel.querySelector(selector);
 const enabled=$('[data-enabled]'),demo=$('[data-demo]'),sendTest=$('[data-test]'),message=$('[data-message]');
 const bot=$('[data-bot]');
 let snapshot,busy=false,requestId=0,lastApplied=0,demoConfigKey,testRequested=false;
 function render(){
  const data=snapshot;
  enabled.disabled=demo.disabled=!data||busy;
  sendTest.disabled=!data||busy||data.service.state!=='READY'||testRequested;
  enabled.checked=data?.enabled??false;
  demo.checked=data?.demoEnabled??false;
  if(!data){
   $('[data-status]').textContent='Không kết nối được dịch vụ cấu hình Telegram';
   $('[data-delivery]').textContent='';
   bot.hidden=true;
   return;
  }
  const {service}=data;
  $('[data-status]').textContent=service.state==='DISABLED'&&service.transportConfigured
   ?'Đã cấu hình · Đã tắt':statusLabel[service.state]??'Không khả dụng';
  $('[data-delivery]').textContent=service.transportConfigured?[
   ['LIVE',service.live],['DEMO',service.demo],['Tin thử',service.test],
  ].map(([name,channel])=>name+' · '+(statusLabel[channel.lastResult]??channel.lastResult)).join(' | '):'';
  if(testRequested&&['API_ACCEPTED','DELIVERY_FAILED','DELIVERY_UNKNOWN','DISABLED','NOT_CONFIGURED','CONFIG_ERROR'].includes(service.test.lastResult)){
   message.textContent=statusLabel[service.test.lastResult]??'Dịch vụ không khả dụng.';
   testRequested=false;
   sendTest.disabled=busy||service.state!=='READY';
  }
  if(/^[A-Za-z][A-Za-z0-9_]{1,28}bot$/i.test(data.botUsername??'')){
   bot.href='https://t.me/'+data.botUsername;
   bot.hidden=false;
  }else{
   bot.removeAttribute('href');
   bot.hidden=true;
  }
 }
 function update(data,id){
  if(id<lastApplied)return;
  lastApplied=id;
  snapshot=data;
  const key=data?JSON.stringify([data.revision,data.csrfToken,data.enabled,data.demoEnabled,data.service.state]):null;
  if(key!==demoConfigKey){demoConfigKey=key;onSettings?.(data);}
  render();
 }
 async function req(path,method='GET',body){
  const headers=method==='GET'?methodHeaders:{...methodHeaders,'Content-Type':'application/json','X-CSRF-Token':snapshot.csrfToken};
  const response=await fetch('/api/notifications/'+path,{
   method,headers,body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(5000),
  });
  if(!response.ok)throw Error(String(response.status));
  return response.json();
 }
 async function refresh(){
  const id=++requestId;
  try{update(await req('settings'),id);}
  catch{update(null,id);}
 }
 async function save(){
  if(busy||!snapshot)return;
  const changes={revision:snapshot.revision,enabled:enabled.checked,demoEnabled:demo.checked};
  busy=true;render();
  const id=++requestId;
  try{update(await req('settings','PUT',changes),id);message.textContent='Đã lưu cấu hình Telegram.';}
  catch{message.textContent='Không lưu được. Đã tải lại trạng thái từ máy chủ.';await refresh();}
  finally{busy=false;render();}
 }
 enabled.addEventListener('change',save);
 demo.addEventListener('change',save);
 sendTest.addEventListener('click',async()=>{
  if(busy||!snapshot||testRequested)return;
  busy=true;render();
  try{
   await req('test','POST',{});
   testRequested=true;
   message.textContent='Đã đưa tin thử vào hàng đợi.';
   await refresh();
  }catch(error){
   message.textContent=error.message==='429'?'Vui lòng chờ ít nhất 60 giây giữa hai tin thử.':'Không thể đưa tin thử vào hàng đợi.';
  }finally{busy=false;render();}
 });
 refreshIcons?.();
 void refresh();
 setInterval(()=>{if(!busy&&!document.hidden)void refresh();},2500);
 return panel;
}
