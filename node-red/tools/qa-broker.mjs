// Isolated, memory-only MQTT broker. Never bridges/forwards to public brokers.
import net from 'node:net';
import http from 'node:http';
import { Aedes } from 'aedes';
import { WebSocketServer, createWebSocketStream } from 'ws';
import { pathToFileURL } from 'node:url';

export async function startBroker({ tcpPort = 0, wsPort = 0 } = {}) {
  const broker = await Aedes.createBroker();
  const tcp = net.createServer(broker.handle);
  const web = http.createServer((_req, res) => { res.writeHead(200, {'Content-Type':'application/json'}); res.end('{"isolated":true,"bridge":false}'); });
  const sockets = new WebSocketServer({ server: web, path: '/mqtt' });
  sockets.on('connection', socket => broker.handle(createWebSocketStream(socket)));
  const listen = (server, port) => new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => { server.removeListener('error', reject); resolve(); });
  });
  try { await listen(tcp,tcpPort); await listen(web,wsPort); }
  catch(error) { tcp.close(); web.close(); broker.close(); throw error; }
  const tcpUrl = `mqtt://127.0.0.1:${tcp.address().port}`;
  const wsUrl = `ws://127.0.0.1:${web.address().port}/mqtt`;
  return { broker, tcpUrl, wsUrl, close: async () => {
    for(const client of sockets.clients) client.terminate();
    await new Promise(resolve => broker.close(resolve));
    await Promise.all([tcp,web].map(server => new Promise(resolve => server.close(resolve))));
    await new Promise(resolve => sockets.close(resolve));
  }};
}
if(process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const instance=await startBroker({tcpPort:28870,wsPort:28871});
  console.log(JSON.stringify({isolated:true,bridge:false,tcp:instance.tcpUrl,websocket:instance.wsUrl}));
  let closing=false;
  for(const signal of ['SIGINT','SIGTERM']) process.on(signal,async()=>{if(closing)return;closing=true;await instance.close();process.exit(0);});
}
