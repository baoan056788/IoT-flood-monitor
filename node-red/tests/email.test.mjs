// Software-only transport/template tests. Never evidence of real email delivery.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{createEmailService,emailConfig}=require('../services/email.cjs');
const {emailTemplate}=require('../services/email-template.cjs');
const env={EMAIL_ENABLED:'true',SMTP_USER:'sender@example.test',SMTP_APP_PASSWORD:'abcdefghijklmnop',EMAIL_FROM:'sender@example.test',EMAIL_TO:'recipient@example.test'};
function runtime({sendMail,deadlineMs=20000,config={}}={}){
 let clock=100000,options,closed=0;const sent=[];
 const service=createEmailService({env:{...env,...config},now:()=>clock,deadlineMs,createTransport:o=>{options=o;return {close(){closed++;},sendMail:async mail=>{sent.push(mail);return sendMail?sendMail(mail):{accepted:[env.EMAIL_TO],rejected:[],messageId:'unit@example.test'};}};}});
 return {service,sent,get options(){return options;},get closed(){return closed;},read(seq,water,pump=false,extra={}){clock=100000+seq*1000;return service.observe({source:'LIVE',deviceId:'esp32-01',session:'unit-session',seq,water,rain:true,pump,mode:'AUTO',autoStrategy:'DRAIN',receivedAt:new Date(clock).toISOString(),...extra});}};
}
test('SMTP config requires Gmail STARTTLS or direct TLS, certificate validation, App Password and one recipient',()=>{
 const c=emailConfig(env);assert.equal(c.configured,true);assert.equal(c.options.port,587);assert.equal(c.options.requireTLS,true);assert.equal(c.options.secure,false);assert.equal(c.options.tls.rejectUnauthorized,true);assert.equal(c.options.logger,false);assert.equal(c.options.debug,false);
 assert.equal(emailConfig({...env,SMTP_PORT:'465'}).options.secure,true);
 for(const invalid of [{STARTTLS:'false'},{SMTP_HOST:'other.test'},{SMTP_PORT:'25'},{SMTP_APP_PASSWORD:'normal-password'},{EMAIL_FROM:'other@example.test'},{EMAIL_TO:'victim@example.test\nBcc:other@test'}])assert.equal(emailConfig({...env,...invalid}).configured,false);
 assert.equal(emailConfig({...env,SMTP_APP_PASSWORD:'abcd efgh ijkl mnop'}).configured,true);
});
test('Email events E01-E05 and coalescing preserve rain/mode/strategy/plain/HTML; SMTP accepted is distinct from Inbox',async()=>{
 const r=runtime();r.read(1,0);r.read(2,5,true);r.read(3,5,true);r.read(4,75,true);
 for(let n=5;n<20;n++)r.read(n,75,true);
 r.read(20,40,true,{autoStrategy:'HYSTERESIS'});r.read(21,0,false,{mode:'MANUAL'});r.read(22,0,false,{mode:'MANUAL'});
 await r.service.settled();assert.equal(r.sent.length,4);
 for(const id of ['E01','E02','E03','E04','E05'])assert.ok(r.sent.some(m=>m.text.includes(id)));
 assert.match(r.sent.at(-1).subject,/E03.*E04/);assert.match(r.sent.at(-1).text,/Có mưa/);assert.match(r.sent.at(-1).text,/MANUAL/);
 assert.ok(r.sent.every(m=>m.html.includes('name="viewport"')&&m.text.includes('LIVE')));
 const status=r.service.status();assert.equal(status.sent,4);assert.equal(status.lastResult,'SMTP_ACCEPTED');assert.ok(!JSON.stringify(status).includes('@example.test'));assert.equal(status.inboxConfirmed,undefined);
 assert.equal(status.receipts.length,4);assert.deepEqual(status.receipts.at(-1).events,['Bơm TẮT','Tầng hầm đã hết nước']);
});
test('Email ignores DEMO and old telemetry; unconfigured service does not open SMTP',async()=>{
 const r=runtime();r.read(1,75,true,{source:'DEMO'});r.read(2,75,true,{receivedAt:new Date(0).toISOString()});await r.service.settled();assert.equal(r.sent.length,0);
 const missing=runtime({config:{SMTP_APP_PASSWORD:''}});missing.read(1,75);assert.equal(missing.options,undefined);assert.equal(missing.service.status().sent,0);assert.equal(missing.service.status().lastResult,'NOT_CONFIGURED');
});
test('SMTP authentication failure is sanitized and not retried on repeated collect',async()=>{
 const r=runtime({sendMail:async()=>{throw Object.assign(Error('private password recipient user'),{code:'EAUTH'});}});
 for(let n=1;n<=10;n++)r.read(n,75);await r.service.settled();const status=r.service.status();assert.equal(r.sent.length,1);assert.equal(status.sent,0);assert.equal(status.failed,1);assert.equal(status.lastError,'EAUTH');assert.ok(!JSON.stringify(status).includes('private'));
});
test('SMTP rejection does not count accepted; socket errors retain only safe category',async()=>{
 for(const sendMail of [async()=>({accepted:[],rejected:[env.EMAIL_TO]}),async()=>{throw Object.assign(Error('private'),{code:'ESOCKET'});}]){
  const r=runtime({sendMail});r.read(1,75);await r.service.settled();assert.equal(r.service.status().sent,0);assert.equal(r.service.status().failed,1);
 }
});
test('SMTP overall timeout closes transport, fails safely, no automatic resend',async()=>{
 const r=runtime({deadlineMs:15,sendMail:()=>new Promise(()=>{})});r.read(1,75);await r.service.settled();assert.equal(r.closed,1);assert.equal(r.service.status().lastError,'ETIMEDOUT');assert.equal(r.service.status().sent,0);assert.equal(r.sent.length,1);
});
test('Shared queue bounded at 32, FIFO and drains after held SMTP without duplicate spam',async()=>{
 let release;const gate=new Promise(r=>{release=r;});
 const r=runtime({sendMail:async()=>{await gate;return {accepted:[env.EMAIL_TO],rejected:[]};}});r.read(1,0);
 for(let n=2;n<=41;n++)r.read(n,n%2===0?75:0);
 assert.equal(r.service.status().pending,32);assert.equal(r.service.status().dropped,8);
 release();await r.service.settled();assert.equal(r.sent.length,32);assert.equal(r.service.status().pending,0);assert.equal(r.service.status().sent,32);
 assert.match(r.sent[0].subject,/E01/);assert.match(r.sent[1].subject,/E05/);
});
test('HTML escapes telemetry fields and includes no external images; actual Nodemailer builds multipart MIME offline',async()=>{
 const content=emailTemplate(['CẢNH BÁO NGẬP'],{deviceId:'<script>bad</script>',water:75,rain:false,pump:true,mode:'AUTO',autoStrategy:'DRAIN',receivedAt:new Date().toISOString()});
 assert.ok(!content.html.includes('<script>'));assert.ok(!content.html.includes('<img'));assert.match(content.html,/#b91c1c/);assert.ok(content.text.includes('Không mưa'));
 const transporter=require('nodemailer').createTransport({streamTransport:true,buffer:true,newline:'unix'});
 const mime=await transporter.sendMail({from:env.EMAIL_FROM,to:env.EMAIL_TO,...content});assert.match(mime.message.toString(),/multipart\/alternative/);
});
