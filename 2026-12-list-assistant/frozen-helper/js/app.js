/* 冷凍食材推薦小幫手（活動頁 /campaign/frozen-helper/）
   - 內容（分類、情境、推薦文案、跑馬燈、優惠券）在 js/content.js
   - 商品名稱、價格、圖片、售完即時抓冷凍超市的商品列表 API，用商品 ID 對上 content.js
   - 這一頁會被官網的全站入口用內嵌框（iframe）載入；直接打開網址也能單獨預覽 */
(function () {
'use strict';
const C = window.FH_CONTENT;
const SLUG = C.slug;
const PRODUCT_API = 'https://gb-product.azurewebsites.net/api/Product/category/7/list';

const escTop = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ICONS = {
  fish:'<path d="M3 12c3-5 9-6 14-2l4-3v10l-4-3c-5 4-11 3-14-2Z"/><circle cx="8" cy="11" r=".9" fill="currentColor"/>',
  tv:'<rect x="3" y="7" width="18" height="12" rx="2"/><path d="M9 3l3 3 3-3"/>',
  micro:'<rect x="2.5" y="5" width="19" height="14" rx="2"/><rect x="5.5" y="8" width="10" height="8" rx="1"/><path d="M18.5 9v.01M18.5 12v.01"/>',
  bag:'<path d="M6 7h12l-1 13H7Z"/><path d="M9 7a3 3 0 0 1 6 0"/>',
  fryer:'<rect x="5" y="4" width="14" height="16" rx="4"/><circle cx="12" cy="13" r="3.5"/><path d="M9 7.5h6"/>',
  smile:'<circle cx="12" cy="12" r="9"/><path d="M8.5 14a4 4 0 0 0 7 0"/><path d="M9 9.5v.01M15 9.5v.01"/>',
  ladle:'<path d="M15 3v8"/><path d="M5 11h14a7 7 0 0 1-14 0Z"/>',

  zap:'<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  rice:'<path d="M3 12h18a9 9 0 0 1-18 0Z"/><path d="M6.5 12a5.5 4 0 0 1 11 0"/><path d="M10 7.5v.01M13 6.5v.01M15 8v.01"/>',
  home:'<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>',
  chef:'<path d="M7 14a4 4 0 1 1 1.6-7.7A4.5 4.5 0 0 1 15.4 6a4 4 0 1 1 1.6 8v6H7Z"/><path d="M7 17h10"/>',
  dice:'<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1" fill="currentColor"/><circle cx="16" cy="8" r="1" fill="currentColor"/><circle cx="12" cy="12" r="1" fill="currentColor"/><circle cx="8" cy="16" r="1" fill="currentColor"/><circle cx="16" cy="16" r="1" fill="currentColor"/>',
  pizza:'<path d="M12 3 3.5 18.5a15 15 0 0 0 17 0Z"/><path d="M5.3 15.5a12 12 0 0 0 13.4 0"/><circle cx="11" cy="10.5" r="1"/><circle cx="13.5" cy="14" r="1"/>',
  soup:'<path d="M3 12h18a9 9 0 0 1-18 0Z"/><path d="M8 8.5c0-1.5 1-1.5 1-3M12 8.5c0-1.5 1-1.5 1-3M16 8.5c0-1.5 1-1.5 1-3"/>',
  dumbbell:'<path d="M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11"/>',
  pour:'<path d="M3 13h18a9 9 0 0 1-18 0Z"/><path d="M12 3v6.5M9.5 7 12 9.5 14.5 7"/>',
  flame:'<path d="M12 3c1 4 5.5 5.5 5.5 10.5a5.5 5.5 0 0 1-11 0c0-2.8 1.6-4 2.6-5.6.6 1.6 1.6 2.3 2.6 2.3 0-2.7-1-4.6.3-7.2Z"/>',
  bento:'<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 11.5h18M12 11.5V19"/>',
  family:'<circle cx="8.5" cy="7.5" r="3"/><path d="M2.5 20a6 6 0 0 1 12 0"/><circle cx="17" cy="9.5" r="2.3"/><path d="M15.2 14.6A4.5 4.5 0 0 1 21.5 19"/>',
  leaf:'<path d="M5 19C5 10 10.5 4.5 20 4c-.5 9.5-6 15-15 15Z"/><path d="M5 19 13.5 10.5"/>',
  baby:'<circle cx="12" cy="13" r="7.5"/><circle cx="9.5" cy="12" r=".9" fill="currentColor"/><circle cx="14.5" cy="12" r=".9" fill="currentColor"/><path d="M10 15.8a2.6 2.6 0 0 0 4 0"/><path d="M12 5.5c0-1.4 1-2.2 2.2-2"/>',
  grill:'<path d="M4 10h16a8 8 0 0 1-16 0Z"/><path d="M8 18l-2 3M16 18l2 3"/><path d="M9 3.5c-.6 1 .6 1.8 0 3M12.5 3.5c-.6 1 .6 1.8 0 3M16 3.5c-.6 1 .6 1.8 0 3"/>',
  glass:'<path d="M8 3h8l-.8 6.2a3.2 3.2 0 0 1-6.4 0Z"/><path d="M12 12.5V20M8.5 21h7"/>',
  pot:'<path d="M4 10h16v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4Z"/><path d="M2 10h2M20 10h2M3.5 10a8.5 2 0 0 1 17 0"/><path d="M10 3.5c-.6 1 .6 1.8 0 3M14 3.5c-.6 1 .6 1.8 0 3"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  refresh:'<path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4v5h-5"/>',
  restart:'<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v5h5"/>',
  back:'<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  cart:'<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2 3h3l2.6 12.2h11l2.1-8.2H6.2"/>',
  pan:'<circle cx="10" cy="13" r="6.5"/><path d="M16.5 13H22"/>',
  snow:'<path d="M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17"/><path d="M9.5 4 12 6.5 14.5 4M9.5 20 12 17.5l2.5 2.5"/>',
  tag:'<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9Z"/><circle cx="8" cy="8" r="1.5"/>',
  close:'<path d="M6 6l12 12M18 6 6 18"/>',
  prev:'<path d="M15 5l-7 7 7 7"/>',
  next:'<path d="M9 5l7 7-7 7"/>'
};
const ICON_OF = {"健身控":'dumbbell',"在家吃好料":'glass',"下班只想快點吃":'zap',"全家人的家常菜":'home',"家有小朋友":'baby',"天冷燉補・火鍋":'pot',"增肌要吃夠蛋白":'dumbbell',"減脂也要吃飽":'leaf',"練完懶得煮，開袋即食":'bag',"在家開燒肉趴":'grill',"海鮮控的豪華餐桌":'fish',"約會／請客端得出場":'glass',"微波加熱就開飯":'micro',"一鍋滾水搞定":'soup',"丟進氣炸鍋就好":'fryer',"追劇配點小東西":'tv',"超下飯的熱炒":'flame',"煎一下就上桌":'pan',"一次備好幾天的便當":'bento',"寶寶副食品":'baby',"小孩搶著吃":'smile',"火鍋料一次備齊":'soup',"週末慢燉一大鍋":'pot',"一包就是一碗好湯":'ladle',"沒想法，你幫我想":'dice',"再幫我想一個":'dice',"還有別的嗎？":'plus',"同一種，換個吃法":'refresh',"重新聊":'restart',"換一種":'back','快速搞定':'zap','白飯殺手':'rice','好好吃飯':'home','小廚神上線':'chef','沒想法，幫我決定':'dice','再幫我抽一次':'dice',
  '今晚耍廢配追劇':'pizza','下班只想喝碗熱湯':'soup','健身族補蛋白不求人':'dumbbell','淋上去就開吃':'pour','大火快炒一盤':'flame','明天的便當菜一起搞定':'bento',
  '全家人的家常晚餐':'family','減脂也要吃飽飽':'leaf','寶寶也能一起吃':'baby','在家開燒肉店':'grill','請客端出來超有面子':'glass','週末慢燉一大鍋':'pot',
  '再推薦幾個':'plus','同一派換個吃法':'refresh','從頭再選':'restart','換一派':'back','直接逛冷凍超市':'cart'};
const ico = n => ICONS[n] ? '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' + ICONS[n] + '</svg>' : '';
/* 拿掉 emoji：不同電腦的 emoji 字型不一樣，畫面上一律改用上面的 SVG 圖示 */
const noEmoji = s => String(s ?? '').replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{1F3FB}-\u{1F3FF}↩↻➕]/gu, '').replace(/「\s+/g, '「').replace(/([\u4e00-\u9fff])[ \t]+(?=[\u4e00-\u9fff])/g, '$1，').replace(/[ \t]{2,}/g, ' ').replace(/ *\n */g, '\n').trim();
const chipHTML = label => { const t = noEmoji(label); return ico(ICON_OF[t]) + '<span>' + escTop(t) + '</span>'; };

