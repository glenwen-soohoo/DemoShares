# 產生 xmas-babyfood-position(Kitchenette).html：
# 底稿 kitchenette-live.html 是 2026-12-21 正式站 /Products/Kitchenette 的渲染結果（1440 寬、拿掉 script），
# 這支在它上面加回小幫手入口、回頂端、聖誕粥寶寶與 demo 面板。重抓底稿後重跑：python -I build.py
import pathlib, re

HERE = pathlib.Path(__file__).resolve().parent
# 只做電腦版：手機版不放粥寶寶，沒有版位可比
PAGES = [('kitchenette-live.html', 'xmas-babyfood-position(Kitchenette).html')]

HEADER = '''<!--
  DemoShares 交接對照 | 聖誕粥寶寶與小幫手的版位比較
  改的是既有介面：粥寶產線頁（前台）  route /Products/Kitchenette
  這次要動的檔（改既有 2 支 ／ 新建 0 項）：
    [改既有] fruit_web HuashanCRM/Views/Shared/_XmasBabyFood.cshtml   粥寶寶位置的樣式（B 版改成 left／bottom；767px 以下不顯示）
    [改既有] fruit_web HuashanCRM/Scripts/Web/XmasBabyFood.js         位置計算（B 版改成對齊商品欄左緣，見 demo 的 placeLeft；右下角按鈕的避讓整段可拿掉）
    [只參考] 正式站小幫手入口樣式 .gb-la-launcher／.gb-la-panel        版位照正式站，不用改（demo 下方 <style> 照抄）
    [只參考] fruit_web HuashanCRM/Scripts/Web/WinterSnow.js          冬季下雪，DEV-4137 已做好，demo 用複本 assets/WinterSnow.js
  兩版：
    A 設計指定：右下，站在小幫手按鈕左邊。電腦 right 118／bottom 24（沒有按鈕時 right 92），小幫手打開時讓到框的左邊 right 514
    B 改到左下：bottom 24。商品欄（.product-category .container-tw 的內容區，寬 1070 置中）左邊的空白放得下時，
              站在商品欄左邊、右緣離商品 16；放不下時退回 left 24。視窗約 1460px 以上才會離開角落，不用避讓任何按鈕
  尺寸兩版相同 155×208，z-index 80（低於小幫手 10000）。手機版（767px 以下）不顯示粥寶寶
-->
'''

