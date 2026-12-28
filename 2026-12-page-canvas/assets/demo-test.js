/* demo 測試面板：引導三個手勢、量效能、整理結果。不會把資料送到任何地方。 */
(function () {
  var NAMES = { mascot: '粥寶寶', petals: '花瓣', heavy: '過重測試' };
  var steps = [
    { key: 'tap', text: '點一下粥寶寶', state: '' },
    { key: 'product', text: '點粥寶寶旁邊的商品', state: '' },
    { key: 'scroll', text: '手指從粥寶寶身上往上滑', state: '' },
    { key: 'perf', text: '量效能（約 40 秒）', state: '' }
  ];
  var perf = '', notes = [], productClicks = 0, measuring = false, $ = function (s) { return root.querySelector(s); };
  var root = document.createElement('section'); root.className = 'dt is-min'; root.setAttribute('aria-label', '手機測試');
  root.innerHTML = '<button type="button" class="dt-hd"><b></b><span></span></button><div class="dt-bd"><ol></ol><div class="dt-sw"></div><button type="button" class="dt-go">量效能</button><pre hidden></pre><button type="button" class="dt-sub" hidden>複製結果</button></div>';
  document.body.appendChild(root);
  var toast = document.createElement('div'); toast.className = 'dt-toast'; toast.setAttribute('role', 'status'); document.body.appendChild(toast);
  function say(t) { toast.textContent = t; toast.classList.add('on'); clearTimeout(say.t); say.t = setTimeout(function () { toast.classList.remove('on'); }, 1400); }
  function set(key, state, cls) { var s = steps.filter(function (x) { return x.key === key; })[0]; if (s.cls === 'ok' && key !== 'perf') return; s.state = state; s.cls = cls; render(); }

  function device() {
    var u = navigator.userAgent, m;
    var os = (m = u.match(/OS (\d+[_\d]*) like Mac/)) ? 'iOS ' + m[1].replace(/_/g, '.') : (m = u.match(/Android [\d.]+/)) ? m[0] : '電腦';
    var br = /Line\//i.test(u) ? 'LINE 內建瀏覽器' : /CriOS|Chrome\//.test(u) ? 'Chrome' : /FxiOS|Firefox/.test(u) ? 'Firefox' : /Safari/.test(u) ? 'Safari' : '其他瀏覽器';
    return os + '，' + br + '，' + innerWidth + '×' + innerHeight;
  }
  function render() {
    var done = steps.filter(function (s) { return s.cls; }).length, next = steps.filter(function (s) { return !s.cls; })[0];
    $('.dt-hd b').textContent = measuring ? measuring : next ? (steps.indexOf(next) + 1) + '. ' + next.text : '測完了，請截圖或複製結果';
    $('.dt-hd span').textContent = root.classList.contains('is-min') ? '展開' : '收合';
    $('ol').innerHTML = steps.map(function (s) { return '<li class="' + (s.cls || '') + '"><span>' + s.text + '</span><em>' + (s.state || '還沒測') + '</em></li>'; }).join('');
    var on = PageCanvas.live();
    $('.dt-sw').innerHTML = PAGE_CANVAS.map(function (c) { return '<button type="button" data-id="' + c.id + '" aria-pressed="' + (on.indexOf(c.id) >= 0) + '">' + NAMES[c.id] + '</button>'; }).join('');
    $('.dt-go').disabled = !!measuring || !on.length;
    $('.dt-sub').hidden = $('pre').hidden = !done && !notes.length;
    $('pre').textContent = [device() + (matchMedia('(prefers-reduced-motion: reduce)').matches ? '，已開減少動態效果' : '')]
      .concat(steps.map(function (s) { return s.text + '：' + (s.state || '還沒測'); }), perf ? [perf] : [], notes).join('\n');
  }
  $('.dt-hd').addEventListener('click', function () { root.classList.toggle('is-min'); render(); });
  $('.dt-sw').addEventListener('click', function (e) {
    var id = e.target.dataset.id; if (!id || measuring) return;
    if (PageCanvas.live().indexOf(id) >= 0) PageCanvas.unmount(id); else PageCanvas.mount(id);
    render();
  });
  $('.dt-sub').addEventListener('click', function () {
    var t = $('pre').textContent;
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { say('已複製'); }, function () { say('這個瀏覽器不能複製，請截圖'); });
  });

  // 手勢一、二：demo 不跳頁，只記錄點到誰
  document.addEventListener('click', function (e) {
    if (root.contains(e.target)) return;
    var a = e.target.closest('a,button'); if (!a || a.classList.contains('gb-canvas-hit') || a.closest('.gb-la-launcher,#All-Page-BackTop')) return;
    e.preventDefault(); e.stopPropagation();
    var p = a.closest('[data-restock-product]'); if (!p) return;
    productClicks++; say('點到商品：' + p.querySelector('h4').textContent.trim()); set('product', '點得到', 'ok');
  }, true);
  addEventListener('gbcanvas:request', function (e) {
    if (e.detail.name !== 'demo.clicked' || measuring) return;
    var before = tapStart; setTimeout(function () { productClicks > before ? set('tap', '商品也被點到了', 'bad') : set('tap', '有反應', 'ok'); }, 300);
  });
  var tapStart = 0;
  addEventListener('pointerdown', function () { tapStart = productClicks; }, { passive: true });

  // 手勢三
  document.addEventListener('touchstart', function (e) {
    if (!e.target.classList || !e.target.classList.contains('gb-canvas-hit') || measuring) return;
    var y0 = scrollY, t0 = e.touches[0].clientY, moved = 0;
    e.target.addEventListener('touchmove', function m(ev) { moved = Math.max(moved, Math.abs(ev.touches[0].clientY - t0)); }, { passive: true });
    setTimeout(function () { var d = Math.abs(scrollY - y0); if (d >= 60) set('scroll', '捲得動', 'ok'); else if (moved >= 60) set('scroll', '捲不動', 'bad'); }, 1200);
  }, { passive: true });
  addEventListener('wheel', function (e) {
    if (!e.target.classList || !e.target.classList.contains('gb-canvas-hit')) return;
    var y0 = scrollY; setTimeout(function () { if (Math.abs(scrollY - y0) >= 40) set('scroll', '捲得動', 'ok'); }, 500);
  }, { passive: true });

  // 量效能：同一支手機比較「沒放」與「有放」，跑三輪取中間值
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function mid(a) { return a.slice().sort(function (x, y) { return x - y; })[1]; }
  $('.dt-go').addEventListener('click', async function () {
    var ids = PageCanvas.live(), R = [], hidden = false, onHide = function () { hidden = true; };
    document.addEventListener('visibilitychange', onHide); root.classList.add('is-min'); PageCanvas.hold(true);
    for (var i = 0; i < 3; i++) {
      measuring = '量測中，請不要碰螢幕（' + (i + 1) + '／3）'; render();
      ids.forEach(PageCanvas.unmount); await wait(600);
      var a = await PageCanvas.sample(3500);
      ids.forEach(PageCanvas.mount); await wait(1800);
      var poke = setInterval(PageCanvas.poke, 1500), b = await PageCanvas.sample(7000); clearInterval(poke);
      R.push({ base: a.gap, gap: b.gap, stalls: b.stalls - a.stalls, cost: Math.max.apply(0, ids.map(function (id) { var s = PageCanvas.stats(id); return s ? s.cost : 999; })) });
    }
    document.removeEventListener('visibilitychange', onHide); measuring = false; PageCanvas.hold(false);
    var pick = function (k) { return mid(R.map(function (r) { return r[k]; })); }, base = pick('base'), gap = pick('gap'), stalls = Math.max(0, pick('stalls')), cost = pick('cost');
    var ok = gap - base <= 4 && stalls <= 2 && cost <= 8, bad = hidden || base > 25;
    perf = '放了：' + ids.map(function (id) { return NAMES[id]; }).join('、') + '\n每格間隔：沒放 ' + base.toFixed(1) + '、有放 ' + gap.toFixed(1) + ' 毫秒\n多出的停頓：' + stalls + ' 次\n物件每格運算：' + (cost === 999 ? '沒有回報' : cost.toFixed(1) + ' 毫秒');
    if (bad) set('perf', hidden ? '中途離開，請重量' : '頁面本身太慢，請重量', 'bad'); else set('perf', ok ? '通過' : '沒過', ok ? 'ok' : 'bad');
    root.classList.remove('is-min'); render();
  });

  function note(t) { if (notes[notes.length - 1] !== t) notes.push(t); render(); }
  addEventListener('gbcanvas:low', function (e) { if (!measuring) { note(NAMES[e.detail.id] + '：太吃效能，已要求減量'); } });
  addEventListener('gbcanvas:removed', function (e) { note(NAMES[e.detail.id] + '：' + e.detail.why + '，已自動移除'); say(NAMES[e.detail.id] + '已自動移除'); });
  addEventListener('gbcanvas:error', function (e) { note(NAMES[e.detail.id] + '：程式錯誤 ' + e.detail.message); });
  addEventListener('gbcanvas:ready', function (e) { if (Math.abs(e.detail.width - e.detail.expect) > 2) note(NAMES[e.detail.id] + '：框的寬度不對，應為 ' + e.detail.expect + '、實際 ' + e.detail.width); });
  ['ready', 'loaded'].forEach(function (n) { addEventListener('gbcanvas:' + n, function () { if (!measuring) render(); }); });
  render();
})();