const $ = s => document.querySelector(s);
const body = $('#fb-body');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const scroll = () => requestAnimationFrame(() => { body.scrollTop = body.scrollHeight; });
const wait = ms => new Promise(r => setTimeout(r, ms));
// 對話頭像沿用頁首那張圖（上傳後系統會把 HTML 裡的圖改指到 CDN，這樣兩邊永遠一致）
const AVATAR = '<div class="mini"><img src="' + esc((document.querySelector('.fb-ava img') || {}).src || 'img/avatar.svg') + '" alt=""></div>';

/* ===== 外層頁面（官網）===== */
const inFrame = window.parent !== window;
function parentWin() { try { return inFrame && window.parent.location.href ? window.parent : null; } catch (e) { return null; } }
function hostLocation() { const p = parentWin(); return p ? p.location : window.location; }
function pageKey() {   // 和彈跳視窗一樣取網址前兩段（Controller/Action）
  try { return hostLocation().pathname.split('/').filter(Boolean).slice(0, 2).join('/'); } catch (e) { return ''; }
}

/* ===== GA4：事件交給外層頁面的 GTM（dataLayer）===== */
function track(event, params) {
  const p = parentWin();
  const dl = (p && p.dataLayer) || (window.dataLayer = window.dataLayer || []);
  try { dl.push(Object.assign({event: event, assistant: SLUG, page: pageKey()}, params || {})); } catch (e) {}
}

