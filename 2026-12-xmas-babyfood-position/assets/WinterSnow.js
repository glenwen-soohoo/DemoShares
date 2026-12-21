/*
 * 冬季下雪（DEV-4137）：全畫面飄小雪，底部一條積雪。2027-02-01 23:59（台灣時間）自動停止。
 *
 * 由 Views/Shared/_SeasonalDecoration.cshtml 載入；哪幾頁呼叫、為什麼不放共用版型，見那支 partial。
 * 一定要用 defer 載入、不可移進 <head>：腳本一執行就把元素掛到 document.body，沒有 body 會丟錯。
 *
 * 粥寶產線頁的聖誕粥寶寶（XmasBabyFood.js）有自己的結束時間（2026-12-31），兩件的停止機制不同，不要合併成一份設定。
 * 2027-02-01 之後連同 _SeasonalDecoration 的呼叫一起移除（見 DEV-4137 的清理票）。
 *
 * 雪量與外觀數字（片數、大小、速度、顏色、積雪圖）照需求方提供的效果原樣，要調整先問需求方。
 * window.GBSnow 的 set('off' | 'light' | 'medium' | 'heavy')、count()、destroy() 是給驗收與測試手動用的入口，不接任何 UI。
 */
(function () {
  'use strict';
  var END = new Date('2027-02-01T23:59:59+08:00'); // 台灣時間，過了就不再下雪
  if (Date.now() > END.getTime()) return;
  if (window.GBSnow) window.GBSnow.destroy();
  // 蓋在頁面內容上，但低於頁首、側邊購物車與彈窗。
  // LayoutOpt 的內容區 .sb-site-container 是 position: relative; z-index: 1 的疊層，view 裡的元素對外一律等於 1，所以 90 已經在所有頁面內容上面。
  // 掛在 body 底下要在雪上面的：頁首 9999、側邊購物車 12000、浮動購物車 11000、彈窗 1000 以上、回頂端 #All-Page-BackTop 99。
  // 聖誕粥寶寶是 80，刻意比雪低（雪飄在牠前面、積雪蓋住腳邊）。要調高的話上限是 98，到 99 就會蓋住回頂端。
  var Z = 90;
  var AREA = { light: 26000, medium: 14000, heavy: 7000 }; // 每幾平方 px 一片雪，越小越密
  var level = 'light', flakes = [], raf = 0, last = 0, W = 0, H = 0;
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var cv = document.createElement('canvas');
  cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:' + Z;
  var ctx = cv.getContext('2d');

  var pile = document.createElement('div');
  pile.setAttribute('aria-hidden', 'true');
  pile.style.cssText = 'position:fixed;left:0;right:0;bottom:0;height:26px;pointer-events:none;z-index:' + Z +
    ';background:repeat-x left bottom/600px 26px url("data:image/svg+xml,' + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="26" viewBox="0 0 600 26"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#dbe8f5"/></linearGradient></defs><path d="M0 12C40 4 80 5 120 11S200 18 245 10 330 3 380 10 460 17 505 10 570 8 600 12V26H0Z" fill="url(#g)" stroke="#cfdeee" stroke-width="1"/></svg>') + '")';

  // 一顆雪的圖樣：極淡的藍白色、邊緣柔化，白底和照片上都看得到
  var dot = document.createElement('canvas'); dot.width = dot.height = 48;
  (function () {
    var c = dot.getContext('2d'), g = c.createRadialGradient(24, 22, 0, 24, 24, 24);
    g.addColorStop(0, '#f4f8fc'); g.addColorStop(.5, '#edf3f9'); g.addColorStop(.66, '#e3ecf5');
    g.addColorStop(.74, 'rgba(205,219,233,.35)'); g.addColorStop(1, 'rgba(205,219,233,0)');
    c.fillStyle = g; c.fillRect(0, 0, 48, 48);
  })();

  function make(anyY) {
    var r = 2.2 + Math.random() * 2.8;
    return { x: Math.random() * W, y: anyY ? Math.random() * H : -10, r: r,
      v: 22 + r * 9 + Math.random() * 12, sway: 8 + Math.random() * 18,
      p: Math.random() * 6.28, f: 0.4 + Math.random() * 0.6, a: 0.75 + Math.random() * 0.25 };
  }
  function fill() {
    var n = level === 'off' ? 0 : Math.min(160, Math.round(W * H / AREA[level]));
    while (flakes.length < n) flakes.push(make(true));
    flakes.length = n;
  }
  function size() {
    var d = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0);
    flakes.forEach(function (s) { if (s.x > W) s.x = Math.random() * W; });
    fill(); draw();
  }
  function draw() {
    ctx.clearRect(0, 0, W, H);
    flakes.forEach(function (s) {
      var x = s.x + Math.sin(s.p) * s.sway;
      ctx.globalAlpha = s.a;
      ctx.drawImage(dot, x - s.r * 1.5, s.y - s.r * 1.5, s.r * 3, s.r * 3);
    });
    ctx.globalAlpha = 1;
  }
  // 頁面一直開著跨過結束時間：每一格動畫與每次恢復播放都比一次，過了就整個拿掉
  function expired() {
    if (Date.now() <= END.getTime()) return false;
    destroy();
    if (window.GBSnow === api) window.GBSnow = undefined;
    return true;
  }
  function tick(t) {
    if (expired()) return;
    var dt = Math.min((t - last) / 1000, .05); last = t;
    flakes.forEach(function (s, i) {
      s.y += s.v * dt; s.p += s.f * dt;
      if (s.y > H + 10) flakes[i] = make(false);
    });
    draw(); raf = requestAnimationFrame(tick);
  }
  function play() {
    cancelAnimationFrame(raf); raf = 0;
    if (expired()) return;
    if (level !== 'off' && !still && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(tick); }
  }
  function set(l) { level = l; pile.style.display = l === 'off' ? 'none' : ''; fill(); draw(); play(); }
  function destroy() {
    cancelAnimationFrame(raf); cv.remove(); pile.remove();
    window.removeEventListener('resize', size); document.removeEventListener('visibilitychange', play);
  }
  var api = { set: set, destroy: destroy, count: function () { return flakes.length; } };
  document.body.appendChild(pile); document.body.appendChild(cv);
  window.addEventListener('resize', size); document.addEventListener('visibilitychange', play);
  window.GBSnow = api;
  size(); play();
})();
