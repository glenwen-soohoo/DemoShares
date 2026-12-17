// 程式建模的卡通動物：粗線條布偶風範例之一，2027 羊年活動頁那隻立體綿羊（拿掉剃毛、走路、道具）。四腳站、頭身分開。
// 另外兩個粗線條布偶風範例：character-plush-bear.js（黑熊，頭身一體、會站會坐）、character-plush-magpie.js（藍鵲，兩腳站的鳥）。挑骨架最接近的那個起手。
// 換成別的動物時：材質、工具、pose 系統、預覽頁照用；標了「羊的骨架」「羊專屬」的段落照骨架卡重寫（references/骨架.md），不是只改數字。
// 用法：複製這支與 preview.html、preview.js 到新專案，vendor/ 放 three.js r180 的 three.module.min.js 與 three.core.min.js，
// 先改「角色卡」那一段的顏色與比例，再照 references/建模.md 換身體零件，照 references/動作.md 加動作。
//
// 座標約定（全專案統一，別換）：角色面向 +X（朝右），鏡頭在 +Z，地面是 y = 0。
// 階層：place（站哪、面朝哪）→ root（跳、壓扁）→ torso（以後腿髖部為支點前後傾）→ 頭、前腳…
// 每一格：resetPose() 把 pose 歸零並加上待機小動作 → 動作、姿勢、走路往上疊 → applyPose() 一次套到模型。
import * as THREE from './vendor/three.module.min.js';

// ---------- 角色卡：顏色取自活動主視覺，不要自己發明 ----------
const COLOR = {
  body: 0xffffff,      // 主體
  skin: 0xfff3dc,      // 臉、腳
  accent: 0xffcc2c,    // 蹄、角、描邊
  accentDeep: 0xe6a21c,
  eye: 0x5a0d0d,       // 眼睛用深色帶一點主色，不用純黑
};
const SCALE = 1.3;
const BASE_YAW = -0.3;   // 預設稍微轉向鏡頭，比正側面有立體感
let viewYaw = 0;          // 預覽頁切視角、拖曳轉身疊上去的角度
const OUTLINE = 0.028;   // 描邊厚度（模型單位）

// ---------- 場景 ----------
const stageEl = document.querySelector('#stage');
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });   // preserveDrawingBuffer：預覽頁要能存圖
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));   // 手機 3 倍螢幕也只畫 2 倍，省一半以上的運算
stageEl.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(28, 16 / 9, 0.1, 100);   // 窄視角：透視變形小，比較像插畫
camera.position.set(0, 3.3, 11);
camera.lookAt(0, 2.0, 0);

scene.add(new THREE.AmbientLight(0xfff1e0, 1.45));   // 環境光要強：卡通角色的暗面不能黑
const sun = new THREE.DirectionalLight(0xffffff, 1.75);
sun.position.set(-3, 6, 5);
scene.add(sun);

// ---------- 材質：三階卡通著色＋反面殼描邊 ----------
const gradientMap = new THREE.DataTexture(new Uint8Array([150, 215, 255]), 3, 1, THREE.RedFormat);
gradientMap.minFilter = gradientMap.magFilter = THREE.NearestFilter;
gradientMap.needsUpdate = true;
const toon = (color) => new THREE.MeshToonMaterial({ color, gradientMap });
const MAT = {
  body: toon(COLOR.body),
  skin: toon(COLOR.skin),
  accent: toon(COLOR.accent),
  eye: new THREE.MeshBasicMaterial({ color: COLOR.eye }),
  glint: new THREE.MeshBasicMaterial({ color: 0xffffff }),
  outline: new THREE.MeshBasicMaterial({ color: COLOR.accent, side: THREE.BackSide }),
  outlineDeep: new THREE.MeshBasicMaterial({ color: COLOR.accentDeep, side: THREE.BackSide }),
};

const UNIT_SPHERE = new THREE.SphereGeometry(1, 24, 16);