CSS = '''
<style>
/* 既有區塊：正式站小幫手入口與回頂端（2026-12-21 從正式站樣式表照抄） */
#All-Page-BackTop{width:40px;height:40px;position:fixed;bottom:110px;right:15px;z-index:99;font-size:1.8em;background-color:rgba(153,153,153,.7);color:#fff;border-radius:50px;text-align:center;cursor:pointer}
#All-Page-BackTop a{color:#fff}
.gb-la-launcher{position:fixed;right:50px;bottom:98px;z-index:10001;width:52px;height:52px;padding:0;border:0;border-radius:50%;background:#fff;box-shadow:rgba(0,0,0,.18) 0 4px 18px;cursor:pointer;overflow:hidden}
.gb-la-launcher img{display:block;width:100%;height:100%;object-fit:cover}
.gb-la-launcher .gb-la-x{position:absolute;inset:0;display:none;align-items:center;justify-content:center;background:#e05a8a;color:#fff}
.gb-la-launcher .gb-la-x svg{width:22px;height:22px;fill:none;stroke:currentcolor;stroke-width:2;stroke-linecap:round}
.gb-la-launcher.is-open .gb-la-x{display:flex}
.gb-la-panel{position:fixed;right:118px;bottom:34px;z-index:10000;display:none;width:380px;height:620px;max-height:calc(100vh - 184px);border-radius:16px;overflow:hidden;background:#f4f6f3;box-shadow:rgba(0,0,0,.22) 0 12px 40px}
.gb-la-panel.is-open{display:block}
.gb-la-panel img{display:block;width:100%;height:100%;object-fit:cover;object-position:top}
.gb-la-panel .demo-close{position:absolute;top:8px;right:8px;width:48px;height:48px;border:0;background:transparent;cursor:pointer}
body.gb-la-p-ProductList.gb-la-n1 #All-Page-BackTop{bottom:162px!important;right:56px!important}
@media (max-width:767px){
  .gb-la-launcher{right:5px;bottom:84px}
  .gb-la-panel{right:65px;bottom:20px;max-height:calc(100vh - 180px)}
  body.gb-la-p-ProductList.gb-la-n1 #All-Page-BackTop{bottom:148px!important;right:11px!important}
}
@media (max-width:480px){
  .gb-la-panel{inset:0;width:100%;height:100dvh;max-height:none;border-radius:0}
  html.gb-la-lock,html.gb-la-lock body{overflow:hidden}
  html.gb-la-lock .gb-la-launcher,html.gb-la-lock #All-Page-BackTop{visibility:hidden}
}

/* 新增：本次需求。聖誕粥寶寶，兩版位置 */
.gb-xmas-babyfood{position:fixed;bottom:24px;width:155px;height:208px;z-index:80;pointer-events:none}
.gb-xmas-babyfood.pos-right{right:92px}
.gb-xmas-babyfood.pos-left{left:24px}
@media (max-width:767px){.gb-xmas-babyfood{display:none}}

/* demo 面板（不是正式站的東西） */
.demo-panel{position:fixed;left:16px;top:132px;z-index:20000;width:232px;background:#fff;border:1px solid #e0e4e6;border-radius:8px;box-shadow:0 4px 16px rgba(0,0,0,.12);font-family:'Noto Sans TC','Microsoft JhengHei',sans-serif;font-size:14px;line-height:1.5;color:#1a1a1a}
.demo-panel .hd{display:flex;align-items:center;justify-content:space-between;padding:8px 12px;border-bottom:1px solid #e0e4e6;font-weight:700;cursor:pointer;user-select:none}
.demo-panel .hd span:last-child{color:#999;font-weight:400;font-size:12px}
.demo-panel.is-min .bd{display:none}
.demo-panel.is-min .hd{border-bottom:0}
.demo-panel .bd{padding:12px}
.demo-panel .grp+.grp{margin-top:12px}
.demo-panel .lbl{font-size:12px;color:#595757;margin-bottom:4px}
.demo-panel .seg{display:flex;flex-direction:column;gap:4px}
.demo-panel button.opt{display:block;width:100%;text-align:left;padding:8px 12px;border:1px solid #e0e4e6;border-radius:4px;background:#fff;font:inherit;color:#1a1a1a;cursor:pointer}
.demo-panel button.opt.on{border-color:#4ba83b;background:#eaf6e6;color:#3d8c30;font-weight:700}
</style>
'''

