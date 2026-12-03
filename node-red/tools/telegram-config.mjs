// Run locally. Never pass tokens in argv or print credentials/API URLs.
import fs from 'node:fs';
import readline from 'node:readline/promises';
const file=new URL('../.env',import.meta.url);
const contents=fs.existsSync(file)?fs.readFileSync(file,'utf8'):'';
const values=Object.fromEntries(contents.split(/\r?\n/).flatMap(line=>{const m=line.match(/^\s*(TELEGRAM_\w+)\s*=\s*(.*?)\s*$/);return m?[[m[1],m[2].replace(/^(['"])(.*)\1$/,'$2')]]:[];}));
if(process.argv.includes('--status')){
 console.log(JSON.stringify({enabled:values.TELEGRAM_ENABLED==='true',tokenConfigured:!!values.TELEGRAM_BOT_TOKEN,chatIdConfigured:!!values.TELEGRAM_CHAT_ID}));
}else if(process.argv.includes('--discover')){
 try{
  const token=values.TELEGRAM_BOT_TOKEN;if(!/^\d+:[A-Za-z0-9_-]+$/.test(token||''))throw Error();
  const r=await fetch(`https://api.telegram.org/bot${token}/getUpdates`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({timeout:0,allowed_updates:['message']}),signal:AbortSignal.timeout(10000)});
  const data=await r.json();if(!r.ok||data.ok!==true)throw Error();
  const chats=[...new Map(data.result.filter(u=>u.message?.chat).map(u=>[u.message.chat.id,u.message.chat])).values()];
  if(!chats.length){console.log('No chat found. Open your bot in Telegram, press Start, send a message, then retry. A configured webhook may prevent getUpdates; do not remove it blindly.');process.exitCode=1;}
  else{
   const ui=readline.createInterface({input:process.stdin,output:process.stdout});
   chats.forEach((c,i)=>console.log(`${i+1}: ${c.type} ${c.title||c.first_name||'Telegram chat'}`));
   const choice=Number(await ui.question('Select destination number (0 cancels): '));ui.close();
   if(!Number.isInteger(choice)||choice<1||choice>chats.length){console.log('Cancelled.');}
   else{
    let updated=contents;
    for(const [name,value] of [['TELEGRAM_CHAT_ID',String(chats[choice-1].id)],['TELEGRAM_ENABLED','true']]){
     const pattern=new RegExp(`^${name}=.*$`,'m');updated=pattern.test(updated)?updated.replace(pattern,`${name}=${value}`):updated+`\n${name}=${value}\n`;
    }
    fs.writeFileSync(file,updated);console.log('Selected chat saved to ignored node-red/.env. Restart QA Node-RED. No test message was sent.');
   }
  }
 }catch{console.error('Telegram lookup failed. Check local token/network/webhook. Credential and API response suppressed.');process.exitCode=1;}
}else console.log('Usage: node tools/telegram-config.mjs --status | --discover');
