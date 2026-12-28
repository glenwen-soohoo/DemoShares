/* 物件端介面（規劃：wwwroot/js/gb-canvas-object.js，伺服器自動插進每個物件的 head 最前面；demo 由物件自己引用）。
   物件只用 GBCanvas，不自己寫 postMessage。 */
(function () {
  var handlers = {};
  function send(t, p) { parent.postMessage({ v: 1, t: t, p: p || {} }, '*'); }
  window.GBCanvas = {
    on: function (name, fn) { (handlers[name] = handlers[name] || []).push(fn); },
    finish: function () { send('finish'); },
    cycle: function () { send('cycle'); },
    request: function (name, payload) { send('request', { name: name, payload: payload }); }
  };
  addEventListener('message', function (e) {
    if (e.source !== parent || !e.data || e.data.v !== 1) return;
    if (e.data.t === 'ping') return send('pong');
    (handlers[e.data.t] || []).forEach(function (fn) { fn(e.data.p); });
  });

  // 量物件自己每格花多久：包住 requestAnimationFrame，物件不用配合
  var raf = window.requestAnimationFrame.bind(window), cost = 0, gaps = 0, frames = 0, last = 0;
  window.requestAnimationFrame = function (fn) {
    return raf(function (t) { var s = performance.now(); try { fn(t); } finally { cost += performance.now() - s; } });
  };
  raf(function tick(t) {
    if (last) { gaps += t - last; frames++; }
    last = t;
    if (gaps >= 1000) { send('stats', { gap: gaps / frames, cost: cost / frames }); gaps = cost = frames = 0; }
    raf(tick);
  });
  addEventListener('error', function (e) { send('error', { message: String(e.message).slice(0, 100) }); });
  document.addEventListener('DOMContentLoaded', function () { send('ready', { width: innerWidth }); });
})();
