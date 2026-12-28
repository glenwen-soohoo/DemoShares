/* 畫布（規劃：HuashanCRM/Scripts/Web/PageCanvas.js）：建立隔離 iframe、轉送點擊與座標、看著效能、必要時收掉物件。
   window.PAGE_CANVAS 是擺放設定，正式版由伺服器輸出。 */
(function () {
  var SLOW_MS = 40, live = {}, events = [];
  function emit(name, detail) { events.push(name); dispatchEvent(new CustomEvent('gbcanvas:' + name, { detail: detail || {} })); }
  function post(o, t, p) { if (o.frame.contentWindow) o.frame.contentWindow.postMessage({ v: 1, t: t, p: p || {} }, '*'); }

  function mount(cfg) {
    if (live[cfg.id]) return;
    var f = document.createElement('iframe'), l = cfg.layout, o = { cfg: cfg, frame: f, loads: 0, stats: null, pong: performance.now(), low: false };
    f.setAttribute('sandbox', 'allow-scripts'); // 絕不能加 allow-same-origin，加了物件就讀得到產品頁與會員資料
    f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1;
    f.style.cssText = 'position:fixed;border:0;background:transparent;color-scheme:light;pointer-events:none;z-index:' + (70 + cfg.zOrder) + ';' +
      (l.fullPage ? 'left:0;top:0;width:100%;height:100%' : 'left:' + l.left + 'px;bottom:' + l.bottom + 'px;width:' + l.width + 'px;height:' + l.height + 'px');
    f.addEventListener('load', function () { if (++o.loads > 1) { unmount(cfg.id); emit('removed', { id: cfg.id, why: '物件自己換頁' }); } });
    f.src = 'objects/' + cfg.id + '/index.html';
    document.body.appendChild(f); live[cfg.id] = o;
    if (cfg.interaction === 'self') o.hit = hitArea(o);
  }
  function unmount(id) { var o = live[id]; if (!o) return; delete live[id]; o.frame.remove(); if (o.hit) o.hit.remove(); }

  // 物件的 iframe 不接手指，由產品頁放一塊橢圓透明按鈕再轉送：不擋旁邊商品，手機捲動也照常
  function hitArea(o) {
    var l = o.cfg.layout, h = o.cfg.hit, b = document.createElement('button');
    b.type = 'button'; b.className = 'gb-canvas-hit'; b.setAttribute('aria-label', o.cfg.name);
    b.style.cssText = 'position:fixed;margin:0;padding:0;border:0;background:transparent;border-radius:50%;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;z-index:' + (70 + o.cfg.zOrder) +
      ';left:' + (l.left + l.width * h.x) + 'px;bottom:' + (l.bottom + l.height * (1 - h.y - h.h)) + 'px;width:' + l.width * h.w + 'px;height:' + l.height * h.h + 'px';
    function relay(type) { return function (e) { var r = o.frame.getBoundingClientRect(); post(o, 'pointer', { type: type, x: e.clientX - r.left, y: e.clientY - r.top }); }; }
    b.addEventListener('click', relay('click'));
    b.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') relay('enter')(e); });
    b.addEventListener('pointerleave', relay('leave'));
    document.body.appendChild(b); return b;
  }

  function each(fn) { Object.keys(live).forEach(function (k) { if (live[k]) fn(live[k]); }); }
  function follow(type, x, y) { each(function (o) { if (o.cfg.interaction === 'follow') post(o, 'pointer', { type: type, x: x, y: y }); }); }
  var wait = null;
  function move(x, y) { if (!wait) requestAnimationFrame(function () { follow('move', wait[0], wait[1]); wait = null; }); wait = [x, y]; }
  addEventListener('pointerdown', function (e) { follow('down', e.clientX, e.clientY); }, { passive: true });
  addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') move(e.clientX, e.clientY); }, { passive: true });
  addEventListener('touchmove', function (e) { move(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
  document.addEventListener('visibilitychange', function () { each(function (o) { post(o, document.hidden ? 'pause' : 'resume'); o.pong = performance.now(); }); });

  addEventListener('message', function (e) {
    each(function (o) { // 隔離後的來源網域是 null，只能比對是不是自己建的那個框
      if (e.source !== o.frame.contentWindow || !e.data || e.data.v !== 1) return;
      var p = e.data.p;
      if (e.data.t === 'ready') { o.pong = performance.now(); post(o, 'init', { device: innerWidth < 768 ? 'mobile' : 'desktop' }); emit('ready', { id: o.cfg.id, width: p.width, expect: o.frame.offsetWidth }); }
      if (e.data.t === 'pong') o.pong = performance.now();
      if (e.data.t === 'stats') { o.stats = p; o.pong = performance.now(); }
      if (e.data.t === 'request') emit('request', { id: o.cfg.id, name: p.name });
      if (e.data.t === 'error') emit('error', { id: o.cfg.id, message: p.message });
    });
  });

  // 頁面格距：每格間隔幾毫秒，越小越順
  function sample(ms) {
    return new Promise(function (done) {
      var a = [], last = 0, start = performance.now();
      requestAnimationFrame(function f(t) {
        if (last) a.push(t - last); last = t;
        if (performance.now() - start < ms) return requestAnimationFrame(f);
        done({ gap: a.reduce(function (x, y) { return x + y; }, 0) / (a.length || 1), stalls: a.filter(function (g) { return g > 50; }).length });
      });
    });
  }

  var slow = 0, busy = false;
  function pause(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  async function watch() {
    for (;;) {
      if (document.hidden || busy || !Object.keys(live).length) { slow = 0; await pause(1000); continue; }
      each(function (o) { post(o, 'ping'); });
      var s = await sample(2000);
      if (document.hidden || busy) continue;
      emit('sample', s);
      var worst = null;
      each(function (o) {
        if (performance.now() - o.pong > 5000 && o.loads) { unmount(o.cfg.id); return emit('removed', { id: o.cfg.id, why: '沒有回應' }); }
        if (o.stats && (!worst || o.stats.cost > worst.stats.cost)) worst = o;
      });
      // Chrome 上隔離的物件共用一個程序：一個過重，其他物件會一起變慢、產品頁卻很順，所以物件自己的格距也要看，而且只追究最重的那個
      var objectSlow = worst && worst.stats.gap > SLOW_MS;
      slow = s.gap > SLOW_MS || objectSlow ? slow + 1 : 0;
      if (slow >= 2 && worst) {
        if (!worst.low) { worst.low = true; post(worst, 'quality', { level: 'low' }); emit('low', { id: worst.cfg.id }); }
        else { unmount(worst.cfg.id); emit('removed', { id: worst.cfg.id, why: s.gap > SLOW_MS ? '頁面變慢' : '太重，拖慢其他物件' }); slow = 0; }
      }
    }
  }

  window.PageCanvas = {
    mount: function (id) { mount(window.PAGE_CANVAS.filter(function (c) { return c.id === id; })[0]); },
    unmount: unmount, sample: sample, live: function () { return Object.keys(live); },
    stats: function (id) { return live[id] && live[id].stats; },
    poke: function () { follow('down', innerWidth * Math.random(), innerHeight * Math.random()); each(function (o) { if (o.cfg.interaction === 'self') post(o, 'pointer', { type: 'click', x: 1, y: 1 }); }); },
    hold: function (v) { busy = v; }
  };
  // 頁面載完、有空檔才開始放，由後往前
  addEventListener('load', async function () {
    await new Promise(function (r) { window.requestIdleCallback ? requestIdleCallback(r, { timeout: 3000 }) : setTimeout(r, 800); });
    var q = window.PAGE_CANVAS.filter(function (c) { return c.display; }).sort(function (a, b) { return a.zOrder - b.zOrder; });
    for (var i = 0; i < q.length; i++) { mount(q[i]); await pause(500); }
    emit('loaded'); watch();
  });
})();
