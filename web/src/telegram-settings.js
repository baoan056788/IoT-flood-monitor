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
  '<p data-message aria-live="polite"></p>';
 const $=selector=>panel.querySelector(selector);
 const enabled=$('[data-enabled]'),demo=$('[data-demo]'),message=$('[data-message]');
 let snapshot,busy=false,requestId=0,lastApplied=0,demoConfigKey;
 function render(){
  const data=snapshot;
  enabled.disabled=demo.disabled=!data||busy;
  enabled.checked=data?.enabled??false;
  demo.checked=data?.demoEnabled??false;
  if(!data){
   $('[data-status]').textContent='Không kết nối được dịch vụ cấu hình Telegram';
   $('[data-delivery]').textContent='';
   return;
  }
  const {service}=data;
  $('[data-status]').textContent=service.state==='DISABLED'&&service.transportConfigured
   ?'Đã cấu hình · Đã tắt':statusLabel[service.state]??'Không khả dụng';
  $('[data-delivery]').textContent=service.transportConfigured?[
   ['LIVE',service.live],['DEMO',service.demo],['Tin thử',service.test],
  ].map(([name,channel])=>name+' · '+(statusLabel[channel.lastResult]??channel.lastResult)).join(' | '):'';
 }
 function update(data,id){
  if(id<lastApplied)return;
  lastApplied=id;
  snapshot=data;
  const key=data?JSON.stringify([data.revision,data.csrfToken,data.enabled,data.demoEnabled,data.service.state]):null;
  if(key!==demoConfigKey){demoConfigKey=key;onSettings?.(data);}
  render();
 }
 async function requestSettings(method='GET',body){
  const headers=method==='GET'?methodHeaders:{...methodHeaders,'Content-Type':'application/json','X-CSRF-Token':snapshot.csrfToken};
  const response=await fetch('/api/notifications/settings',{
   method,headers,body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(5000),
  });
  if(!response.ok)throw Error(String(response.status));
  return response.json();
 }
 async function refresh(){
  const id=++requestId;
  try{update(await requestSettings(),id);}
  catch{update(null,id);}
 }
 async function save(){
  if(busy||!snapshot)return;
  const changes={revision:snapshot.revision,enabled:enabled.checked,demoEnabled:demo.checked};
  busy=true;render();
  const id=++requestId;
  try{update(await requestSettings('PUT',changes),id);message.textContent='Đã lưu cấu hình Telegram.';}
  catch{message.textContent='Không lưu được. Đã tải lại trạng thái từ máy chủ.';await refresh();}
  finally{busy=false;render();}
 }
 enabled.addEventListener('change',save);
 demo.addEventListener('change',save);
 refreshIcons?.();
 void refresh();
 setInterval(()=>{if(!busy&&!document.hidden)void refresh();},2500);
 return panel;
}