BODY = '''
<!-- 既有區塊：回頂端（_PartialLayoutHeader.cshtml） -->
<div id="All-Page-BackTop" style="display:none"><a href="javascript:void(0)"><i class="fa fa-angle-up" aria-hidden="true"></i></a></div>
<!-- 既有區塊：小幫手入口（正式站由 LayoutOpt 非同步建立；框裡的內容 demo 用截圖） -->
<button type="button" class="gb-la-launcher" aria-label="粥寶寶小幫手" aria-expanded="false"><img src="assets/launcher.webp" alt="粥寶寶小幫手"><span class="gb-la-x" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"></path></svg></span></button>
<div class="gb-la-panel" role="dialog" aria-label="粥寶寶小幫手"><img class="demo-shot" src="assets/helper-panel.png" alt="粥寶寶小幫手"><button type="button" class="demo-close" aria-label="關閉"></button></div>
<!-- 新增：本次需求。聖誕粥寶寶（正式站由 XmasBabyFood.js 建立） -->
<img class="gb-xmas-babyfood pos-right" src="assets/xmas-idle.webp" alt="" aria-hidden="true" width="155" height="208" draggable="false">

<!-- 既有區塊：冬季下雪（DEV-4137 的 _SeasonalDecoration.cshtml 載入 WinterSnow.js，demo 用同一支的複本） -->
<script src="assets/WinterSnow.js" defer></script>

<!-- demo 面板 -->
<div class="demo-panel">
  <div class="hd"><span>版位比較</span><span>收合</span></div>
  <div class="bd">
    <div class="grp"><div class="lbl">聖誕粥寶寶</div><div class="seg" data-key="pos">
      <button type="button" class="opt" data-val="right">A 設計指定：右下</button>
      <button type="button" class="opt" data-val="left">B 改到左下</button>
    </div></div>
    <div class="grp"><div class="lbl">粥寶寶小幫手</div><div class="seg" data-key="panel">
      <button type="button" class="opt" data-val="0">收起</button>
      <button type="button" class="opt" data-val="1">打開</button>
    </div></div>
  </div>
</div>

<script>
(function () {
  var q = new URLSearchParams(location.search);
  var state = { pos: q.get('pos') === 'left' ? 'left' : 'right', panel: q.get('panel') === '1' ? '1' : '0' };
  var launcher = document.querySelector('.gb-la-launcher');
  var panel = document.querySelector('.gb-la-panel');
  var baby = document.querySelector('.gb-xmas-babyfood');
  var backTop = document.getElementById('All-Page-BackTop');
  var GAP = 16;

  // A 版的避讓，邏輯同 XmasBabyFood.js 的 place()：右緣跟最左邊那個按鈕或小幫手框保持 16
  // B 版：商品欄左邊的空白放得下就站在那裡，右緣離商品 16；放不下才退回左下角 left 24
  var products = document.querySelector('.product-category .container-tw');
  function placeLeft() {
    if (!products) return;
    var r = products.getBoundingClientRect(), cs = getComputedStyle(products);
    var edge = r.left + (parseFloat(cs.paddingLeft) || 0);
    var base = parseFloat(getComputedStyle(baby).left) || 0;
    var w = baby.getBoundingClientRect().width;
    var want = edge - GAP - w;
    if (want > base) baby.style.left = want + 'px';
  }
  function place() {
    baby.style.right = '';
    baby.style.left = '';
    if (state.pos === 'left') { placeLeft(); return; }
    var base = parseFloat(getComputedStyle(baby).right) || 0;
    var w = baby.getBoundingClientRect().width;
    var vw = document.documentElement.clientWidth;
    var need = base;
    [launcher, panel, backTop].forEach(function (el) {
      if (getComputedStyle(el).display === 'none' || getComputedStyle(el).visibility === 'hidden') return;
      var r = el.getBoundingClientRect();
      if (!r.width) return;
      need = Math.max(need, vw - r.left + GAP);
    });
    if (need > base && need + w <= vw) baby.style.right = need + 'px';
  }
  function render() {
    baby.className = 'gb-xmas-babyfood pos-' + state.pos;
    var open = state.panel === '1';
    launcher.classList.toggle('is-open', open);
    launcher.setAttribute('aria-expanded', open ? 'true' : 'false');
    panel.classList.toggle('is-open', open);
    document.querySelectorAll('.demo-panel .seg').forEach(function (seg) {
      seg.querySelectorAll('.opt').forEach(function (b) { b.classList.toggle('on', b.dataset.val === state[seg.dataset.key]); });
    });
    place();
    var u = new URL(location.href);
    u.searchParams.set('pos', state.pos); u.searchParams.set('panel', state.panel);
    history.replaceState(null, '', u);
  }
  window.demoSet = function (s) { Object.assign(state, s); render(); };

  document.querySelectorAll('.demo-panel .opt').forEach(function (b) {
    b.addEventListener('click', function () { state[b.parentNode.dataset.key] = b.dataset.val; render(); });
  });
  document.querySelector('.demo-panel .hd').addEventListener('click', function () {
    var p = document.querySelector('.demo-panel'); p.classList.toggle('is-min');
    this.lastElementChild.textContent = p.classList.contains('is-min') ? '展開' : '收合';
  });
  launcher.addEventListener('click', function () { state.panel = state.panel === '1' ? '0' : '1'; render(); });
  panel.querySelector('.demo-close').addEventListener('click', function () { state.panel = '0'; render(); });
  backTop.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });
  function onScroll() { var show = window.scrollY > 300; if ((backTop.style.display !== 'none') !== show) { backTop.style.display = show ? 'block' : 'none'; place(); } }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', render);
  onScroll(); render();
})();
</script>
'''

for src, dst in PAGES:
    html = (HERE / src).read_text(encoding='utf-8')
    html = html.replace('<!DOCTYPE html>\n<html', '<!DOCTYPE html>\n<html', 1)
    html = re.sub(r'(<head[^>]*>)', lambda m: m.group(1) + '\n' + HEADER, html, count=1)
    html = html.replace('</head>', CSS + '</head>', 1)
    # 正式站的 font-awesome 字型沒開 CORS，demo 站讀不到，改用同版本的 cdnjs
    html = html.replace('https://greenbox.tw/Content/font-awesome/css/font-awesome.min.css',
                        'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/4.7.0/css/font-awesome.min.css')
    html, n = re.subn(r'<body[^>]*>', '<body class="gb-la-p-ProductList gb-la-n1">', html, count=1)
    assert n == 1, '找不到 <body>'
    idx = html.rfind('</body>')
    html = html[:idx] + BODY + html[idx:]
    out = HERE.parent / dst
    out.write_text(html, encoding='utf-8')
    print(out, len(html))
