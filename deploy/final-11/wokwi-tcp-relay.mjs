import { createServer, createConnection } from 'node:net';

const host = '127.0.0.1';
const listenPort = 28872;
const sshPort = Number(process.argv[2] ?? 28873);
if (!Number.isInteger(sshPort) || sshPort < 1 || sshPort > 65535 || sshPort === listenPort) {
  throw new Error('Invalid SSH forward port');
}
const maxClients = 8;
const clients = new Set();

const log = (event, id) => console.log(JSON.stringify({ at: Date.now(), event, id }));
let nextId = 0;

const server = createServer({ allowHalfOpen: true }, client => {
  if (clients.size >= maxClients) {
    client.end();
    return;
  }
  clients.add(client);
  const id = ++nextId;
  log('device-tcp-open', id);
  let upstream;
  let retry;
  let closed = false;

  function end(reason) {
    if (closed) return;
    closed = true;
    clearTimeout(retry);
    upstream?.destroy();
    log(reason, id);
    if (!client.destroyed) {
      client.end();
      const forceClose = setTimeout(() => client.destroy(), 4000);
      forceClose.unref();
      client.once('close', () => clearTimeout(forceClose));
    }
  }

  client.once('error', () => end('device-tcp-error'));
  client.once('close', () => {
    clients.delete(client);
    end('device-tcp-close');
  });
  client.once('end', () => end('device-tcp-end'));

  function attachUpstream() {
    if (closed) return;
    const socket = createConnection({ host, port: sshPort });
    upstream = socket;
    let attached = false;
    socket.setTimeout(4000, () => socket.destroy());
    socket.on('error', () => {});
    socket.once('close', () => {
      if (closed) return;
      if (attached) end('ssh-tcp-close');
      // Đợi tunnel cho kết nối mới. Dữ liệu chỉ đi qua một phiên SSH.
      else retry = setTimeout(attachUpstream, 500);
    });
    socket.once('end', () => { if (attached) end('ssh-tcp-end'); });
    socket.once('connect', () => {
      if (closed) return;
      attached = true;
      socket.setTimeout(0);
      log('ssh-tcp-open', id);
      client.pipe(socket, { end: false });
      socket.pipe(client, { end: false });
    });
  }
  attachUpstream();
});
server.on('error', error => {
  console.error(error.code);
  process.exitCode = 1;
});
server.listen({ host, port: listenPort, exclusive: true }, () => log('relay-listening', 0));