// 固定種子的亂數：每次打開毛球的排列都一樣，前後兩版截圖才比得了
let seed = 20270206;
function rand() {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** 在 mesh 外包一層反面的殼當描邊。rx/ry/rz 是這個 mesh 各軸的半徑，殼在每個方向都厚 t */
function addOutline(mesh, rx, ry, rz, mat = MAT.outline, t = OUTLINE) {
  const shell = new THREE.Mesh(mesh.geometry, mat);
  shell.scale.set(1 + t / rx, 1 + t / ry, 1 + t / rz);
  mesh.add(shell);
  return mesh;
}
/** 橢球：角色九成的零件都是它 */
function ellipsoid(parent, mat, x, y, z, rx, ry, rz, outlineMat = MAT.outline) {
  const m = new THREE.Mesh(UNIT_SPHERE, mat);
  m.position.set(x, y, z);
  m.scale.set(rx, ry, rz);
  if (outlineMat) addOutline(m, rx, ry, rz, outlineMat);
  parent.add(m);
  return m;
}

// ---------- 角色 ----------
const place = new THREE.Group();
scene.add(place);
const root = new THREE.Group();
place.add(root);

// 羊的骨架：身體水平、腿細、頭在前上方。換動物照骨架卡重寫這幾個常數與下面的腿
// 比例全部寫成常數，改胖瘦、腿長只動這裡，其他零件跟著算
const LEG_LEN = 0.57;
const HIP = { x: -0.42, y: LEG_LEN + 0.13 };          // 後腿髖部：torso 的支點
const BODY = { x: -0.03, y: 1.01 };
const BODY_R = { x: 0.70, y: 0.54, z: 0.55 };
const HEAD_AT = { x: 0.95, y: 1.47 };
const HEAD_R = { x: 0.27, y: 0.25, z: 0.24 };

const torso = new THREE.Group();
torso.position.set(HIP.x, HIP.y, 0);
root.add(torso);
const tx = (x) => x - HIP.x;   // 把「站姿座標」換成 torso 座標
const ty = (y) => y - HIP.y;

const bodyCore = ellipsoid(torso, MAT.body, tx(BODY.x), ty(BODY.y), 0, BODY_R.x, BODY_R.y, BODY_R.z);

// 羊專屬：毛。蓬鬆的東西用很多顆球，每顆都有描邊，輪廓才會一球一球的
const woolPuffs = [];               // 會跟著呼吸脹縮的毛球
function puff(parent, x, y, z, r) {
  const m = ellipsoid(parent, MAT.body, x, y, z, r, r, r);
  woolPuffs.push({ mesh: m, r });
  return m;
}
// 身體表面一圈：費氏螺旋把 36 顆球平均鋪在橢球表面，大小隨機。
// 顆數多輪廓碎、顆粒大比較蓬；加到 44 顆會擠在一起、表面反而變平
const PUFF_COUNT = 36;
const PUFF_R = { min: 0.19, range: 0.09 };
for (let i = 0; i < PUFF_COUNT; i++) {
  const k = (i + 0.5) / PUFF_COUNT;
  const phi = Math.acos(1 - 2 * k);
  const theta = Math.PI * (1 + Math.sqrt(5)) * i;
  const nx = Math.sin(phi) * Math.cos(theta);
  const ny = Math.cos(phi);
  const nz = Math.sin(phi) * Math.sin(theta);
  puff(torso, tx(BODY.x + nx * (BODY_R.x - 0.03)), ty(BODY.y + ny * (BODY_R.y - 0.02)), nz * (BODY_R.z - 0.02), PUFF_R.min + rand() * PUFF_R.range);
}
puff(torso, tx(0.60), ty(1.25), 0, 0.30);   // 胸口
puff(torso, tx(0.72), ty(1.32), 0, 0.22);   // 脖子只留一顆小的：再大，頭轉向鏡頭時眼睛會埋進去

// 羊的骨架：細腿加一節蹄，腿上端藏在毛球裡所以接縫看不到。毛短的動物照建模.md 做成一整段腿
function makeLeg(parent, x, y, z) {
  const leg = new THREE.Group();              // 腿的原點在上端（關節），轉 rotation.z 就是前後擺
  leg.position.set(x, y, z);
  const HOOF_H = 0.14;
  const shinLen = LEG_LEN - HOOF_H + 0.04;    // 上端埋進身體、下端插進蹄子一點，關節不會露縫
  const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, shinLen - 0.176, 6, 14), MAT.skin);
  shin.position.y = -shinLen / 2 + 0.02;
  addOutline(shin, 0.088, shinLen / 2, 0.088);
  const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.115, HOOF_H, 16), MAT.accent);
  hoof.position.y = -LEG_LEN + HOOF_H / 2;
  addOutline(hoof, 0.115, HOOF_H / 2, 0.115, MAT.outlineDeep, 0.018);
  leg.add(shin, hoof);
  parent.add(leg);
  return leg;
}
const LEG_Z = BODY_R.z * 0.5;
const legs = {
  fl: makeLeg(torso, tx(0.42), ty(LEG_LEN), LEG_Z),    // 前腳掛在 torso：身體前傾時跟著動
  fr: makeLeg(torso, tx(0.42), ty(LEG_LEN), -LEG_Z),
  bl: makeLeg(root, -0.42, LEG_LEN, LEG_Z),            // 後腳掛在 root：支點不動
  br: makeLeg(root, -0.42, LEG_LEN, -LEG_Z),
};

