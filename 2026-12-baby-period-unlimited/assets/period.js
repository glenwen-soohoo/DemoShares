/* 三個後台頁共用的假資料與規則。資料存在瀏覽器，三頁操作會互相連動。
   規則對應 fruit_web 的 BabyPeriodDonation（贊助表）與 BabyPeriodAlert（異常表）。
   線上各 demo 共用同一份 localStorage，只能動自己的 KEY。
   現況與修改後各有一份資料（同一批人），互不影響；現況的行為照 origin/master f5fc95651。 */
var BP = (function () {
  var KEY = 'demo-2026-12-baby-period-unlimited';
  function key() { return VIEW.now ? KEY + '-now' : KEY; }
  var UNLIMITED = 0;                       // demo 用 0 代表無限期，畫面一律顯示文字
  var USER = '客服小安';
  var TYPES = { 1: '扣款失敗', 2: '該扣沒扣', 3: '需退款', 4: '等綠界停止', 5: '漏入帳', 6: '人工補過又扣到', 7: '同手機有兩筆' };
  var REASONS = { 1: '贊助者要求', 2: '綠界已終止', 3: '換卡', 9: '其他' };
  var SHOPS = { '3416025': '一般捐款', '3471471': '其他項目', '1331211': '舊商店，2025/10/28 以前的贊助' };

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function D(s) { var a = s.split(/[\/ :]/); return new Date(+a[0], a[1] - 1, +a[2], +(a[3] || 0), +(a[4] || 0)); }
  function fmt(d) { return d.getFullYear() + '/' + pad(d.getMonth() + 1) + '/' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function day(s) { return s ? s.slice(0, 10) : ''; }
  function addMonths(s, k, baseDay) {
    var d = D(s), y = d.getFullYear(), m = d.getMonth() + k, last = new Date(y, m + 1, 0).getDate();
    return fmt(new Date(y, m, Math.min(baseDay || d.getDate(), last), d.getHours(), d.getMinutes()));
  }
  function money(n) { return '$' + String(n).replace(/\B(?=(\d{3})+$)/g, ','); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* paid：已扣成功幾期；gap：漏入帳的期；skip：扣款失敗順延幾個月 */
  function donation(no, name, mobile, item, amount, total, start, paid, opt) {
    opt = opt || {};
    var x = { no: no, name: name, mobile: mobile, item: item, amount: amount, total: total, start: start, mode: opt.mode || 2,
      shop: opt.shop || (item === '一般捐款' ? '3416025' : '3471471'), streak: opt.streak || 0, periods: [],
      stop: 0, stopTime: '', stopUser: '', stopReason: 0, stopNote: '', apiTime: '', apiText: '', confirmTime: '', confirmBy: '' };
    var last = x.mode === 1 ? total : paid + 1, i, skip = 0;
    if (total !== UNLIMITED) last = Math.min(last, total);
    for (i = 1; i <= last; i++) {
      if (opt.skipAt && i === opt.skipAt) skip = 1;
      var date = addMonths(start, i - 1 + skip, D(start).getDate());
      x.periods.push({ n: i, date: date, st: i <= paid && i !== opt.gap ? 'paid' : 'wait', payTime: i <= paid && i !== opt.gap ? date : '' });
    }
    return x;
  }
  function seed() {
    var s = { v: 4, now: '2027/08/20 10:30', api: true, ecpay: 'ok', seq: 100, dons: [], alerts: [] };
    s.dons = [
      donation('270310100001', '陳建宏', '0912000101', '一般捐款', 599, UNLIMITED, '2027/03/10 08:12', 5, { skipAt: 4 }),
      donation('270505100002', '林雅婷', '0912000102', '一般捐款', 1198, 12, '2027/05/05 08:20', 4),
      donation('250925100003', '吳美玲', '0912000103', '安心蔬果', 599, 30, '2025/09/25 09:05', 23, { mode: 1, shop: '1331211' }),
      donation('270115100004', '黃志明', '0912000104', '豆漿鮮奶', 599, 24, '2027/01/15 08:31', 6, { streak: 2 }),
      donation('270212100005', '許淑芬', '0912000105', '一般捐款', 599, UNLIMITED, '2027/02/12 08:44', 6),
      donation('270408100006', '蔡宗翰', '0912000106', '安心蔬果', 1198, UNLIMITED, '2027/04/08 08:02', 5),
      donation('270518100007', '周家豪', '0912000107', '一般捐款', 599, UNLIMITED, '2027/05/18 08:15', 4, { gap: 3 }),
      donation('270520100008', '鄭雅文', '0912000108', '一般捐款', 1198, 36, '2027/05/20 08:52', 3),
      donation('270610100009', '劉俊傑', '0912000109', '豆漿鮮奶', 599, 12, '2027/06/10 08:40', 1),
      donation('270401100010', '楊佩珊', '0912000110', '一般捐款', 599, 24, '2027/04/01 08:23', 5),
      donation('270819100011', '楊佩珊', '0912000110', '安心蔬果', 599, UNLIMITED, '2027/08/19 14:06', 1),
      donation('261014100012', '張文彬', '0912000112', '一般捐款', 599, 24, '2026/10/14 08:36', 4, { streak: 6 })
    ];
    var d = {}; s.dons.forEach(function (x) { d[x.no] = x; });
    stopped(d['270212100005'], '2027/08/05 15:20', '2027/08/05 15:20', '綠界回覆已終止', '系統');
    stopped(d['270408100006'], '2027/08/19 16:42', '', '綠界沒有回應，可能已經停了，也可能沒停', '');
    function A(o) { o.id = ++s.seq; o.status = o.status || 0; o.note = o.note || ''; o.by = o.by || ''; o.htime = o.htime || ''; s.alerts.push(o); }
    A({ type: 4, no: '270408100006', time: '2027/08/19 16:42' });
    A({ type: 3, no: '270212100005', time: '2027/08/12 08:44', n: 7, amount: 599 });
    A({ type: 5, no: '270518100007', time: '2027/08/18 08:15', n: 3 });
    A({ type: 6, no: '270520100008', time: '2027/08/03 11:18', n: 3 });
    A({ type: 1, no: '270115100004', time: '2027/08/15 08:31', streak: 2 });
    A({ type: 1, no: '261014100012', time: '2027/07/14 08:36', streak: 6 });
    A({ type: 2, no: '270610100009', time: '2027/07/15 09:00', since: '2027/06/10' });
    A({ type: 7, no: '270819100011', time: '2027/08/20 09:00', other: '270401100010' });
    A({ type: 1, no: '270310100001', time: '2027/06/10 08:12', streak: 1, status: 2, by: '系統', htime: '2027/07/10 08:12' });
    return s;
  }
  /* 現況：下單時所有期數一次開好、沒有無限期、沒有停扣，異常只有兩種 */
  function seedNow() {
    var O = { mode: 1 }, s = { v: 4, now: '2027/08/20 10:30', api: true, ecpay: 'ok', seq: 100, dons: [], alerts: [] };
    function o(k) { var r = { mode: 1 }; for (var i in k) r[i] = k[i]; return r; }
    s.dons = [
      donation('270310100001', '陳建宏', '0912000101', '一般捐款', 599, 24, '2027/03/10 08:12', 5, o({ skipAt: 4 })),
      donation('270505100002', '林雅婷', '0912000102', '一般捐款', 1198, 12, '2027/05/05 08:20', 4, O),
      donation('250925100003', '吳美玲', '0912000103', '安心蔬果', 599, 30, '2025/09/25 09:05', 23, o({ shop: '1331211' })),
      donation('270115100004', '黃志明', '0912000104', '豆漿鮮奶', 599, 24, '2027/01/15 08:31', 6, o({ streak: 2 })),
      donation('270212100005', '許淑芬', '0912000105', '一般捐款', 599, 24, '2027/02/12 08:44', 7, O),
      donation('270408100006', '蔡宗翰', '0912000106', '安心蔬果', 1198, 12, '2027/04/08 08:02', 5, O),
      donation('270518100007', '周家豪', '0912000107', '一般捐款', 599, 24, '2027/05/18 08:15', 4, o({ gap: 3 })),
      donation('270520100008', '鄭雅文', '0912000108', '一般捐款', 1198, 36, '2027/05/20 08:52', 3, O),
      donation('270610100009', '劉俊傑', '0912000109', '豆漿鮮奶', 599, 12, '2027/06/10 08:40', 1, O),
      donation('270401100010', '楊佩珊', '0912000110', '一般捐款', 599, 24, '2027/04/01 08:23', 5, O),
      donation('270819100011', '楊佩珊', '0912000110', '安心蔬果', 599, 12, '2027/08/19 14:06', 1, O),
      donation('261014100012', '張文彬', '0912000112', '一般捐款', 599, 24, '2026/10/14 08:36', 4, o({ streak: 6 }))
    ];
    /* 許淑芬 8/5 來電不想捐了，客服取消第 6 期；綠界沒停，8/12 又扣到，第 7 期照常入帳 */
    s.dons[4].periods[5].st = 'refund'; s.dons[4].upd = '2027/08/05 15:20';
    /* 蔡宗翰 8/19 取消第 5 期，下個月還會再扣 */
    s.dons[5].periods[4].st = 'refund'; s.dons[5].upd = '2027/08/19 16:42';
    function A(k) { k.id = ++s.seq; k.status = k.status || 0; k.note = ''; k.by = k.by || ''; k.htime = k.htime || ''; s.alerts.push(k); }
    A({ type: 1, no: '270115100004', time: '2027/08/15 08:31', streak: 2 });
    A({ type: 1, no: '261014100012', time: '2027/07/14 08:36', streak: 6 });
    A({ type: 2, no: '270610100009', time: '2027/07/15 09:00', since: '2027/06/10' });
    A({ type: 1, no: '270310100001', time: '2027/06/10 08:12', streak: 1, status: 2, by: '系統', htime: '2027/07/10 08:12' });
    return s;
  }
  function stopped(x, req, conf, api, by) {
    x.stop = conf ? 2 : 1; x.stopTime = req; x.stopUser = USER; x.stopReason = 1; x.stopNote = '來電表示想先暫停';
    x.apiTime = req; x.apiText = api; x.confirmTime = conf; x.confirmBy = by;
    x.periods.forEach(function (p) { if (p.st === 'wait') p.st = 'cancel'; });
  }

  var S;
  function load() { try { S = JSON.parse(localStorage.getItem(key())); } catch (e) { S = null; } if (!S || S.v !== 4) { S = VIEW.now ? seedNow() : seed(); save(); } return S; }
  function save() { try { localStorage.setItem(key(), JSON.stringify(S)); } catch (e) { /* 瀏覽器不給存時，這一頁內仍可操作 */ } }
  function reset() { S = VIEW.now ? seedNow() : seed(); save(); }
  function tick(min) { var d = D(S.now); d.setMinutes(d.getMinutes() + (min || 1)); S.now = fmt(d); }
  function don(no) { return S.dons.filter(function (x) { return x.no === no; })[0]; }
  function per(x, n) { return x.periods.filter(function (p) { return p.n === n; })[0]; }
  function paidCount(x) { return x.periods.filter(function (p) { return p.st === 'paid' || p.st === 'refund'; }).length; }
  function lastPaid(x) { return x.periods.reduce(function (m, p) { return p.payTime > m ? p.payTime : m; }, ''); }
  function maxPaidNo(x) { return x.periods.reduce(function (m, p) { return p.payTime && p.n > m ? p.n : m; }, 0); }
  function nextWait(x) { var m = maxPaidNo(x); return x.periods.filter(function (p) { return p.st === 'wait' && p.n > m; })[0]; }
  function finished(x) { return x.total !== UNLIMITED && maxPaidNo(x) + (x.extra || 0) >= x.total; }
  function autoStopped(x) { return x.streak >= 6; }
  function going(x) { return x.stop === 0 && !finished(x) && !autoStopped(x); }
  /* 每個地方都要看得出是不是無限期，不能只寫第幾期 */
  function periodText(x, n) { return '第 <span style="color:red">' + n + '</span> 期' + (x.total === UNLIMITED ? '，無限期' : '，共 ' + x.total + ' 期'); }
  function paidText(x) { return paidCount(x) + ' 期' + (x.total === UNLIMITED ? '，無限期' : '，共 ' + x.total + ' 期'); }
  function openAlert(no, type, n) { return S.alerts.filter(function (a) { return a.no === no && a.type === type && a.status === 0 && (n == null || a.n === n); })[0]; }
  function addAlert(o) { o.id = ++S.seq; o.status = 0; o.note = ''; o.by = ''; o.htime = ''; o.time = o.time || S.now; S.alerts.push(o); return o; }
  function close(a, note, by, status) { a.status = status || 1; a.note = note; a.by = by || '系統'; a.htime = S.now; }

  /* 整筆停扣：先記停扣，再呼叫綠界 */
  function stop(no, reason, note) {
    var x = don(no); if (x.stop) return null;
    tick(); x.stop = 1; x.stopTime = S.now; x.stopUser = USER; x.stopReason = +reason; x.stopNote = note;
    x.periods.forEach(function (p) { if (p.st === 'wait') p.st = 'cancel'; });
    S.alerts.forEach(function (a) { if (a.no === no && a.status === 0 && (a.type === 1 || a.type === 2)) close(a, '已整筆停扣，系統結案'); });
    addAlert({ type: 4, no: no });
    var r = callEcpay(x); save(); return r;
  }
  function callEcpay(x) {
    if (!S.api) { x.apiTime = ''; x.apiText = '目前改由人工停扣，系統沒有通知綠界'; return { ok: false, manual: true, text: x.apiText }; }
    x.apiTime = S.now;
    if (S.ecpay === 'ok' || S.ecpay === 'already') {
      x.apiText = S.ecpay === 'ok' ? '綠界回覆已終止' : '綠界回覆這筆先前就停了';
      confirm2(x, '系統', x.apiText); return { ok: true, text: x.apiText };
    }
    x.apiText = S.ecpay === 'fail' ? '綠界回覆沒有停成功' : '綠界沒有回應，可能已經停了，也可能沒停';
    return { ok: false, text: x.apiText };
  }
  function confirm2(x, by, note) {
    x.stop = 2; x.confirmTime = S.now; x.confirmBy = by;
    var a = openAlert(x.no, 4); if (a) close(a, by === '系統' ? note + '，系統結案' : '已到綠界後台確認停止', by);
  }
  function retry(no) { var x = don(no); if (x.stop !== 1) return null; tick(); var r = callEcpay(x); save(); return r; }
  function confirmStopped(no) { var x = don(no); if (x.stop !== 1) return false; tick(); confirm2(x, USER, ''); save(); return true; }
  function refund(no, n) { var p = per(don(no), n); if (!p || p.st !== 'paid') return false; tick(); p.st = 'refund'; save(); return true; }

  function openNext(x) {
    var m = maxPaidNo(x); if (x.stop || finished(x) || per(x, m + 1)) return;
    x.periods.push({ n: m + 1, date: addMonths(lastPaid(x), 1, D(x.start).getDate()), st: 'wait', payTime: '' });
  }
  function recover(x) { x.streak = 0; S.alerts.forEach(function (a) { if (a.no === x.no && a.status === 0 && (a.type === 1 || a.type === 2)) close(a, '', '系統', 2); }); }
  function markPaid(no, n, date) {
    var x = don(no), p = per(x, n); if (x.stop || !p || p.st !== 'wait') return false;
    tick(); p.st = 'paid'; p.payTime = date.replace(/-/g, '/') + ' 00:00';
    var a = openAlert(no, 5, n); if (a) close(a, '已補第 ' + n + ' 期付款，系統結案');
    openNext(x); if (a == null) recover(x); save(); return true;
  }
  function handle(id, status, note) { var a = S.alerts.filter(function (r) { return r.id === id; })[0]; tick(); a.status = status; a.note = note; a.by = status ? USER : ''; a.htime = status ? S.now : ''; save(); }

  /* 取消掉的那一期改回來（既有的「恢復訂單」）；整筆停扣的不能恢復 */
  function resume(no, n) { var p = per(don(no), n); tick(); p.st = p.payTime ? 'paid' : 'wait'; save(); }

  /* ---- 現況的行為 ---- */
  function nowCancel(no, n) { var x = don(no), p = per(x, n); tick(); p.st = p.payTime ? 'refund' : 'cancel'; x.upd = S.now; save(); }
  function nowCancelAll(no) { var x = don(no); tick(); x.periods.forEach(function (p) { p.st = p.payTime ? 'refund' : 'cancel'; }); x.upd = S.now; save(); }
  function nowSetPaid(no, n, paid, date) {
    var x = don(no), p = per(x, n), gone = p.st === 'refund' || p.st === 'cancel'; tick();
    p.payTime = paid ? (date ? date.replace(/-/g, '/') + ' 00:00' : S.now) : '';
    p.st = gone ? (paid ? 'refund' : 'cancel') : (paid ? 'paid' : 'wait'); x.upd = S.now; save();
  }
  function nowMonth(no, success) {
    var x = don(no), dd = D(x.start).getDate(), t = addMonths(x.start, 0), msg;
    if (autoStopped(x)) return '連續 6 次失敗，綠界已經自動停扣，不會再扣款';
    if (finished(x)) return '期數已經扣完，綠界不會再扣款';
    while (t <= S.now) t = addMonths(t, 1, dd);
    S.now = t;
    if (!success) {
      x.streak++; var a = openAlert(no, 1);
      if (a) { a.streak = x.streak; a.time = t; } else addAlert({ type: 1, no: no, streak: x.streak });
      save(); return '扣款失敗，連續第 ' + x.streak + ' 次。信寄給等家，捐款者不會收到';
    }
    var had = x.periods.some(function (p) { return p.st === 'refund'; }), n = maxPaidNo(x) + (x.extra || 0) + 1, p = per(x, n);
    recover(x);
    if (p && p.st === 'wait') {
      p.st = 'paid'; p.payTime = t;
      msg = had ? '先前取消過，但綠界照扣。第 ' + n + ' 期照常入帳，還發簡訊給捐款者' : '第 ' + n + ' 期扣款成功，已入帳並通知捐款者';
    } else {
      x.extra = (x.extra || 0) + 1;
      msg = '訂單都取消了，但綠界照扣 ' + money(x.amount) + '。系統找不到訂單，只寄一封「訂單錯誤」信給內部，後台不會列出來';
    }
    save(); return msg;
  }

  /* 情境面板用：時間走到這一筆的下一個扣款日 */
  function nextMonth(no, success) {
    if (VIEW.now) return nowMonth(no, success);
    var x = don(no);
    if (!x.stop && autoStopped(x)) return '連續 6 次失敗，綠界已經自動停扣，不會再扣款';
    if (!x.stop && finished(x)) return '期數已經扣完，綠界不會再扣款';
    var t = addMonths(x.start, 0), dd = D(x.start).getDate(); while (t <= S.now) t = addMonths(t, 1, dd);
    S.now = t;
    var w = nextWait(x), msg;
    if (success) {
      if (x.stop) {
        var cnt = maxPaidNo(x) + S.alerts.filter(function (a) { return a.no === no && a.type === 3; }).length + 1;
        addAlert({ type: 3, no: no, n: cnt, amount: x.amount });
        msg = '停扣後綠界又扣到一次，沒有入帳，已列為需退款';
      } else {
        w.st = 'paid'; w.payTime = t; w.date = t; recover(x); openNext(x);
        msg = '第 ' + w.n + ' 期扣款成功' + (finished(x) ? '，這是最後一期' : '，已開第 ' + (w.n + 1) + ' 期');
      }
    } else if (x.stop) {
      var a4 = openAlert(no, 4);
      if (x.stop === 1) { if (a4) a4.time = t; msg = '綠界還在嘗試扣款，「等綠界停止」那一列的日期已更新，不會寄信給捐款者'; }
      else { x.stop = 1; x.confirmTime = ''; x.confirmBy = ''; x.apiText = '停扣後綠界仍嘗試扣款'; addAlert({ type: 4, no: no }); msg = '停扣後綠界仍嘗試扣款，改回「等綠界停止」'; }
    } else {
      x.streak++; if (w) w.date = addMonths(t, 1, dd);
      var a1 = openAlert(no, 1); if (a1) { a1.streak = x.streak; a1.time = t; } else addAlert({ type: 1, no: no, streak: x.streak });
      msg = '扣款失敗，連續第 ' + x.streak + ' 次。已寄信給捐款者，沒有開新的一期';
    }
    save(); return msg;
  }

  /* ---- 共用視窗 ---- */
  function dialog(o) {
    var m = document.getElementById('bpu-mask'); if (m) m.remove();
    var html = '<div class="bpa-mask bpa-on" id="bpu-mask"><div class="dlg" role="dialog" aria-modal="true" aria-labelledby="bpu-t"' + (o.width ? ' style="width:' + o.width + 'px"' : '') + '><h4 id="bpu-t">' + o.title + '</h4><div class="body">' + o.body +
      '<div class="bpu-err" id="bpu-err" role="alert"></div></div><div class="foot"></div></div></div>';
    document.body.insertAdjacentHTML('beforeend', html); m = document.getElementById('bpu-mask');
    (o.buttons || [{ t: '關閉', main: true }]).forEach(function (b) {
      var e = document.createElement('button'); e.type = 'button'; e.className = 'btn ' + (b.danger ? 'bpu-danger' : b.main ? 'btn-search' : 'btn-clear'); e.textContent = b.t;
      e.onclick = function () { var r = b.fn ? b.fn(m) : true; if (r === false) return; if (document.getElementById('bpu-mask') === m) m.remove(); if (b.done) b.done(); };
      m.querySelector('.foot').appendChild(e);
    });
    var f = m.querySelector('input,textarea,.foot button'); if (f) f.focus();
    return m;
  }
  function err(t) { document.getElementById('bpu-err').textContent = t; return false; }
  function val(m, n) { var e = m.querySelector('[name=' + n + ']:checked') || m.querySelector('[name=' + n + ']:not([type=radio]):not([type=checkbox])'); return e ? e.value : ''; }
  function shopText(x) { return x.shop + '（' + SHOPS[x.shop] + '）'; }
  function info(x) {
    return '<div class="info"><b>' + esc(x.name) + '</b>　' + x.mobile + '<br>訂單編號：' + x.no + '<br>贊助項目：' + esc(x.item) + '，每期 ' + money(x.amount) + '，已扣 ' + paidText(x) + '</div>';
  }
  function manualSteps(x) {
    return '<ol class="bpu-steps"><li>登入綠界廠商後台，商店代號 ' + shopText(x) + '</li><li>信用卡收單 → 定期定額查詢，找訂單 ' + x.no + '，停掉它</li><li>回到這裡或異常訂單頁，按「綠界已停」</li></ol>';
  }

  /* 點取消時先選：只退這一期 或 整筆停扣 */
  function askCancel(no, n, done) {
    var x = don(no), p = per(x, n), paid = p.st === 'paid', g = going(x), both = paid && g;
    if (!paid && !g) return dialog({ title: '不能取消', body: '<div class="row">這筆贊助已經停止扣款，這一期不會再扣。</div>' });
    if (!paid) return askStop(no, null, done);
    if (!both) return askRefund(no, n, done, '這筆贊助' + (x.stop ? '已經停扣' : '已經不會再扣款') + '，只能退這一期。');
    dialog({ title: '取消定期定額', body: '<div class="row">' + info(x) + '</div><div class="row bpu-pick" data-copy="10"><div class="k">這次點的是第 ' + n + ' 期（' + day(p.payTime) + ' 已扣款），要怎麼取消？</div>' +
      '<label><input type="radio" name="how" value="refund"><span><b>只退這一期</b><small>之後每個月照常扣款</small></span></label>' +
      '<label><input type="radio" name="how" value="stop"><span><b>整筆停扣</b><small>之後不再扣款，停了就不能恢復</small></span></label></div>',
      buttons: [{ t: '取消' }, { t: '下一步', main: true, fn: function (m) {
        var h = val(m, 'how'); if (!h) return err('請先選一種');
        if (h === 'refund') askRefund(no, n, done); else askStop(no, n, done);
      } }] });
  }
  function askRefund(no, n, done, lead) {
    var x = don(no);
    dialog({ title: '只退這一期', body: '<div class="row">' + info(x) + '</div>' + (lead ? '<div class="row">' + lead + '</div>' : '') +
      '<div class="row">取消第 ' + n + ' 期訂單。' + (going(x) ? '之後每個月照常扣款。' : '') + '<br>退款要到綠界後台操作：商店 ' + shopText(x) + '，退 ' + money(x.amount) + '。</div>',
      buttons: [{ t: '返回' }, { t: '取消第 ' + n + ' 期', main: true, done: done, fn: function () { refund(no, n); } }] });
  }
  function askStop(no, n, done) {
    var x = don(no), p = n && per(x, n), canRefund = p && p.st === 'paid';
    var others = S.dons.filter(function (y) { return y.mobile === x.mobile && y.no !== no && going(y); });
    dialog({ title: '整筆停扣', body: '<div class="row">' + info(x) + '</div>' +
      (others.length ? '<div class="row bpu-warn">這支手機還有另一筆進行中的贊助，請確認要停的是哪一筆：' + others.map(function (y) { return '<br>' + y.no + '　' + esc(y.item) + '，每期 ' + money(y.amount); }).join('') + '</div>' : '') +
      '<div class="row hs"><div class="k">停扣原因<span class="req">*</span></div>' + [1, 2, 3, 9].map(function (k) { return '<label><input type="radio" name="reason" value="' + k + '"> ' + REASONS[k] + '</label>'; }).join('') + '</div>' +
      '<div class="row"><div class="k">備註（選填，最多 200 字）</div><textarea name="note" maxlength="200"></textarea></div>' +
      (canRefund ? '<div class="row hs"><label><input type="checkbox" name="also" value="1"> 第 ' + n + ' 期（' + day(p.payTime) + ' 已扣款）也要退</label></div>' : '') +
      '<div class="row bpu-warn">停扣後不能恢復。之後想繼續捐款，要請贊助者重新下單。</div>',
      buttons: [{ t: '返回' }, { t: '確定停扣', danger: true, fn: function (m) {
        var r = val(m, 'reason'); if (!r) return err('請選停扣原因');
        var also = canRefund && m.querySelector('[name=also]').checked;
        var res = stop(no, r, val(m, 'note').trim()), okRefund = also ? refund(no, n) : null;
        stopResult(no, res, okRefund ? n : null, done);
      } }] });
  }
  function stopResult(no, r, refunded, done) {
    if (done) done();
    var x = don(no), extra = refunded ? '<div class="row">第 ' + refunded + ' 期已取消，請到綠界後台退 ' + money(x.amount) + '（商店 ' + shopText(x) + '）。</div>' : '';
    if (r.ok) return dialog({ title: '已停扣', body: '<div class="row">' + r.text + '，之後不會再扣款。</div>' + extra, buttons: [{ t: '關閉', main: true }] });
    dialog({ title: '等綠界停止', body: '<div class="row bpu-warn">' + r.text + '。</div><div class="row">我們這邊已經停了，從現在起扣到的錢不會入帳。綠界那邊還要' + (r.manual ? '' : '再試一次，或') + '手動停：' + manualSteps(x) + '</div>' + extra,
      buttons: [{ t: '晚點處理' }].concat(r.manual ? [] : [{ t: '再試一次', main: true, fn: function () { stopResult(no, retry(no), refunded, done); } }]) });
  }
  function askConfirmStopped(no, done) {
    var x = don(no);
    dialog({ title: '綠界已停', body: '<div class="row">' + info(x) + '</div><div class="row">先到綠界後台看到這筆已經終止，再按確定。' + manualSteps(x).replace('<li>回到這裡或異常訂單頁，按「綠界已停」</li>', '') + '</div><div class="row hs"><label><input type="checkbox" name="seen" value="1"> 已在綠界後台看到這筆終止</label></div>',
      buttons: [{ t: '返回' }, { t: '綠界已停', main: true, done: done, fn: function (m) { if (!m.querySelector('[name=seen]').checked) return err('請先到綠界後台確認'); confirmStopped(no); } }] });
  }
  function askMarkPaid(no, n, done) {
    var x = don(no);
    dialog({ title: '補第 ' + n + ' 期付款', body: '<div class="row">' + info(x) + '</div><div class="row"><div class="k">綠界後台看到的扣款日期<span class="req">*</span></div><input type="date" name="d" class="bpu-date" max="' + day(S.now).replace(/\//g, '-') + '"></div>' +
      '<div class="row hs"><label><input type="checkbox" name="seen" value="1"> 已到綠界後台確認這一期有扣到</label></div><div class="row">補上後會照正常入帳處理：發通知給捐款者、記入愛心名冊。</div>',
      buttons: [{ t: '返回' }, { t: '確定補付款', main: true, done: done, fn: function (m) {
        var d = val(m, 'd'); if (!d) return err('請填綠界後台看到的扣款日期');
        if (d > day(S.now).replace(/\//g, '-')) return err('扣款日期不能晚於今天');
        if (!m.querySelector('[name=seen]').checked) return err('請先到綠界後台確認這一期有扣到');
        markPaid(no, n, d);
      } }] });
  }

  /* ---- 情境面板（三頁共用，僅供預覽） ----
     extra(b)：這一頁自己的區塊；opt.pick(值)：不換頁就切換；opt.ecpay()：現在要不要顯示綠界回應；opt.btn：會用到綠界回應的按鈕名稱 */
  var ANS = { ok: ['停成功', '之後不再扣款'], already: ['先前就停了', '一樣算停好'], fail: ['沒停成功', '列到異常訂單頁'], timeout: ['沒有回應', '列到異常訂單頁'], manual: ['不通知綠界', '改由人工到綠界停'] };
  function opt(attr, on, t, sub) { return '<button type="button" class="op' + (on ? ' on' : '') + '" aria-pressed="' + !!on + '" ' + attr + '><b>' + t + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</button>'; }
  function panel(extra, render, o) {
    o = o || {}; var btn = o.btn || '整筆停扣';
    var el = document.createElement('details'); el.className = 'devp'; el.innerHTML = '<summary>情境切換（僅供預覽）</summary><div class="in"></div>'; document.body.appendChild(el); VIEW.mount(el);
    function draw(msg, at) {
      var top = el.scrollTop, m = function (k) { return msg && at === k ? '<div class="msg" role="status">' + msg + '</div>' : ''; }, now = S.api ? S.ecpay : 'manual';
      el.querySelector('.in').innerHTML = (extra ? extra() : '') + m('month') +
        (VIEW.now || (o.ecpay && !o.ecpay()) ? '' : '<div class="k">按「' + btn + '」後，假裝綠界這樣回</div>' + Object.keys(ANS).map(function (k) { return opt('data-e="' + k + '"', now === k, ANS[k][0], ANS[k][1]); }).join('') + m('e')) +
        '<div class="k">demo 裡的今天是 ' + day(S.now) + '</div><button type="button" class="rs" data-reset>全部還原，重新操作</button>' + m('reset') + '<div class="lk"><a href="flow-guide(new).html">流程說明</a>　<a href="index.html">demo 入口</a></div>';
      el.scrollTop = top;
    }
    el.addEventListener('click', function (e) {
      var t = e.target.closest('.in button'); if (!t) return;
      var msg = '', at = '';
      if (t.hasAttribute('data-reset')) { reset(); msg = '已還原成一開始的資料'; at = 'reset'; }
      else if (t.dataset.e) { S.api = t.dataset.e !== 'manual'; if (S.api) S.ecpay = t.dataset.e; save(); msg = '已設定。接著按「' + btn + '」，就會看到這個結果'; at = 'e'; }
      else if (t.dataset.m) { msg = nextMonth(t.dataset.no, t.dataset.m === '1'); at = 'month'; }
      else if (t.dataset.pick != null) { o.pick(t.dataset.pick); draw(); return; }
      else if (t.dataset.go) { location.href = VIEW.url(location.pathname + t.dataset.go); return; }
      render(at === 'reset'); draw(msg, at);
    });
    VIEW.on(function () { load(); render(); draw(); });
    draw(); return draw;
  }
  function monthButtons(no) { return '<div class="k">讓時間走到這筆的下個扣款日</div><button type="button" class="rs" data-no="' + no + '" data-m="1">這次有扣到</button><button type="button" class="rs" data-no="' + no + '" data-m="0">這次沒扣到</button>'; }

  load();
  window.addEventListener('storage', function (e) { if (e.key === key()) location.reload(); });
  return { get s() { return S; }, TYPES: TYPES, REASONS: REASONS, SHOPS: SHOPS, UNLIMITED: UNLIMITED, don: don, per: per, day: day, D: D, money: money, esc: esc, paidText: paidText, periodText: periodText, paidCount: paidCount,
    lastPaid: lastPaid, nextWait: nextWait, going: going, finished: finished, autoStopped: autoStopped, shopText: shopText, info: info, dialog: dialog, err: err, val: val,
    askCancel: askCancel, askStop: askStop, askConfirmStopped: askConfirmStopped, askMarkPaid: askMarkPaid, retry: retry, stopResult: stopResult, handle: handle, resume: resume, nowCancel: nowCancel, nowCancelAll: nowCancelAll, nowSetPaid: nowSetPaid, save: save, panel: panel, opt: opt, monthButtons: monthButtons };
})();
