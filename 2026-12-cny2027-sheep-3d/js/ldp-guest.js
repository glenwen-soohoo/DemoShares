/* 新增：本次需求。熟客、新客同一頁：依「有沒有登入」「是不是朋友的邀請連結點進來的」，換掉幾行字。
   - 主視覺：朋友邀請進來、還沒登入的人，多一塊「朋友送你一張折價券，註冊就能領」
   - 拉霸：沒登入時按鈕寫「登入拉一把」，下面多一顆「註冊送新會員券」的按鈕；登入後跟熟客看到的一樣
   - 拍照分享：有登入就在連結與照片上的 QR code 帶自己的邀請碼（js/sheep-walk.js 讀這裡）

   邀請碼就是主站「好友分享」用的會員編號：好友從 /Login/Register_2?inviteCode={會員編號} 註冊，兩邊各拿一張好友分享券。
   這頁的分享連結改成先開活動頁（?invite={會員編號}），朋友按登入／註冊時，要把這個編號帶進註冊頁的 inviteCode。
   正式版要跟工程確認兩件事：會員編號從哪裡拿（campaign-auth 的 GB.campaign），以及登入／註冊時怎麼把 invite 帶過去。

   預覽模式（ldp/js/services.js 沒填 API）沒有真的登入：用 localStorage 記一個假的登入狀態，試作面板可以切換。
   要排在 services.js 後面、main.js 前面。 */
window.CNY_GUEST = (function () {
  var S = window.CNY_API;
  var PREVIEW = !!(S && S.PREVIEW);
  var KEY_LOGIN = 'cny2027:demoLogin';
  var KEY_INVITE = 'cny2027:invite';

  function readJSON(store, k, def) { try { var v = store.getItem(k); return v === null ? def : JSON.parse(v); } catch (e) { return def; } }
  function writeJSON(store, k, v) { try { if (v === null) store.removeItem(k); else store.setItem(k, JSON.stringify(v)); } catch (e) {} }

  /* 網址帶 ?i= 進來（舊的 ?invite= 也認）：記在這個分頁裡，滑到別段、重新整理都還在。
     參數名只用一個字母，是為了讓照片上的 QR code 短一點、格子少一點 */
  var params = new URLSearchParams(location.search);
  var q = params.get('i') || params.get('invite');
  if (/^\d{1,10}$/.test(q || '')) writeJSON(sessionStorage, KEY_INVITE, q);

  function member() {
    var g = window.GB && window.GB.campaign;
    return g && (g.member || g.user) || null;
  }
  function loggedIn() {
    if (PREVIEW) return readJSON(localStorage, KEY_LOGIN, false) === true;
    return !!member();
  }
  /* 分享用的邀請碼：沒登入就沒有 */
  function inviteCode() {
    if (!loggedIn()) return '';
    if (PREVIEW) return String(100000 + readJSON(localStorage, 'cny2027:demoSeed', 1));
    var m = member();
    return String((m && (m.id || m.memberId)) || '');
  }
  /* 這個人是不是朋友邀請進來的（自己已經登入就不算） */
  function invitedBy() {
    return loggedIn() ? '' : (readJSON(sessionStorage, KEY_INVITE, '') || '');
  }
  /* 分享出去的連結：活動頁本身，有邀請碼就帶上 */
  function withInvite(base) {
    var code = inviteCode();
    return base + (code ? '?i=' + code : '');
  }
  function shareLink() { return withInvite(location.origin + location.pathname); }
  /* 照片上 QR code 用的連結：用活動頁的正式網址（<link rel="canonical">），不用目前這頁的網址。
     正式網址最短，QR code 的格子就少，手機比較好掃。試作版放在 DemoShares 時，掃了會連到還沒上線的正式頁 */
  function qrLink() {
    var c = document.querySelector('link[rel="canonical"]');
    return withInvite(c && c.href ? c.href : location.origin + location.pathname);
  }

  function login() {
    if (PREVIEW) { writeJSON(localStorage, KEY_LOGIN, true); render(); return; }
    if (window.GB && window.GB.campaign && typeof window.GB.campaign.requireLogin === 'function') window.GB.campaign.requireLogin();
  }

  var listeners = [];
  function render() {
    var invited = !!invitedBy(), inside = loggedIn();
    var heroInvite = document.getElementById('hero-invite');
    if (heroInvite) heroInvite.hidden = !invited;
    var guest = document.getElementById('slot-guest');
    if (guest) {
      guest.hidden = inside;
      guest.textContent = invited ? '註冊領新會員券＋朋友送的折價券' : '還沒有帳號？註冊送新會員券';
    }
    listeners.forEach(function (fn) { fn(); });
  }
  function onChange(fn) { listeners.push(fn); }

  /* 試作面板：切換登入狀態、模擬從朋友的邀請連結進來 */
  var demo = {
    logout: function () { writeJSON(localStorage, KEY_LOGIN, false); writeJSON(sessionStorage, KEY_INVITE, null); render(); },
    login: function () { writeJSON(localStorage, KEY_LOGIN, true); render(); },
    invited: function () { writeJSON(localStorage, KEY_LOGIN, false); writeJSON(sessionStorage, KEY_INVITE, '100001'); render(); }
  };

  function init() {
    var guest = document.getElementById('slot-guest');
    if (guest) guest.addEventListener('click', login);   // 註冊、登入走同一個入口
    render();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  return { loggedIn: loggedIn, inviteCode: inviteCode, invitedBy: invitedBy, shareLink: shareLink, qrLink: qrLink, login: login, onChange: onChange, render: render, demo: demo };
})();
