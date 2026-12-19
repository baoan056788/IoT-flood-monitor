import http from 'node:http';
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../../web/dist/', import.meta.url));
const stop = new URL('../../.runtime/demo.stop', import.meta.url);
const url = 'http://127.0.0.1:5298/';
const types = {js:'text/javascript',css:'text/css',html:'text/html',jpg:'image/jpeg',png:'image/png',svg:'image/svg+xml',glb:'model/gltf-binary'};
const server = http.createServer((req,res)=>{
  const fail = () => { res.writeHead(404); res.end(); };
  if (req.method !== 'GET' || req.headers.host !== '127.0.0.1:5298') return fail();
  const path = req.url.split('?')[0];
  if (path === '/api/notifications/settings') {
    res.setHeader('Content-Type','application/json');
    return res.end(JSON.stringify({enabled:false,demoEnabled:false,revision:0,service:{state:'NOT_CONFIGURED',transportConfigured:false}}));
  }
  const file = path === '/' ? 'index.html' : path.slice(1);
  if (!/^(index\.html|assets\/[a-zA-Z0-9_./-]+)$/.test(file) || file.includes('..')) return fail();
  fs.readFile(root+file,(err,data)=>{
    if (err) return fail();
    res.setHeader('Content-Type',types[file.split('.').pop()] || 'application/octet-stream');
    res.end(data);
  });
});
server.on('error',()=>{console.error('Cong 5298 dang ban. Kiem tra cua so DEMO da mo.');process.exitCode=1;});
server.listen(5298,'127.0.0.1',()=>{
  fs.mkdirSync(new URL('.',stop),{recursive:true});
  fs.rmSync(stop,{force:true});
  console.log('DEMO '+url+'  |  Dung bang STOP.cmd');
  if(process.env.IOT_NO_OPEN!=='1') spawn('explorer.exe',[url],{stdio:'ignore',windowsHide:true}).unref();
  const timer=setInterval(()=>{
    if(fs.existsSync(stop)){
      clearInterval(timer);
      server.close();
      server.closeAllConnections();
    }
  },250);
});