/* ===== 商品資料 ===== */
let products = [];
const productsReady = (async () => {
  const ctrl = 'AbortController' in window ? new AbortController() : null;
  const timer = setTimeout(() => ctrl && ctrl.abort(), 8000);
  try {
    const res = await fetch(PRODUCT_API, {signal: ctrl ? ctrl.signal : undefined});
    const json = await res.json();
    const live = {};
    ((json && json.data && json.data.subCategories) || []).forEach(sc => (sc.productList || []).forEach(it => { live[it.id] = {it: it, anchor: sc.anchor}; }));
    products = C.products.filter(p => live[p.id]).map(p => {
      const it = live[p.id].it, fs = it.frontendStatus || {};
      if (it.isExpired || it.notStartYet || fs.showInList === false) return null;
      return {
        id: p.id, scenes: p.scenes, why: p.why, cook: p.cook,
        name: it.name || p.name,
        // 沒有特價時 sellPrice 是空的，售價就是 originalPrice
        price: it.sellPrice || it.originalPrice, orig: it.sellPrice ? it.originalPrice : 0, multi: !!it.hasMultipleSpec,
        img: (it.imgUrls && it.imgUrls[0]) || '',
        status: it.isSoldOut ? '售完' : (live[p.id].anchor === 'cherish-food' ? '即期' : '')
      };
    }).filter(Boolean);
    return products.length > 0;
  } catch (e) {
    return false;
  } finally { clearTimeout(timer); }
})();

