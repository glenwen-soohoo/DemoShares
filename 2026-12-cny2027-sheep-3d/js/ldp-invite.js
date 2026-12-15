/* 好友邀請：分享的人拿自己的邀請碼，被邀請的朋友在活動頁上看歡迎面板、認識無毒農、註冊，再開始逛。

   兩支主站 API（API 網址留空 = 預覽模式，前端模擬）：
     GET  shareCode  已登入會員取得自己的邀請碼
                     回 { code: 'GB7K2P', link: 'https://greenbox.tw/campaign/goat-year-2027/?invite=GB7K2P' }；沒登入回 401
     POST apply      帶入邀請碼 { code }。主站把邀請碼記在這個瀏覽器 30 天，30 天內在任何地方註冊都算這位朋友邀請的
                     回 { valid: true, inviterName: '王○明', expiresAt: '2027-02-04' }
                     或 { valid: false, reason: 'invalid' | 'self' | 'member' }（邀請碼不存在／自己的碼／已經是會員）
   註冊：正式版用活動頁共用登入視窗的註冊（campaign-auth.js），主站註冊時讀 apply 記下的邀請碼，
         發好友分享券給雙方（一位朋友只算一次）。預覽模式在面板裡模擬同樣三步：手機、驗證碼、設密碼。

   流程：
     1. 已登入：載入時取得自己的邀請碼，拍照分享的連結與 QR code 帶上它（js/ldp-guest.js 的 shareLink）
     2. 網址帶 ?invite= 進來、沒登入：呼叫 apply，有效就開歡迎面板；網址上的參數拿掉，重新整理不會再跳
     3. 面板：歡迎（誰邀請你、你們各得什麼）→ 認識無毒農 → 註冊 → 完成，按「開始逛活動」捲到拉霸
     4. 關掉面板以後 30 天內，按任何需要登入的按鈕都會再開這個面板（js/ldp-guest.js 的 login）

   預覽模式的狀態記在 localStorage（cny2027:invite），試作面板可以「用好友邀請開啟」「清除邀請」。
   要排在 ldp-guest.js 後面、main.js 前面。 */
