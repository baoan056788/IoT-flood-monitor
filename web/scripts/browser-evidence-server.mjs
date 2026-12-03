// Loopback-only QA receiver; separate files per run preserve historical evidence.
import http from 'node:http';import fs from 'node:fs';
const dir=new URL('../../docs/final-07-08/closure-20261203/evidence/browser/',import.meta.url);fs.mkdirSync(dir,{recursive:true});let latest=null;
const server=http.createServer(async(req,res)=>{
 if(req.headers.origin&&req.headers.origin!=='http://127.0.0.1:5173'){res.writeHead(403);res.end();return;}
 res.setHeader('Access-Control-Allow-Origin','http://127.0.0.1:5173');res.setHeader('Access-Control-Allow-Headers','Content-Type');res.setHeader('Access-Control-Allow-Methods','GET,POST,OPTIONS');
 if(req.method==='OPTIONS'){res.writeHead(204);res.end();return;}
 if(req.method==='GET'&&req.url==='/status'){res.setHeader('Content-Type','application/json');res.end(JSON.stringify({ready:true,latest}));return;}
 if(req.method!=='POST'||req.url!=='/evidence'||req.headers.origin!=='http://127.0.0.1:5173'){res.writeHead(404);res.end();return;}
 try{let text='';for await(const b of req){text+=b;if(text.length>1000000)throw Error();}const data=JSON.parse(text);
 if(data.version!==2||!Number.isSafeInteger(data.runId)||!['browser','manual-checklist'].includes(data.kind))throw Error();
 if(data.kind==='browser'&&(!Array.isArray(data.samples)||data.samples.length>400||data.page!=='http://127.0.0.1:5173/'))throw Error();
 if(data.kind==='manual-checklist'&&(!Array.isArray(data.checks)||data.checks.length>60))throw Error();
 const name=data.kind+'-'+data.runId+'.json',file=new URL(name,dir);if(fs.existsSync(file)){const old=JSON.parse(fs.readFileSync(file));if(old.startedAt!==data.startedAt)throw Error();}
 fs.writeFileSync(file,JSON.stringify({...data,receivedAt:new Date().toISOString()},null,2)+'\n');latest={file:name,kind:data.kind,samples:data.samples?.length??0,elapsedMs:data.elapsedMs??null,ended:!!data.endedAt,receivedAt:new Date().toISOString()};res.writeHead(204);res.end();
 }catch{res.writeHead(400);res.end();}
});server.listen(1883,'127.0.0.1',()=>console.log('QA browser receiver http://127.0.0.1:1883/status; no remote browser control'));
