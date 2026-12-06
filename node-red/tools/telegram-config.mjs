// Run on the project machine. Credentials are read only from the ignored .env.
import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
import readline from 'node:readline/promises';
const file=new URL('../.env',import.meta.url);
const tokenPattern=/^\d+:[A-Za-z0-9_-]+$/;
const chatPattern=/^-?[1-9]\d{0,15}$/;
const usernamePattern=/^[A-Za-z][A-Za-z0-9_]{1,28}bot$/i;
const read=()=>fs.existsSync(file)?fs.readFileSync(file,'utf8'):'';
function parse(contents){
 const values={};
 for(const line of contents.split(/\r?\n/)){
  const m=line.match(/^\s*(TELEGRAM_\w+)\s*=\s*(.*?)\s*$/);
  if(m&&!(m[1] in values))values[m[1]]=m[2].replace(/^(['"])(.*)\1$/,'$2');
 }
 return values;
}
async function call(token,method,body={}){
 if(!tokenPattern.test(token||'')||process.env.NODE_TLS_REJECT_UNAUTHORIZED==='0')throw Error();
 const response=await fetch('https://api.telegram.org/bot'+token+'/'+method,{
  method:'POST',redirect:'error',headers:{'Content-Type':'application/json'},
  body:JSON.stringify(body),signal:AbortSignal.timeout(10000),
 });
 const data=await response.json();
 if(response.status===409)throw Error('CONFLICT');
 if(!response.ok||data.ok!==true)throw Error();
 return data.result;
}
function saveChat(initial,id){
 const latest=read();
 if(latest!==initial)throw Error('ENV_CHANGED');
 const newline=latest.includes('\r\n')?'\r\n':'\n';
 let updated=latest;
 const line=/^[ \t]*TELEGRAM_CHAT_ID[ \t]*=[^\r\n]*/m;
 if(line.test(latest))updated=latest.replace(line,'TELEGRAM_CHAT_ID='+id);
 else updated=latest+(latest&&!latest.endsWith('\n')?newline:'')+'TELEGRAM_CHAT_ID='+id+newline;
 // Store the temporary copy inside the ignored runtime directory.
 const runtimeTemp=new URL('../.runtime/.env.'+randomUUID()+'.tmp',import.meta.url);
 fs.mkdirSync(new URL('../.runtime/',import.meta.url),{recursive:true});
 try{
  fs.writeFileSync(runtimeTemp,updated,{flag:'wx',mode:0o600});
  fs.renameSync(runtimeTemp,file);
 }finally{fs.rmSync(runtimeTemp,{force:true});}
}
try{
 const contents=read(),values=parse(contents);
 const token=values.TELEGRAM_BOT_TOKEN;
 if(process.argv.includes('--status')){
  console.log(JSON.stringify({envEnabled:values.TELEGRAM_ENABLED==='true',
   tokenConfigured:tokenPattern.test(token||''),chatIdConfigured:chatPattern.test(values.TELEGRAM_CHAT_ID||'')}));
 }else if(process.argv.includes('--verify')){
  const me=await call(token,'getMe');
  if(me?.is_bot!==true)throw Error();
  console.log(usernamePattern.test(me.username||'')?'getMe OK · @'+me.username:'getMe OK');
 }else if(process.argv.includes('--discover')){
  const webhook=await call(token,'getWebhookInfo');
  if(webhook.url){console.error('Bot đang dùng webhook. Script giữ nguyên cấu hình webhook.');process.exitCode=1;}
  else{
   const updates=await call(token,'getUpdates',{timeout:0,allowed_updates:['message']});
   const chats=[...new Map(updates.flatMap(update=>{
    const chat=update.message?.chat;
    return chat&&['private','group','supergroup'].includes(chat.type)&&chatPattern.test(String(chat.id))?[[chat.id,chat]]:[];
   })).values()];
   if(!chats.length){console.error('Chưa thấy chat. Nhấn Start hoặc gửi /start trong nhóm rồi chạy lại.');process.exitCode=1;}
   else{
    const ui=readline.createInterface({input:process.stdin,output:process.stdout});
    let choice;
    try{
     chats.forEach((chat,i)=>console.log((i+1)+'. '+chat.type+' · '+String(chat.title||chat.first_name||'Telegram').replace(/[\x00-\x1f\x7f]/g,'').slice(0,80)));
     choice=Number(await ui.question('Chọn duy nhất chat được phép nhận cảnh báo (0 để hủy): '));
    }finally{ui.close();}
    if(Number.isInteger(choice)&&choice>=1&&choice<=chats.length){
     saveChat(contents,String(chats[choice-1].id));
     console.log('Đã lưu Chat ID trong .env. Khởi động lại Node-RED. Chưa gửi tin nhắn.');
    }else console.log('Đã hủy.');
   }
  }
 }else console.log('node tools/telegram-config.mjs --status | --verify | --discover');
}catch(error){
 console.error(error.message==='CONFLICT'?'Telegram báo xung đột polling. Không thay đổi webhook hoặc offset.':
  error.message==='ENV_CHANGED'?'Tệp .env đã thay đổi. Đọc lại trước khi chọn chat.':
  'Không kiểm tra được Bot. Kiểm tra token local và mạng. Phản hồi chi tiết đã được ẩn.');
 process.exitCode=1;
}
