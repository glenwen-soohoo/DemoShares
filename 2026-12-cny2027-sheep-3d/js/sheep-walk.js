// 活動頁上的綿羊：決定「現在該站在哪、多大、面朝哪、腳步多大」。模型與姿勢在 sheep.js。
// 三段路：
//   1. hero   ：站在 #sheep-hero 留給牠的位置，最大隻。點牠兩下，牠帶著頁面捲到第一個區塊。
//   2. 走道   ：離開 hero 後貼在視窗下緣，頁面捲動時左右來回走；往回捲照原路走回去。
//               整頁捲完固定走 CROSSINGS 趟。捲得比牠走得快時，牠照自己的速度走、整趟整趟略過；
//               捲動一停，剩下的路不補，直接走去該站的位置。
//   3. 拍照牆 ：#sheep-shear 進到畫面時走進去站在牆前面。底下兩個大按鈕切模式：
//               剃羊毛（轉回正側面、拿出電剪）、擺 Pose（慢慢擺好一個姿勢維持著給人拍，按住小羊左右拖可以轉方向）；
//               另有「拍照分享」：照片下面接一條無毒農資訊與 QR code，彈窗只有一個分享按鈕。
// 三個位置之間用兩個比重銜接（離開 hero 多少、進拍照牆多少），羊的位置與大小是三者照比重混出來的，
// 所以不管是慢慢捲、點導覽列跳過去、還是往回捲，羊都會自己走到該在的地方。
// 羊多大在 css/sheep-walk.css 各處的 --sheep-size 改，這裡不用動。
const sheep = window.sheepDemo;
const stage = document.querySelector('#sheep-stage');
const heroSpot = document.querySelector('#sheep-hero');
const shearSpot = document.querySelector('#sheep-shear');
const regrowBtn = document.querySelector('#sheep-regrow');
const wallModeBtns = [...document.querySelectorAll('[data-wall-mode]')];   // 拍照牆：切模式的兩個大按鈕
const wallPanels = [...document.querySelectorAll('[data-wall-panel]')];   // 各模式自己的那一塊
const wallPoseBtns = [...document.querySelectorAll('[data-pose]')];       // 擺 Pose：姿勢按鈕
const wallShareBtn = document.querySelector('#wall-share');               // 拍照分享
const photoModal = document.querySelector('#photo-modal');                // 拍好的照片（彈窗）
const photoImg = document.querySelector('#photo-img');
const photoShare = document.querySelector('#photo-share');               // 唯一的分享按鈕：怎麼分享依裝置決定
const photoDone = document.querySelector('#photo-done');                 // 下載好照片之後的那一句
const avoidEls = [...document.querySelectorAll('main .btn, main button')].filter((el) => !el.closest('#sheep-shear'));   // 羊在走道上不能擋住的按鈕（拍照牆那些本來就是給羊用的，不算）
const machine = document.querySelector('#machine');                      // 拉霸機：走道上看得到它時，羊轉過去看它

