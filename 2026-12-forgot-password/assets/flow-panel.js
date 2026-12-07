/*
  開發預覽面板（工具層，正式頁不會有）
  - 切流程：網站忘記密碼、App 忘記密碼（新版／舊版）、簡訊連結打開的頁面、網站與 App 更改密碼
  - 各頁自己的情境：直接看某個狀態、按下按鈕時伺服器回什麼
  - 手機收到的簡訊：S1 重設連結（點了開連結頁）、S2 密碼已變更通知
  簡訊與連結狀態存在 sessionStorage，換頁也接得上。
*/
(function () {
  var KEY = 'fp-demo-v1';
  var LIFE_MS = 15 * 60 * 1000; // R03：15 分鐘有效

  var FLOWS = [
    { key: 'web-forgot', label: '網站忘記密碼', href: 'forgot-password(PasswordForgot).html' },
    { key: 'app-forgot-new', label: 'App 忘記密碼（新版）', href: 'app-forgot-password(ForgotPasswordScreen).html?ver=new' },
    { key: 'app-forgot-old', label: 'App 忘記密碼（舊版）', href: 'app-forgot-password(ForgotPasswordScreen).html?ver=old' },
    { key: 'reset', label: '簡訊連結打開的頁面', href: 'reset-password(new).html' },
    { key: 'web-change', label: '網站更改密碼', href: 'password-change(PasswordChange).html' },
    { key: 'app-change', label: 'App 更改密碼', href: 'app-change-password(ChangePasswordScreen).html' }
  ];

  function load() {
    var s;
    try { s = JSON.parse(sessionStorage.getItem(KEY)) || {}; } catch (e) { s = {}; }
    s.sms = s.sms || [];
    return s;
  }
  function save(s) { sessionStorage.setItem(KEY, JSON.stringify(s)); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function stamp(t) { var d = new Date(t); return pad(d.getMonth() + 1) + '/' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function token() {
    var a = new Uint8Array(16);
    crypto.getRandomValues(a);
    return btoa(String.fromCharCode.apply(null, a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function linkStatus(m) {
    if (m.status !== 'live') return m.status;
    if (Date.now() - m.created > LIFE_MS) return 'expired';
    return 'live';
  }

  var api = {
    /** S1：前面還沒用的連結全部失效（R05），產生新連結 */
    addS1: function (opt) {
      var s = load();
      s.sms.forEach(function (m) { if (m.type === 'S1' && m.status === 'live') m.status = 'replaced'; });
      var t = token();
      s.sms.push({ type: 'S1', token: t, from: opt.from, ret: opt.ret || '', mobile: opt.mobile, created: Date.now(), status: 'live' });
      save(s);
      render();
      return t;
    },
    /** S2：密碼已變更通知 */
    addS2: function (opt) {
      var s = load();
      s.sms.push({ type: 'S2', mobile: opt.mobile || '', created: Date.now() });
      save(s);
      render();
    },
    /** 查連結：回 { status: live|used|replaced|expired|missing, rec } */
    lookup: function (t) {
      var rec = load().sms.filter(function (m) { return m.type === 'S1' && m.token === t; })[0];
      if (!rec) return { status: 'missing', rec: null };
      return { status: linkStatus(rec), rec: rec };
    },
    /** 儲存新密碼成功：這支手機所有還沒用的連結全部失效（R04、R06） */
    consume: function (t) {
      var s = load();
      var rec = s.sms.filter(function (m) { return m.type === 'S1' && m.token === t; })[0];
      s.sms.forEach(function (m) {
        if (m.type === 'S1' && m.status === 'live' && (!rec || m.mobile === rec.mobile)) m.status = 'used';
      });
      save(s);
      render();
    },
    get: function (k, d) { var s = load(); return s[k] === undefined ? d : s[k]; },
    set: function (k, v) { var s = load(); s[k] = v; save(s); },
    init: init,
    mark: mark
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
    if (!list.length) box.appendChild(el('div', 'devsms-empty', '還沒有簡訊。按「傳送重設連結」或改完密碼後會出現在這裡。'));
    list.forEach(function (m) {
      var it = el('div', 'devsms-item');
      if (m.type === 'S1') {
        var st = linkStatus(m);
        if (st !== 'live') it.classList.add('is-dead');
        it.appendChild(document.createTextNode('【無毒農】您的重設密碼連結，15 分鐘內有效。不是本人操作請忽略，不要把連結轉給別人。'));
        var a = el('a', '', 'https://greenbox.tw/pw/' + m.token);
        a.href = 'reset-password(new).html?t=' + encodeURIComponent(m.token);
        it.appendChild(a);
        var note = { live: '', used: '・已用過', replaced: '・已被新的連結取代', expired: '・已超過 15 分鐘' }[st];
        it.appendChild(el('div', 'devsms-meta', (m.from === 'app' ? 'App 發起' : '網站發起') + '・' + stamp(m.created) + note));
      } else {
        it.appendChild(document.createTextNode('【無毒農】您的會員密碼已於 ' + stamp(m.created) + ' 變更。如果不是您本人操作，請立即聯絡客服 (02)2771-2900。'));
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
    if (!root) return;
    var list = root.querySelector('.devlist[data-sec="' + id + '"]');
    if (!list) return;
    (opts.sections || []).forEach(function (sd) { if (sd.id === id) sd.value = v; });
    list.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === v); });
  }
})();