const head = new THREE.Group();
head.position.set(tx(HEAD_AT.x), ty(HEAD_AT.y), 0);
torso.add(head);
ellipsoid(head, MAT.skin, 0, 0, 0, HEAD_R.x, HEAD_R.y, HEAD_R.z);
ellipsoid(head, MAT.skin, 0.20, -0.07, 0, 0.20, 0.15, 0.16);        // 口鼻
ellipsoid(head, MAT.accent, 0.385, -0.04, 0, 0.05, 0.035, 0.07, null);   // 鼻頭
// 羊專屬：頭頂與後腦的毛
puff(head, -0.06, 0.22, 0, 0.17);
puff(head, -0.02, 0.20, 0.12, 0.13);
puff(head, -0.02, 0.20, -0.12, 0.13);
puff(head, 0.06, 0.21, 0, 0.115);
puff(head, -0.20, 0.06, 0, 0.20);

// 眼睛放在臉的「前側」，不是正側面：頭轉向鏡頭時兩眼都看得到
const EYE_POS = { x: 0.19, y: 0.07, z: 0.15 };
const EYE_HEIGHT = 0.058;
const eyes = [1, -1].map((side) => {
  const e = new THREE.Mesh(UNIT_SPHERE, MAT.eye);
  e.position.set(EYE_POS.x, EYE_POS.y, side * EYE_POS.z);
  e.scale.set(0.045, EYE_HEIGHT, 0.03);
  // 扁的那面貼著頭的表面：沿橢球在這一點的法線轉
  const normal = new THREE.Vector3(EYE_POS.x / HEAD_R.x ** 2, EYE_POS.y / HEAD_R.y ** 2, (side * EYE_POS.z) / HEAD_R.z ** 2).normalize();
  e.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, side), normal);
  const glint = new THREE.Mesh(UNIT_SPHERE, MAT.glint);   // 眼睛反光點：有它才有精神
  glint.position.set(0.25, 0.32, side * 0.8);
  glint.scale.set(0.3, 0.24, 0.45);
  e.add(glint);
  head.add(e);
  return e;
});

/** 沿著曲線、由粗到細的管子：羊角、尾巴、象鼻都用它 */
function taperedTube(points, r0, r1, radial = 12) {
  const curve = new THREE.CatmullRomCurve3(points);
  const segs = points.length * 2;
  const frames = curve.computeFrenetFrames(segs, false);
  const pos = [];
  const idx = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const p = curve.getPointAt(u);
    const r = r0 + (r1 - r0) * u;
    const n = frames.normals[i];
    const b = frames.binormals[i];
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const c = Math.cos(a);
      const sn = Math.sin(a);
      pos.push(p.x + r * (c * n.x + sn * b.x), p.y + r * (c * n.y + sn * b.y), p.z + r * (c * n.z + sn * b.z));
    }
  }
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j;
      const b = a + radial + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
