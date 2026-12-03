const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
class SettingsError extends Error{constructor(code,message,status=400){super(message);this.code=code;this.status=status;}}
function normalizeEmail(value){
 if(typeof value!=='string'||/[\r\n\0]/.test(value)||value.length>254)throw new SettingsError('INVALID_EMAIL','Địa chỉ email không hợp lệ.');
 const email=value.trim().toLowerCase();
 if(!/^[a-z0-9.!#$%&'*+\/=?^_`{|}~-]{1,64}@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(email))throw new SettingsError('INVALID_EMAIL','Địa chỉ email không hợp lệ.');
 const [local,domain]=email.split('@');
 if(local.startsWith('.')||local.endsWith('.')||local.includes('..')||domain.split('.').some(label=>label.length>63))throw new SettingsError('INVALID_EMAIL','Địa chỉ email không hợp lệ.');
 return email;
}
function validateSettings(input){
 if(!input||typeof input.enabled!=='boolean'||!Array.isArray(input.recipients))throw new SettingsError('INVALID_SETTINGS','Cần trạng thái bật/tắt và danh sách người nhận.');
 if(input.demoEnabled!==undefined&&typeof input.demoEnabled!=='boolean')throw new SettingsError('INVALID_SETTINGS','Trạng thái gửi Email DEMO không hợp lệ.');
 if(input.recipients.length>10)throw new SettingsError('RECIPIENT_LIMIT','Tối đa 10 người nhận.');
 const emails=new Set(),ids=new Set();
 const recipients=input.recipients.map(row=>{
  if(!row||typeof row!=='object')throw new SettingsError('INVALID_RECIPIENT','Người nhận không hợp lệ.');
  const email=normalizeEmail(row.email),id=row.id||crypto.randomUUID();
  if(typeof id!=='string'||!/^[-a-zA-Z0-9_]{1,80}$/.test(id)||ids.has(id))throw new SettingsError('INVALID_ID','Mã người nhận không hợp lệ hoặc bị trùng.');
  if(emails.has(email))throw new SettingsError('DUPLICATE_EMAIL','Địa chỉ email đã có trong danh sách.');
  emails.add(email);ids.add(id);return {id,email};
 });
 return {enabled:input.enabled,demoEnabled:input.demoEnabled??false,recipients};
}
function createSettingsStore({file,initialEmail='',initialEnabled=false}={}){
 const empty={version:1,revision:0,enabled:false,demoEnabled:false,recipients:[]};
 const marker=file+'.initialized';let current=empty,storageError=null;
 const copy=()=>JSON.parse(JSON.stringify({...current,storageError}));
 function atomic(value){const temp=file+'.tmp-'+crypto.randomUUID();try{fs.writeFileSync(temp,JSON.stringify(value,null,2)+'\n',{flag:'wx',mode:0o600});fs.renameSync(temp,file);}finally{if(fs.existsSync(temp))fs.unlinkSync(temp);}}
 try{
  fs.mkdirSync(path.dirname(file),{recursive:true});
  if(fs.existsSync(file)){
   const parsed=JSON.parse(fs.readFileSync(file,'utf8'));
   if(parsed.version!==1||!Number.isSafeInteger(parsed.revision)||parsed.revision<1)throw Error('Bad version');
   current={version:1,revision:parsed.revision,...validateSettings(parsed)};
   if(!fs.existsSync(marker))fs.writeFileSync(marker,'Initialized; EMAIL_TO is not a restart fallback.\n',{flag:'wx',mode:0o600});
  }else if(fs.existsSync(marker))storageError='MISSING_SETTINGS';
  else{
   // Marker first: interruption cannot silently re-seed a deleted recipient on restart.
   fs.writeFileSync(marker,'Initialized; EMAIL_TO is not a restart fallback.\n',{flag:'wx',mode:0o600});
   const recipients=initialEmail?[{id:crypto.randomUUID(),email:normalizeEmail(initialEmail)}]:[];
   const value={version:1,revision:1,...validateSettings({enabled:initialEnabled,recipients})};atomic(value);current=value;
  }
 }catch{storageError='INVALID_SETTINGS';current=empty;}
 return {snapshot:copy,save(input){
  if(!Number.isSafeInteger(input?.revision)||input.revision!==current.revision)throw new SettingsError('REVISION_CONFLICT','Cấu hình đã thay đổi. Tải lại trước khi lưu.',409);
  const value={version:1,revision:current.revision+1,...validateSettings({demoEnabled:current.demoEnabled,...input})};
  try{atomic(value);}catch{throw new SettingsError('WRITE_FAILED','Không lưu được cấu hình. Danh sách trước đó được giữ nguyên.',500);}
  current=value;storageError=null;return copy();
 }};
}
module.exports={createSettingsStore,validateSettings,normalizeEmail,SettingsError};
