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

  // 動作：待機 5 輪（一輪 30 格 × 80ms = 2.4 秒）接一次歡呼（90 格 × 80ms = 7.2 秒，最後幾格已經接回待機第一格的姿勢），再回到待機，一直重複。
  // 兩段是兩張動圖輪流換 src。換的時候都用新的 blob 網址：同一個網址換回來，瀏覽器會從上次停的那格接著播，姿勢會跳；新網址一定從第一格開始。
  // 計時從圖片 load 起算，跟動圖自己的時鐘對齊。分頁在背景時動圖不播，切回來從待機第一格重新開始。
  // 歡呼圖拿不到（網路錯誤、瀏覽器沒有 fetch）就一直待機，不影響頁面。
  var LOOP_MS = 30 * 80, IDLE_MS = 5 * LOOP_MS, CHEER_MS = 90 * 80;
  var blobs = null, blobUrl = '', firstLoadAt = 0;
  function show(blob, ms, next) {
    var old = blobUrl;
    blobUrl = URL.createObjectURL(blob);
    img.onload = function () { img.onload = null; clearTimeout(cycleTimer); cycleTimer = setTimeout(next, ms); };
    img.src = blobUrl;
    if (old) URL.revokeObjectURL(old);
  }
  function playIdle() { show(blobs.idle, IDLE_MS, playCheer); }
  function playCheer() { show(blobs.cheer, CHEER_MS, playIdle); }
  function getBlob(src) {
    return fetch(src).then(function (res) { if (!res.ok) throw new Error(String(res.status)); return res.blob(); });
  }
  function loadCheer() {
    if (still || !cheerSrc || typeof fetch !== 'function' || !window.URL || typeof URL.createObjectURL !== 'function') return;
    Promise.all([getBlob(idleSrc), getBlob(cheerSrc)]).then(function (b) {
      if (!alive) return;
      blobs = { idle: b[0], cheer: b[1] };
      if (document.hidden) return;
      // 第一次不換圖：等一開始那張待機圖播滿 5 輪（從它 load 起算的下一個 5 輪邊界）才接歡呼，畫面不會跳
      var since = firstLoadAt ? Date.now() - firstLoadAt : 0;
      clearTimeout(cycleTimer);
      cycleTimer = setTimeout(playCheer, IDLE_MS - (since % IDLE_MS));
    }, function () {});
  }
  function onVisibility() {
    check();
    if (!alive || !blobs) return;
    clearTimeout(cycleTimer);
    if (!document.hidden) playIdle();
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
    img.onload = null;
    img.remove();
    if (blobUrl) URL.revokeObjectURL(blobUrl);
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