// 羊專屬：捲角。從頭頂往後、往下、再往前捲一圈多，越捲越細、越往外
const HORN_CENTER = { x: -0.14, y: 0.02 };
function hornPoints(side) {
  const pts = [];
  const n = 44;
  for (let i = 0; i <= n; i++) {
    const s = i / n;
    const a = THREE.MathUtils.degToRad(85 + 415 * s);
    const rad = 0.24 * (1 - 0.5 * s);
    pts.push(new THREE.Vector3(HORN_CENTER.x + rad * Math.cos(a), HORN_CENTER.y + rad * Math.sin(a), side * (0.17 + 0.22 * Math.pow(s, 0.8))));
  }
  return pts;
}
[1, -1].forEach((side) => {
  const pts = hornPoints(side);
  head.add(new THREE.Mesh(taperedTube(pts, 0.085, 0.018), MAT.accent));
  head.add(new THREE.Mesh(taperedTube(pts, 0.085 + 0.016, 0.018 + 0.016), MAT.outlineDeep));   // 管子的描邊：再做一根粗一點的反面管
});

const ears = [1, -1].map((side) => {
  const pivot = new THREE.Group();            // 耳朵的轉軸在耳根，穿過羊角中間
  pivot.position.set(HORN_CENTER.x, HORN_CENTER.y, side * 0.2);
  ellipsoid(pivot, MAT.skin, 0, -0.01, side * 0.2, 0.055, 0.04, 0.16);
  head.add(pivot);
  return pivot;
});

const tail = new THREE.Group();
tail.position.set(tx(BODY.x - BODY_R.x - 0.05), ty(BODY.y + 0.08), 0);
torso.add(tail);
puff(tail, -0.16, 0.03, 0, 0.17);   // 羊專屬：尾巴是兩顆毛球
puff(tail, -0.30, 0.10, 0, 0.11);

// 地上的影子：一張漸層圓，比真的陰影便宜，也比較像插畫
const sc = document.createElement('canvas');
sc.width = sc.height = 128;
const sctx = sc.getContext('2d');
const sg = sctx.createRadialGradient(64, 64, 4, 64, 64, 62);
sg.addColorStop(0, 'rgba(40,4,4,0.5)');
sg.addColorStop(1, 'rgba(40,4,4,0)');
sctx.fillStyle = sg;
sctx.fillRect(0, 0, 128, 128);
const shadow = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 1.5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
shadow.rotation.x = -Math.PI / 2;
shadow.position.y = 0.01;
place.add(shadow);

// ---------- 動作工具 ----------
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const EASE = {
  io: (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2),
  out: (x) => 1 - Math.pow(1 - x, 3),
  in: (x) => x * x * x,
  back: (x) => 1 + 2.70158 * Math.pow(x - 1, 3) + 1.70158 * Math.pow(x - 1, 2),
};
/** 關鍵影格：frames = [[秒, 值, 這一段的緩動], ...] */
function key(t, frames) {
  if (t <= frames[0][0]) return frames[0][1];
  for (let i = 1; i < frames.length; i++) {
    const [t1, v1, ease] = frames[i];
    if (t <= t1) {
      const [t0, v0] = frames[i - 1];
      return v0 + (v1 - v0) * (ease || EASE.io)((t - t0) / (t1 - t0));
    }
  }
  return frames[frames.length - 1][1];
}
/** 拋物線離地高度：t0 起跳、dur 秒落地、最高 height */
const hop = (t, t0, dur, height) => { const u = (t - t0) / dur; return u > 0 && u < 1 ? height * 4 * u * (1 - u) : 0; };
/** 維持姿勢時的輕晃：週期 period 秒，phase 錯開，各部位不要同拍 */
const sway = (t, period, phase = 0) => Math.sin((t / period) * Math.PI * 2 + phase);

