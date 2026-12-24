/* 每一頁共用的「現況／修改後」切換（僅供預覽，不是要開發的功能）。
   狀態放在網址 ?view=now，點到其他頁會跟著帶過去；沒帶就是修改後。
   只在某一邊出現的區塊掛 only-now 或 only-new。 */
var VIEW = (function () {
  var subs = [], now = new URLSearchParams(location.search).get('view') === 'now';
  var css = document.createElement('style');
  css.textContent =
    'body.is-now .only-new,body.is-new .only-now{display:none!important}' +
    '.devp .vsw{display:flex;gap:4px;margin:0 12px;padding:4px;background:#1f1f25;border-radius:4px}' +
    '.devp .vsw button{flex:1;margin:0;background:none;color:#ddd;font-size:14px;font-weight:700;line-height:24px;padding:4px 8px}' +
    '.devp .vsw button[aria-pressed=true]{background:#4ba83b;color:#fff}' +
    '.devp .vsw button:focus-visible{outline:2px solid #fff;outline-offset:-4px}' +
    '.devp .vtag{margin-left:4px;padding:0 4px;background:#4ba83b;border-radius:4px}.devp[open] .vtag{display:none}' +
    '@media print{.devp{display:none}}' +
    /* 等家前台手機版底部有固定選單，面板要往上讓 */
    '@media(max-width:1200px){body.lifted .devp{bottom:72px}}';
  document.head.appendChild(css);
  function cls() { document.body.classList.toggle('is-now', now); document.body.classList.toggle('is-new', !now); }
  function withView(url) {
    var a = url.split('#'), b = a[0].split('?'), q = new URLSearchParams(b[1] || '');
    q.delete('view'); if (now) q.set('view', 'now');
    var s = q.toString(); return b[0] + (s ? '?' + s : '') + (a[1] ? '#' + a[1] : '');
  }
  cls();
  var bar = document.createElement('div'); bar.className = 'vsw'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', '切換現況與修改後');
  var tag = document.createElement('span'); tag.className = 'vtag';
  if (document.querySelector('.rwd-bottom')) document.body.classList.add('lifted');
  bar.innerHTML = '<button type="button" data-now="1">現況</button><button type="button" data-now="">修改後</button>';
  function draw() { [].forEach.call(bar.children, function (b) { b.setAttribute('aria-pressed', String(!!b.dataset.now === now)); }); tag.textContent = now ? '現況' : '修改後'; }
  bar.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || !!b.dataset.now === now) return;
    now = !!b.dataset.now; cls(); draw();
    try { history.replaceState(null, '', withView(location.pathname + location.search + location.hash)); } catch (x) { /* 直接開檔案時有些瀏覽器不給改網址，畫面照樣切換 */ }
    subs.forEach(function (f) { f(); });
  });
  /* 切換放在情境面板最上面；面板收合時，標題列仍看得到現在是哪一邊 */
  function mount(el) {
    var s = el.querySelector('summary'); s.appendChild(tag); s.after(bar);
    /* 後台頁預設收合，展開會蓋住訂單欄位。自己點過展開或收合，換頁就照那次的 */
    var keep = null; try { keep = sessionStorage.getItem('baby-period-panel'); } catch (x) { /* 不能存就用預設 */ }
    el.open = innerWidth >= 992 && (keep ? keep === '1' : el.open);
    s.addEventListener('click', function () { try { sessionStorage.setItem('baby-period-panel', el.open ? '0' : '1'); } catch (x) { /* 同上 */ } });
  }
  draw();
  var dev = document.querySelector('.devp'); if (dev) mount(dev);
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]'), h = a && a.getAttribute('href');
    if (h && /^[^:\/#?]+\.html/.test(h) && h !== 'index.html') a.setAttribute('href', withView(h));
  }, true);
  return { get now() { return now; }, on: function (f) { subs.push(f); }, url: withView, mount: mount };
})();