/* ===== 對話 ===== */
let token = 0, pool = [], shown = 0, curF = null, curS = null, lucky = false;
function addBubble(who, text) {
  const row = document.createElement('div');
  row.className = 'fb-row ' + who;
  row.innerHTML = (who === 'bot' ? AVATAR : '') + '<div class="fb-bub"></div>';
  row.querySelector('.fb-bub').textContent = noEmoji(text);
  body.appendChild(row); scroll(); return row;
}
async function say(text, t) {
  const my = token;
  const row = document.createElement('div');
  row.className = 'fb-row bot';
  row.innerHTML = AVATAR + '<div class="fb-bub fb-typing"><span></span><span></span><span></span></div>';
  body.appendChild(row); scroll();
  await wait(t ?? Math.min(450 + text.length * 12, 1100));
  if (my !== token) return false;
  const b = row.querySelector('.fb-bub'); b.className = 'fb-bub'; b.textContent = noEmoji(text);
  scroll(); return true;
}
function chips(list) {
  const box = document.createElement('div');
  box.className = 'fb-chips';
  list.forEach(([label, fn, sub]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'fb-chip' + (sub ? ' sub' : '');
    b.innerHTML = chipHTML(label);
    b.addEventListener('click', () => { box.classList.add('used'); countInteraction(label); addBubble('user', label); fn(); });
    box.appendChild(b);
  });
  body.appendChild(box); scroll();
}
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const fmt = n => Number(n).toLocaleString('en-US');

function card(p) {
  const tag = p.status === '即期' ? '<span class="fb-badge">即期優惠</span>' : '';
  const orig = p.orig && p.orig > p.price ? '<s>$' + fmt(p.orig) + '</s>' : '';
  return '<div class="fb-card"><div class="img">' + tag +
    (p.img ? '<img loading="lazy" src="' + esc(p.img) + '" alt="' + esc(p.name) + '">' : '') + '</div>' +
    '<div class="c"><div class="n">' + esc(p.name) + '</div>' +
    '<div class="p">$' + fmt(p.price) + (p.multi ? ' 起' : '') + orig + '</div>' +
    '<div class="why">' + esc(p.why) + '</div>' +
    '<details><summary>' + ico('pan') + '怎麼煮？</summary><p>' + esc(p.cook) + '</p></details>' +
    '<a class="go" href="/Products/ItemDetail/' + p.id + '?ref=frozen_helper" target="_blank" rel="noopener" data-id="' + p.id + '" data-name="' + esc(p.name) + '">看商品 →</a></div></div>';
}
function showCards() {
  const batch = pool.slice(shown, shown + C.pageSize);
  shown += batch.length;
  const box = document.createElement('div');
  box.className = 'fb-carousel';
  box.innerHTML = '<button type="button" class="fb-arrow prev" aria-label="上一個商品">' + ico('prev') + '</button>' +
    '<div class="fb-cards">' + batch.map(card).join('') + '</div>' +
    '<button type="button" class="fb-arrow next" aria-label="下一個商品">' + ico('next') + '</button>';
  const track_ = box.querySelector('.fb-cards'), prev = box.querySelector('.prev'), next = box.querySelector('.next');
  box.querySelectorAll('img').forEach(im => im.addEventListener('error', () => { im.style.display = 'none'; }));
  const step = () => ((track_.querySelector('.fb-card') || {}).offsetWidth || 220) + 10;
  const sync = () => {
    prev.disabled = track_.scrollLeft <= 4;
    next.disabled = track_.scrollLeft + track_.clientWidth >= track_.scrollWidth - 4;
  };
  prev.addEventListener('click', () => track_.scrollBy({left: -step(), behavior: 'smooth'}));
  next.addEventListener('click', () => track_.scrollBy({left: step(), behavior: 'smooth'}));
  track_.addEventListener('scroll', sync, {passive: true});
  body.appendChild(box); scroll();
  requestAnimationFrame(sync);
  return batch.length;
}