// ---------- 姿勢：每格歸零，大家往上疊 ----------
const pose = {};
const idle = { blinkAt: 1.5, blinkT: -1, earAt: 3, earT: -1, earSide: 0 };
function resetPose(time, dt) {
  pose.x = 0; pose.y = 0; pose.sx = 1; pose.sy = 1 + 0.008 * Math.sin(time * 1.8);   // 呼吸：身體微微脹縮
  pose.yaw = BASE_YAW + viewYaw; pose.roll = 0; pose.pitch = 0;
  pose.headPitch = 0.03 * Math.sin(time * 1.1); pose.headYaw = 0; pose.headRoll = 0;
  pose.fl = 0; pose.fr = 0; pose.bl = 0; pose.br = 0;
  pose.earL = 0; pose.earR = 0; pose.tail = 0; pose.blink = 0;
  // 待機小動作：眨眼、甩耳朵，間隔隨機，不要像節拍器
  if (time > idle.blinkAt) { idle.blinkT = 0; idle.blinkAt = time + 2 + Math.random() * 3.5; }
  if (idle.blinkT >= 0) {
    idle.blinkT += dt;
    pose.blink = Math.sin(clamp(idle.blinkT / 0.16, 0, 1) * Math.PI);
    if (idle.blinkT > 0.16) idle.blinkT = -1;
  }
  if (time > idle.earAt) { idle.earT = 0; idle.earSide = Math.random() < 0.5 ? 0 : 1; idle.earAt = time + 2.5 + Math.random() * 4; }
  if (idle.earT >= 0) {
    idle.earT += dt;
    const w = Math.sin(clamp(idle.earT / 0.45, 0, 1) * Math.PI) * Math.sin(idle.earT * 40) * 0.5;
    if (idle.earSide === 0) pose.earL = w; else pose.earR = w;
    if (idle.earT > 0.45) idle.earT = -1;
  }
}

// ---------- 一次性動作：播一段就結束（點角色、按按鈕） ----------
// 每個動作：label 是預覽頁按鈕上的名字，dur 是長度（秒），peak 是最有戲的那一刻（秒，預覽頁「停在高潮」用）
// 羊的動作：換動物時從骨架卡的招牌動作重寫
const ACTIONS = {
  // 跳一下：預備蹲 → 彈起拉長 → 空中收腳 → 落地壓扁 → 回彈。體積守恆：sy 變小時 sx 變大
  jump: {
    label: '跳一下',
    dur: 1.3,
    peak: 0.59,
    update(t) {
      pose.sy *= key(t, [[0, 1], [0.22, 0.76, EASE.out], [0.36, 1.12, EASE.out], [0.8, 1.06], [0.9, 0.78, EASE.in], [1.08, 1.05, EASE.out], [1.3, 1]]);
      pose.sx *= 1 + (1 - pose.sy) * 0.6;
      pose.y = hop(t, 0.3, 0.58, 1.3);
      const air = Math.sin(clamp((t - 0.3) / 0.58, 0, 1) * Math.PI);
      pose.fl = pose.fr = 0.85 * air;
      pose.bl = pose.br = -0.75 * air;
      pose.earL = pose.earR = 0.9 * air;     // 跟隨動作：耳朵晚一拍甩起來
      pose.tail = 0.6 * air;
    },
  },
};
let current = null;
function play(name) {
  if (!ACTIONS[name]) return;
  relax();
  current = { def: ACTIONS[name], t: 0 };
}

