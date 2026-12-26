// Свой сервер связи на этом компьютере: комната двумя, тремя и четырьмя окнами проверяется без интернета и без чужого сервера.
// node check/peerserver.mjs [порт]. Протокол PeerJS: адрес по WebSocket, дальше письма от одного адреса другому.
// Игре его даёт ключ проверки: windows\PolnyyKrug.exe --peer=9123 …
import http from 'node:http';
import crypto from 'node:crypto';
const PORT = +(process.argv[2] || 9123),
  P = new Map(),
  say = (s, o) => {
    const b = Buffer.from(JSON.stringify(o)),
      h = b.length < 126 ? Buffer.from([0x81, b.length]) : b.length < 65536 ? Buffer.from([0x81, 126, b.length >> 8, b.length & 255]) : null;
    if (h && !s.destroyed) s.write(Buffer.concat([h, b]));
  };
const srv = http.createServer((q, r) => {
  r.setHeader('access-control-allow-origin', '*');
  if (/\/id/.test(q.url)) return r.end(crypto.randomUUID());
  r.end('peer');
});
srv.on('upgrade', (q, s) => {
  const u = new URL(q.url, 'http://x'),
    id = u.searchParams.get('id');
  s.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + crypto.createHash('sha1').update(q.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + '\r\n\r\n');
  if (P.has(id)) {
    say(s, { type: 'ID-TAKEN', payload: { msg: 'ID is taken' } });
    return s.end();
  }
  P.set(id, s);
  say(s, { type: 'OPEN' });
  let buf = Buffer.alloc(0);
  const gone = () => P.get(id) === s && P.delete(id);
  s.on('close', gone);
  s.on('error', gone);
  s.on('data', d => {
    buf = Buffer.concat([buf, d]);
    for (;;) {
      if (buf.length < 2) return;
      const op = buf[0] & 15;
      let n = buf[1] & 127,
        o = 2;
      if (n == 126) (n = buf.length > 3 ? buf.readUInt16BE(2) : 1e9), (o = 4);
      else if (n == 127) (n = buf.length > 9 ? Number(buf.readBigUInt64BE(2)) : 1e9), (o = 10);
      if (buf.length < o + 4 + n) return;
      const m = buf.subarray(o, o + 4),
        b = Buffer.from(buf.subarray(o + 4, o + 4 + n)).map((v, i) => v ^ m[i & 3]);
      buf = buf.subarray(o + 4 + n);
      if (op == 8) return s.end();
      if (op != 1) continue;
      let j;
      try {
        j = JSON.parse(Buffer.from(b).toString());
      } catch {
        continue;
      }
      if (j.type == 'HEARTBEAT' || !j.dst) continue;
      const t = P.get(j.dst);
      if (t) say(t, { ...j, src: id });
      else if (j.type == 'OFFER') say(s, { type: 'EXPIRE', src: j.dst });
    }
  });
});
srv.listen(PORT, '127.0.0.1', () => console.log('сервер связи 127.0.0.1:' + PORT));
