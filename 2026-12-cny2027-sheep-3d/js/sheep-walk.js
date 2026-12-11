// 活動頁上的綿羊：決定「現在該站在哪、多大、面朝哪、腳步多大」。模型與姿勢在 sheep.js。
// 三段路：
//   1. hero   ：站在 #sheep-hero 留給牠的位置，最大隻。點牠三下，牠帶著頁面捲到第一個區塊。
//   2. 走道   ：離開 hero 後貼在視窗下緣，頁面捲動時左右來回走；往回捲照原路走回去。
//               整頁捲完固定走 CROSSINGS 趟。捲得比牠走得快時，牠照自己的速度走、整趟整趟略過；
//               捲動一停，剩下的路不補，直接走去該站的位置。
//   3. 剃毛區 ：#sheep-shear 進到畫面時走進去側身站好，進入剃毛模式。
// 三個位置之間用兩個比重銜接（離開 hero 多少、進剃毛區多少），羊的位置與大小是三者照比重混出來的，
// 所以不管是慢慢捲、點導覽列跳過去、還是往回捲，羊都會自己走到該在的地方。
// 羊多大在 css/sheep-walk.css 各處的 --sheep-size 改，這裡不用動。
const sheep = window.sheepDemo;
const stage = document.querySelector('#sheep-stage');
const heroSpot = document.querySelector('#sheep-hero');
const shearSpot = document.querySelector('#sheep-shear');
const regrowBtn = document.querySelector('#sheep-regrow');