// ---------- 拍照姿勢：慢慢擺好、一直維持，維持時照樣呼吸眨眼輕晃 ----------
// apply(w, t)：w = 擺到幾成（0～1），t = 擺了幾秒。全部寫成「往上疊的量 × w」，
// 換姿勢時舊的退、新的進同時發生，看起來是牠自己換，不會先彈回站姿。
const STILL_IN = 0.8;
const STILL_OUT = 0.5;
const STILLS = {
  // 坐下：上半身以髖部為支點抬起、整隻下沉，後腿往前收，頭壓回來看前面
  sit: { label: '坐下', apply: (w, t) => {
    pose.pitch += 0.95 * w;
    pose.y -= 0.42 * SCALE * w;
    pose.fl += (-0.3 + 0.18 * sway(t, 3.2)) * w;
    pose.fr += (-0.3 + 0.18 * sway(t, 3.2, 1.6)) * w;
    pose.bl += 1.25 * w; pose.br += 1.25 * w;
    pose.headPitch += (-0.62 + 0.05 * sway(t, 1.3)) * w;
    pose.tail += 0.5 * sway(t, 6) * w;
  } },
};
const stills = [];
let stillOn = null;
function strike(name) {
  if (name && !STILLS[name]) return;
  if (name) current = null;
  stillOn = name || null;
  for (const s of stills) s.on = s.name === stillOn;
  if (stillOn && !stills.find((s) => s.name === stillOn)) stills.push({ name: stillOn, w: 0, on: true, t: 0 });
}
function relax() { strike(null); }
function updateStills(dt) {
  for (let i = stills.length - 1; i >= 0; i--) {
    const s = stills[i];
    s.t += dt;
    s.w = clamp(s.w + (s.on ? dt / STILL_IN : -dt / STILL_OUT), 0, 1);
    if (!s.on && s.w <= 0) { stills.splice(i, 1); continue; }
    const w = EASE.io(s.w);
    STILLS[s.name].apply(w, s.t);
    pose.roll += 0.025 * sway(s.t, 1.25) * w;            // 每個姿勢都有的輕晃，避免看起來像畫面卡住
    pose.headYaw += 0.08 * sway(s.t, 0.55, 1) * w;
  }
}

// ---------- 套到模型 ----------
const EAR_DROOP = 0.25;
const EAR_SWING = 0.4;
function applyPose() {
  place.rotation.y = pose.yaw;
  root.position.set(pose.x, pose.y, 0);
  root.scale.set(SCALE * pose.sx, SCALE * pose.sy, SCALE * pose.sx);
  root.rotation.x = pose.roll;
  torso.rotation.z = pose.pitch;
  head.rotation.set(pose.headRoll, pose.headYaw, pose.headPitch);
  legs.fl.rotation.z = pose.fl; legs.fr.rotation.z = pose.fr;
  legs.bl.rotation.z = pose.bl; legs.br.rotation.z = pose.br;
  ears[0].rotation.x = EAR_DROOP - pose.earL * EAR_SWING;
  ears[1].rotation.x = -(EAR_DROOP - pose.earR * EAR_SWING);
  tail.rotation.y = pose.tail;
  eyes.forEach((e) => { e.scale.y = EYE_HEIGHT * (1 - 0.9 * pose.blink); });
  const breath = 1 + 0.012 * Math.sin(time * 1.8);       // 毛球跟著呼吸微微脹縮
  for (const p of woolPuffs) p.mesh.scale.setScalar(p.r * breath);
  const lift = clamp(pose.y / 1.6, 0, 1);                // 離地越高影子越小越淡
  shadow.position.x = pose.x;
  shadow.scale.setScalar(1 - lift * 0.35);
  shadow.material.opacity = 1 - lift * 0.5;
}

// ---------- 主迴圈 ----------
let time = 0;
let timeScale = 1;
function tick(dt) {
  time += dt;
  resetPose(time, dt);
  if (current) {
    current.t += dt;
    current.def.update(Math.min(current.t, current.def.dur));
    if (current.t >= current.def.dur) current = null;
  }
  updateStills(dt);
  applyPose();
}
function render() { renderer.render(scene, camera); }
function resize() {
  const r = stageEl.getBoundingClientRect();
  if (!r.width || !r.height) return;
  renderer.setSize(r.width, r.height, false);
  camera.aspect = r.width / r.height;
  const k = Math.max(1, 1.5 / camera.aspect);   // 窄螢幕把鏡頭往後拉，整隻都放得進來
  camera.position.set(0, 2.0 + 1.3 * k, 11 * k);
  camera.lookAt(0, 2.0, 0);
  camera.updateProjectionMatrix();
  render();   // 改尺寸會清空畫布，馬上補畫一格，不然手機捲動時角色會閃
}
new ResizeObserver(resize).observe(stageEl);
resize();

