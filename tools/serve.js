/* 本地静态服务器：node tools/serve.js [port] [host]（host 传 0.0.0.0 时局域网内其他设备也能访问） */
const http = require('http');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const port = Number(process.argv[2]) || 8123;
const host = process.argv[3] || '127.0.0.1';
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.zip': 'application/zip' };
http.createServer(function (req, res) {
  let p = decodeURIComponent((req.url || '/').split('?')[0]);
  if (p === '/') p = '/index.html';
  const file = path.join(root, p);
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'Content-Type': types[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store, must-revalidate' });
  fs.createReadStream(file).pipe(res);
}).listen(port, host, function () {
  console.log('serving ' + root + ' at http://' + (host === '0.0.0.0' ? '127.0.0.1' : host) + ':' + port + '/');
  if (host === '0.0.0.0') {
    const nets = require('os').networkInterfaces();
    Object.keys(nets).forEach(function (k) {
      (nets[k] || []).forEach(function (n) {
        if (n.family === 'IPv4' && !n.internal) console.log('LAN: http://' + n.address + ':' + port + '/');
      });
    });
  }
});
