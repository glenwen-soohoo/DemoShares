// 活動頁上的綿羊：站在視窗下緣，頁面捲多少牠就走多少，走到邊就掉頭；捲回去牠也走回去。
// 模型與姿勢在 sheep.js，這支只決定「現在該站在哪、面朝哪、腳步多大」。
// 羊的大小在 css/sheep-walk.css 的 --sheep-size 改，這裡不用動。
const sheep = window.sheepDemo;
const stage = document.querySelector('#sheep-stage');

if (sheep && sheep.walk && stage) {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const EDGE = 8;              // 羊離視窗左右邊緣最少留多少（px）
  const SCREENS_PER_LAP = 0.9; // 頁面至少捲這麼多個視窗高，羊才走完一趟
  const PACE = 0.8;            // 視窗夠寬時：頁面捲 1px，羊走幾 px
  const FOLLOW = 6;            // 離該站的位置越遠走越快：每秒走掉剩餘距離的幾倍
  const TOP_SPEED = 3.2;       // 最快一秒走幾個身高
  const REST_AFTER = 0.45;     // 停下來多久之後，身體轉過來朝著畫面（秒）
  const REST_TURN = 0.35;      // 休息時朝畫面轉多少（弧度）
  const TURN_RATE = 9;         // 轉身的快慢

  const state = { x: null, dir: 1, yaw: 0, gait: 0, still: REST_AFTER };
  let track = null;            // 羊能走的範圍，視窗大小變了才重算

  function readTrack() {
    const size = parseFloat(getComputedStyle(stage).getPropertyValue('--sheep-size')) || 112;
    sheep.walk.layout({ heightPx: size, groundPx: Math.max(8, Math.round(size / 28) * 4) });
    const half = sheep.walk.metrics.halfWidthPx;
    const width = stage.clientWidth;
    const min = Math.min(EDGE + half, width / 2);
    const max = Math.max(width - EDGE - half, width / 2);
    return { size, min, len: max - min };
  }
  new ResizeObserver(() => { track = null; }).observe(stage);

  /** 捲到這個位置時，羊該站在哪 */
  function goalX(t) {
    if (reduceMotion.matches) return t.min;                // 使用者要求減少動態：羊待在原地不走
    const lap = Math.max(window.innerHeight * SCREENS_PER_LAP, t.len / PACE);
    const k = (Math.max(window.scrollY, 0) / lap) % 2;     // 0→1 往右走，1→2 往左走回來
    return t.min + t.len * (k <= 1 ? k : 2 - k);
  }

  const sideYaw = (dir) => (dir > 0 ? 0 : -Math.PI);
  const restYaw = (dir) => (dir > 0 ? -REST_TURN : -Math.PI + REST_TURN);

  sheep.onTick((time, dt) => {
    const t = track || (track = readTrack());
    const goal = goalX(t);
    if (state.x === null) {
      // 一打開頁面：直接站在該站的位置，不要從畫面外跑進來
      const lap = Math.max(window.innerHeight * SCREENS_PER_LAP, t.len / PACE);
      state.dir = (Math.max(window.scrollY, 0) / lap) % 2 <= 1 ? 1 : -1;
      state.x = goal;
      state.yaw = restYaw(state.dir);
    }
    state.x = Math.min(Math.max(state.x, t.min), t.min + t.len);

    const gap = goal - state.x;
    const topSpeed = t.size * TOP_SPEED;
    let speed = Math.min(Math.max(gap * FOLLOW, -topSpeed), topSpeed);
    let moved = speed * dt;
    if (Math.abs(gap) < 0.5) { moved = gap; speed = 0; }
    state.x += moved;

    const moving = Math.abs(speed) > t.size * 0.15;
    if (moving) {
      state.dir = speed > 0 ? 1 : -1;
      state.still = 0;
      sheep.walk.advance(Math.abs(moved), dt);
    } else {
      state.still += dt;
      // 停在最邊邊時面朝畫面裡，不要對著視窗外面
      if (state.x <= t.min + 1) state.dir = 1;
      else if (state.x >= t.min + t.len - 1) state.dir = -1;
    }
    // 走得越快腳步越大
    const gaitGoal = moving ? Math.min(0.45 + Math.abs(speed) / (t.size * 2.6), 1.4) : 0;
    state.gait += (gaitGoal - state.gait) * (1 - Math.exp(-dt * 12));

    // 走的時候是正側面；停一下之後轉過來朝著畫面。兩個方向之間轉身會經過「面向畫面」那一面
    const yawGoal = state.still >= REST_AFTER ? restYaw(state.dir) : sideYaw(state.dir);
    state.yaw += (yawGoal - state.yaw) * (1 - Math.exp(-dt * TURN_RATE));

    sheep.walk.set(state.x, state.yaw, state.gait);
  });

  // 舞台不接滑鼠事件（不擋底下的按鈕），所以聽整頁的點擊：落在羊身上牠才有反應。
  // 底下的按鈕照樣會收到這一下；彈窗開著的時候羊被壓在遮罩底下，不反應。
  window.addEventListener('click', (ev) => {
    if (ev.target instanceof Element && ev.target.closest('.modal')) return;
    if (sheep.hitTest(ev.clientX, ev.clientY)) sheep.poke();
  }, true);
}
