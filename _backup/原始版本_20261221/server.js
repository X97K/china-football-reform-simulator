/* 中国足球改革模拟器 · 局域网游玩服务
 * 用法：node server.js   （或双击 start-lan.bat）
 * 同一 Wi-Fi 下的手机 / 平板 / 其他电脑可通过启动时打印的局域网地址访问。
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 4173;
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon'
};

function getLanIps() {
  const out = [];
  const ifs = os.networkInterfaces();
  Object.keys(ifs).forEach(function (name) {
    (ifs[name] || []).forEach(function (it) {
      if (it.family === 'IPv4' && !it.internal) out.push(it.address);
    });
  });
  return out;
}

const server = http.createServer(function (req, res) {
  let urlPath;
  try { urlPath = decodeURIComponent((req.url || '/').split('?')[0]); } catch (e) { res.writeHead(400); res.end('Bad Request'); return; }
  let p = urlPath === '/' ? '/index.html' : urlPath;
  const file = path.resolve(ROOT, '.' + p);
  const rel = path.relative(ROOT, file);
  if (rel.startsWith('..') || path.isAbsolute(rel) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
    return;
  }
  res.writeHead(200, {
    'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream',
    'Cache-Control': 'no-store'
  });
  fs.createReadStream(file).pipe(res);
});

server.on('error', function (err) {
  if (err.code === 'EADDRINUSE') {
    console.error('端口 ' + PORT + ' 已被占用。请关闭占用该端口的程序，或设置环境变量 PORT 后重试。');
    process.exit(1);
  }
  throw err;
});

server.listen(PORT, '0.0.0.0', function () {
  const ips = getLanIps();
  console.log('');
  console.log('中国足球改革模拟器 · 局域网游玩服务已启动');
  console.log('本机访问：http://127.0.0.1:' + PORT + '/');
  if (ips.length) {
    ips.forEach(function (ip) { console.log('同一 Wi-Fi 的其他设备：http://' + ip + ':' + PORT + '/'); });
  } else {
    console.log('未检测到局域网 IPv4 地址，请确认电脑已连接 Wi-Fi 或路由器。');
  }
  console.log('');
  console.log('提示：手机和电脑需连接同一个 Wi-Fi；电脑保持开机并不要关闭本窗口。');
  console.log('首次启动如出现 Windows 防火墙提示，请允许 Node.js 访问“专用网络”。');
  console.log('进度保存在各自设备的浏览器里，可用游戏内“导出存档 / 导入存档”迁移进度。');
});
