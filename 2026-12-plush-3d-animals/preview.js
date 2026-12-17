// 預覽頁的操作：按鈕從 character.js 的動作與姿勢清單自動長出來，新增動作不用改這支。
const demo = window.characterDemo;
const $ = (sel) => document.querySelector(sel);
const STILL_SHOT_AT = 2;   // 總覽裡姿勢截第幾秒（擺好之後）

let selected = null;       // 時間軸對著哪個動作：{ name, label, dur, peak }

// ---------- 動作與姿勢按鈕 ----------
const actionBox = $('#actions');
for (const a of demo.actions) {
  const b = document.createElement('button');
  b.className = 'btn';
  b.type = 'button';
  b.textContent = a.label;
  b.addEventListener('click', () => {
    selectAction(a);
    demo.play(a.name);
    syncPlayToggle();
  });
  actionBox.appendChild(b);
}
const stillBox = $('#stills');
const stillBtns = demo.stills.map((s) => {
  const b = document.createElement('button');
  b.className = 'btn';
  b.type = 'button';
  b.textContent = s.label;
  b.addEventListener('click', () => {
    if (demo.striking === s.name) demo.relax(); else demo.strike(s.name);
    syncPlayToggle();
  });
  stillBox.appendChild(b);
  return { b, name: s.name };
});

// ---------- 時間軸 ----------
const scrub = $('#scrub');
const timeEl = $('#time');
const toPeak = $('#to-peak');
function selectAction(a) {
  selected = a;
  scrub.disabled = false;
  scrub.max = String(a.dur);
  toPeak.disabled = a.peak == null;
}
scrub.addEventListener('input', () => {
  if (!selected) return;
  demo.seek(selected.name, Number(scrub.value));
  syncPlayToggle();
});
toPeak.addEventListener('click', () => {
  if (!selected || selected.peak == null) return;
  demo.seek(selected.name, selected.peak);
  scrub.value = String(selected.peak);
  syncPlayToggle();
});

const playToggle = $('#play-toggle');
function syncPlayToggle() { playToggle.textContent = demo.paused ? '繼續' : '暫停'; }
playToggle.addEventListener('click', () => {
  if (demo.paused) demo.resume(); else demo.pause();
  syncPlayToggle();
});

// 每格把時間軸與按鈕狀態對上
function syncUi() {
  const now = demo.now;
  if (selected) {
    const t = now && now.name === selected.name ? now.t : Number(scrub.value);
    if (now && now.name === selected.name) scrub.value = String(t);
    timeEl.textContent = `${selected.label}　${t.toFixed(2)} / ${selected.dur.toFixed(2)} 秒`;
  }
  for (const { b, name } of stillBtns) b.setAttribute('aria-pressed', demo.striking === name ? 'true' : 'false');
  requestAnimationFrame(syncUi);
}
syncUi();

// ---------- 速度、視角、背景 ----------
function segment(group, onPick) {
  const btns = [...document.querySelectorAll(`[data-group="${group}"] .btn`)];
  btns.forEach((b) => b.addEventListener('click', () => {
    btns.forEach((x) => x.classList.toggle('is-on', x === b));
    onPick(b);
  }));
}
segment('speed', (b) => demo.setSpeed(Number(b.dataset.speed)));
const VIEWS = {
  side: -demo.baseYaw,               // 轉回正側面
  default: 0,
  front: -Math.PI / 2 - demo.baseYaw,   // 臉朝鏡頭
  back: Math.PI / 2 - demo.baseYaw,
};
segment('view', (b) => demo.setView(VIEWS[b.dataset.view]));
segment('bg', (b) => { document.body.dataset.bg = b.dataset.bg; });

// ---------- 存圖 ----------
function download(url, name) {
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
}
$('#save').addEventListener('click', () => {
  const label = selected ? `${selected.label}-${Number(scrub.value).toFixed(2)}s` : 'character';
  download(demo.screenshot(), `${label}.png`);
});

// ---------- 總覽：每個動作三格、每個姿勢一格 ----------
function figure(src, caption) {
  const f = document.createElement('figure');
  const img = document.createElement('img');
  img.src = src;
  img.alt = caption;
  const c = document.createElement('figcaption');
  c.textContent = caption;
  f.append(img, c);
  return f;
}
function sheetRow(name, figures) {
  const row = document.createElement('div');
  row.className = 'sheet-row';
  const n = document.createElement('div');
  n.className = 'name';
  n.textContent = name;
  row.append(n, ...figures);
  return row;
}
$('#sheet-btn').addEventListener('click', () => {
  const sheet = $('#sheet');
  sheet.replaceChildren();
  const h = document.createElement('h2');
  h.textContent = '動作與姿勢總覽';
  sheet.appendChild(h);
  const wasRunning = !demo.paused;
  for (const a of demo.actions) {
    const peak = a.peak ?? a.dur / 2;
    const shots = [[0, '開始'], [peak, '最有戲'], [a.dur, '結束']].map(([t, cap]) => {
      demo.seek(a.name, t);
      return figure(demo.screenshot(), `${cap} ${t.toFixed(2)} 秒`);
    });
    sheet.appendChild(sheetRow(a.label, shots));
  }
  for (const s of demo.stills) {
    demo.seekStill(s.name, STILL_SHOT_AT);
    sheet.appendChild(sheetRow(s.label, [figure(demo.screenshot(), '擺好之後')]));
  }
  demo.relax();
  demo.step(0.6);
  if (wasRunning) demo.resume();
  syncPlayToggle();
  sheet.hidden = false;
  sheet.scrollIntoView({ behavior: 'smooth' });
});
