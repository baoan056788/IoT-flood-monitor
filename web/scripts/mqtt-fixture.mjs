// LOCAL TEST FIXTURE ONLY: not ESP32 telemetry and never forwards to any broker.
// Mini broker MQTT-over-WebSocket trên localhost: chuyển publish giữa các client đang
// subscribe (hỗ trợ wildcard + và #), để test giả lập được Node-RED và web cùng lúc.
import http from 'node:http';
import { WebSocketServer } from 'ws';
import mqttPacket from 'mqtt-packet';
import { pathToFileURL } from 'node:url';

export async function createFixture(port = 0) {
  let available = true;
  const clients = new Map();
  const events = [];
  const log = (event, data = {}) => events.push({at:new Date().toISOString(),event,...data});
  const send = (ws, packet) => ws.readyState === 1 && ws.send(mqttPacket.generate(packet));
  const matches = (filter, topic) => {
    const f = filter.split('/'), t = topic.split('/');
    for (let i = 0; i < f.length; i++) {
      if (f[i] === '#') return true;
      if (i >= t.length || (f[i] !== '+' && f[i] !== t[i])) return false;
    }
    return f.length === t.length;
  };
  const deliver = (topic, payload, retain) => {
    for (const [ws, topics] of clients) if([...topics].some(f=>matches(f,topic))) send(ws, {cmd:'publish',qos:0,retain:!!retain,topic,payload});
  };
  const inject = (values) => {
    for (const value of values) {
      deliver(value.topic, value.payload, value.retain);
      log('fixture-packet', value);
    }
  };
  const drop = () => { for (const ws of clients.keys()) ws.terminate(); };
  const server = http.createServer(async (req,res) => {
    res.setHeader('Content-Type','application/json');
    if(req.method === 'GET' && req.url === '/state') return res.end(JSON.stringify({fixture:true,available,clients:clients.size,events}));
    if(req.method !== 'POST') {res.statusCode=404;return res.end('{}');}
    let body=''; for await(const chunk of req) {body+=chunk;if(body.length>8192){res.statusCode=413;return res.end('{}');}}
    try {
      if(req.url === '/inject') inject(JSON.parse(body).values);
      else if(req.url === '/drop') drop();
      else if(req.url === '/pause') {available=false;drop();}
      else if(req.url === '/resume') available=true;
      else {res.statusCode=404;return res.end('{}');}
      res.end(JSON.stringify({fixture:true,ok:true}));
    } catch {res.statusCode=400;res.end('{}');}
  });
  const wss = new WebSocketServer({noServer:true});
  server.on('upgrade', (req,socket,head) => {
    if(!available || req.url !== '/mqtt'){socket.destroy();return;}
    wss.handleUpgrade(req,socket,head, ws => wss.emit('connection',ws));
  });
  wss.on('connection', ws => {
    clients.set(ws,new Set());
    const parser=mqttPacket.parser();
    ws.on('message',data=>parser.parse(data));
    parser.on('error',()=>ws.terminate());
    ws.on('error',()=>{});
    ws.on('close',()=>clients.delete(ws));
    parser.on('packet',packet=> {
      if(packet.cmd === 'connect'){log('connect');send(ws,{cmd:'connack',returnCode:0,sessionPresent:false});}
      if(packet.cmd === 'subscribe'){
        packet.subscriptions.forEach(s=>clients.get(ws)?.add(s.topic));
        send(ws,{cmd:'suback',messageId:packet.messageId,granted:packet.subscriptions.map(()=>0)});
        log('subscribe',{topics:packet.subscriptions.map(s=>s.topic)});
      }
      if(packet.cmd === 'pingreq') send(ws,{cmd:'pingresp'});
      if(packet.cmd === 'disconnect') ws.close();
      if(packet.cmd === 'publish'){
        log('client-publish',{topic:packet.topic,payload:packet.payload.toString()});
        if(packet.qos === 1) send(ws,{cmd:'puback',messageId:packet.messageId});
        deliver(packet.topic, packet.payload, false);
      }
    });
  });
  await new Promise(resolve=>server.listen(port,'127.0.0.1',resolve));
  return {url:`ws://127.0.0.1:${server.address().port}/mqtt`,inject,drop,events,
    close:async()=>{drop();await new Promise(resolve=>wss.close(resolve));await new Promise(resolve=>server.close(resolve));}};
}
if(process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href){
  const fixture=await createFixture(Number(process.env.LIVE_FIXTURE_PORT||18884));
  console.log(`TEST FIXTURE ONLY ${fixture.url}; no ESP32, localhost only`);
}
