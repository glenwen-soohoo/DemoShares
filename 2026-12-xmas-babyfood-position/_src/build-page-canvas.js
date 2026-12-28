// 產生 page-canvas-mob-page(Kitchenette).html：底稿是 2026-12-28 正式站 /Products/Kitchenette 手機版的渲染結果（kitchenette-mob-live.html）。
// 用法：node build-page-canvas.js <playwright-core 路徑>
const { chromium } = require(process.argv[2]); const fs = require('fs'), path = require('path'), url = require('url');
const HEADER = fs.readFileSync(path.join(__dirname, 'page-canvas-header.txt'), 'utf8');
(async () => {
  const b = await chromium.launch({ channel: 'chrome' }), p = await (await b.newContext({ javaScriptEnabled: true, viewport: { width: 390, height: 844 } })).newPage();
  await p.route('**/*', r => r.request().url().startsWith('file:') ? r.continue() : r.abort());
  await p.goto(url.pathToFileURL(path.join(__dirname, 'kitchenette-mob-live.html')).href, { waitUntil: 'domcontentloaded' });
  await p.evaluate(() => {
    const kill = s => document.querySelectorAll(s).forEach(e => e.remove());
    kill('script,noscript,.modal-backdrop,.modal,canvas,.gb-la-panel,.ui-autocomplete,.ui-helper-hidden-accessible,input[type=hidden],iframe,link[rel=preload],link[rel=modulepreload],link[rel=prefetch],link[rel=canonical],meta[property]');
    [...document.body.children].forEach(e => { if (getComputedStyle(e).position === 'fixed' && !e.id && !e.className) e.remove(); });
    // 正式站的公告彈窗
    const n = document.getElementById('notice-modal-1'); if (n) { let e = n; while (e.parentElement !== document.body && !/sb-site|header/i.test(e.parentElement.id + e.parentElement.className)) e = e.parentElement; e.remove(); }
    // 站內路徑改成正式站完整網址
    for (const a of ['href', 'src']) document.querySelectorAll(`[${a}^="/"]`).forEach(e => { const v = e.getAttribute(a); if (!v.startsWith('//')) e.setAttribute(a, 'https://greenbox.tw' + v); });
    document.querySelectorAll('link[href*="font-awesome"]').forEach(e => e.href = 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/4.7.0/css/font-awesome.min.css');
    // 重複分類只留前兩類加一類完整的，其餘低調帶過
    const list = document.querySelector('.container-tw.mt-10'), keep = [0, 1, 3];
    [...list.children].forEach((s, i) => { if (!keep.includes(i)) s.remove(); });
    const o = document.createElement('div'); o.className = 'demo-omit'; o.textContent = '其他子分類（相同版型，略）…'; list.append(o);
    document.querySelectorAll('.gb-la-launcher img').forEach(e => e.setAttribute('src', 'assets/launcher.webp'));
    document.body.className = 'gb-la-p-ProductList gb-la-n1'; document.body.removeAttribute('style');
    document.querySelector('title').textContent = '粥寶產線頁｜前台畫布 手機版 demo';
    if (!document.querySelector('meta[name=robots]')) { const m = document.createElement('meta'); m.name = 'robots'; m.content = 'noindex'; document.head.append(m); }
  });
  let h = await p.content(); await b.close();
  const extra = `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400;500;700&display=swap">
<link rel="stylesheet" href="assets/demo-test.css">
<style>
/* 既有區塊：小幫手入口（照正式站） */
.gb-la-launcher{position:fixed;right:5px;bottom:84px;z-index:10001;width:52px;height:52px;padding:0;border:0;border-radius:50%;background:#fff;box-shadow:rgba(0,0,0,.18) 0 4px 18px;overflow:hidden}
.gb-la-launcher img{display:block;width:100%;height:100%;object-fit:cover}.gb-la-x{display:none}
</style>
`;
  const body = `
<!-- 新增：本次需求。前台畫布（規劃：_PageCanvas.cshtml 輸出設定並載入 PageCanvas.js） -->
<script>
window.PAGE_CANVAS = [
  { id: 'petals', name: '花瓣', zOrder: 1, interaction: 'follow', display: true, layout: { fullPage: true } },
  { id: 'mascot', name: '粥寶寶', zOrder: 10, interaction: 'self', display: true, layout: { left: 8, bottom: 16, width: 128, height: 157 }, hit: { x: .15, y: .12, w: .7, h: .85 } },
  { id: 'heavy', name: '過重測試', zOrder: 5, interaction: 'none', display: false, layout: { left: 148, bottom: 16, width: 64, height: 40 } }
];
</script>
<script src="assets/PageCanvas.js"></script>
<!-- demo 測試面板 -->
<script src="assets/demo-test.js"></script>
`;
  h = h.replace(/<head[^>]*>/, m => m + '\n' + HEADER).replace('</head>', () => extra + '</head>'); const i = h.lastIndexOf('</body>'); h = h.slice(0, i) + body + h.slice(i);
  fs.writeFileSync(path.join(__dirname, '..', 'page-canvas-mob-page(Kitchenette).html'), h); console.log(h.length);
})();
