// Config status/SMTP verification only. No message or sensor fixture is generated.
import fs from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{emailConfig,withDeadline}=require('../services/email.cjs');
const file=new URL('../.env',import.meta.url);
const values={...process.env};
if(fs.existsSync(file))for(const line of fs.readFileSync(file,'utf8').split(/\r?\n/)){
 const m=line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
 if(m&&!(m[1] in values))values[m[1]]=m[2].replace(/^(['"])(.*)\1$/,'$2');
}
const config=emailConfig(values);
const status={enabled:config.enabled,configured:config.configured,hostValid:config.options.host==='smtp.gmail.com',portValid:[587,465].includes(config.options.port),tlsRequired:config.options.secure||config.options.requireTLS,
 userConfigured:!!values.SMTP_USER,appPasswordConfigured:!!values.SMTP_APP_PASSWORD,fromConfigured:!!values.EMAIL_FROM,toConfigured:!!values.EMAIL_TO,telegramEnabled:values.TELEGRAM_ENABLED==='true'};
if(process.argv.includes('--probe-tls')){
 const options={...config.options};delete options.auth;
 if(options.host!=='smtp.gmail.com'||![587,465].includes(options.port)||(!options.secure&&!options.requireTLS))throw Error('Unsupported SMTP profile');
 const transport=require('nodemailer').createTransport(options);
 try{await withDeadline(()=>transport.verify(),transport);console.log(JSON.stringify({verification:'SMTP_TLS_VERIFIED',authenticationVerified:false,messageSent:false,inboxConfirmed:false}));}
 catch(e){console.log(JSON.stringify({verification:'FAILED',code:['ETIMEDOUT','ETLS','ECONNECTION','ESOCKET','EDNS'].includes(e.code)?e.code:'SMTP_ERROR'}));process.exitCode=1;}
 finally{transport.close?.();}
}else if(process.argv.includes('--verify')){
 if(!config.configured){console.log(JSON.stringify({...status,verification:'NOT_CONFIGURED'}));process.exitCode=1;}
 else{
  const transport=require('nodemailer').createTransport(config.options);
  try{await withDeadline(()=>transport.verify(),transport);console.log(JSON.stringify({verification:'SMTP_AUTH_VERIFIED',messageSent:false,inboxConfirmed:false}));}
  catch(e){console.log(JSON.stringify({verification:'FAILED',code:['EAUTH','ETIMEDOUT','ETLS','ECONNECTION','ESOCKET','EDNS'].includes(e.code)?e.code:'SMTP_ERROR'}));process.exitCode=1;}
  finally{transport.close?.();}
 }
}else console.log(JSON.stringify(status));