if (sheep && sheep.walk && stage) {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  // 羊出場：畫布淡入，hero 的「點我兩下」也這時才出現
  const showSheep = () => { stage.classList.add('is-ready'); document.documentElement.classList.add('sheep-ready'); };
  setTimeout(showSheep, 3000);                                  // 保險：不管什麼原因三秒內沒站好，也要讓羊露出來

  const EDGE = 8;              // 走道上，羊離視窗左右邊緣最少留多少（px）
  const CROSSINGS = 3;         // 從 hero 捲到拍照牆露出來為止，羊在左右兩邊之間走幾趟（單程）。掉頭次數就是這個數字
  const LAP_MIN = 320;         // 頁面很短時的保護：至少捲這麼多（px）羊才走完一趟
  const BACKLOG = 2.5;         // 一直捲、羊來不及走完時，最多欠幾趟（其餘整趟略過，位置與方向不變）
  const SETTLE = 0.2;          // 捲動停下來這麼久（秒）之後，還沒走完的不補了，直接走去該站的位置
  const FOLLOW = 8;            // 離該站的位置越遠走越快：每秒走掉剩餘距離的幾倍
  const TOP_SPEED = 2;         // 最快一秒走幾個身高。再快腳會糊成一團
  const BLEND_RATE = 5;        // 在 hero、走道、拍照牆之間換位置的快慢
  const HERO_LEAVE = 0.75;     // hero 那個位置往上捲掉這個比例，羊就完全走到視窗下緣了
  const REST_AFTER = 0.45;     // 停下來多久之後，身體轉過來朝著畫面（秒）
  const REST_TURN = 0.35;      // 休息時朝畫面轉多少（弧度）
  const TURN_RATE = 9;         // 轉身的快慢
  const AVOID_GAP = 12;        // 讓按鈕時，羊跟按鈕之間至少留多少（px）
  const LEAD_TAPS = 2;         // 在 hero 點牠幾下，牠就帶路
  const LEAD_WAIT = 1.6;       // 最後一下之後，最多等牠把動作做完多久就出發（秒）
  const LEAD_SECONDS = 1.8;    // 帶路捲到第一個區塊花多久（秒）

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const mix = (a, b, w) => a + (b - a) * w;
  const smooth = (u) => u * u * (3 - 2 * u);
  const easeInOut = (u) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);
  const pingpong = (u) => { const k = ((u % 2) + 2) % 2; return k <= 1 ? k : 2 - k; };
  const sideYaw = (dir) => (dir > 0 ? 0 : -Math.PI);
  const restYaw = (dir) => (dir > 0 ? -REST_TURN : -Math.PI + REST_TURN);

  const state = {
    x: null, dir: 1, yaw: 0, gait: 0, still: REST_AFTER,
    heading: 1,    // 最後一次真的在走時往哪走（dir 是臉朝哪，停下來會被別的規則轉向，不能拿來判斷要往哪走）
    duck: 0,       // 讓按鈕：往視窗下緣外沉多少（px）。旁邊沒地方站時才沉
    odo: 0,        // 在走道上已經走了多遠（px）。位置由它來回折出來，所以捲動中羊是沿著路走、到邊才掉頭
    wLane: 0,      // 離開 hero 的比重：0 = 還站在 hero，1 = 已經在走道上
    wShear: 0,     // 進拍照牆的比重：0 = 還在走道，1 = 已經站進拍照牆
    lastScroll: 0, // 上一格頁面捲到哪
    idle: 0,       // 頁面已經多久沒捲了（秒）
  };
  let now = 0;

  // ---------- 版面：視窗大小變了才重讀 ----------
  let dims = null;
  const cssNum = (el, name, fallback) => {
    const v = parseFloat(getComputedStyle(el).getPropertyValue(name));
    return Number.isFinite(v) ? v : fallback;
  };
  function readDims() {
    const vw = stage.clientWidth;
    const vh = stage.clientHeight;
    const size = cssNum(stage, '--sheep-size', 224);
    const half = size * sheep.walk.metrics.halfWidthRatio;
    const min = Math.min(EDGE + half, vw / 2);
    const spot = (el, fallback) => (el ? { size: cssNum(el, '--sheep-size', fallback), foot: cssNum(el, '--sheep-foot', 32) } : null);
    return {
      vw, vh,
      lane: { size, min, len: Math.max(vw - EDGE - half, vw / 2) - min, footY: vh - cssNum(stage, '--sheep-foot', 16) },
      hero: spot(heroSpot, 320),
      shear: spot(shearSpot, 280),
    };
  }
  new ResizeObserver(() => { dims = null; }).observe(stage);

  // ---------- hero：點兩下帶路 ----------
  const lead = { taps: 0, armedAt: null, t: -1, from: 0, to: 0 };
  const dots = heroSpot ? [...heroSpot.querySelectorAll('.sheep-dots i')] : [];
  function drawTaps() { dots.forEach((el, i) => el.classList.toggle('is-on', i < lead.taps)); }
  function resetLead() { lead.taps = 0; lead.armedAt = null; lead.t = -1; drawTaps(); }
  function startLead() {
    lead.armedAt = null;
    const target = document.querySelector('main > section');
    if (!target) { resetLead(); return; }
    const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    lead.from = window.scrollY;
    lead.to = clamp(target.getBoundingClientRect().top + window.scrollY - margin, 0, maxScroll);
    lead.t = 0;
    if (reduceMotion.matches) {            // 使用者要求減少動態：不演捲動，直接到
      window.scrollTo({ top: lead.to, behavior: 'instant' });
      resetLead();
    }
  }
  // 帶路途中使用者自己動手捲：交還給他
  const cancelLead = () => { if (lead.t >= 0) resetLead(); };
  window.addEventListener('wheel', cancelLead, { passive: true });
  window.addEventListener('touchstart', cancelLead, { passive: true });
  window.addEventListener('keydown', cancelLead);

  // ---------- 拍照牆 ----------
  // 兩個模式，一次只在一個裡面：
  //   shear 剃羊毛：羊一定轉回正側面（只有那一面剃得到），有毛可剃就拿出電剪
  //   pose  擺 Pose：按一個姿勢，牠慢慢擺好並維持著（照樣呼吸、眨眼、輕輕晃），頭轉過來看鏡頭；再按一次放下來
  //         同一個模式裡也可以按住那一塊左右拖，羊跟著轉（擺著姿勢也能轉）
  // angle 是擺 Pose 模式的朝向（0 = 正側面頭朝右，正的往鏡頭轉，90 = 正面）。切到 shear 時角度留著，切回來牠會轉回去。
  const TURN_DEG_PER_PX = 0.69;   // 拖一個 px 轉幾度（跟模型那一頁拖曳的手感一樣）
  const wall = { mode: 'shear', angle: 0 };
  let turnDrag = null;            // 正在拖：{ id, x, angle }
  const syncWall = () => {
    wallModeBtns.forEach((b) => b.setAttribute('aria-pressed', b.dataset.wallMode === wall.mode ? 'true' : 'false'));
    wallPanels.forEach((p) => { p.hidden = p.dataset.wallPanel !== wall.mode; });
    if (shearSpot) shearSpot.dataset.wall = wall.mode;
  };
  const endTurn = () => {
    if (!turnDrag) return;
    turnDrag = null;
    if (shearSpot) shearSpot.classList.remove('is-turning');
    // 轉超過一圈的部分拿掉（畫面上看不出差別），之後切去剃毛、或離開這一塊時，牠才不會多繞幾圈回來
    const turns = Math.round(wall.angle / 360) * 360;
    wall.angle -= turns;
    state.yaw += turns * Math.PI / 180;
  };
  const setWallMode = (mode) => {
    if (wall.mode === mode) return;
    wall.mode = mode;
    endTurn();
    if (mode === 'shear') sheep.relax();                          // 姿勢放下來，牠才能站好給人剃
    else if (sheep.shearState.on) sheep.shear(false);             // 切到別的模式：放下電剪
    syncWall();
  };
  wallModeBtns.forEach((b) => b.addEventListener('click', () => setWallMode(b.dataset.wallMode)));
  wallPoseBtns.forEach((b) => b.addEventListener('click', () => {
    if (sheep.striking === b.dataset.pose) sheep.relax();         // 再按一次：放下來
    else sheep.strike(b.dataset.pose);                            // 換別的姿勢：直接從現在的姿勢換過去
  }));
  syncWall();

  // 那一塊收到的滑鼠事件：拿著電剪時轉給綿羊下刀；轉向模式是拖著轉
  if (shearSpot) {
    shearSpot.addEventListener('pointerdown', (ev) => {
      if (sheep.shearState.on) {
        // 手指按下去之後滑出這一塊也繼續算這一刀
        if (ev.pointerType !== 'mouse') { try { shearSpot.setPointerCapture(ev.pointerId); } catch (e) { /* 指標已經放開 */ } }
        sheep.shearInput('down', ev);
        return;
      }
      if (wall.mode !== 'pose' || turnDrag) return;
      ev.preventDefault();                                        // 拖的時候不要順手把旁邊的字反白
      turnDrag = { id: ev.pointerId, x: ev.clientX, angle: wall.angle };
      try { shearSpot.setPointerCapture(ev.pointerId); } catch (e) { /* 指標已經放開 */ }
      shearSpot.classList.add('is-turning');
    });
    shearSpot.addEventListener('pointermove', (ev) => {
      if (sheep.shearState.on) { sheep.shearInput('move', ev); return; }
      if (turnDrag && ev.pointerId === turnDrag.id) wall.angle = turnDrag.angle - (ev.clientX - turnDrag.x) * TURN_DEG_PER_PX;
    });
    shearSpot.addEventListener('pointerup', (ev) => { if (sheep.shearState.on) sheep.shearInput('up', ev); endTurn(); });
    shearSpot.addEventListener('pointercancel', (ev) => { if (sheep.shearState.on) sheep.shearInput('leave', ev); endTurn(); });
    shearSpot.addEventListener('pointerleave', (ev) => { if (sheep.shearState.on) sheep.shearInput('leave', ev); });
  }
  if (regrowBtn) regrowBtn.addEventListener('click', () => sheep.regrow());

  // ---------- 拍照分享：把拍照牆那一格（背景圖加羊）合成一張圖，下面接無毒農資訊，開彈窗給人分享 ----------
  // 背景圖用寫死的完整路徑載：活動頁系統會把圖搬到 CDN，路徑不能用程式拼。
  const narrowWall = window.matchMedia('(max-width:600px)');     // 跟 css/ldp-art.css 換手機版背景的寬度一致
  const photo = { url: null, file: null, busy: false, how: 'save' };
  const guest = () => window.CNY_GUEST;                          // 登入狀態與活動頁網址（js/ldp-guest.js）

  // 照片下面只有一顆按鈕，做法依裝置決定：
  //   save ：電腦（滑鼠操作的裝置）一律直接下載。電腦上的分享選單、複製到剪貼簿都不直覺，下載最好懂
  //   share：手機能分享檔案就叫出分享選單，LINE、IG、FB 都在裡面，照片和文字一起送
  //   line ：在 LINE 裡打開、又不能分享檔案，就開 LINE 的分享（只能帶文字與連結，照片上的 QR code 不會跟著去）
  //   都不行的手機（少數舊瀏覽器）也是下載
  // 下載的照片下方印著 QR code，轉傳出去看到照片的人掃了就能來玩
  const SHARE_LABEL = { share: '分享給朋友', line: '分享到 LINE', save: '下載圖片' };
  const isDesktop = window.matchMedia('(hover: hover) and (pointer: fine)');
  const shareHow = (file) => {
    if (isDesktop.matches) return 'save';
    if (navigator.canShare && navigator.canShare({ files: [file] })) return 'share';
    if (/\bLine\//i.test(navigator.userAgent)) return 'line';
    return 'save';
  };
  const saveFile = () => {
    const a = document.createElement('a');
    a.href = photo.url;
    a.download = '羊年行大運-拍照牆.jpg';
    document.body.appendChild(a);
    a.click();
    a.remove();
    if (photoDone) { photoDone.textContent = '照片存好了，傳給朋友，掃照片上的 QR code 就能來玩'; photoDone.hidden = false; }
  };
  const shareText = (link) => '我跟小羊拍了一張新年照，你也來玩！無毒農羊年活動，天天拉霸搶折價券 ' + link;

  // 照片下面接一條無毒農的資訊：照片被轉傳、文字掉了，看到圖的人還找得到我們。
  // 左邊品牌與活動，右邊 QR code（連到活動頁正式網址）
  // 單色白 logo 分兩張：圖案是官方單色版（線稿，不是把彩色版塗白），字是官網 logo 的「無毒農」三個字改白
  const LOGO_ICON = 'img/logo-white-icon.webp';   // webp：活動頁系統會把 png 轉 webp 改名，JS 寫死的路徑改不到
  const LOGO_TEXT = 'img/logo-white-text.svg';
  const withBrandBand = (photoCanvas, link, QrCode, Ecc, logo) => {
    const W = photoCanvas.width;
    const bandH = Math.round(W * 0.2);
    const pad = Math.round(bandH * 0.14);
    const out = document.createElement('canvas');
    out.width = W;
    out.height = photoCanvas.height + bandH;
    const ctx = out.getContext('2d');
    ctx.drawImage(photoCanvas, 0, 0);
    const css = getComputedStyle(document.documentElement);
    const color = (name, def) => (css.getPropertyValue(name).trim() || def);
    const y0 = photoCanvas.height;
    // 深紅底，上面放白色 logo、白字主標、淺黃小字（跟活動頁頁尾同一個深紅）
    ctx.fillStyle = color('--red-d', '#8f0a1f');
    ctx.fillRect(0, y0, W, bandH);
    ctx.fillStyle = color('--gold-d', '#c9932b');
    ctx.fillRect(0, y0, W, Math.max(2, Math.round(W / 300)));       // 跟照片之間一條金線

    // QR code：白色方塊、深紅格子，四格留白，掃描才穩（格子要比底色深，反過來白格深底很多掃描器讀不到）。
    // 容錯用最低一級：照片是清楚的數位圖，不會有污損，格子能少一圈
    const qr = QrCode.encodeText(link, Ecc.LOW);
    const qrBox = bandH - pad * 2;
    const cell = Math.floor(qrBox / (qr.size + 8));
    const qrPx = cell * (qr.size + 8);
    const qx = W - pad - qrPx;
    const qy = y0 + Math.round((bandH - qrPx) / 2);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.roundRect(qx, qy, qrPx, qrPx, Math.round(qrPx * 0.06));   // 白底一點點圓角；圓角在四格留白裡，不會切到格子
    ctx.fill();
    ctx.fillStyle = color('--red-d', '#8f0a1f');
    for (let y = 0; y < qr.size; y++) {
      for (let x = 0; x < qr.size; x++) {
        if (qr.getModule(x, y)) ctx.fillRect(qx + (x + 4) * cell, qy + (y + 4) * cell, cell, cell);
      }
    }

    const font = getComputedStyle(document.body).fontFamily;
    const tx = pad * 1.5;
    ctx.textBaseline = 'alphabetic';
    if (logo) {
      const lh = bandH * 0.36;
      const ly = y0 + bandH * 0.1;
      const iw = lh * logo.icon.naturalWidth / logo.icon.naturalHeight;
      ctx.drawImage(logo.icon, tx, ly, iw, lh);
      const th = lh * 0.92;                                         // 字比圖案矮一點，跟官網 logo 的比例一樣
      ctx.drawImage(logo.text, tx + iw + lh * 0.18, ly + (lh - th) / 2, th * 166 / 80, th);
    } else {                                                      // logo 載不到：用字頂著
      ctx.fillStyle = '#fff';
      ctx.font = `900 ${Math.round(bandH * 0.26)}px ${font}`;
      ctx.fillText('無毒農', tx, y0 + bandH * 0.4);
    }
    ctx.fillStyle = '#fff';
    ctx.font = `700 ${Math.round(bandH * 0.13)}px ${font}`;
    ctx.fillText('羊年行大運｜天天拉霸搶折價券', tx, y0 + bandH * 0.64);
    ctx.fillStyle = '#fbe3a6';                                     // 淺黃
    ctx.font = `500 ${Math.round(bandH * 0.11)}px ${font}`;
    ctx.fillText('產地直送蔬果・生鮮年菜　掃碼也來拍一張', tx, y0 + bandH * 0.84);
    return out;
  };
  const loadImage = (src, cors = false) => new Promise((resolve, reject) => {
    const im = new Image();
    if (cors) im.crossOrigin = 'anonymous';                      // 外站的圖要用 CORS 載，畫進畫布後才能存成照片
    im.onload = () => resolve(im);
    im.onerror = reject;
    im.src = src;
  });
  const closePhoto = () => {
    if (!photoModal || photoModal.hidden) return;
    photoModal.hidden = true;
    photo.url = null;
    photo.file = null;
    if (wallShareBtn) wallShareBtn.focus();
  };
  const takePhoto = async () => {
    if (photo.busy || !shearSpot || !photoModal) return;
    photo.busy = true;
    wallShareBtn.disabled = true;                                // 合成要一點時間：這段期間不讓人連按
    try {
      const bg = await loadImage(narrowWall.matches ? 'img/art/photowall-mb.webp' : 'img/art/photowall.webp');
      const r = shearSpot.getBoundingClientRect();
      const scale = clamp(1200 / r.width, 2, 3);                 // 輸出寬度約 1000～1500px
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(r.width * scale);
      canvas.height = Math.round(r.height * scale);
      const ctx = canvas.getContext('2d');
      const k = Math.max(canvas.width / bg.naturalWidth, canvas.height / bg.naturalHeight);   // 跟畫面上一樣置中鋪滿
      ctx.drawImage(bg, (canvas.width - bg.naturalWidth * k) / 2, (canvas.height - bg.naturalHeight * k) / 2, bg.naturalWidth * k, bg.naturalHeight * k);
      sheep.snapshot(ctx, r, 0, 0, canvas.width, canvas.height);
      // QR code 的程式與 logo 到要拍照才載，不擋羊第一次出場
      const [{ QrCode, Ecc }, logo] = await Promise.all([
        import('./vendor/qrcodegen.js'),
        Promise.all([loadImage(LOGO_ICON), loadImage(LOGO_TEXT)]).then(([icon, text]) => ({ icon, text }), () => null),
      ]);
      const out = withBrandBand(canvas, guest() ? guest().shareLink() : location.origin + location.pathname, QrCode, Ecc, logo);
      const blob = await new Promise((resolve) => out.toBlob(resolve, 'image/jpeg', 0.92));
      if (!blob) return;
      photo.file = new File([blob], 'goat-year-photo.jpg', { type: 'image/jpeg' });
      // 用 data: 網址，不用 blob: 網址：正式活動頁的安全設定只准圖片來自本站或 data:，blob: 的圖會被擋、照片出不來
      photo.url = out.toDataURL('image/jpeg', 0.92);
      photoImg.src = photo.url;
      photo.how = shareHow(photo.file);
      photoShare.textContent = SHARE_LABEL[photo.how];
      if (photoDone) photoDone.hidden = true;
      // 已登入的人分享出去的是自己的邀請連結，告訴他朋友加入有什麼好處（js/ldp-invite.js）
      const inviteNote = document.querySelector('#photo-invite');
      if (inviteNote) inviteNote.hidden = !(guest() && guest().loggedIn() && window.CNY_INVITE && window.CNY_INVITE.myLink());
      photoModal.hidden = false;
      photoModal.querySelector('.modal-x').focus();
    } finally {
      photo.busy = false;
      wallShareBtn.disabled = false;
    }
  };
  if (wallShareBtn) wallShareBtn.addEventListener('click', takePhoto);
  if (photoShare) {
    photoShare.addEventListener('click', () => {
      if (!photo.file) return;
      const link = guest() ? guest().shareLink() : location.origin + location.pathname;
      const text = shareText(link);
      if (photo.how === 'share') {
        navigator.share({ files: [photo.file], text, title: '羊年行大運' }).catch(() => { /* 使用者取消分享 */ });
      } else if (photo.how === 'line') {
        location.href = 'https://line.me/R/share?text=' + encodeURIComponent(text);   // LINE 的分享只能帶文字：照片的 QR code 在圖上，連結在文字裡
      } else {
        saveFile();
      }
    });
  }
  if (photoModal) {
    photoModal.addEventListener('click', (ev) => { if (ev.target === photoModal || ev.target.closest('.modal-x')) closePhoto(); });
    document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') closePhoto(); });
  }
  let poseShown = null;
  let shearShown = false;
  let focusing = false;            // 上一格有沒有叫羊看拉霸機（看不到時要收回一次）
  let cueAway = false;

  // ---------- 每格：算出羊該在哪 ----------
  sheep.onTick((time, dt) => {
    now = time;
    const d = dims || (dims = readDims());
    const lane = d.lane;
    const scrollY = Math.max(window.scrollY, 0);
    const first = state.x === null;
    if (first) requestAnimationFrame(showSheep);   // 站好位置的下一格才淡入

    // hero 與拍照牆的位置跟著頁面走，每格量一次
    let hero = null;
    let leave = 1;                       // 離開 hero 多少（照捲動位置）
    if (heroSpot && d.hero) {
      const r = heroSpot.getBoundingClientRect();
      const footY = r.bottom - d.hero.foot;
      leave = clamp(scrollY / Math.max((footY + scrollY) * HERO_LEAVE, 160), 0, 1);
      hero = { x: r.left + r.width / 2, footY: clamp(footY, -d.hero.size, d.vh + d.hero.size), size: d.hero.size };
    }
    let shear = null;
    let enter = 0;                       // 進拍照牆多少：那一塊從視窗下緣露出來開始算，整塊進來就是 1
    let laneEnd = document.documentElement.scrollHeight - d.vh;   // 走道那一段到哪裡結束（頁面捲動位置）
    if (shearSpot && d.shear) {
      const r = shearSpot.getBoundingClientRect();
      laneEnd = r.top + scrollY - d.vh;                           // 拍照牆開始從視窗下緣露出來的地方
      enter = clamp((d.vh - r.top) / (r.height + 24), 0, 1);
      // 那一塊還沒整個進到畫面時，腳底不低於走道那條線：羊先留在視窗下緣，等區塊升上來再跟著站上去
      shear = { x: r.left + r.width / 2, footY: clamp(r.bottom - d.shear.foot, -d.shear.size, lane.footY), size: d.shear.size };
    }

    // 走道：整段捲完羊走 CROSSINGS 趟；位置是把走過的距離在左右兩邊之間來回折出來的
    const lapPx = Math.max(laneEnd / CROSSINGS, LAP_MIN);               // 頁面捲多少，羊走完一趟
    const odoGoal = (clamp(scrollY, 0, Math.max(laneEnd, 0)) / lapPx) * lane.len;
    state.idle = scrollY === state.lastScroll ? state.idle + dt : 0;
    state.lastScroll = scrollY;
    // 捲動停下來了：還欠的路不沿著走道補（不然停手之後牠還要自己跑好幾趟），下面「橫向」那段會直接走過去
    if (first || state.idle >= SETTLE) state.odo = odoGoal;
    let owed = odoGoal - state.odo;
    const round = lane.len * 2;          // 來回一趟會回到同一個位置、同一個方向，所以整趟略過羊不會跳位置
    if (round > 0 && Math.abs(owed) > lane.len * BACKLOG) {
      state.odo += Math.sign(owed) * round * Math.floor((Math.abs(owed) - lane.len * (BACKLOG - 2)) / round);
      owed = odoGoal - state.odo;
    }
    const laneTop = lane.size * TOP_SPEED;
    state.odo += Math.abs(owed) < 0.5 ? owed : clamp(owed * FOLLOW, -laneTop, laneTop) * dt;
    const laneX = reduceMotion.matches || lane.len <= 0
      ? lane.min                                                       // 使用者要求減少動態：待在左下角不來回走
      : lane.min + lane.len * pingpong(0.5 + state.odo / lane.len);    // 從正中間出發，先往右

    // 走道上不擋按鈕：按鈕落在羊身高那一條帶子裡時，羊站到旁邊沒按鈕的地方；左右都沒地方（手機上按鈕常常比空位寬）就往下沉到按鈕底下，按鈕捲過去再起來
    let laneGoal = laneX;
    let duckGoal = 0;
    if (state.wShear < 0.1) {
      const sr = stage.getBoundingClientRect();
      const half = lane.size * sheep.walk.metrics.halfWidthRatio;
      const bandTop = lane.footY - lane.size * 0.95;
      const blocks = [];
      let lowest = -Infinity;
      for (const el of avoidEls) {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) continue;                         // 藏起來的按鈕
        const top = r.top - sr.top, bottom = r.bottom - sr.top;
        if (bottom <= bandTop || top >= lane.footY) continue;        // 不在羊那一條
        blocks.push([r.left - sr.left - half - AVOID_GAP, r.right - sr.left + half + AVOID_GAP, el.id || el.textContent.trim().slice(0, 6)]);
        lowest = Math.max(lowest, bottom);
      }
      const inside = (x) => blocks.some(([a, b]) => x > a && x < b);
      const crosses = (x0, x1) => blocks.some(([a, b]) => Math.max(Math.min(x0, x1), a) < Math.min(Math.max(x0, x1), b));
      const at = state.x === null ? laneX : state.x;
      const deepIn = (x) => blocks.some(([a, b]) => x > a + 4 && x < b - 4);   // 站在讓開的位置會剛好貼著邊，貼邊不算擋到
      state.avoidBlocks = blocks.map(([a, b, n]) => [Math.round(a), Math.round(b), n]);   // 給檢查用
      if (blocks.length && (inside(laneGoal) || crosses(at, laneGoal))) {
        const lo = lane.min, hi = lane.min + Math.max(lane.len, 0);
        const spots = blocks.flatMap(([a, b]) => [a, b]).filter((x) => x >= lo && x <= hi && !inside(x));
        const nearest = (list, to) => list.reduce((best, x) => (Math.abs(x - to) < Math.abs(best - to) ? x : best));
        // 選站的地方不能害羊掉頭：已經擋在按鈕前面就照原本走的方向走出去；站在按鈕旁邊就留在這一側，不穿過按鈕
        const ahead = spots.filter((x) => (x - at) * state.heading > 0);
        const sameSide = spots.filter((x) => !deepIn(x) && !blocks.some(([a, b]) => Math.max(Math.min(at, x), a + 4) < Math.min(Math.max(at, x), b - 4)));
        const pool = deepIn(at) ? (ahead.length ? ahead : spots) : (sameSide.length ? sameSide : spots);
        if (pool.length) laneGoal = nearest(pool, deepIn(at) ? at : laneX);
        else duckGoal = clamp(lowest - bandTop + AVOID_GAP, 0, lane.size + 40);
      }
    }
    state.avoid = { laneX: Math.round(laneX), goal: Math.round(laneGoal), duck: duckGoal };   // 給檢查用
    const duck0 = state.duck;
    state.duck += (duckGoal - state.duck) * (first ? 1 : 1 - Math.exp(-dt * 6));

    // 三個位置照比重混起來
    const wLane0 = state.wLane;
    const wShear0 = state.wShear;
    const ease = first ? 1 : 1 - Math.exp(-dt * BLEND_RATE);
    state.wLane += (smooth(leave) - state.wLane) * ease;
    state.wShear += (smooth(enter) - state.wShear) * ease;
    let goalX = laneGoal;
    let footY = lane.footY + state.duck;
    let size = lane.size;
    let lift = Math.abs(state.duck - duck0) * state.wLane;   // 這一格因為換位置，在畫面上直向移動了多少（算腳步用）
    if (hero) {
      lift += Math.abs(state.wLane - wLane0) * Math.abs(lane.footY - hero.footY);
      goalX = mix(hero.x, goalX, state.wLane);
      footY = mix(hero.footY, footY, state.wLane);
      size = mix(hero.size, size, state.wLane);
    }
    if (shear) {
      lift += Math.abs(state.wShear - wShear0) * Math.abs(shear.footY - footY);
      goalX = mix(goalX, shear.x, state.wShear);
      footY = mix(footY, shear.footY, state.wShear);
      size = mix(size, shear.size, state.wShear);
    }
    sheep.walk.size(size, footY);
    if (lift > 0.5) sheep.fadeDrops();   // 羊要換地方站了：掉在原地的錢幣紅包收掉，不要跟著牠走
    // 羊離開 hero 之後，「點我兩下」那行字跟著收起來，不要留在原地指著空位
    const away = state.wLane > 0.35;
    if (heroSpot && away !== cueAway) { cueAway = away; heroSpot.classList.toggle('is-away', away); }

    // 橫向：朝該站的位置走過去
    if (first) {
      // 一打開頁面：直接站在該站的位置，不要從畫面外跑進來
      state.x = goalX;
      state.yaw = restYaw(state.dir);
      lift = 0;
    }
    // 拉霸機在不在畫面裡（只在走道上算；hero 與拍照牆各有自己要看的東西）
    let machineX = null, machineCX = 0, machineCY = 0;
    if (machine && state.wLane > 0.9 && state.wShear < 0.1) {
      const mr = machine.getBoundingClientRect();
      const sr = stage.getBoundingClientRect();
      if (mr.bottom > sr.top + 40 && mr.top < sr.top + footY - size * 0.6) {
        machineCX = mr.left + mr.width / 2;
        machineCY = mr.top + Math.min(mr.height * 0.4, Math.max(0, sr.top + footY - mr.top) * 0.5);
        machineX = machineCX - sr.left;
      }
    }
    const gap = goalX - state.x;
    const topSpeed = size * TOP_SPEED * 1.15;
    let speed = clamp(gap * FOLLOW * 1.25, -topSpeed, topSpeed);
    let moved = speed * dt;
    if (Math.abs(gap) < 0.5) { moved = gap; speed = 0; }
    state.x += moved;

    const travelled = Math.hypot(moved, lift);
    const pace = dt > 0 ? travelled / dt : 0;
    const moving = pace > size * 0.15;
    if (Math.abs(speed) > size * 0.1) state.dir = state.heading = speed > 0 ? 1 : -1;
    if (moving) {
      state.still = 0;
      sheep.walk.advance(Math.min(travelled, topSpeed * dt), dt);   // 換位置時移動得再快，腳也只照最快的走路速度踩
    } else {
      state.still += dt;
      const onLane = state.wLane > 0.9 && state.wShear < 0.1;
      if (state.wLane < 0.1) state.dir = 1;                                         // 回到 hero：面朝標題那一邊
      else if (onLane && state.x <= lane.min + 1) state.dir = 1;                    // 停在最邊邊時面朝畫面裡
      else if (onLane && state.x >= lane.min + lane.len - 1) state.dir = -1;
      if (onLane && machineX !== null && Math.abs(machineX - state.x) > size * 0.3) state.dir = machineX > state.x ? 1 : -1;   // 停下來時臉朝拉霸機那一側
    }
    // 走道上看得到拉霸機：頭一路看著它（走過去、停下來都看）；看不到就交還給游標
    if (machineX !== null) sheep.focus(machineCX, machineCY); else if (focusing) sheep.focus();
    focusing = machineX !== null;

    // 走得越快腳步越大
    const gaitGoal = moving ? Math.min(0.45 + pace / (size * 3.2), 1.2) : 0;
    state.gait += (gaitGoal - state.gait) * (1 - Math.exp(-dt * 12));

    // 朝向：走的時候是正側面；停一下之後轉過來朝著畫面。兩個方向之間轉身會經過「面向畫面」那一面。
    // 走進拍照牆站定之後：剃羊毛模式維持朝右的正側面（有字的那一面朝外），其他模式轉到拖出來的角度
    const inShear = shear !== null && state.wShear > 0.97;
    const standing = inShear && Math.abs(goalX - state.x) < 1 && state.still >= 0.2;
    if (standing) state.dir = 1;
    const poseYaw = wall.mode === 'shear' ? 0 : -wall.angle * Math.PI / 180;
    const yawGoal = standing ? poseYaw : state.still >= REST_AFTER ? restYaw(state.dir) : sideYaw(state.dir);
    const turnRate = turnDrag && standing ? 60 : TURN_RATE;        // 拖著轉的時候跟手，不要慢半拍
    state.yaw += (yawGoal - state.yaw) * (1 - Math.exp(-dt * turnRate));

    sheep.walk.set(state.x, state.yaw, state.gait);

    // 剃毛：在剃羊毛模式、有毛可剃、而且側身站定了才拿出電剪；剃完（字整個露出來）、切到別的模式、離開那一塊都收起來
    const ss = sheep.shearState;
    const noWool = ss.coverage >= 1 || ss.regrowing;       // 剃光了、或毛正在長：沒有東西可以剃
    const wantClippers = wall.mode === 'shear' && !noWool;
    if (ss.on && (!inShear || !wantClippers)) sheep.shear(false);
    else if (!ss.on && wantClippers && standing && Math.abs(state.yaw) < 0.04 && !sheep.current && !sheep.queued && !sheep.posing) sheep.shear(true);
    // 姿勢：離開拍照牆就放下來（牠要走路了）；正在擺哪一個，按鈕跟著亮
    if (sheep.striking && !inShear) sheep.relax();
    const heldName = sheep.striking;
    if (heldName !== poseShown) {
      poseShown = heldName;
      wallPoseBtns.forEach((b) => b.setAttribute('aria-pressed', b.dataset.pose === heldName ? 'true' : 'false'));
    }
    const shearOn = sheep.shearState.on;
    if (shearSpot && shearOn !== shearShown) { shearShown = shearOn; shearSpot.classList.toggle('is-shearing', shearOn); }
    if (regrowBtn) {
      const canRegrow = ss.coverage > 0 && !ss.regrowing;
      if (regrowBtn.disabled === canRegrow) regrowBtn.disabled = !canRegrow;
    }

    // 帶路：兩下點滿、等牠把動作做完，就把頁面捲到第一個區塊（羊會照上面的規則自己跟過去）
    if (lead.t < 0 && lead.armedAt === null && lead.taps && state.wLane > 0.5) resetLead();   // 自己捲走了：點過的不算
    if (lead.armedAt !== null && ((now - lead.armedAt >= 0.4 && !sheep.current) || now - lead.armedAt >= LEAD_WAIT)) startLead();
    if (lead.t >= 0) {
      lead.t += dt;
      const u = Math.min(lead.t / LEAD_SECONDS, 1);
      window.scrollTo({ top: lead.from + (lead.to - lead.from) * easeInOut(u), behavior: 'instant' });
      if (u >= 1) resetLead();
    }
  });

  // 畫布不接滑鼠事件（不擋底下的按鈕），所以聽整頁的點擊：落在羊身上牠才有反應。
  // 底下的按鈕照樣會收到這一下；彈窗開著的時候羊被壓在遮罩底下，不反應。
  window.addEventListener('click', (ev) => {
    if (ev.target instanceof Element && ev.target.closest('.modal')) return;
    if (sheep.shearState.on) return;                       // 剃毛中：這一下是下刀，不是逗牠
    if (state.wShear > 0.97) return;                       // 站在拍照牆前面：要牠做什麼都走底下的按鈕，點牠（或拖完放開）不逗牠
    if (!sheep.hitTest(ev.clientX, ev.clientY)) return;
    const counts = state.wLane < 0.3 && lead.t < 0 && lead.armedAt === null;   // 還站在 hero、也還沒出發：這一下算數
    if (counts && lead.taps + 1 >= LEAD_TAPS) sheep.play('jump');               // 最後一下：跳一下就出發，不抽到比較久的動作
    else sheep.poke();
    if (counts) {
      lead.taps += 1;
      drawTaps();
      if (lead.taps >= LEAD_TAPS) lead.armedAt = now;
    }
  }, true);

  // 給檢查用
  sheep.walk.route = {
    get state() { return { ...state, taps: lead.taps, leading: lead.t >= 0, armed: lead.armedAt !== null, wall: { ...wall, dragging: turnDrag !== null } }; },
  };
}
