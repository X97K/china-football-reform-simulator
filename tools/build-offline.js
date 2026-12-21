/* 将网页版打包为单文件离线版：node tools/build-offline.js */
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
if (!html.includes('<link rel="stylesheet" href="styles.css">')) throw new Error('stylesheet tag not found');
html = html.replace('<link rel="stylesheet" href="styles.css">', '<style>\n' + css + '\n</style>');
if (html.includes('<meta name="viewport"')) {
  html = html.replace('<meta name="viewport"', '<meta name="offline-build" content="single-file offline edition">\n  <meta name="viewport"');
}
const scripts = ['js/data.js', 'js/data-ext.js', 'js/engine.js', 'js/ui-kit.js', 'js/views.js', 'js/app.js'];
scripts.forEach(function (s) {
  const tag = '<script src="' + s + '"></script>';
  if (!html.includes(tag)) throw new Error('script tag not found: ' + s);
  let code = fs.readFileSync(path.join(root, s), 'utf8');
  code = code.replace(/<\/script/gi, '<\\/script');
  html = html.replace(tag, '<script>\n' + code + '\n</script>');
});
const builtAt = new Date().toISOString();
html = html.replace('</head>', '  <!-- offline build: ' + builtAt + ' -->\n</head>');
const out = path.join(root, 'china-football-reform-simulator-offline.html');
fs.writeFileSync(out, html, 'utf8');
console.log('built', out, (html.length / 1024).toFixed(1) + ' KB');
