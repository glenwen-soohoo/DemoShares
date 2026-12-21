/*
 * 聖誕粥寶寶（DEV-4137）：粥寶產線頁左下角固定一隻會動的聖誕粥寶寶，2026-12-31 23:59（台灣時間）自動消失。只放電腦版。
 *
 * 由 Views/Shared/_XmasBabyFood.cshtml 載入，只有 Products/Kitchenette 呼叫那支 partial。大小、預設位置、z-index 寫在那支 partial 的樣式；
 * 畫面夠寬時這裡把粥寶寶移到商品欄左邊的空白（見下方 place）。粥寶寶點不到、沒有 hover 效果（樣式 pointer-events: none）。
 * 三張圖的網址（含版本號）由 <script data-idle data-cheer data-still> 傳進來：待機動圖、歡呼動圖、減少動態效果時用的靜止圖。
 *
 * 一定要用 defer 載入、不可移進 <head>：要掛到 document.body，也要靠 document.currentScript 讀網址。
 *
 * 冬季下雪（WinterSnow.js）有自己的結束時間（2027-02-01），兩件的停止機制不同（雪靠動畫迴圈，這裡靠計時器），不要合併成一份設定。
 * 結束後移除（見 DEV-4137 的清理票）。
 * window.GBXmasBabyFood.destroy() 是給驗收與測試手動用的入口，不接任何 UI。
 */