window.CNY_INVITE = (function () {
  var API = {
    shareCode: '',   // 例：'/api/MemberInvite/ShareCode'
    apply: ''        // 例：'/api/MemberInvite/Apply'
  };
  var PREVIEW = !API.shareCode;
  var VALID_DAYS = 30;
  var KEY = 'cny2027:invite';
  var EXISTING_MOBILE = '0912345678';   // 預覽模式：用這支手機註冊會被當成已經是會員

  var G = function () { return window.CNY_GUEST; };
  var $ = function (id) { return document.getElementById(id); };

  function readStore() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function writeStore(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
  function patchStore(p) { writeStore(Object.assign(readStore(), p)); }
  function demoSeed() { try { return JSON.parse(localStorage.getItem('cny2027:demoSeed')) || 1; } catch (e) { return 1; } }

  function pageBase() {
    if (PREVIEW) return location.origin + location.pathname;   // 預覽：連回 demo 這頁，手機掃了才測得到流程
    var c = document.querySelector('link[rel="canonical"]');
    return c && c.href ? c.href : location.origin + location.pathname;
  }

  /* ───────── 分享的人：自己的邀請碼 ───────── */
  var mine = null;   // { code, link }
  function loadMine() {
    if (!G() || !G().loggedIn()) { mine = null; return Promise.resolve(null); }
    if (PREVIEW) {
      var code = 'GB' + (46656 + demoSeed() * 7919).toString(36).toUpperCase().slice(-4);
      mine = { code: code, link: pageBase() + '?invite=' + code };
      return Promise.resolve(mine);
    }
    return fetch(API.shareCode, { credentials: 'same-origin' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { mine = d && d.link ? { code: d.code, link: d.link } : null; return mine; })
      .catch(function () { mine = null; return null; });
  }
  function myLink() { return mine ? mine.link : ''; }

  /* ───────── 被邀請的朋友：帶入邀請碼 ───────── */
  function apply(code) {
    if (PREVIEW) {
      var r;
      if (mine && mine.code === code) r = { valid: false, reason: 'self' };
      else if (G() && G().loggedIn()) r = { valid: false, reason: 'member' };
      else if (!/^GB[0-9A-Z]{4}$/.test(code)) r = { valid: false, reason: 'invalid' };
      else {
        var exp = new Date(Date.now() + VALID_DAYS * 86400000);
        r = { valid: true, inviterName: '王○明', expiresAt: exp.toISOString().slice(0, 10) };
      }
      return Promise.resolve(r);
    }
    return fetch(API.apply, {
      method: 'POST', credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: code })
    })
      .then(function (r) { return r.ok ? r.json() : { valid: false, reason: 'invalid' }; })
      .catch(function () { return { valid: false, reason: 'invalid' }; });
  }

  /* 這個瀏覽器有沒有一筆還在 30 天內、還沒用掉的邀請 */
  function invite() {
    var s = readStore();
    if (!s.code || s.joined) return null;
    if (s.expiresAt && s.expiresAt < new Date().toISOString().slice(0, 10)) return null;
    return s;
  }
  function pending() { return !!invite() && !(G() && G().loggedIn()); }

  /* ───────── 面板 ───────── */
  var STEPS = ['welcome', 'about', 'register', 'done'];
  var reg = { mobile: '', codeSent: false };

  function show(step) {
    var sheet = $('invite');
    if (!sheet) return;
    sheet.querySelectorAll('[data-step]').forEach(function (el) { el.hidden = el.getAttribute('data-step') !== step; });
    var n = STEPS.indexOf(step);
    sheet.querySelectorAll('.iv-dots i').forEach(function (d, i) { d.classList.toggle('on', i <= n); });
    sheet.querySelector('.iv-dots').hidden = step === 'done';
    var focusEl = sheet.querySelector('[data-step="' + step + '"] [data-focus]') || sheet.querySelector('.modal-x');
    if (focusEl) focusEl.focus({ preventScroll: true });   // 換一步從頭讀起：焦點給按鈕，但不讓長內容自己捲到底
    sheet.querySelector('.invite-card').scrollTop = 0;
  }
  function fillNames() {
    var s = readStore();
    document.querySelectorAll('[data-inviter]').forEach(function (el) { el.textContent = s.inviterName || '你的朋友'; });
    document.querySelectorAll('[data-invite-exp]').forEach(function (el) { el.textContent = (s.expiresAt || '').replace(/^\d{4}-0?(\d+)-0?(\d+)$/, '$1/$2'); });
  }
  function open(step) {
    var sheet = $('invite');
    if (!sheet) return;
    fillNames();
    resetRegister();
    sheet.hidden = false;
    show(step || 'welcome');
  }
  function close() {
    var sheet = $('invite');
    if (sheet) sheet.hidden = true;
  }

  /* 註冊三步（正式版換成共用登入視窗） */
  function setMsg(text) { var m = $('iv-msg'); m.textContent = text || ''; m.hidden = !text; }
  function resetRegister() {
    reg = { mobile: '', codeSent: false };
    $('iv-mobile').value = '';
    $('iv-mobile').readOnly = false;
    $('iv-code').value = '';
    $('iv-pass').value = '';
    $('iv-pass2').value = '';
    $('iv-agree').checked = false;
    $('iv-code-row').hidden = true;
    $('iv-pass-row').hidden = true;
    $('iv-exists').hidden = true;
    $('iv-submit').hidden = false;
    $('iv-reg-gift').hidden = false;
    $('iv-submit').textContent = '取得驗證碼';
    setMsg('');
  }
  function submitRegister() {
    setMsg('');
    if (!reg.codeSent) {
      var mobile = $('iv-mobile').value.replace(/\D/g, '');
      if (!/^09\d{8}$/.test(mobile)) { setMsg('請輸入 09 開頭的 10 碼手機號碼'); return; }
      if (mobile === EXISTING_MOBILE) { $('iv-exists').hidden = false; $('iv-submit').hidden = true; $('iv-reg-gift').hidden = true; return; }   // 舊會員只留「直接登入」一顆，不讓他繼續往註冊走
      reg.mobile = mobile;
      reg.codeSent = true;
      $('iv-mobile').readOnly = true;
      $('iv-code-row').hidden = false;
      $('iv-pass-row').hidden = false;
      $('iv-submit').textContent = '完成註冊';
      $('iv-code').focus();
      return;
    }
    if (!/^\d{6}$/.test($('iv-code').value)) { setMsg('請輸入簡訊收到的 6 位數驗證碼'); return; }
    var pass = $('iv-pass').value;
    if (pass.length < 8 || !/[A-Za-z]/.test(pass) || !/\d/.test(pass)) { setMsg('密碼至少 8 碼，要有英文字母和數字'); return; }
    if (pass !== $('iv-pass2').value) { setMsg('兩次輸入的密碼不一樣'); return; }
    if (!$('iv-agree').checked) { setMsg('請勾選同意隱私權政策與使用者條款'); return; }
    patchStore({ joined: true });
    if (G() && G().demo) G().demo.login();
    loadMine();
    show('done');
  }
  /* 已經是會員：登入後直接去拉霸，不發好友分享券 */
  function loginInstead() {
    patchStore({ joined: true });
    if (PREVIEW) { if (G() && G().demo) G().demo.login(); }
    else if (window.GB && window.GB.campaign && typeof window.GB.campaign.requireLogin === 'function') window.GB.campaign.requireLogin();
    loadMine();
    startBrowsing();
  }
  function startBrowsing() {
    close();
    var slot = $('slot');
    if (slot) slot.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* 試作面板 */
  var demo = {
    inviteOpen: function () {
      if (G() && G().demo) G().demo.logout();
      mine = null;
      try { localStorage.removeItem(KEY); } catch (e) {}
      var url = location.pathname + '?invite=GB8K2Q';
      history.replaceState(null, '', url);
      readParam();
    },
    inviteClear: function () { try { localStorage.removeItem(KEY); } catch (e) {} close(); }
  };

  /* 網址上的 ?invite= */
  function readParam() {
    var params = new URLSearchParams(location.search);
    var code = (params.get('invite') || '').trim().toUpperCase();
    if (!code) return Promise.resolve();
    params.delete('invite');
    var rest = params.toString();
    history.replaceState(null, '', location.pathname + (rest ? '?' + rest : '') + location.hash);
    return apply(code).then(function (r) {
      if (!r || !r.valid) return;   // 自己的碼、已經是會員、碼不對：照一般訪客看活動頁
      writeStore({ code: code, inviterName: r.inviterName, expiresAt: r.expiresAt });
      open('welcome');
    });
  }

  function init() {
    var sheet = $('invite');
    if (!sheet) return;
    sheet.addEventListener('click', function (e) {
      if (e.target === sheet || e.target.closest('.modal-x')) { close(); return; }
      var go = e.target.closest('[data-go]');
      if (go) show(go.getAttribute('data-go'));
      if (e.target.closest('[data-login]')) loginInstead();
      if (e.target.closest('[data-start]')) startBrowsing();
    });
    $('iv-form').addEventListener('submit', function (e) { e.preventDefault(); submitRegister(); });
    $('iv-mobile').addEventListener('input', function () { $('iv-exists').hidden = true; $('iv-submit').hidden = false; $('iv-reg-gift').hidden = false; setMsg(''); });   // 改了手機號碼，上一支的提示就收掉
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !sheet.hidden) close(); });
    if (G()) G().onChange(function () { loadMine(); });
    var panel = $('demo');
    if (panel) panel.addEventListener('click', function (e) {
      var a = e.target.getAttribute('data-demo');
      if (demo[a]) demo[a]();
    });
    loadMine().then(readParam);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  return { PREVIEW: PREVIEW, myLink: myLink, pending: pending, open: open, close: close, demo: demo };
})();