async function start() {
  token++; body.innerHTML = ''; shown = 0;
  if (!await say('嗨，歡迎回來！\n今天想吃點什麼？我們一起想想看。', 600)) return;
  const ok = await productsReady;
  if (!ok) { await say('商品資料暫時讀不到，晚一點再來找我，或先直接逛逛冷凍超市。'); return; }
  if (pendingCoupon()) {
    if (!await say('剛剛那張券幫你留著了，現在就能領。', 500)) return;
    showCoupon();
  }
  if (!await say('今天比較想要哪一種呢？')) return;
  chips(factionChips());
}
function factionChips() {
  return C.factions.map(f => [f.label, () => pickFaction(f)]).concat([['沒想法，你幫我想', surprise]]);
}
const inStock = s => products.some(p => p.scenes.includes(s[0]) && p.status !== '售完');
async function surprise() {
  const opts = [];
  C.factions.forEach(f => f.scen.forEach(s => { if (s !== curS && inStock(s)) opts.push([f, s]); }));
  if (!opts.length) return askFaction();
  const [f, s] = opts[Math.floor(Math.random() * opts.length)];
  curF = f; lucky = true;
  track('assistant_random_pick', {faction: f.label, scene: s[0]});
  if (!await say('那我幫你決定吧！今天就來「' + s[0] + '」，簡單又不會出錯。', 600)) return;
  pickScene(s, true);
}
async function pickFaction(f) {
  curF = f; lucky = false;
  track('assistant_select_faction', {faction: f.label});
  if (!await say(f.intro)) return;
  chips(f.scen.map(s => [s[0], () => { lucky = false; pickScene(s); }]).concat([['換一種', () => askFaction(), true]]));
}
async function askFaction() {
  if (!await say('好呀，那換個方向，今天比較想要哪一種？', 500)) return;
  chips(factionChips());
}
async function pickScene(s, random) {
  curS = s;
  if (!random) track('assistant_select_scene', {faction: curF.label, scene: s[0]});
  const all = products.filter(p => p.scenes.includes(s[0]) && p.status !== '售完');
  pool = shuffle(all.filter(p => p.status !== '即期')).concat(shuffle(all.filter(p => p.status === '即期')));
  shown = 0;
  if (!await say(s[1])) return;
  if (!pool.length) {
    await say('這類最近賣得很好，剛好都沒貨了。同一類還有這些吃法，參考看看：');
    chips(curF.scen.filter(x => x[0] !== s[0] && inStock(x)).map(x => [x[0], () => { lucky = false; pickScene(x); }]).concat([['換一種', () => askFaction(), true]]));
    return;
  }
  if (!await say('幫你挑了這幾樣，左右滑滑看。', 500)) return;
  showCards();
  await maybeCoupon();
  after();
}
function after() {
  const opts = [];
  if (shown < pool.length) opts.push(['還有別的嗎？', more]);
  if (lucky) opts.push(['再幫我想一個', surprise]);
  opts.push(['同一種，換個吃法', () => pickFaction(curF)]);
  opts.push(['重新聊', () => start(), true]);
  chips(opts);
}
async function more() {
  if (!await say('還有這幾樣，也很推薦。', 500)) return;
  showCards();
  await maybeCoupon();
  if (shown >= pool.length) await say('這一類的都在這裡了，慢慢挑，不急。');
  after();
}
body.addEventListener('click', e => {
  const a = e.target.closest('a.go'); if (!a) return;
  countInteraction('看商品');
  track('assistant_product_click', {faction: curF ? curF.label : '', scene: curS ? curS[0] : '', item_id: a.dataset.id, item_name: a.dataset.name});
});

