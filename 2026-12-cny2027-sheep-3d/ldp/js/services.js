/* 後端串接。API 網址留空 = 預覽模式（前端模擬，不發券、不發點數）。
   拉霸沿用週年慶搖樹的 Campaign 引擎：POST {slot}/spin、GET {slot}/spin/status，回傳格式同週年慶。
   每日登入紅利用以前開發過的功能，網址與回傳格式等確認後再接（checkin）。 */
window.CNY_API = (function () {
  var D = window.CNY_DATA;

  var API = {
    slot: '',      // 例：'/api/Campaign/cny2027-slot/spin'（後端建好再填）
    checkin: ''    // 每日登入領紅利（舊功能），待確認
  };
  var PREVIEW = !API.slot;

  var PRIZE_BY_ID = {};
  D.SLOT_PRIZES.forEach(function (p) { PRIZE_BY_ID[p.id] = p; });

  /* ── 預覽用的日期與狀態（?date=2027-01-05、?demo=1 只在預覽模式有效） ── */
  var params = new URLSearchParams(location.search);
  function taipeiNow() { return new Date(Date.now() + 8 * 3600 * 1000); }
  /* 預覽模式：日期可用 ?date= 或試作面板切換；還沒到活動期間時，預設當作 1/5 讓人直接玩 */
  function today() {
    var real = taipeiNow().toISOString().slice(0, 10);
    if (!PREVIEW) return real;
    var q = params.get('date');
    if (/^\d{4}-\d{2}-\d{2}$/.test(q || '')) return q;
    var saved = store.get('demoDate', '');
    if (saved) return saved;
    return real < D.PERIOD.start ? '2027-01-05' : real;
  }
  /* 拉霸的「一輪」是中午 12:00 到隔天 12:00 */
  function slotRound() {
    var t = taipeiNow();
    if (t.getUTCHours() < D.SLOT.resetHour) t = new Date(t.getTime() - 86400000);
    return PREVIEW ? today() : t.toISOString().slice(0, 10);
  }
  function phase() {
    var d = today();
    if (d < D.PERIOD.start) return 'before';
    if (d > D.PERIOD.end) return 'after';
    return 'open';
  }

  var store = {
    get: function (k, def) { try { var v = localStorage.getItem('cny2027:' + k); return v === null ? def : JSON.parse(v); } catch (e) { return def; } },
    set: function (k, v) { try { localStorage.setItem('cny2027:' + k, JSON.stringify(v)); } catch (e) {} }
  };

  function readField(o, name) {
    if (!o) return undefined;
    var upper = name.charAt(0).toUpperCase() + name.slice(1);
    return o[name] !== undefined ? o[name] : o[upper];
  }
  function pickWeighted(list) {
    var total = list.reduce(function (s, x) { return s + x.w; }, 0);
    var r = Math.random() * total, acc = 0;
    for (var i = 0; i < list.length; i++) { acc += list[i].w; if (r < acc) return list[i]; }
    return list[0];
  }

  /* ───────── 拉霸 ───────── */
  var slot = { used: false, soldOut: false, prize: null };

  function loadSlot() {
    if (PREVIEW) {
      var s = store.get('slot', {});
      slot.used = s.round === slotRound();
      slot.prize = slot.used ? PRIZE_BY_ID[s.prizeId] : null;
      slot.soldOut = !slot.used && store.get('soldOut', false);
      return Promise.resolve(slot);
    }
    return fetch(API.slot + '/status', { credentials: 'same-origin' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (s) {
        if (!s) return slot;
        slot.used = readField(s, 'hasSpunInWindow') === true;
        slot.soldOut = readField(s, 'dailyRemaining') === 0;
        var got = PRIZE_BY_ID[readField(s, 'currentWindowPrizeId')];
        if (got) slot.prize = Object.assign({}, got, { pending: readField(s, 'currentWindowCouponIssued') === false });
        return slot;
      })
      .catch(function () { return slot; });
  }

  function fail(code) { return Promise.reject({ ok: false, code: code }); }

  function spin() {
    if (phase() !== 'open') return fail(phase() === 'before' ? 'NOT_STARTED' : 'ENDED');
    if (slot.used) return fail('USED_UP');
    if (slot.soldOut) return fail('SOLD_OUT');
    if (PREVIEW) {
      var p = pickWeighted(D.SLOT_PRIZES);
      slot.used = true; slot.prize = p;
      store.set('slot', { round: slotRound(), prizeId: p.id });
      return new Promise(function (res) { setTimeout(function () { res({ ok: true, prize: p }); }, 300); });
    }
    return new Promise(function (resolve, reject) {
      var settled = false;
      function done(fn, v) { if (!settled) { settled = true; fn(v); } }
      setTimeout(function () { done(reject, { ok: false, code: 'TIMEOUT' }); }, 12000);
      fetch(API.slot, { method: 'POST', credentials: 'same-origin' })
        .then(function (r) {
          if (r.status === 401) {
            if (window.GB && window.GB.campaign && typeof window.GB.campaign.requireLogin === 'function') window.GB.campaign.requireLogin();
            done(reject, { ok: false, code: 'LOGIN' }); return null;
          }
          if (!r.ok) { done(reject, { ok: false, code: 'ERROR' }); return null; }
          return r.json();
        })
        .then(function (d) {
          if (!d) return;
          var outcome = readField(d, 'outcome');
          if (outcome === 'quotaExceeded') { slot.soldOut = true; done(reject, { ok: false, code: 'SOLD_OUT' }); return; }
          var prize = PRIZE_BY_ID[readField(d, 'prizeId')];
          if (outcome === 'alreadyGranted') { slot.used = true; if (prize) slot.prize = prize; done(reject, { ok: false, code: 'USED_UP' }); return; }
          if (!prize) { done(reject, { ok: false, code: 'ERROR' }); return; }
          slot.used = true;
          slot.prize = Object.assign({}, prize, { pending: readField(d, 'couponIssued') === false });
          done(resolve, { ok: true, prize: slot.prize });
        })
        .catch(function () { done(reject, { ok: false, code: 'NETWORK' }); });
    });
  }

  /* ───────── 每日登入＋今日運勢 ───────── */
  /* 籤由「會員＋日期」算出來：同一天怎麼重整都同一支籤，不用存資料，也不能刷。
     正式版的會員識別要跟工程確認從哪裡拿（campaign-auth 或 checkin API 回傳）。 */
  function memberKey() {
    var g = window.GB && window.GB.campaign;
    var m = g && (g.member || g.user);
    return String((m && (m.id || m.memberId)) || (PREVIEW ? 'demo-' + store.get('demoSeed', 1) : 'guest'));
  }
  function hash(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function fortuneFor(dateStr) {
    var h = hash(memberKey() + '|' + dateStr);
    var total = D.FORTUNES.reduce(function (s, x) { return s + x.w; }, 0);
    var r = h % total, acc = 0, lv = D.FORTUNES[0];
    for (var i = 0; i < D.FORTUNES.length; i++) { acc += D.FORTUNES[i].w; if (r < acc) { lv = D.FORTUNES[i]; break; } }
    var h2 = hash(dateStr + '#' + memberKey());
    return { level: lv, text: lv.texts[h2 % lv.texts.length], no: (h2 % 99) + 1 };
  }

  function checkinState() {
    var days = store.get('days', []);
    return { days: days.length, todayDone: days.indexOf(today()) >= 0 };
  }

  function checkin() {
    if (phase() !== 'open') return fail(phase() === 'before' ? 'NOT_STARTED' : 'ENDED');
    if (PREVIEW || !API.checkin) {
      var days = store.get('days', []);
      var first = days.indexOf(today()) < 0;
      if (first) { days.push(today()); store.set('days', days); }
      var n = days.length;
      var bonus = first && n % D.CHECKIN.bonusEvery === 0 ? D.CHECKIN.bonus : 0;
      return new Promise(function (res) {
        setTimeout(function () {
          res({ ok: true, first: first, days: n, points: first ? D.CHECKIN.daily : 0, bonus: bonus, fortune: fortuneFor(today()) });
        }, 300);
      });
    }
    /* 正式版：呼叫舊的每日登入 API，回傳累積天數；籤照樣前端算 */
    return fetch(API.checkin, { method: 'POST', credentials: 'same-origin' })
      .then(function (r) { if (r.status === 401) throw { code: 'LOGIN' }; return r.json(); })
      .then(function (d) {
        return { ok: true, first: !!readField(d, 'isFirstToday'), days: readField(d, 'days') || 0, points: readField(d, 'points') || 0, bonus: readField(d, 'bonus') || 0, fortune: fortuneFor(today()) };
      });
  }

  /* ───────── 預覽用工具（?demo=1） ───────── */
  var demo = {
    resetToday: function () {
      store.set('slot', {}); store.set('soldOut', false);
      var days = store.get('days', []).filter(function (d) { return d !== today(); });
      store.set('days', days);
    },
    setSoldOut: function () { store.set('slot', {}); store.set('soldOut', true); },
    setDays: function (n) {
      var days = [];
      for (var i = 0; i < n; i++) days.push('2026-12-' + String(i + 1).padStart(2, '0'));
      store.set('days', days);
    },
    setDate: function (d) { store.set('demoDate', d); },
    newMember: function () { store.set('demoSeed', store.get('demoSeed', 1) + 1); store.set('days', []); store.set('slot', {}); }
  };

  return {
    PREVIEW: PREVIEW, today: today, phase: phase,
    loadSlot: loadSlot, spin: spin, slotState: function () { return slot; },
    checkinState: checkinState, checkin: checkin, fortuneFor: fortuneFor,
    demo: demo
  };
})();