if (sheep && sheep.walk && stage) {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const EDGE = 8;              // 走道上，羊離視窗左右邊緣最少留多少（px）
  const CROSSINGS = 3;         // 從 hero 捲到剃毛區露出來為止，羊在左右兩邊之間走幾趟（單程）。掉頭次數就是這個數字
  const LAP_MIN = 320;         // 頁面很短時的保護：至少捲這麼多（px）羊才走完一趟
  const BACKLOG = 2.5;         // 一直捲、羊來不及走完時，最多欠幾趟（其餘整趟略過，位置與方向不變）
  const SETTLE = 0.2;          // 捲動停下來這麼久（秒）之後，還沒走完的不補了，直接走去該站的位置
  const FOLLOW = 8;            // 離該站的位置越遠走越快：每秒走掉剩餘距離的幾倍
  const TOP_SPEED = 2;         // 最快一秒走幾個身高。再快腳會糊成一團
  const BLEND_RATE = 5;        // 在 hero、走道、剃毛區之間換位置的快慢
  const HERO_LEAVE = 0.75;     // hero 那個位置往上捲掉這個比例，羊就完全走到視窗下緣了
  const REST_AFTER = 0.45;     // 停下來多久之後，身體轉過來朝著畫面（秒）
  const REST_TURN = 0.35;      // 休息時朝畫面轉多少（弧度）
  const TURN_RATE = 9;         // 轉身的快慢
  const LEAD_TAPS = 3;         // 在 hero 點牠幾下，牠就帶路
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
    odo: 0,        // 在走道上已經走了多遠（px）。位置由它來回折出來，所以捲動中羊是沿著路走、到邊才掉頭
    wLane: 0,      // 離開 hero 的比重：0 = 還站在 hero，1 = 已經在走道上
    wShear: 0,     // 進剃毛區的比重：0 = 還在走道，1 = 已經站進剃毛區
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

  // ---------- hero：點三下帶路 ----------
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

  // ---------- 剃毛區：把那一塊收到的滑鼠事件轉給綿羊 ----------
  if (shearSpot) {
    const send = (kind) => (ev) => { if (sheep.shearState.on) sheep.shearInput(kind, ev); };
    shearSpot.addEventListener('pointerdown', (ev) => {
      if (!sheep.shearState.on) return;
      // 手指按下去之後滑出這一塊也繼續算這一刀
      if (ev.pointerType !== 'mouse') { try { shearSpot.setPointerCapture(ev.pointerId); } catch (e) { /* 指標已經放開 */ } }
      sheep.shearInput('down', ev);
    });
    shearSpot.addEventListener('pointermove', send('move'));
    shearSpot.addEventListener('pointerup', send('up'));
    shearSpot.addEventListener('pointercancel', send('leave'));
    shearSpot.addEventListener('pointerleave', send('leave'));
  }
  if (regrowBtn) regrowBtn.addEventListener('click', () => sheep.regrow());
  let shearShown = false;
  let cueAway = false;

  // ---------- 每格：算出羊該在哪 ----------
  sheep.onTick((time, dt) => {
    now = time;
    const d = dims || (dims = readDims());
    const lane = d.lane;
    const scrollY = Math.max(window.scrollY, 0);
    const first = state.x === null;

    // hero 與剃毛區的位置跟著頁面走，每格量一次
    let hero = null;
    let leave = 1;                       // 離開 hero 多少（照捲動位置）
    if (heroSpot && d.hero) {
      const r = heroSpot.getBoundingClientRect();
      const footY = r.bottom - d.hero.foot;
      leave = clamp(scrollY / Math.max((footY + scrollY) * HERO_LEAVE, 160), 0, 1);
      hero = { x: r.left + r.width / 2, footY: clamp(footY, -d.hero.size, d.vh + d.hero.size), size: d.hero.size };
    }
    let shear = null;
    let enter = 0;                       // 進剃毛區多少：那一塊從視窗下緣露出來開始算，整塊進來就是 1
    let laneEnd = document.documentElement.scrollHeight - d.vh;   // 走道那一段到哪裡結束（頁面捲動位置）
    if (shearSpot && d.shear) {
      const r = shearSpot.getBoundingClientRect();
      laneEnd = r.top + scrollY - d.vh;                           // 剃毛區開始從視窗下緣露出來的地方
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

    // 三個位置照比重混起來
    const wLane0 = state.wLane;
    const wShear0 = state.wShear;
    const ease = first ? 1 : 1 - Math.exp(-dt * BLEND_RATE);
    state.wLane += (smooth(leave) - state.wLane) * ease;
    state.wShear += (smooth(enter) - state.wShear) * ease;
    let goalX = laneX;
    let footY = lane.footY;
    let size = lane.size;
    let lift = 0;                        // 這一格因為換位置，在畫面上直向移動了多少（算腳步用）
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
    // 羊離開 hero 之後，「點我三下」那行字跟著收起來，不要留在原地指著空位
    const away = state.wLane > 0.35;
    if (heroSpot && away !== cueAway) { cueAway = away; heroSpot.classList.toggle('is-away', away); }

    // 橫向：朝該站的位置走過去
    if (first) {
      // 一打開頁面：直接站在該站的位置，不要從畫面外跑進來
      state.x = goalX;
      state.yaw = restYaw(state.dir);
      lift = 0;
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
    if (Math.abs(speed) > size * 0.1) state.dir = speed > 0 ? 1 : -1;
    if (moving) {
      state.still = 0;
      sheep.walk.advance(Math.min(travelled, topSpeed * dt), dt);   // 換位置時移動得再快，腳也只照最快的走路速度踩
    } else {
      state.still += dt;
      const onLane = state.wLane > 0.9 && state.wShear < 0.1;
      if (state.wLane < 0.1) state.dir = 1;                                         // 回到 hero：面朝標題那一邊
      else if (onLane && state.x <= lane.min + 1) state.dir = 1;                    // 停在最邊邊時面朝畫面裡
      else if (onLane && state.x >= lane.min + lane.len - 1) state.dir = -1;
    }
    // 走得越快腳步越大
    const gaitGoal = moving ? Math.min(0.45 + pace / (size * 3.2), 1.2) : 0;
    state.gait += (gaitGoal - state.gait) * (1 - Math.exp(-dt * 12));

    // 朝向：走的時候是正側面；停一下之後轉過來朝著畫面。兩個方向之間轉身會經過「面向畫面」那一面。
    // 走進剃毛區站定之後維持朝右的正側面（有福字的那一面朝外）
    const inShear = shear !== null && state.wShear > 0.97;
    const standing = inShear && Math.abs(goalX - state.x) < 1 && state.still >= 0.2;
    if (standing) state.dir = 1;
    const yawGoal = standing ? 0 : state.still >= REST_AFTER ? restYaw(state.dir) : sideYaw(state.dir);
    state.yaw += (yawGoal - state.yaw) * (1 - Math.exp(-dt * TURN_RATE));

    sheep.walk.set(state.x, state.yaw, state.gait);

    // 剃毛：站定就拿出電剪；剃完（福字整個露出來）就收起來，按「毛長回來」再來一次。離開那一塊也收起來
    const ss = sheep.shearState;
    if (ss.on && !inShear) sheep.shear(false);
    else if (!ss.on && standing && Math.abs(state.yaw) < 0.04 && ss.coverage < 1 && !ss.regrowing && !sheep.current && !sheep.queued) sheep.shear(true);
    const shearOn = sheep.shearState.on;
    if (shearSpot && shearOn !== shearShown) { shearShown = shearOn; shearSpot.classList.toggle('is-shearing', shearOn); }
    if (regrowBtn) {
      const canRegrow = ss.coverage > 0 && !ss.regrowing;
      if (regrowBtn.disabled === canRegrow) regrowBtn.disabled = !canRegrow;
    }

    // 帶路：三下點滿、等牠把動作做完，就把頁面捲到第一個區塊（羊會照上面的規則自己跟過去）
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
    get state() { return { ...state, taps: lead.taps, leading: lead.t >= 0, armed: lead.armedAt !== null }; },
  };
}
