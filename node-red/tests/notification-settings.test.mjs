import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { once } from 'node:events';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const require=createRequire(import.meta.url);
const {createSettingsStore,validateSettings}=require('../services/notification-settings.cjs');
const {createSettingsApi}=require('../services/notification-settings-api.cjs');
const {createEmailService}=require('../services/email.cjs');
const first='first@example.test',second='second@example.test';
function fixture(){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'iot-notification-'));
 const file=path.join(dir,'settings.json');
 const open=()=>createSettingsStore({file,initialEmail:first,initialEnabled:true});
 return {file,open,store:open()};
}
const rows=(...addresses)=>addresses.map(email=>({email}));
test('settings migrate once, add/edit/delete atomically, and survive restart without reseeding empty list',()=>{
 const {store,open,file}=fixture();
 const initial=store.snapshot();
 assert.deepEqual(initial.recipients.map(r=>r.email),[first]);
 const added=store.save({...initial,recipients:[...initial.recipients,...rows(second)]});
 assert.equal(added.recipients[0].id,initial.recipients[0].id);
 assert.equal(open().snapshot().recipients.length,2);
 added.recipients[1].email='changed@example.test';
 const edited=store.save(added);
 assert.equal(open().snapshot().recipients[1].email,'changed@example.test');
 store.save({...edited,enabled:false,recipients:[]});
 assert.deepEqual(open().snapshot().recipients,[]);
 assert.equal(open().snapshot().enabled,false);
 fs.unlinkSync(file);
 assert.equal(open().snapshot().storageError,'MISSING_SETTINGS');
 assert.deepEqual(open().snapshot().recipients,[]);
 fs.writeFileSync(file,'invalid JSON');
 assert.equal(open().snapshot().storageError,'INVALID_SETTINGS');
 assert.deepEqual(open().snapshot().recipients,[]);
});
test('validate invalid/header-injected/duplicate addresses, limit and stale revision',()=>{
 for(const [recipients,code] of [[rows('bad'),'INVALID_EMAIL'],[rows('a@example.test\r\nBcc:b@example.test'),'INVALID_EMAIL'],[rows(first,first.toUpperCase()),'DUPLICATE_EMAIL'],[rows(...Array.from({length:11},(_,i)=>i+'@example.test')),'RECIPIENT_LIMIT']]){
  assert.throws(()=>validateSettings({enabled:true,recipients}),{code});
 }
 const {store}=fixture(),initial=store.snapshot();
 store.save({...initial,enabled:false});
 assert.throws(()=>store.save(initial),{code:'REVISION_CONFLICT'});
});
test('local HTTP API rejects unauthorized origin/CSRF and commits only validated versions',async t=>{
 const {store}=fixture(),email={status:()=>({configured:true,sent:0,failed:0,lastResult:'READY',private:'SECRET'})};
 let api;
 const server=http.createServer((req,res)=>api(req,res,()=>res.writeHead(404).end()));
 server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>server.close());
 const port=server.address().port;api=createSettingsApi({store,email,port});
 const url=`http://127.0.0.1:${port}/api/notifications/settings`;
 const headers={Origin:'http://127.0.0.1:5173','X-Iot-Admin':'1'};
 assert.equal((await fetch(url)).status,403);
 assert.equal((await fetch(url,{headers:{...headers,Origin:'https://other.example'}})).status,403);
 const get=await fetch(url,{headers});
 assert.equal(get.headers.get('access-control-allow-origin'),null);
 const s=await get.json();assert.equal(s.recipientCount,1);assert.ok(!JSON.stringify(s).includes('SECRET'));
 const put=(body,token)=>fetch(url,{method:'PUT',headers:{...headers,'Content-Type':'application/json','X-CSRF-Token':token},body:JSON.stringify(body)});
 assert.equal((await put(s,'bad')).status,403);
 assert.equal((await put({...s,recipients:rows('bad')},s.csrfToken)).status,400);
 assert.equal((await put({...s,recipients:rows(first,second)},s.csrfToken)).status,200);
 assert.equal((await put(s,s.csrfToken)).status,409);
 assert.equal(store.snapshot().recipients.length,2);
});
test('current saved recipients are used at dispatch, BCC hides peers, empty/disabled events are not replayed',async()=>{
 const {store}=fixture();let clock=100000;const calls=[];let release;
 const gate=new Promise(resolve=>{release=resolve;});
 const service=createEmailService({settingsStore:store,now:()=>clock,env:{SMTP_USER:first,SMTP_APP_PASSWORD:'abcdefghijklmnop'},createTransport:()=>({
  async sendMail(message){calls.push(message);if(calls.length===1)await gate;return {accepted:message.envelope.to,rejected:[]};},
 })});
 const save=(enabled,...addresses)=>store.save({...store.snapshot(),enabled,recipients:rows(...addresses)});
 const observe=(seq,water)=>{clock+=1000;service.observe({source:'LIVE',deviceId:'esp32-01',session:'s',seq,water,pump:false,mode:'AUTO',receivedAt:new Date(clock).toISOString()});};
 save(true,first,second);observe(1,75);
 await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(calls[0].envelope.to,[first,second]);
 assert.equal(calls[0].to,'undisclosed-recipients:;');
 observe(2,0);save(true,second);release();await service.settled();
 assert.deepEqual(calls[1].envelope.to,[second]);
 save(true);observe(3,75);save(true,first);await service.settled();
 assert.equal(calls.length,2);
 save(false,first);observe(4,0);await service.settled();
 assert.equal(calls.length,2);
 const mime=await require('nodemailer').createTransport({streamTransport:true,buffer:true}).sendMail(calls[0]);
 assert.deepEqual(mime.envelope.to,[first,second]);
 assert.doesNotMatch(mime.message.toString(),/^(?:Bcc:|To:.*example\.test)/mi);
});