/* ===== 領券 =====
   互動＝點選項＋點「看商品」（不算：換一種、重新聊、右上角重來、開關小幫手）
   互動滿 threshold 次後，每次出現商品卡時依 chance 抽一次；同一次瀏覽最多出現一次；領過記在這台瀏覽器
   沒登入：先提醒，再把整個視窗帶到登入頁；回來打開小幫手時第一則就是這張券 */
const CP = C.coupon;
const NOT_COUNTED = ['換一種', '重新聊'];
const MSG = {
  Success: '領取成功！已放進會員中心「我的優惠券」，結帳時選用就能折抵。',
  Received: '你已經領過這張券囉，結帳時記得選用。',
  UnAuthorized: '請先登入會員，就能領取這張優惠券。馬上帶你去登入…',
  NotStartDrawingYet: '這張券還沒開放領取，晚點再來看看。',
  HasEnded: '這張券的領取時間已經結束了。',
  SentNumberHasReachedLimit: '這張券已經被領完了，下次早點來！',
  OutOfRegistrationPeriod: '這張券目前不在領取期間內。',
  Error: '領取失敗，請稍後再試。'
};
const BTN = {Success: '已領取', Received: '已領取', SentNumberHasReachedLimit: '已領完', HasEnded: '已結束', NotStartDrawingYet: '尚未開放', OutOfRegistrationPeriod: '不在期間內'};
let interactions = 0, couponShown = false;
function countInteraction(label) { if (!NOT_COUNTED.includes(noEmoji(label))) interactions++; }
const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } };
const sess = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) { return null; } };
const claimedKey = 'fb_coupon_claimed_' + CP.code, pendingKey = 'fb_coupon_pending';
const taipeiToday = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
function couponActive() {
  const d = taipeiToday();
  return CP.enabled && CP.code && (!CP.start || d >= CP.start) && (!CP.end || d <= CP.end) && store(claimedKey) !== '1';
}
function pendingCoupon() { return couponActive() && sess(pendingKey) === CP.code; }
async function maybeCoupon() {
  if (!couponActive() || couponShown || interactions < CP.threshold) return;
  if (Math.random() >= CP.chance) return;
  if (!await say('今天陪你逛了這麼多，送你一張優惠券，買的時候用得到。', 500)) return;
  showCoupon();
}
async function drawCoupon() {
  try {
    const res = await fetch('/api/Promotion/DrawCoupon', {
      method: 'POST', credentials: 'include',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({Code: CP.code})
    });
    if (res.ok) return 'Success';
    if (res.status === 401) return 'UnAuthorized';
    const text = await res.text();
    let v = text;
    try { const j = JSON.parse(text); v = typeof j === 'string' ? j : (j.Message || j.message || j.title || text); } catch (e) {}
    return Object.keys(MSG).find(k => String(v).includes(k)) || 'Error';
  } catch (e) { return 'Error'; }
}
function goLogin() {
  const loc = hostLocation();
  const url = '/Login/index?ReturnUrl=' + encodeURIComponent(loc.pathname + loc.search);
  try { (parentWin() || window).location.href = url; } catch (e) { window.location.href = url; }
}
function showCoupon() {
  couponShown = true;
  track('assistant_coupon_view', {coupon_code: CP.code, interactions: interactions});
  const el = document.createElement('div');
  el.className = 'fb-coupon';
  el.innerHTML = '<div class="cp-l"><small>折價</small><b>$' + fmt(CP.amount) + '</b></div>' +
    '<div class="cp-r"><b>' + esc(CP.title) + '</b><span>' + esc(CP.cond) + '</span><span>' + esc(CP.until) + '</span>' +
    '<button type="button" class="cp-btn">領取</button><div class="cp-msg" aria-live="polite"></div></div>';
  const btn = el.querySelector('.cp-btn'), msg = el.querySelector('.cp-msg');
  btn.addEventListener('click', async () => {
    btn.disabled = true; btn.textContent = '領取中…';
    const result = await drawCoupon();
    track('assistant_coupon_claim', {coupon_code: CP.code, result: result});
    const ok = result === 'Success' || result === 'Received';
    if (ok) { store(claimedKey, '1'); sess(pendingKey, null); }
    msg.className = 'cp-msg' + (ok ? '' : ' warn');
    msg.textContent = MSG[result] || MSG.Error;
    if (result === 'UnAuthorized') {
      sess(pendingKey, CP.code);
      const go = document.createElement('button');
      go.type = 'button'; go.className = 'cp-login'; go.textContent = '前往登入';
      go.addEventListener('click', goLogin);
      msg.appendChild(document.createElement('br')); msg.appendChild(go);
      btn.textContent = '領取';
      setTimeout(goLogin, 1500);
    } else {
      btn.textContent = BTN[result] || '再試一次';
      btn.disabled = result !== 'Error';
    }
    scroll();
  });
  body.appendChild(el); scroll();
}

