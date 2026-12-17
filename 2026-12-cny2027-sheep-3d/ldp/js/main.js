/* 羊年行大運 畫面邏輯：拉霸動畫、今日運勢、彈窗 */
(function () {
  var D = window.CNY_DATA, S = window.CNY_API, G = window.CNY_GUEST;   // G：新增，本次需求（js/ldp-guest.js）
  var $ = function (id) { return document.getElementById(id); };
  var SYM_KEYS = Object.keys(D.SYMBOLS);

  function symHTML(key) {
    var s = D.SYMBOLS[key];
    return s.img ? '<img src="' + s.img + '" alt="' + s.label + '">' : '<span role="img" aria-label="' + s.label + '">' + s.emoji + '</span>';
  }
  function randSym(except) {
    var k;
    do { k = SYM_KEYS[Math.floor(Math.random() * SYM_KEYS.length)]; } while (k === except);
    return k;
  }
  function cellPx() { return document.querySelector('.reel').clientHeight / 3; }

  /* ───────── 彈窗 ───────── */
  var lastFocus = null;
  function openModal(html) {
    lastFocus = document.activeElement;
    $('modal-body').innerHTML = html;
    $('modal').hidden = false;
    $('modal-x').focus();
  }
  function closeModal() {
    $('modal').hidden = true;
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  $('modal-x').addEventListener('click', closeModal);
  $('modal').addEventListener('click', function (e) {
    if (e.target === $('modal') || e.target.hasAttribute('data-close')) closeModal();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('modal').hidden) closeModal(); });

  var SHOP_BTNS =
    '<a class="btn btn-gold" href="https://greenbox.tw/Products/ItemNew" target="_blank" rel="noopener">逛產地直送</a>' +
    '<a class="btn btn-line" href="https://greenbox.tw/Products/FrozenFood" target="_blank" rel="noopener">逛冷凍超市</a>';

  function prizeModal(p, again) {
    var combo = symHTML(p.sym) + symHTML(p.sym) + symHTML(p.sym);
    openModal(
      '<div class="m-combo">' + combo + '</div>' +
      '<p class="m-title">' + (again ? '今天拉到的是' : '') + p.title + '！</p>' +
      '<p class="m-amt"><small>$</small>' + p.amt + '</p>' +
      '<div class="m-cond">無門檻折價券・限產地直送、冷凍超市・2/1 前使用</div>' +
      (p.pending ? '<p class="m-text">券正在發送中，稍後到「我的優惠券」查看。</p>' : '') +
      '<div class="m-actions">' + SHOP_BTNS + '</div>'
    );
  }
  function msgModal(title, text) {
    openModal('<p class="m-title">' + title + '</p><p class="m-text">' + text + '</p>' +
      '<div class="m-actions"><button class="btn btn-gold" type="button" data-close>知道了</button></div>');
  }
  var FAIL_TEXT = {
    NOT_STARTED: ['還沒開始喔', '活動 2027/1/2（六）中午 12 點開搶！'],
    ENDED: ['活動已結束', '謝謝大家參加，明年見！'],
    SOLD_OUT: ['今天搶完了', '明天中午 12 點再來拉！'],
    USED_UP: ['今天拉過了', '每人每天 1 次，明天中午 12 點再來！'],
    LOGIN: ['請先登入', '登入會員就能參加喔！'],
    TIMEOUT: ['連線有點慢', '請稍後重新整理看看，若已拉到會顯示在按鈕上。'],
    NETWORK: ['連線失敗', '請檢查網路後再試一次。'],
    ERROR: ['系統忙碌中', '請稍後再試一次。']
  };
  function failModal(code) { var t = FAIL_TEXT[code] || FAIL_TEXT.ERROR; msgModal(t[0], t[1]); }

  /* ───────── 拉霸 ───────── */
  var reels = Array.prototype.slice.call(document.querySelectorAll('.reel'));
  var spinning = false;

  function setIdle(middleSym) {
    reels.forEach(function (reel) {
      var mid = middleSym || 'goat';
      var strip = reel.querySelector('.strip');
      strip.style.animation = ''; strip.style.transition = ''; strip.style.transform = 'translateY(0)';
      strip.innerHTML = [randSym(mid), mid, randSym(mid)].map(function (k) { return '<div class="cell">' + symHTML(k) + '</div>'; }).join('');
      reel.classList.remove('is-blur');
    });
  }

  /* 第一段：等後端回結果時先無限轉 */
  function startLoop() {
    var cell = cellPx();
    reels.forEach(function (reel, i) {
      var strip = reel.querySelector('.strip');
      var seq = []; for (var n = 0; n < 8; n++) seq.push(randSym());
      strip.innerHTML = seq.concat(seq).map(function (k) { return '<div class="cell">' + symHTML(k) + '</div>'; }).join('');
      strip.style.transition = 'none';
      strip.style.transform = 'translateY(0)';
      strip.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(' + (-8 * cell) + 'px)' }],
        { duration: 380 + i * 40, iterations: Infinity });
      reel.classList.add('is-blur');
    });
  }

  /* 第二段：拿到結果，三輪依序停在中獎線 */
  function stopAt(symKey) {
    var cell = cellPx(), M = 22;
    return Promise.all(reels.map(function (reel, i) {
      return new Promise(function (resolve) {
        var strip = reel.querySelector('.strip');
        strip.getAnimations().forEach(function (a) { a.cancel(); });
        var keys = []; for (var n = 0; n < M; n++) keys.push(randSym(symKey));
        keys[M - 2] = symKey;                       // 停下時位在中間那一列
        strip.innerHTML = keys.map(function (k) { return '<div class="cell">' + symHTML(k) + '</div>'; }).join('');
        strip.style.transition = 'none';
        strip.style.transform = 'translateY(0)';
        void strip.offsetHeight;
        var dur = 1100 + i * 450;
        strip.style.transition = 'transform ' + dur + 'ms cubic-bezier(.17,.84,.32,1.06)';
        strip.style.transform = 'translateY(' + (-(M - 3) * cell) + 'px)';
        setTimeout(function () { reel.classList.remove('is-blur'); }, dur - 250);
        setTimeout(resolve, dur + 60);
      });
    }));
  }

  function renderSlotBtn() {
    var st = S.slotState(), ph = S.phase(), btn = $('slot-btn'), lever = $('lever'), hint = $('slot-hint');
    btn.classList.remove('is-done', 'is-off');
    var off = false;
    var used = st.used && (!G || G.loggedIn());   // 登出後不沿用上一個人的「今天拉過了」
    if (ph === 'before') { btn.textContent = '1/2 中午 12 點開搶'; off = true; }
    else if (ph === 'after') { btn.textContent = '活動已結束'; off = true; }
    else if (used) { btn.textContent = '今天拉過了！點我看優惠'; btn.classList.add('is-done'); }
    else if (st.soldOut) { btn.textContent = '今天搶完了，明天 12 點再來'; off = true; }
    else btn.textContent = G && !G.loggedIn() ? '登入拉一把' : '拉一把！';   // 新增：本次需求。沒登入時直接寫在按鈕上
    if (off) btn.classList.add('is-off');
    lever.disabled = off || used;
    hint.textContent = ph === 'after' ? '活動已結束，謝謝參加！' : '每天中午 12 點開搶！每人每天 1 次';
    // 新增：本次需求。註冊、登入的那行只在還能拉的時候出現；活動結束後拉不了，留著反而像在叫人去拉
    var guestBtn = $('slot-guest');
    if (guestBtn) guestBtn.hidden = ph === 'after' || !G || G.loggedIn();
  }

  function pull() {
    if (spinning) return;
    if (G && !G.loggedIn() && S.phase() === 'open') { G.login(); return; }   // 新增：本次需求。沒登入先去登入
    var st = S.slotState();
    if (st.used && st.prize) { prizeModal(st.prize, true); return; }
    if (S.phase() !== 'open') { failModal(S.phase() === 'before' ? 'NOT_STARTED' : 'ENDED'); return; }
    if (st.soldOut) { failModal('SOLD_OUT'); return; }

    spinning = true;
    var machine = $('machine'), lever = $('lever');
    machine.classList.remove('is-win');
    machine.classList.add('is-spinning');
    lever.classList.add('is-pulled');
    setTimeout(function () { lever.classList.remove('is-pulled'); }, 350);
    startLoop();

    var minSpin = new Promise(function (r) { setTimeout(r, 600); });
    S.spin().then(function (res) {
      return minSpin.then(function () { return stopAt(res.prize.sym); }).then(function () {
        machine.classList.remove('is-spinning');
        machine.classList.add('is-win');
        renderSlotBtn();
        setTimeout(function () { prizeModal(res.prize); spinning = false; }, 700);
      });
    }, function (err) {
      machine.classList.remove('is-spinning');
      var st2 = S.slotState();
      setIdle(st2.prize ? st2.prize.sym : 'goat');
      renderSlotBtn();
      spinning = false;
      failModal(err && err.code);
    });
  }
  $('slot-btn').addEventListener('click', pull);
  $('lever').addEventListener('click', pull);

  $('paytable').innerHTML = D.SLOT_PRIZES.map(function (p) {
    return '<li><div class="pt-sym">' + symHTML(p.sym) + symHTML(p.sym) + symHTML(p.sym) + '</div>' +
      '<div class="pt-name">' + p.title + '</div><div class="pt-amt">$' + p.amt + ' 折價券</div></li>';
  }).join('');

  /* ───────── 今日運勢 ───────── */
  var TOTAL_DAYS = 31;

  function slipHTML(f, dateStr) {
    var d = dateStr.split('-');
    return '<div class="slip">' +
      '<p class="slip-no">第 ' + f.no + ' 番</p>' +
      '<div class="slip-level lv-' + f.level.key + '">' + f.level.name + '</div>' +
      // 新增：本次需求。籤文照句子換行：逗號、句號後面斷開，一句一行（樣式在 css/ldp-art.css）
      '<p class="slip-text">' + f.text.split(/(?<=[，。！？；])/).filter(Boolean).map(function (s) { return '<span>' + s + '</span>'; }).join('') + '</p>' +
      '<p class="slip-date">' + Number(d[1]) + '/' + Number(d[2]) + ' 今日運勢</p>' +
      '</div>';
  }

  function renderCheckin() {
    var c = S.checkinState(), ph = S.phase(), btn = $('kuji-btn');
    btn.classList.remove('is-done', 'is-off');
    if (ph === 'before') { btn.textContent = '1/2 開始求籤'; btn.classList.add('is-off'); }
    else if (ph === 'after') { btn.textContent = '活動已結束'; btn.classList.add('is-off'); }
    else if (c.todayDone) { btn.textContent = '看今天的籤'; btn.classList.add('is-done'); }
    else btn.textContent = '求今日運勢';

    var n = c.days, every = D.CHECKIN.bonusEvery;
    $('days-n').textContent = n;
    $('progress-fill').style.width = Math.min(100, n / TOTAL_DAYS * 100) + '%';
    var marks = '';
    for (var m = every; m <= TOTAL_DAYS; m += every) {
      marks += '<li class="' + (n >= m ? 'is-got' : '') + '" style="left:' + (m / TOTAL_DAYS * 100) + '%"><b>' + m + ' 天</b>+' + D.CHECKIN.bonus + ' 點</li>';
    }
    $('progress-marks').innerHTML = marks;
    var next = Math.ceil((n + 1) / every) * every;
    $('next-bonus').textContent = next <= TOTAL_DAYS - (TOTAL_DAYS % every) ? '再 ' + (next - n) + ' 天加碼 +' + D.CHECKIN.bonus + ' 點' : '加碼全部到手！';
  }

  var drawing = false;
  function drawKuji() {
    if (drawing) return;
    var ph = S.phase();
    if (ph !== 'open') { failModal(ph === 'before' ? 'NOT_STARTED' : 'ENDED'); return; }
    var c = S.checkinState();
    if (c.todayDone) {
      openModal(slipHTML(S.fortuneFor(S.today()), S.today()) +
        '<p class="m-points">今天的紅利已入帳，明天再來求籤！</p>' +
        '<div class="m-actions"><button class="btn btn-gold" type="button" data-close>好</button></div>');
      return;
    }
    drawing = true;
    var box = $('kuji-box');
    box.classList.remove('is-out');
    box.classList.add('is-shaking');
    var minShake = new Promise(function (r) { setTimeout(r, 800); });
    S.checkin().then(function (res) {
      return minShake.then(function () {
        box.classList.remove('is-shaking');
        box.classList.add('is-out');
        return new Promise(function (r) { setTimeout(r, 650); });
      }).then(function () {
        var pts = res.first
          ? '<p class="m-points">登入紅利 <b>+' + res.points + '</b> 點' + (res.bonus ? '<br>累積 ' + res.days + ' 天加碼 <b>+' + res.bonus + '</b> 點' : '') + '</p>'
          : '';
        openModal(slipHTML(res.fortune, S.today()) + pts +
          '<div class="m-actions"><button class="btn btn-gold" type="button" data-close>收下好運</button></div>');
        renderCheckin();
        drawing = false;
        setTimeout(function () { box.classList.remove('is-out'); }, 1500);
      });
    }, function (err) {
      box.classList.remove('is-shaking');
      drawing = false;
      failModal(err && err.code);
    });
  }
  $('kuji-btn').addEventListener('click', drawKuji);

  /* ───────── 試作面板 ───────── */
  if (S.PREVIEW) {
    $('proto-bar').hidden = false;
    {
      $('demo').hidden = false;
      $('demo').addEventListener('click', function (e) {
        var a = e.target.getAttribute('data-demo');
        if (!a) return;
        if (a === 'reset') S.demo.resetToday();
        if (a === 'sold') S.demo.setSoldOut();
        if (a === 'd6') S.demo.setDays(6);
        if (a === 'd27') S.demo.setDays(27);
        if (a === 'member') S.demo.newMember();
        if (G && G.demo[a]) G.demo[a]();   // 新增：本次需求。登入狀態
        if (a === 'before') S.demo.setDate('2026-12-31');
        if (a === 'open') S.demo.setDate('2027-01-05');
        if (a === 'after') S.demo.setDate('2027-02-02');
        refreshAll();
      });
    }
  }

  function refreshAll() {
    return S.loadSlot().then(function (st) {
      if (!spinning) setIdle(st.used && st.prize ? st.prize.sym : 'goat');
      renderSlotBtn();
      renderCheckin();
    });
  }
  refreshAll();
  if (G) G.onChange(renderSlotBtn);   // 新增：本次需求。登入狀態變了，按鈕字跟著換
  window.addEventListener('resize', function () { if (!spinning) { var st = S.slotState(); setIdle(st.used && st.prize ? st.prize.sym : 'goat'); } });
})();
