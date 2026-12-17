/* 熟客、新客同一頁：依「有沒有登入」換掉拉霸的幾行字。
   - 拉霸：沒登入時按鈕寫「登入拉一把」，下面多一顆「註冊送新會員券」的按鈕；登入後跟熟客看到的一樣
   - 拍照分享：已登入的人，連結與照片上的 QR code 帶自己的邀請碼（js/ldp-invite.js 取得）；沒登入或還沒拿到邀請碼時帶活動頁網址（js/sheep-walk.js 讀這裡）
   - 帶著好友邀請進來、還沒登入的人，按登入一律先開好友邀請的面板（js/ldp-invite.js）

   預覽模式（ldp/js/services.js 沒填 API）沒有真的登入：用 localStorage 記一個假的登入狀態，試作面板可以切換。
   要排在 services.js 後面、main.js 前面。 */
window.CNY_GUEST = (function () {
  var S = window.CNY_API;
  var PREVIEW = !!(S && S.PREVIEW);
  var KEY_LOGIN = 'cny2027:demoLogin';

  function readJSON(store, k, def) { try { var v = store.getItem(k); return v === null ? def : JSON.parse(v); } catch (e) { return def; } }
  function writeJSON(store, k, v) { try { if (v === null) store.removeItem(k); else store.setItem(k, JSON.stringify(v)); } catch (e) {} }

  function member() {
    var g = window.GB && window.GB.campaign;
    return g && (g.member || g.user) || null;
  }
  function loggedIn() {
    if (PREVIEW) return readJSON(localStorage, KEY_LOGIN, false) === true;
    return !!member();
  }
  /* 分享出去的連結與照片上的 QR code：都用活動頁的正式網址（<link rel="canonical">），不用目前這頁的網址。
     正式網址最短，QR code 的格子就少，手機比較好掃。試作版放在 DemoShares 時，掃了會連到還沒上線的正式頁 */
  function pageLink() {
    var c = document.querySelector('link[rel="canonical"]');
    return c && c.href ? c.href : location.origin + location.pathname;
  }

  /* 分享出去的連結：已登入而且拿到邀請碼時，帶自己的邀請碼 */
  function shareLink() {
    var inv = window.CNY_INVITE;
    return (loggedIn() && inv && inv.myLink()) || pageLink();
  }

  function login() {
    var inv = window.CNY_INVITE;
    if (inv && inv.pending()) { inv.open(); return; }   // 帶著好友邀請進來的人：先看邀請面板，在面板裡註冊或登入
    if (PREVIEW) { writeJSON(localStorage, KEY_LOGIN, true); render(); return; }
    if (window.GB && window.GB.campaign && typeof window.GB.campaign.requireLogin === 'function') window.GB.campaign.requireLogin();
  }

  var listeners = [];
  function render() {
    var guest = document.getElementById('slot-guest');
    if (guest) {
      guest.textContent = '還沒有帳號？註冊送新會員券';
      guest.hidden = loggedIn();
    }
    listeners.forEach(function (fn) { fn(); });
  }
  function onChange(fn) { listeners.push(fn); }

  /* 試作面板：切換登入狀態 */
  var demo = {
    logout: function () { writeJSON(localStorage, KEY_LOGIN, false); render(); },
    login: function () { writeJSON(localStorage, KEY_LOGIN, true); render(); }
  };

  function init() {
    var guest = document.getElementById('slot-guest');
    if (guest) guest.addEventListener('click', login);   // 註冊、登入走同一個入口
    render();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  return { loggedIn: loggedIn, pageLink: pageLink, shareLink: shareLink, login: login, onChange: onChange, render: render, demo: demo };
})();
