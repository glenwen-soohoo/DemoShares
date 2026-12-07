/*
  開發預覽面板（工具層，正式頁不會有）
  - 切流程：網站忘記密碼、設定新密碼頁、App 忘記密碼（新版／舊版）、App 設定新密碼、網站與 App 更改密碼
  - 各頁自己的情境：直接看某個狀態、按下按鈕時伺服器回什麼
  - 手機收到的簡訊：S1 驗證碼、S2 密碼已變更通知
  簡訊、驗證碼、驗證通過後的授權都存在 sessionStorage，換頁也接得上；瀏覽器不給用時改存在記憶體。
  被流程走查頁（flow-walkthrough.html）用 iframe 嵌進去時不畫面板，改把各頁情境、簡訊、目前網址用 postMessage 送給走查頁。
  走查頁不讀 sessionStorage：雙擊開檔（file://）時有些瀏覽器會讓 iframe 跟外層各用一份，外層讀不到。
*/
(function () {
  var KEY = 'fp-demo-v1';
  var EMBED = window.parent !== window;
  if (EMBED) document.documentElement.classList.add('is-embed');
  function post(data) { if (EMBED) window.parent.postMessage(data, '*'); }
  var CODE_MS = 10 * 60 * 1000;   // R03：驗證碼 10 分鐘有效
  var GRANT_MS = 15 * 60 * 1000;  // R12：驗證通過後 15 分鐘內要設定好
  var MAX_WRONG = 5;              // R07：10 分鐘內錯 5 次就鎖

  var FLOWS = [
    { key: 'walk', label: '整個流程（左右對照）', href: 'flow-walkthrough.html' },
    { key: 'web-forgot', label: '網站忘記密碼', href: 'forgot-password(PasswordForgot).html' },
    { key: 'reset', label: '設定新密碼頁', href: 'reset-password(new).html' },
    { key: 'app-forgot-new', label: 'App 忘記密碼（新版）', href: 'app-forgot-password(ForgotPasswordScreen).html?ver=new' },
    { key: 'app-reset', label: 'App 設定新密碼', href: 'app-reset-password(new).html' },
    { key: 'app-forgot-old', label: 'App 忘記密碼（舊版）', href: 'app-forgot-password(ForgotPasswordScreen).html?ver=old' },
    { key: 'web-change', label: '網站更改密碼', href: 'password-change(PasswordChange).html' },
    { key: 'app-change', label: 'App 更改密碼（新版）', href: 'app-change-password(ChangePasswordScreen).html' },
    { key: 'app-change-old', label: 'App 更改密碼（舊版）', href: 'app-change-password(ChangePasswordScreen).html?ver=old' }
  ];

  var MEM = null;   // sessionStorage 不能用時的備援
  function load() {
    var s;
    try { s = JSON.parse(sessionStorage.getItem(KEY)) || {}; } catch (e) { s = MEM ? JSON.parse(MEM) : {}; }
    s.sms = s.sms || [];
    return s;
  }
  function save(s) {
    var t = JSON.stringify(s);
    try { sessionStorage.setItem(KEY, t); } catch (e) { MEM = t; }
  }
  // 走查頁每換一次情境就給 iframe 一個新的 name：看到新的 name 就從頭開始（沒有簡訊、沒有授權、失敗次數歸零）
  if (EMBED && /^fp-run-/.test(window.name) && load().run !== window.name) save({ sms: [], run: window.name });
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function stamp(t) { var d = new Date(t); return pad(d.getMonth() + 1) + '/' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function code6() {
    var a = new Uint32Array(1);
    crypto.getRandomValues(a);
    return String(a[0] % 1000000).padStart(6, '0');
  }
  function codeStatus(m) {
    if (m.status !== 'live') return m.status;
    if (Date.now() - m.created > CODE_MS) return 'expired';
    return 'live';
  }
  function smsText(m) {
    return m.type === 'S1'
      ? '【無毒農】重設密碼驗證碼 ' + m.code + '，10 分鐘內有效。請勿告訴任何人，包括客服人員。不是本人操作請忽略。'
      : '【無毒農】您的會員密碼已於 ' + stamp(m.created) + ' 變更。如果不是您本人操作，請立即聯絡客服 (02)2771-2900。';
  }

  var api = {
    /** S1：前面還沒用的驗證碼全部失效（R05），產生新驗證碼；錯誤次數不歸零（R07 照時間解鎖） */
    addS1: function (opt) {
      var s = load();
      s.sms.forEach(function (m) { if (m.type === 'S1' && m.status === 'live' && m.mobile === opt.mobile) m.status = 'replaced'; });
      var c = code6();
      s.sms.push({ type: 'S1', code: c, mobile: opt.mobile, created: Date.now(), status: 'live' });
      save(s);
      render();
      return c;
    },
    /** S2：密碼已變更通知 */
    addS2: function (opt) {
      var s = load();
      s.sms.push({ type: 'S2', mobile: opt.mobile || '', created: Date.now() });
      save(s);
      render();
    },
    /** 這支手機最新一封還能用的驗證碼（「填入簡訊驗證碼」用） */
    latestCode: function (mobile) {
      var list = load().sms.filter(function (m) { return m.type === 'S1' && m.mobile === mobile && codeStatus(m) === 'live'; });
      return list.length ? list[list.length - 1].code : '';
    },
    /**
     * 驗證：回 'ok' | 'wrong' | 'locked'。
     * 非會員手機收不到驗證碼，任何一組都是 'wrong'，錯滿 5 次一樣 'locked'（R22）
     */
    verify: function (mobile, c, ctx) {
      var s = load();
      var g = (s.guard = s.guard || {})[mobile] || { n: 0, first: 0, until: 0 };
      var now = Date.now();
      if (g.until > now) return 'locked';
      var rec = s.sms.filter(function (m) { return m.type === 'S1' && m.mobile === mobile && m.code === c && codeStatus(m) === 'live'; })[0];
      if (rec) {
        rec.status = 'used';                                   // R04：用一次就失效
        s.guard[mobile] = { n: 0, first: 0, until: 0 };
        s.grant = { mobile: mobile, from: ctx.from, ret: ctx.ret || '', at: now };   // R10
        save(s);
        render();
        return 'ok';
      }
      if (!g.first || now - g.first > CODE_MS) g = { n: 0, first: now, until: 0 };
      g.n += 1;
      if (g.n >= MAX_WRONG) {
        g.until = now + CODE_MS;
        s.sms.forEach(function (m) { if (m.type === 'S1' && m.mobile === mobile && m.status === 'live') m.status = 'void'; });
      }
      s.guard[mobile] = g;
      save(s);
      render();
      return g.n >= MAX_WRONG ? 'locked' : 'wrong';
    },
    /** 驗證通過後的授權：回 { mobile, from, ret, at } 或 null（沒有、超過 15 分鐘） */
    grant: function () {
      var g = load().grant;
      if (!g) return null;
      if (Date.now() - g.at > GRANT_MS) return null;
      return g;
    },
    /** 儲存成功或失效時清掉授權（R13） */
    clearGrant: function () { var s = load(); delete s.grant; save(s); },
    /** 預覽用：讓授權變成超過 15 分鐘 */
    expireGrant: function () { var s = load(); if (s.grant) { s.grant.at = Date.now() - GRANT_MS - 1000; save(s); } },
    get: function (k, d) { var s = load(); return s[k] === undefined ? d : s[k]; },
    set: function (k, v) { var s = load(); s[k] = v; save(s); },
    smsText: smsText,
    init: init,
    mark: mark,
    embedded: EMBED
  };
  window.FlowPanel = api;

  var root, opts;

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  function init(o) {
    opts = o || {};
    if (EMBED) {
      post({
        type: 'fp-config', flow: opts.flow, note: opts.note || '',
        sections: (opts.sections || []).map(function (sd, i) {
          return {
            i: i, id: sd.id, title: sd.title, value: sd.value,
            choices: sd.choices ? sd.choices.map(function (c) { return { v: c.v, label: c.label }; }) : null,
            buttons: sd.buttons ? sd.buttons.map(function (b) { return { label: b.label, when: b.when || null }; }) : null
          };
        })
      });
      post({ type: 'fp-loc', href: location.href });
      post({ type: 'fp-sms', sms: load().sms });
      window.addEventListener('message', function (e) {
        var d = e.data || {};
        if (d.type === 'fp-clear') { var s = load(); s.sms = []; save(s); render(); return; }
        var sd = (opts.sections || [])[d.i];
        if (!sd) return;
        if (d.type === 'fp-choose' && sd.choices) { sd.value = d.v; if (sd.onChange) sd.onChange(d.v); }
        if (d.type === 'fp-btn' && sd.buttons && sd.buttons[d.j]) sd.buttons[d.j].onClick();
      });
      return;
    }
    root = el('div', 'devpanel');
    root.id = 'devpanel';
    if (window.matchMedia && window.matchMedia('(max-width:480px)').matches) root.classList.add('collapsed');
    var hd = el('div', 'devpanel-hd');
    hd.appendChild(el('span', '', '開發預覽面板'));
    var tg = el('button', '', root.classList.contains('collapsed') ? '＋' : '－');
    tg.type = 'button';
    tg.addEventListener('click', function () {
      root.classList.toggle('collapsed');
      tg.textContent = root.classList.contains('collapsed') ? '＋' : '－';
    });
    hd.appendChild(tg);
    root.appendChild(hd);
    root.appendChild(el('div', 'devpanel-bd'));
    document.body.appendChild(root);
    render();
  }

  function section(title) {
    var sec = el('div', 'devsec');
    sec.appendChild(el('p', 'devsec-title', title));
    return sec;
  }

  function render() {
    if (EMBED) { post({ type: 'fp-sms', sms: load().sms }); return; }
    if (!root) return;
    var bd = root.querySelector('.devpanel-bd');
    var keep = bd.scrollTop;
    bd.innerHTML = '';

    // 流程
    var sf = section('流程');
    var lf = el('div', 'devlist');
    FLOWS.forEach(function (f) {
      var a = el('a', f.key === opts.flow ? 'on' : '', f.label);
      a.href = f.href;
      lf.appendChild(a);
    });
    sf.appendChild(lf);
    bd.appendChild(sf);

    // 各頁情境
    (opts.sections || []).forEach(function (sd) {
      var sec = section(sd.title);
      if (sd.choices) {
        var list = el('div', 'devlist');
        list.dataset.sec = sd.id;
        sd.choices.forEach(function (c) {
          var b = el('button', c.v === sd.value ? 'on' : '', c.label);
          b.type = 'button';
          b.dataset.v = c.v;
          b.addEventListener('click', function () {
            sd.value = c.v;
            mark(sd.id, c.v);
            if (sd.onChange) sd.onChange(c.v);
          });
          list.appendChild(b);
        });
        sec.appendChild(list);
      }
      if (sd.buttons) {
        var act = el('div', 'devact');
        sd.buttons.forEach(function (bt) {
          var b = el('button', '', bt.label);
          b.type = 'button';
          b.addEventListener('click', bt.onClick);
          act.appendChild(b);
        });
        sec.appendChild(act);
      }
      bd.appendChild(sec);
    });

    // 手機收到的簡訊
    var ss = section('手機收到的簡訊');
    var box = el('div', 'devsms');
    var list = load().sms.slice().reverse();
    if (!list.length) box.appendChild(el('div', 'devsms-empty', '還沒有簡訊。按「傳送驗證碼」或改完密碼後會出現在這裡。'));
    list.forEach(function (m) {
      var it = el('div', 'devsms-item');
      it.appendChild(document.createTextNode(smsText(m)));
      if (m.type === 'S1') {
        var st = codeStatus(m);
        if (st !== 'live') it.classList.add('is-dead');
        var note = { live: '', used: '・已用過', replaced: '・已被新的驗證碼取代', expired: '・已超過 10 分鐘', void: '・錯太多次已失效' }[st];
        it.appendChild(el('div', 'devsms-meta', '驗證碼・' + stamp(m.created) + note));
      } else {
        it.appendChild(el('div', 'devsms-meta', '密碼已變更通知・' + stamp(m.created)));
      }
      box.appendChild(it);
    });
    ss.appendChild(box);
    if (list.length) {
      var clr = el('div', 'devact');
      var cb = el('button', '', '清空簡訊');
      cb.type = 'button';
      cb.addEventListener('click', function () { var s = load(); s.sms = []; save(s); render(); });
      clr.appendChild(cb);
      ss.appendChild(clr);
    }
    bd.appendChild(ss);

    bd.appendChild(el('p', 'devnote', (opts.note ? opts.note + ' ' : '') + '此面板僅供預覽，正式頁不會有。'));
    bd.scrollTop = keep;
  }

  /** 讓頁面自己切狀態時，面板上的選取也跟著換 */
  function mark(id, v) {
    if (EMBED) { ((opts && opts.sections) || []).forEach(function (sd) { if (sd.id === id) sd.value = v; }); post({ type: 'fp-mark', id: id, v: v }); return; }
    if (!root) return;
    var list = root.querySelector('.devlist[data-sec="' + id + '"]');
    if (!list) return;
    (opts.sections || []).forEach(function (sd) { if (sd.id === id) sd.value = v; });
    list.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === v); });
  }
})();