(function () {
  'use strict';
  var END = new Date('2026-12-31T23:59:59+08:00'); // 台灣時間，過了就不出現（連圖都不下載）
  if (Date.now() > END.getTime()) return;
  var script = document.currentScript;
  var idleSrc = script && script.getAttribute('data-idle');
  var cheerSrc = script && script.getAttribute('data-cheer');
  var stillSrc = script && script.getAttribute('data-still');
  if (!idleSrc) return;
  // 手機版不放。分界 767 跟 partial 樣式、_PartialLayoutHeader 相同；載入時就是手機寬度就整個不建，圖也不下載
  if (window.matchMedia && window.matchMedia('(max-width: 767px)').matches) return;
  if (window.GBXmasBabyFood) window.GBXmasBabyFood.destroy();

  var still = !!(stillSrc && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var timer = 0, frame = 0, cycleTimer = 0, alive = true;
  var img = document.createElement('img');
  img.className = 'gb-xmas-babyfood';
  img.setAttribute('alt', '');
  img.setAttribute('aria-hidden', 'true');
  img.setAttribute('width', '170');
  img.setAttribute('height', '208');
  img.setAttribute('decoding', 'async');
  img.setAttribute('draggable', 'false');

  // 站到商品欄左邊的空白，右緣離商品卡 GAP；空白放不下（視窗約 1460 寬以下）就留在樣式的 left（左下角），這時會蓋到一點商品，需求方接受。
  // 商品欄由 product-category.js（React）晚一點才畫出來，裡面幾個 .container-tw 是同寬置中的欄位，左緣加 padding 取最大值就是商品卡的左緣。
  var GAP = 16;
  function px(v) { var n = parseFloat(v); return isNaN(n) ? null : n; }
  function place() {
    img.style.left = '';
    var own = window.getComputedStyle(img);
    var base = px(own.left), width = px(own.width);
    if (base === null || width === null) return;
    var cols = document.querySelectorAll('.product-category .container-tw'), edge = null;
    for (var i = 0; i < cols.length; i++) {
      var left = cols[i].getBoundingClientRect().left + (px(window.getComputedStyle(cols[i]).paddingLeft) || 0);
      if (edge === null || left > edge) edge = left;
    }
    if (edge === null) return;
    var want = edge - GAP - width;
    if (want > base) img.style.left = want + 'px';
  }
  // 視窗縮放、商品欄畫出來或改變大小時重算，同一個畫格只算一次。分頁在背景時 requestAnimationFrame 不會跑，直接算。
  function requestPlace() {
    if (document.hidden) { place(); return; }
    if (frame) return;
    frame = requestAnimationFrame(function () { frame = 0; place(); });
  }
  var resizeObserver = null;
  function watch() {
    var list = document.getElementById('product-category');
    if (list && typeof ResizeObserver === 'function') {
      resizeObserver = new ResizeObserver(requestPlace);
      resizeObserver.observe(list);
    }
  }

  // 動作：先播待機（一輪 30 格 × 80ms = 2.4 秒），播到一輪結束時換成歡呼（90 格 × 80ms = 7.2 秒，最後幾格已經接回待機第一格的姿勢），
  // 之後換回待機一直循環，整頁只歡呼一次。需求方要客人進來 3～5 秒內看到歡呼。
  // 換圖直接改 src、不用 fetch：直接開本機 html 檔（file://）時 fetch 讀不到同資料夾的檔案，離線檢視會一直待機。
  // 動圖要到第一次顯示才從第一格開始播，所以兩張圖先用不放進畫面的 Image 下載好。換回待機時用加了參數的網址，瀏覽器當成另一張圖、
  // 從第一格播，才接得上歡呼的最後一格；用原網址會接著原本待機圖播到的那格，姿勢會跳。代價是待機圖多下載一次。
  // 計時從圖片 load 起算。分頁在背景時不排歡呼，切回來還沒歡呼就排到下一輪結束。歡呼圖抓不到就一直待機，不影響頁面；
  // 換上去才失敗就馬上換回待機，歡呼動圖本身會無限循環，不換回去會一直歡呼。
  var LOOP_MS = 30 * 80, CHEER_MS = 90 * 80;
  var firstLoadAt = 0, ready = 0, cheered = false, idleAgainSrc = '';
  function scheduleCheer() {
    if (!alive || cheered || ready < 2 || document.hidden) return;
    var since = firstLoadAt ? Date.now() - firstLoadAt : 0;
    clearTimeout(cycleTimer);
    cycleTimer = setTimeout(playCheer, LOOP_MS - (since % LOOP_MS)); // 接在待機一輪的邊界上，畫面不會跳
  }
  function playCheer() {
    cheered = true;
    img.onload = function () {
      img.onload = img.onerror = null;
      cycleTimer = setTimeout(function () { img.src = idleAgainSrc; }, CHEER_MS);
    };
    img.onerror = function () { img.onload = img.onerror = null; img.src = idleAgainSrc; };
    img.src = cheerSrc;
  }
  function preload(src) {
    var pre = new Image();
    pre.onload = function () { ready++; scheduleCheer(); };
    pre.src = src;
  }
  function loadCheer() {
    if (still || !cheerSrc) return;
    idleAgainSrc = idleSrc + (idleSrc.indexOf('?') < 0 ? '?' : '&') + 'again=1';
    preload(cheerSrc);
    preload(idleAgainSrc);
  }
  function onVisibility() {
    check();
    if (!alive || cheered) return;
    if (document.hidden) clearTimeout(cycleTimer);
    else scheduleCheer();
  }

  // 頁面開著跨過結束時間：計時器排到剛過結束的那一毫秒；背景分頁的計時器會被瀏覽器延後，所以切回前景時再補查一次。
  // 計時器偶爾會早幾毫秒觸發，還沒過就重排一次，不能直接 return，否則粥寶寶會留到重新整理。
  // setTimeout 上限約 24.8 天（2147483647 ms），超過會立刻觸發，所以要封頂。
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(check, Math.min(END.getTime() - Date.now() + 1, 2147483647));
  }
  function check() {
    if (Date.now() <= END.getTime()) { schedule(); return; }
    destroy();
    if (window.GBXmasBabyFood === api) window.GBXmasBabyFood = undefined;
  }
  function destroy() {
    alive = false;
    clearTimeout(timer);
    clearTimeout(cycleTimer);
    cancelAnimationFrame(frame);
    if (resizeObserver) resizeObserver.disconnect();
    img.onload = img.onerror = null;
    img.remove();
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('resize', requestPlace);
    window.removeEventListener('load', requestPlace);
  }
  var api = { destroy: destroy };

  img.onload = function () { img.onload = null; firstLoadAt = Date.now(); };
  img.src = still ? stillSrc : idleSrc;
  document.body.appendChild(img);
  place();
  watch();
  schedule();
  loadCheer();
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('resize', requestPlace);
  window.addEventListener('load', requestPlace);
  window.GBXmasBabyFood = api;
})();
