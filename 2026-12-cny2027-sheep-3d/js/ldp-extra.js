/* 活動頁試作上面多加的三件事。試作的 ldp/js/ 沒有改，這支排在 main.js 後面載入，只在外面接：
   1. 點籤筒也能求籤、點拉霸機也能拉（等於替你按了那顆按鈕，能不能玩、玩過了要顯示什麼，都照按鈕原本的規則）
   2. 求籤時替籤筒外面那一層加上狀態（.is-drawing、.is-out），樣式用它把背景壓暗、把抽到的籤放大（css/ldp-art.css）
   3. 累積天數：一天一個蔬果排在上面那一排，滿七天整排裝進竹籃。
      天數讀 main.js 寫進 #days-n 的數字，不另外存；籃子幾個、幾天一籃、加碼幾點都讀 CNY_DATA
   另外：試作面板上「累積天數」那一排數字（預覽模式才有）。 */
(function () {
  var D = window.CNY_DATA, S = window.CNY_API;
  var $ = function (id) { return document.getElementById(id); };
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ───────── 點籤筒、點拉霸機 ───────── */
  var kujiBox = $('kuji-box'), kujiBtn = $('kuji-btn'), machine = $('machine'), slotBtn = $('slot-btn');
  // 綿羊走到前面擋住時，點的是羊（戳牠），不要順便求籤或拉霸
  var onSheep = function (e) {
    var sheep = window.sheepDemo;
    return !!(sheep && sheep.hitTest && sheep.hitTest(e.clientX, e.clientY));
  };
  if (kujiBox && kujiBtn) {
    kujiBox.addEventListener('click', function (e) { if (!onSheep(e)) kujiBtn.click(); });
  }
  if (machine && slotBtn) {
    machine.addEventListener('click', function (e) {
      if (e.target.closest('#slot-btn, #lever')) return;       // 按鈕與拉桿自己會處理
      if (!onSheep(e)) slotBtn.click();
    });
  }

  /* ───────── 求籤的狀態帶到外面那一層 ───────── */
  var scene = kujiBox && kujiBox.closest('.kuji-scene');
  if (scene) {
    new MutationObserver(function () {
      var out = kujiBox.classList.contains('is-out');
      scene.classList.toggle('is-out', out);
      scene.classList.toggle('is-drawing', out || kujiBox.classList.contains('is-shaking'));
    }).observe(kujiBox, { attributes: true, attributeFilter: ['class'] });
  }

  /* ───────── 累積天數：蔬果與竹籃 ───────── */
  // 一週七天各一種。圖是 JS 放上去的，路徑寫完整字串（活動頁系統不會替 JS 裡拼出來的路徑搬圖）
  var DAY_ICONS = [
    { src: 'img/art/day-orange.webp', alt: '橘子' },
    { src: 'img/art/day-apple.webp', alt: '蘋果' },
    { src: 'img/art/day-strawberry.webp', alt: '草莓' },
    { src: 'img/art/day-pineapple.webp', alt: '鳳梨' },
    { src: 'img/art/day-cabbage.webp', alt: '白菜' },
    { src: 'img/art/day-radish.webp', alt: '白蘿蔔' },
    { src: 'img/art/day-fish.webp', alt: '魚' }
  ];
  var tray = $('days-tray'), baskets = $('days-baskets'), daysEl = $('days-n'), modal = $('modal');
  if (tray && baskets && daysEl && D) {
    var EVERY = D.CHECKIN.bonusEvery;                                   // 幾天裝一籃
    var TOTAL = Math.round((Date.parse(D.PERIOD.end) - Date.parse(D.PERIOD.start)) / 864e5) + 1;   // 活動總共幾天
    var BASKETS = Math.floor(TOTAL / EVERY);                            // 總共幾個籃子
    var shown = null;            // 畫面上現在是幾天
    var running = [];            // 正在跑的動畫

    var slotHTML = function (i, on) {
      var ic = DAY_ICONS[i % DAY_ICONS.length];
      return on ? '<li class="is-on"><img src="' + ic.src + '" alt="' + ic.alt + '"></li>' : '<li></li>';
    };
    // 畫出 n 天的樣子。filled 有給的話，上面那一排先照它畫（滿七天、還沒裝籃的那一瞬間用）
    var draw = function (n, filled, fullBaskets) {
      var done = Math.min(BASKETS, Math.floor(n / EVERY));
      var extra = n >= BASKETS * EVERY;                                 // 籃子都滿了：剩下的天數排在上面，位置只剩活動剩下的那幾天
      var slots = extra ? TOTAL - BASKETS * EVERY : EVERY;
      var on = filled != null ? filled : extra ? Math.min(n - BASKETS * EVERY, slots) : n % EVERY;
      if (filled != null) slots = EVERY;
      var html = '';
      for (var i = 0; i < slots; i++) html += slotHTML(i, i < on);
      tray.innerHTML = html;
      tray.hidden = slots === 0;
      var full = fullBaskets != null ? fullBaskets : done;
      html = '';
      for (var b = 1; b <= BASKETS; b++) {
        html += '<li class="' + (b <= full ? 'is-full' : '') + '"><b>' + (b * EVERY) + ' 天</b>+' + D.CHECKIN.bonus + ' 點</li>';
      }
      baskets.innerHTML = html;
    };
    var stop = function () {
      running.forEach(function (a) { try { a.cancel(); } catch (e) { /* 已經結束 */ } });
      running = [];
    };
    var play = function (el, frames, opts) {
      var a = el.animate(frames, opts);
      running.push(a);
      return a.finished.catch(function () { /* 被取消：後面會直接畫出最後的樣子 */ });
    };

    // 多一天：新的那一個蔬果跳出來；剛好滿一籃的話，整排飛進籃子、籃子變滿
    var addOne = function (n) {
      var weekDone = n % EVERY === 0 && n <= BASKETS * EVERY;
      if (!weekDone) {
        draw(n);
        var ons = tray.querySelectorAll('li.is-on img');
        var last = ons.length ? ons[ons.length - 1] : null;
        if (last) play(last, [{ transform: 'scale(0)' }, { transform: 'scale(1.25)', offset: 0.7 }, { transform: 'scale(1)' }], { duration: 420, easing: 'ease-out' });
        return;
      }
      var k = n / EVERY;                                                // 這次裝滿的是第幾籃
      draw(n, EVERY, k - 1);                                            // 先畫成「七個排滿、籃子還空著」
      var imgs = Array.prototype.slice.call(tray.querySelectorAll('img'));
      var target = baskets.children[k - 1];
      var tr = target.getBoundingClientRect();
      var tx = tr.left + tr.width / 2, ty = tr.top + tr.width * 0.55;    // 籃口大約的位置
      var pop = play(imgs[imgs.length - 1], [{ transform: 'scale(0)' }, { transform: 'scale(1.25)', offset: 0.7 }, { transform: 'scale(1)' }], { duration: 420, easing: 'ease-out' });
      pop.then(function () {
        return Promise.all(imgs.map(function (img, i) {
          var r = img.getBoundingClientRect();
          var dx = tx - (r.left + r.width / 2), dy = ty - (r.top + r.height / 2);
          return play(img, [
            { transform: 'translate(0, 0) scale(1)', opacity: 1 },
            { transform: 'translate(' + (dx * 0.5) + 'px, ' + (dy * 0.5 - 28) + 'px) scale(.9)', opacity: 1, offset: 0.5 },
            { transform: 'translate(' + dx + 'px, ' + dy + 'px) scale(.35)', opacity: 0 }
          ], { duration: 520, delay: 200 + i * 70, easing: 'ease-in', fill: 'forwards' });
        }));
      }).then(function () {
        if (shown !== n) return;                                        // 中途天數又變了：那一次會自己畫
        stop();
        draw(n);
        var el = baskets.children[k - 1];
        if (el) play(el, [{ transform: 'scale(1)' }, { transform: 'scale(1.14)', offset: 0.5 }, { transform: 'scale(1)' }], { duration: 380, easing: 'ease-out' });
      });
    };

    var pending = null;          // 彈窗還開著時多了一天：等彈窗關掉再演，不然演在彈窗後面看不到
    var update = function () {
      var n = parseInt(daysEl.textContent, 10) || 0;
      if (n === shown) return;
      var step = shown !== null && n === shown + 1 && !reduceMotion.matches;
      stop();
      if (step && modal && !modal.hidden) {
        pending = n;                                                    // 畫面先停在前一天的樣子
        shown = n;
        return;
      }
      pending = null;
      shown = n;
      if (step) addOne(n); else draw(n);
    };
    new MutationObserver(update).observe(daysEl, { childList: true, characterData: true, subtree: true });
    if (modal) {
      new MutationObserver(function () {
        if (modal.hidden && pending !== null) {
          var n = pending;
          pending = null;
          if (n === shown) addOne(n);
        }
      }).observe(modal, { attributes: true, attributeFilter: ['hidden'] });
    }
    update();
  }

  /* ───────── 試作面板：累積天數 ─────────
     main.js 對面板上任何一顆 data-demo 的按鈕都會重畫一次，所以這裡只要搶在它前面把天數改掉（用 capture 才排得到前面） */
  document.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-days]') : null;
    if (!b || !S || !S.PREVIEW || !S.demo) return;
    S.demo.setDays(Number(b.getAttribute('data-days')));
  }, true);
})();
