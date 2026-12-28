/*
  把 _src 的 jsx 編成瀏覽器直接能跑的 js，並更新 html 的版本號：node _src/build.js
  改畫面只改 _src；assets 底下的 js 是產物。
*/
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const Babel = require('D:/Obsidian/AILibrary/線上研發部/Skills/套後台樣式-GoX/程式碼與樣式/vendor/babel.min.js');
const src = __dirname, root = path.dirname(src), out = path.join(root, 'assets');
const files = { 'data.js': 'h4b-data.js', 'ui.jsx': 'h4b-ui.js', 'events.jsx': 'page-events.js', 'detail.jsx': 'page-detail.js', 'attendance.jsx': 'page-attendance.js' };
const hash = crypto.createHash('md5');
for (const [from, to] of Object.entries(files)) {
  let code = fs.readFileSync(path.join(src, from), 'utf8');
  if (from.endsWith('.jsx')) code = Babel.transform(code, { presets: [['react', { runtime: 'classic' }]], generatorOpts: { jsescOption: { minimal: true } } }).code;
  fs.writeFileSync(path.join(out, to), '/* 由 _src/' + from + ' 產生，請改那一份再執行 node _src/build.js */\n' + code);
  hash.update(code);
}
hash.update(fs.readFileSync(path.join(out, 'h4b-admin.css')));
const v = hash.digest('hex').slice(0, 8);
for (const f of fs.readdirSync(root).filter(f => f.endsWith('(new).html'))) {
  const p = path.join(root, f);
  fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/\?v=\w+/g, '?v=' + v));
}
console.log('OK', v);