/* ===== 跑馬燈 ===== */
function buildMarquee(cfg) {
  const foot = $('#fb-foot'), d = taipeiToday();
  const active = (cfg && cfg.show !== false ? cfg.items || [] : [])
    .filter(m => m.text && m.text.trim() && (!m.start || d >= m.start) && (!m.end || d <= m.end));
  if (!active.length) { foot.hidden = true; foot.innerHTML = ''; return; }
  const plain = t => t.replace(/[{}]/g, '');
  // {…} 包起來的字＝折扣碼：加粗，點一下就複製
  const rich = t => esc(t).replace(/\{([^}]+)\}/g, '<button type="button" class="fb-code" data-code="$1" title="點一下複製" aria-label="複製折扣碼 $1">$1</button>');
  const item = m => '<span class="fb-mi">' + ico(m.icon || 'tag') + rich(m.text) + '</span>';
  const reps = active.length === 1 ? 3 : 2;
  let group = ''; for (let i = 0; i < reps; i++) group += active.map(item).join('');
  foot.hidden = false;
  foot.setAttribute('aria-label', active.map(m => plain(m.text)).join('；'));
  foot.innerHTML = '<div class="fb-marquee"><div class="fb-track"><div class="fb-group">' + group + '</div><div class="fb-group" aria-hidden="true">' + group + '</div></div></div>';
  requestAnimationFrame(() => {
    const g = foot.querySelector('.fb-group'), t = foot.querySelector('.fb-track');
    if (g && t && g.offsetWidth) t.style.animationDuration = Math.round(g.offsetWidth / 42) + 's';
  });
}

async function copyText(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch (e) {}
  try {   // 舊瀏覽器或內嵌框不給用 clipboard 時的備案
    const ta = document.createElement('textarea');
    ta.value = t; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    const ok = document.execCommand('copy'); ta.remove(); return ok;
  } catch (e) { return false; }
}
function toast(t) {
  let el = $('#fb-toast');
  if (!el) { el = document.createElement('div'); el.id = 'fb-toast'; el.setAttribute('role', 'status'); $('#fb-panel').appendChild(el); }
  el.textContent = t; el.classList.add('on');
  clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2200);
}
$('#fb-foot').addEventListener('click', async e => {
  const b = e.target.closest('.fb-code'); if (!b) return;
  const code = b.dataset.code;
  const ok = await copyText(code);
  toast(ok ? '已複製折扣碼 ' + code + '，結帳時貼上就能用' : '複製沒成功，請手動輸入 ' + code);
  track('assistant_code_copy', {promo_code: code, result: ok ? 'copied' : 'failed'});
});

/* ===== 開關 ===== */
function close() {
  if (inFrame) { try { window.parent.postMessage({type: 'assistant:close', assistant: SLUG}, window.location.origin); } catch (e) {} }
}
if (!inFrame) $('#fb-close').hidden = true;   // 單獨打開網址預覽時，沒有外層可以關
$('#fb-close').addEventListener('click', close);
$('#fb-restart').addEventListener('click', () => start());
document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });

buildMarquee(C.marquee);
track('assistant_open');
start();
})();