const clock = new THREE.Clock();
(function frame() {
  tick(Math.min(clock.getDelta(), 0.05) * timeScale);   // 切回分頁時 dt 很大，夾住免得一格跳完整個動作
  render();
  requestAnimationFrame(frame);
})();

// 點角色：做第一個動作；按住左右拖：轉身
const raycaster = new THREE.Raycaster();
let drag = null;
stageEl.addEventListener('pointerdown', (ev) => { drag = { x: ev.clientX, yaw: viewYaw, moved: false }; stageEl.setPointerCapture(ev.pointerId); });
stageEl.addEventListener('pointermove', (ev) => {
  if (!drag) return;
  const dx = ev.clientX - drag.x;
  if (Math.abs(dx) > 6) drag.moved = true;
  if (drag.moved) viewYaw = drag.yaw + dx * 0.012;
});
stageEl.addEventListener('pointerup', (ev) => {
  const wasClick = drag && !drag.moved;
  drag = null;
  if (!wasClick) return;
  const r = stageEl.getBoundingClientRect();
  raycaster.setFromCamera(new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -(((ev.clientY - r.top) / r.height) * 2 - 1)), camera);
  if (raycaster.intersectObject(root, true).length) play(Object.keys(ACTIONS)[0]);
});

// 給預覽頁與檢查用。背景分頁或隱藏的面板動畫會被瀏覽器暫停，自動截圖一律用 step()，不要用等待
const STEP = 1 / 60;
let speed = 1;
window.characterDemo = {
  /** 預覽頁用來長出按鈕的清單 */
  actions: Object.entries(ACTIONS).map(([name, a]) => ({ name, label: a.label || name, dur: a.dur, peak: a.peak })),
  stills: Object.entries(STILLS).map(([name, s]) => ({ name, label: s.label || name })),
  play(name) { play(name); timeScale = speed; },
  strike(name) { strike(name); timeScale = speed; },
  relax() { relax(); timeScale = speed; },
  /** 停在某個動作的第幾秒（拖時間軸用） */
  seek(name, t) {
    stills.length = 0;              // 停格看動作時，拍照姿勢不要疊在上面
    stillOn = null;
    if (!current || current.def !== ACTIONS[name]) play(name);
    current.t = t;
    timeScale = 0;
    tick(0);
    render();
  },
  /** 停在某個姿勢擺好後的第幾秒 */
  seekStill(name, t) {
    stills.length = 0;
    current = null;
    strike(name);
    stills[0].w = 1;
    stills[0].t = t;
    timeScale = 0;
    tick(0);
    render();
  },
  /** 固定步長往前推 seconds 秒再畫一格 */
  step(seconds) { timeScale = 0; for (let t = 0; t < seconds - 1e-9; t += STEP) tick(STEP); render(); },
  pause() { timeScale = 0; },
  resume() { timeScale = speed; },
  get paused() { return timeScale === 0; },
  setSpeed(v) { speed = v; if (timeScale !== 0) timeScale = v; },
  /** 視角：0 = 預設角度；-BASE_YAW 是正側面，正的往鏡頭轉 */
  setView(yaw) { viewYaw = yaw; },
  get view() { return viewYaw; },
  baseYaw: BASE_YAW,
  /** 目前在播的動作與播到第幾秒（預覽頁的時間軸跟著動） */
  get now() { return current ? { name: Object.keys(ACTIONS).find((k) => ACTIONS[k] === current.def), t: Math.min(current.t, current.def.dur) } : null; },
  get striking() { return stillOn; },
  get pose() { return { ...pose }; },
  /** 存一張現在的畫面（PNG 的 data URL） */
  screenshot() { render(); return renderer.domElement.toDataURL('image/png'); },
};
