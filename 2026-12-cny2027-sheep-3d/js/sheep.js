// cny2027 立體綿羊：模型與動作全部用程式產生，沒有外部模型檔。
// 座標約定：羊面向 +X（跟主視覺一樣朝右），鏡頭在 +Z，地面是 y = 0。
import * as THREE from '../vendor/three.module.min.js';

// ---------- 顏色（取自主視覺：白、金、紅包紅、圓底深紅）----------
const COLOR = {
  wool: 0xffffff,
  skin: 0xfff3dc,
  gold: 0xffcc2c,
  goldDeep: 0xe6a21c,
  eye: 0x5a0d0d,
  envelope: 0xf54231,
};

const SHEEP_SCALE = 1.3;
const BASE_YAW = -0.3;             // 預設稍微轉向鏡頭
const OUTLINE = 0.028;             // 金色描邊的厚度（模型單位）

// ---------- 場景 ----------
const stageEl = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
stageEl.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(28, 16 / 9, 0.1, 100);
camera.position.set(0, 3.3, 11);
camera.lookAt(0, 2.0, 0);           // 地面落在畫面約 85% 高，下面留空間給落在羊前面的掉落物

scene.add(new THREE.AmbientLight(0xfff1e0, 1.45));
const sun = new THREE.DirectionalLight(0xffffff, 1.75);
sun.position.set(-3, 6, 5);
scene.add(sun);

// ---------- 材質：三階卡通著色＋金色描邊，呼應主視覺的白剪影金邊 ----------
const gradientMap = new THREE.DataTexture(new Uint8Array([150, 215, 255]), 3, 1, THREE.RedFormat);
gradientMap.minFilter = gradientMap.magFilter = THREE.NearestFilter;
gradientMap.needsUpdate = true;
const toon = (color) => new THREE.MeshToonMaterial({ color, gradientMap });

const MAT = {
  wool: toon(COLOR.wool),
  skin: toon(COLOR.skin),
  gold: toon(COLOR.gold),
  eye: new THREE.MeshBasicMaterial({ color: COLOR.eye }),
  glint: new THREE.MeshBasicMaterial({ color: COLOR.wool }),
  envelope: toon(COLOR.envelope),
  coinHole: toon(COLOR.goldDeep),
  outline: new THREE.MeshBasicMaterial({ color: COLOR.gold, side: THREE.BackSide }),
  outlineDeep: new THREE.MeshBasicMaterial({ color: COLOR.goldDeep, side: THREE.BackSide }),
};

const UNIT_SPHERE = new THREE.SphereGeometry(1, 24, 16);

/** 在 mesh 外面包一層反面的殼當描邊。rx/ry/rz 是這個 mesh 在各軸的半徑。 */
function addOutline(mesh, rx, ry, rz, mat = MAT.outline, t = OUTLINE) {
  const shell = new THREE.Mesh(mesh.geometry, mat);
  shell.scale.set(1 + t / rx, 1 + t / ry, 1 + t / rz);
  mesh.add(shell);
  return mesh;
}

function ellipsoid(parent, mat, x, y, z, rx, ry, rz, outlineMat = MAT.outline) {
  const m = new THREE.Mesh(UNIT_SPHERE, mat);
  m.position.set(x, y, z);
  m.scale.set(rx, ry, rz);
  if (outlineMat) addOutline(m, rx, ry, rz, outlineMat);
  parent.add(m);
  return m;
}

// 固定種子的亂數：每次打開毛球的排列都一樣
let seed = 20270206;
function rand() {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// ---------- 羊 ----------
const place = new THREE.Group();    // 在舞台上的位置與朝向
place.position.set(-0.45, 0, 0);
scene.add(place);

const root = new THREE.Group();     // 跳、壓扁、前後移動
place.add(root);

const woolPuffs = [];               // 會呼吸、會抖的毛球
function puff(parent, x, y, z, r) {
  const m = ellipsoid(parent, MAT.wool, x, y, z, r, r, r);
  woolPuffs.push({ mesh: m, r, phase: rand() * Math.PI * 2 });
  return m;
}

// 軀幹以後腿髖部為支點，揚蹄時整個上半身往上抬
// 下面的身體座標是照「腿長 0.72」排的，LEG_CUT 把腿截短、上半身整個跟著降下來。
const LEG_CUT = 0.15;
const LEG_LEN = 0.72 - LEG_CUT;
const HIP = { x: -0.42, y: 0.85 };
const torso = new THREE.Group();
torso.position.set(HIP.x, HIP.y - LEG_CUT, 0);
root.add(torso);
const tx = (x) => x - HIP.x;
const ty = (y) => y - HIP.y;

const BODY = { x: 0, y: 1.12 };
const bodyCore = ellipsoid(torso, MAT.wool, tx(BODY.x), ty(BODY.y), 0, 0.66, 0.48, 0.46);
const bodyPuffs = [];              // 身體表面那一圈毛球（抖毛時東西從這裡甩出來）
const PUFF_COUNT = 30;
for (let i = 0; i < PUFF_COUNT; i++) {
  const k = (i + 0.5) / PUFF_COUNT;
  const phi = Math.acos(1 - 2 * k);
  const theta = Math.PI * (1 + Math.sqrt(5)) * i;
  const nx = Math.sin(phi) * Math.cos(theta);
  const ny = Math.cos(phi);
  const nz = Math.sin(phi) * Math.sin(theta);
  bodyPuffs.push(puff(torso, tx(BODY.x + nx * 0.63), ty(BODY.y + ny * 0.46), nz * 0.44, 0.17 + rand() * 0.08));
}
// 胸口到脖子
puff(torso, tx(0.60), ty(1.40), 0, 0.30);
puff(torso, tx(0.72), ty(1.47), 0, 0.22);      // 脖子只留一顆小的：再大，頭轉向鏡頭時眼睛會埋進去

// 尾巴
const tail = new THREE.Group();
tail.position.set(tx(-0.72), ty(1.22), 0);
torso.add(tail);
puff(tail, -0.16, 0.03, 0, 0.17);
puff(tail, -0.30, 0.10, 0, 0.11);

// 腿
function makeLeg(parent, x, y, z) {
  const leg = new THREE.Group();
  leg.position.set(x, y, z);
  const HOOF_H = 0.14;
  const shinLen = LEG_LEN - HOOF_H + 0.04;          // 上端埋進毛裡、下端插進蹄子一點
  const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, shinLen - 0.176, 6, 14), MAT.skin);
  shin.position.y = -shinLen / 2 + 0.02;
  addOutline(shin, 0.088, shinLen / 2, 0.088);
  const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.115, HOOF_H, 16), MAT.gold);
  hoof.position.y = -LEG_LEN + HOOF_H / 2;
  addOutline(hoof, 0.115, HOOF_H / 2, 0.115, MAT.outlineDeep, 0.018);
  leg.add(shin, hoof);
  parent.add(leg);
  return leg;
}
const legs = {
  fl: makeLeg(torso, tx(0.42), ty(0.72), 0.24),
  fr: makeLeg(torso, tx(0.42), ty(0.72), -0.24),
  bl: makeLeg(root, -0.42, LEG_LEN, 0.24),
  br: makeLeg(root, -0.42, LEG_LEN, -0.24),
};

// 頭
const HEAD_R = { x: 0.27, y: 0.25, z: 0.24 };
const head = new THREE.Group();
head.position.set(tx(0.95), ty(1.62), 0);
torso.add(head);
ellipsoid(head, MAT.skin, 0, 0, 0, HEAD_R.x, HEAD_R.y, HEAD_R.z);
ellipsoid(head, MAT.skin, 0.20, -0.07, 0, 0.20, 0.15, 0.16);
ellipsoid(head, MAT.gold, 0.385, -0.04, 0, 0.05, 0.035, 0.07, null);
puff(head, -0.06, 0.22, 0, 0.17);
puff(head, -0.02, 0.20, 0.12, 0.13);
puff(head, -0.02, 0.20, -0.12, 0.13);
puff(head, 0.06, 0.21, 0, 0.115);
puff(head, -0.20, 0.06, 0, 0.20);

// 眼睛放在臉的前側（不是正側面），頭轉向鏡頭時兩眼都朝前，不會只剩側邊一條線被毛擋住
const EYE_POS = { x: 0.19, y: 0.07, z: 0.15 };
const EYE_HEIGHT = 0.058;
const eyes = [1, -1].map((side) => {
  const e = new THREE.Mesh(UNIT_SPHERE, MAT.eye);
  e.position.set(EYE_POS.x, EYE_POS.y, side * EYE_POS.z);
  e.scale.set(0.045, EYE_HEIGHT, 0.03);
  // 扁的那一面貼著頭的表面（沿著橢球在這一點的法線）
  const normal = new THREE.Vector3(EYE_POS.x / HEAD_R.x ** 2, EYE_POS.y / HEAD_R.y ** 2, (side * EYE_POS.z) / HEAD_R.z ** 2).normalize();
  e.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, side), normal);
  const glint = new THREE.Mesh(UNIT_SPHERE, MAT.glint);
  glint.position.set(0.25, 0.32, side * 0.8);
  glint.scale.set(0.3, 0.24, 0.45);
  e.add(glint);
  head.add(e);
  return e;
});

/** 沿著曲線、由粗到細的管子：羊角用 */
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
      const s = Math.sin(a);
      pos.push(p.x + r * (c * n.x + s * b.x), p.y + r * (c * n.y + s * b.y), p.z + r * (c * n.z + s * b.z));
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

const HORN_CENTER = { x: -0.14, y: 0.02 };
function hornPoints(side) {
  const pts = [];
  const n = 44;
  for (let i = 0; i <= n; i++) {
    const s = i / n;
    const a = THREE.MathUtils.degToRad(85 + 415 * s);     // 從頭頂往後、往下、再往前捲
    const rad = 0.24 * (1 - 0.5 * s);
    pts.push(new THREE.Vector3(HORN_CENTER.x + rad * Math.cos(a), HORN_CENTER.y + rad * Math.sin(a), side * (0.17 + 0.22 * Math.pow(s, 0.8))));
  }
  return pts;
}
[1, -1].forEach((side) => {
  const pts = hornPoints(side);
  head.add(new THREE.Mesh(taperedTube(pts, 0.085, 0.018), MAT.gold));
  head.add(new THREE.Mesh(taperedTube(pts, 0.085 + 0.016, 0.018 + 0.016), MAT.outlineDeep));
});

const ears = [1, -1].map((side) => {
  const pivot = new THREE.Group();
  pivot.position.set(HORN_CENTER.x, HORN_CENTER.y, side * 0.2);
  ellipsoid(pivot, MAT.skin, 0, -0.01, side * 0.2, 0.055, 0.04, 0.16);
  head.add(pivot);
  return { pivot, side };
});

// 影子
const shadowCanvas = document.createElement('canvas');
shadowCanvas.width = shadowCanvas.height = 128;
const sctx = shadowCanvas.getContext('2d');
const sg = sctx.createRadialGradient(64, 64, 4, 64, 64, 62);
sg.addColorStop(0, 'rgba(40,4,4,0.5)');
sg.addColorStop(1, 'rgba(40,4,4,0)');
sctx.fillStyle = sg;
sctx.fillRect(0, 0, 128, 128);
const shadow = new THREE.Mesh(
  new THREE.PlaneGeometry(3.0, 1.3),
  new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false }),
);
shadow.rotation.x = -Math.PI / 2;
shadow.position.y = 0.01;
place.add(shadow);

// ---------- 掉落物：紅包、元寶、錢幣、毛屑 ----------
// userData.shape / half：外形與各軸半徑，落地時用來算「中心離地多高」。
// userData.flat：停下來要躺平時，各軸要轉到的角度 [起點, 週期]。
function makeEnvelope(scale = 1) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.5, 0.05), MAT.envelope);
  addOutline(body, 0.18, 0.25, 0.025, MAT.outline, 0.02);
  g.add(body);
  [1, -1].forEach((side) => {
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.075, 20), MAT.gold);
    dot.position.set(0, 0.04, side * 0.027);
    if (side < 0) dot.rotation.y = Math.PI;
    g.add(dot);
  });
  g.scale.setScalar(scale);
  g.userData = { shape: 'box', half: new THREE.Vector3(0.2, 0.27, 0.045), flat: { x: [Math.PI / 2, Math.PI], y: [0, Math.PI] } };
  return g;
}
function makeIngot(scale = 1) {
  const g = new THREE.Group();
  ellipsoid(g, MAT.gold, 0, 0, 0, 0.32, 0.14, 0.2, MAT.outlineDeep);
  ellipsoid(g, MAT.gold, 0, 0.1, 0, 0.15, 0.14, 0.14, MAT.outlineDeep);
  g.scale.setScalar(scale);
  g.userData = { shape: 'ellipsoid', half: new THREE.Vector3(0.335, 0.155, 0.215), flat: { x: [0, Math.PI * 2], z: [0, Math.PI * 2] } };
  return g;
}
// 錢幣：金色圓片，中間一塊方形（古錢的方孔）
const COIN_R = 0.15;
const COIN_T = 0.02;   // 厚度的一半
const COIN_GEO = new THREE.CylinderGeometry(COIN_R, COIN_R, COIN_T * 2, 28);
const COIN_HOLE_GEO = new THREE.BoxGeometry(0.1, COIN_T * 2 + 0.012, 0.1);
function makeCoin(scale = 1) {
  const g = new THREE.Group();
  const disc = new THREE.Mesh(COIN_GEO, MAT.gold);
  addOutline(disc, COIN_R, COIN_T, COIN_R, MAT.outlineDeep, 0.016);
  g.add(disc, new THREE.Mesh(COIN_HOLE_GEO, MAT.coinHole));
  g.scale.setScalar(scale);
  g.userData = { shape: 'disc', half: new THREE.Vector3(COIN_R + 0.016, COIN_T + 0.016, 0), flat: { x: [0, Math.PI], z: [0, Math.PI] } };
  return g;
}
function makeWoolBit() {
  const g = new THREE.Group();
  const r = 0.05 + Math.random() * 0.05;
  ellipsoid(g, MAT.wool, 0, 0, 0, r, r, r, MAT.outline);
  g.userData = { shape: 'sphere', half: new THREE.Vector3(r + OUTLINE, 0, 0) };
  return g;
}

/** 依目前朝向，物體中心到最低點的垂直距離 */
const rotMatrix = new THREE.Matrix4();
function supportY(obj, scale) {
  const { shape, half } = obj.userData;
  if (shape === 'sphere') return scale * half.x;
  const e = rotMatrix.makeRotationFromEuler(obj.rotation).elements;   // e[1], e[5], e[9] = 三個本地軸的朝上分量
  if (shape === 'ellipsoid') return scale * Math.hypot(e[1] * half.x, e[5] * half.y, e[9] * half.z);
  if (shape === 'disc') return scale * (half.x * Math.hypot(e[1], e[9]) + half.y * Math.abs(e[5]));
  return scale * (Math.abs(e[1]) * half.x + Math.abs(e[5]) * half.y + Math.abs(e[9]) * half.z);
}

const GRAVITY = 14;
const FRONT_LIMIT = 1.9;   // 掉落物最多落到羊前方這麼遠；再往鏡頭靠近會掉到畫面下緣外面
const particles = [];
function spawn(obj, pos, vel, opts = {}) {
  obj.position.copy(pos);
  scene.add(obj);
  particles.push({
    obj,
    vel: vel.clone(),
    spin: opts.spin || new THREE.Vector3(),
    life: opts.life ?? 3,
    bounce: opts.bounce ?? 0.38,
    baseScale: obj.scale.x,
    resting: false,
  });
}
function updateParticles(dt) {
  const settle = 1 - Math.exp(-dt * 14);
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    const o = p.obj;
    p.life -= dt;
    if (!p.resting) {
      p.vel.y -= GRAVITY * dt;
      o.position.addScaledVector(p.vel, dt);
      if (o.position.z > FRONT_LIMIT) {
        o.position.z = FRONT_LIMIT;
        if (p.vel.z > 0) p.vel.z = 0;
      }
      o.rotation.x += p.spin.x * dt;
      o.rotation.y += p.spin.y * dt;
      o.rotation.z += p.spin.z * dt;
      const floor = supportY(o, p.baseScale);
      if (o.position.y < floor && p.vel.y < 0) {
        o.position.y = floor;
        p.vel.y *= -p.bounce;
        p.vel.x *= 0.6;
        p.vel.z *= 0.6;
        p.spin.multiplyScalar(0.5);
        if (Math.abs(p.vel.y) < 0.7) p.resting = true;
      }
    } else {
      // 停下來之後躺平貼地，不要斜斜地立著
      const flat = o.userData.flat;
      if (flat) {
        for (const axis of Object.keys(flat)) {
          const [offset, period] = flat[axis];
          const target = offset + Math.round((o.rotation[axis] - offset) / period) * period;
          o.rotation[axis] += (target - o.rotation[axis]) * settle;
        }
      }
      o.position.y += (supportY(o, p.baseScale) - o.position.y) * settle;
    }
    if (p.life < 0.4) o.scale.setScalar(p.baseScale * Math.max(p.life / 0.4, 0.001));
    if (p.life <= 0) {
      scene.remove(o);
      particles.splice(i, 1);
    }
  }
}

// ---------- 動作 ----------
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const EASE = {
  io: (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2),
  out: (x) => 1 - Math.pow(1 - x, 3),
  in: (x) => x * x * x,
  back: (x) => 1 + 2.70158 * Math.pow(x - 1, 3) + 1.70158 * Math.pow(x - 1, 2),
};
/** 關鍵影格：frames = [[時間, 值, 這一段的緩動], ...] */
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

const pose = {};
let userYaw = 0;            // 使用者拖曳轉出來的角度
const look = { yaw: 0, pitch: 0, targetYaw: 0, targetPitch: 0 };
const idle = { blinkAt: 1.5, blinkT: -1, earAt: 3, earT: -1, earSide: 0, tailAt: 2, tailT: -1 };

function resetPose(time, dt) {
  pose.x = 0; pose.y = 0; pose.sx = 1; pose.sy = 1 + 0.008 * Math.sin(time * 1.8);
  pose.yaw = BASE_YAW + userYaw; pose.spin = 0; pose.roll = 0; pose.pitch = 0;
  pose.headPitch = 0.03 * Math.sin(time * 1.1); pose.headYaw = 0; pose.headRoll = 0;
  pose.fl = 0; pose.fr = 0; pose.bl = 0; pose.br = 0;
  pose.earL = 0; pose.earR = 0; pose.tail = 0; pose.jiggle = 0; pose.flare = 0; pose.blink = 0;
  pose.lookWeight = 1;

  // 待機的小動作：眨眼、甩耳朵、搖尾巴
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
  if (time > idle.tailAt) { idle.tailT = 0; idle.tailAt = time + 3 + Math.random() * 4; }
  if (idle.tailT >= 0) {
    idle.tailT += dt;
    pose.tail = Math.sin(clamp(idle.tailT / 0.9, 0, 1) * Math.PI) * Math.sin(idle.tailT * 26) * 0.7;
    if (idle.tailT > 0.9) idle.tailT = -1;
  }
}

const hop = (t, t0, dur, height) => {
  const u = (t - t0) / dur;
  return u > 0 && u < 1 ? height * 4 * u * (1 - u) : 0;
};

const worldPos = new THREE.Vector3();
const bodyCenter = new THREE.Vector3();
const outDir = new THREE.Vector3();
let buttTarget = null;

const ACTIONS = {
  // 跳一下：先蹲、彈起、落地壓扁
  jump: {
    dur: 1.3,
    update(t) {
      pose.sy *= key(t, [[0, 1], [0.22, 0.76, EASE.out], [0.36, 1.12, EASE.out], [0.8, 1.06], [0.9, 0.78, EASE.in], [1.08, 1.05, EASE.out], [1.3, 1]]);
      pose.sx *= 1 + (1 - pose.sy) * 0.6;
      pose.y = hop(t, 0.3, 0.58, 1.3);
      const air = Math.sin(clamp((t - 0.3) / 0.58, 0, 1) * Math.PI);
      pose.fl = pose.fr = 0.85 * air;
      pose.bl = pose.br = -0.75 * air;
      pose.earL = pose.earR = 0.9 * air;
      pose.headPitch += 0.3 * air - 0.25 * key(t, [[0.85, 0], [0.95, 1, EASE.out], [1.25, 0]]);
      pose.tail = 0.6 * air;
      pose.lookWeight = 0.3;
    },
  },

  // 揚蹄：用後腳站起來，前腳在空中踢
  rear: {
    dur: 2.7,
    update(t) {
      pose.pitch = key(t, [[0, 0], [0.25, -0.12], [0.75, 0.92, EASE.out], [1.9, 0.86], [2.28, 0, EASE.in], [2.7, 0]]);
      const up = key(t, [[0.45, 0], [0.8, 1], [1.85, 1], [2.15, 0]]);
      pose.fl = up * (0.55 + 0.5 * Math.sin(t * 14));
      pose.fr = up * (0.55 + 0.5 * Math.sin(t * 14 + Math.PI));
      pose.headPitch += -pose.pitch * 0.45;
      pose.earL = pose.earR = -0.5 * up;
      pose.tail = up * Math.sin(t * 20) * 0.5;
      pose.sy *= key(t, [[2.24, 1], [2.36, 0.86, EASE.out], [2.7, 1, EASE.out]]);
      pose.sx *= 1 + (1 - pose.sy) * 0.6;
      pose.lookWeight = 1 - up;
    },
  },

  // 轉一圈：跳起來在空中轉 360 度，毛蓬開
  spin: {
    dur: 1.5,
    update(t) {
      pose.sy *= key(t, [[0, 1], [0.22, 0.8, EASE.out], [0.34, 1.1, EASE.out], [1.0, 1.05], [1.1, 0.8, EASE.in], [1.3, 1.04, EASE.out], [1.5, 1]]);
      pose.sx *= 1 + (1 - pose.sy) * 0.6;
      pose.y = hop(t, 0.28, 0.8, 1.15);
      pose.spin = key(t, [[0, 0], [0.26, 0.45], [1.1, -Math.PI * 2, EASE.io], [1.5, -Math.PI * 2]]);
      const air = Math.sin(clamp((t - 0.28) / 0.8, 0, 1) * Math.PI);
      pose.flare = 0.14 * air;
      pose.fl = pose.fr = 0.5 * air;
      pose.bl = pose.br = -0.5 * air;
      pose.earL = pose.earR = 1.0 * air;
      pose.lookWeight = 0;
    },
  },

  // 抖抖毛：全身快速左右甩，毛屑、錢幣和紅包從毛裡甩出來
  shake: {
    dur: 1.6,
    state: { nextBit: 0, nextLoot: 0 },
    start() { this.state.nextBit = 0.2; this.state.nextLoot = 0.28; },
    update(t) {
      const env = key(t, [[0, 0], [0.18, 1], [1.1, 1], [1.6, 0]]);
      const w = Math.sin(t * 38);
      pose.roll = w * 0.13 * env;
      pose.spin = Math.sin(t * 38 + 1.2) * 0.09 * env;
      pose.headRoll = -w * 0.3 * env;
      pose.earL = Math.sin(t * 38 + 0.8) * 0.9 * env;
      pose.earR = -pose.earL;
      pose.tail = Math.sin(t * 38 + 2) * 0.9 * env;
      pose.jiggle = env;
      pose.blink = env > 0.3 ? 1 : pose.blink;
      pose.lookWeight = 1 - env;
      if (env > 0.6 && t > this.state.nextBit) {
        this.state.nextBit = t + 0.06;
        const src = woolPuffs[Math.floor(Math.random() * woolPuffs.length)].mesh;
        src.getWorldPosition(worldPos);
        const dir = new THREE.Vector3(Math.random() - 0.5, 0.2 + Math.random() * 0.8, Math.random() - 0.5).normalize();
        spawn(makeWoolBit(), worldPos, dir.multiplyScalar(2.5 + Math.random() * 3), { life: 1.2 + Math.random() * 0.6, bounce: 0.2 });
      }
      if (env > 0.6 && t > this.state.nextLoot) {
        this.state.nextLoot = t + 0.1;
        // 起點推到毛的外緣、往身體外側甩，才看得出東西是從毛裡掉出來的
        bodyPuffs[Math.floor(Math.random() * bodyPuffs.length)].getWorldPosition(worldPos);
        bodyCore.getWorldPosition(bodyCenter);
        outDir.subVectors(worldPos, bodyCenter).setY(0);
        if (outDir.lengthSq() < 1e-4) outDir.set(1, 0, 0);
        outDir.normalize();
        worldPos.addScaledVector(outDir, 0.3);
        const loot = Math.random() < 0.6 ? makeCoin(0.9 + Math.random() * 0.3) : makeEnvelope(0.55 + Math.random() * 0.15);
        loot.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
        const out = 1.4 + Math.random() * 2.0;
        spawn(loot, worldPos, new THREE.Vector3(outDir.x * out, 2.2 + Math.random() * 2.2, outDir.z * out * 0.7), {
          spin: new THREE.Vector3((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12),
          life: 2.6 + Math.random() * 0.8,
          bounce: 0.32,
        });
      }
    },
  },

  // 頂一下：低頭、刨地、往前衝，把元寶頂飛
  butt: {
    dur: 3.0,
    state: { hit: false },
    start() {
      this.state.hit = false;
      buttTarget = makeIngot(1.7);
      buttTarget.position.set(2.85, 0.26, 0);
      place.add(buttTarget);
    },
    update(t) {
      // 轉成側面，讓衝刺沿著畫面橫向
      const side = key(t, [[0, 0], [0.35, 1], [2.5, 1], [3.0, 0]]);
      pose.yaw = THREE.MathUtils.lerp(pose.yaw, -0.1, side);
      if (buttTarget && !this.state.hit) buttTarget.scale.setScalar(1.7 * key(t, [[0, 0.001], [0.3, 1, EASE.back]]));

      pose.headPitch += key(t, [[0.3, 0], [0.6, -0.75], [1.42, -0.75], [1.6, 0.35, EASE.out], [2.6, 0.2], [3.0, 0]]);
      pose.x = key(t, [[0.3, 0], [0.75, -0.3], [1.1, -0.3], [1.42, 0.95, EASE.in], [1.6, 0.72, EASE.out], [2.0, 0.72], [2.8, 0]]);
      const paw = key(t, [[0.55, 0], [0.7, 1], [1.05, 1], [1.12, 0]]);
      pose.fl = paw * (0.35 + 0.35 * Math.sin(t * 22));
      const run = key(t, [[1.1, 0], [1.16, 1], [1.4, 1], [1.46, 0]]) + key(t, [[1.95, 0], [2.05, 0.5], [2.7, 0.5], [2.8, 0]]);
      const stride = Math.sin(t * (t < 1.5 ? 34 : 16));
      pose.fl += run * stride * 0.7;
      pose.fr += -run * stride * 0.7;
      pose.bl += -run * stride * 0.7;
      pose.br += run * stride * 0.7;
      pose.y = run * Math.abs(stride) * 0.06;
      pose.sx *= key(t, [[1.4, 1], [1.46, 0.9, EASE.out], [1.7, 1, EASE.out]]);
      pose.earL = pose.earR = -0.6 * key(t, [[1.1, 0], [1.2, 1], [1.45, 1], [1.7, 0]]);
      pose.tail = key(t, [[1.6, 0], [1.8, 1], [2.6, 1], [3.0, 0]]) * Math.sin(t * 24) * 0.7;
      pose.lookWeight = 0;

      if (!this.state.hit && t >= 1.42 && buttTarget) {
        this.state.hit = true;
        buttTarget.getWorldPosition(worldPos);
        place.remove(buttTarget);
        const flying = buttTarget;
        buttTarget = null;
        spawn(flying, worldPos, new THREE.Vector3(6.5, 7.5, 0.4), { spin: new THREE.Vector3(2, 3, -9), life: 2.4, bounce: 0.3 });
      }
    },
    end() {
      if (buttTarget) { place.remove(buttTarget); buttTarget = null; }
    },
  },

  // 撒紅包：開心連跳，紅包和元寶從天上掉下來
  rain: {
    dur: 3.4,
    state: { next: 0, count: 0 },
    start() { this.state.next = 0.25; this.state.count = 0; },
    update(t) {
      const amp = key(t, [[0, 0], [0.2, 1], [2.0, 1], [2.6, 0]]);
      const beat = Math.abs(Math.sin(t * Math.PI / 0.42));
      pose.y = amp * beat * 0.38;
      pose.sy *= 1 + amp * (beat - 0.5) * 0.12;
      pose.sx *= 1 - amp * (beat - 0.5) * 0.07;
      pose.fl = amp * beat * 0.45; pose.fr = amp * (1 - beat) * 0.45;
      pose.headPitch += 0.4 * key(t, [[0, 0], [0.3, 1], [2.4, 1], [3.0, 0]]);
      pose.headRoll = amp * Math.sin(t * Math.PI / 0.84) * 0.18;
      pose.earL = pose.earR = amp * (0.3 + beat * 0.6);
      pose.tail = key(t, [[0, 0], [0.2, 1], [2.8, 1], [3.4, 0]]) * Math.sin(t * 26) * 0.8;
      pose.lookWeight = 1 - key(t, [[0, 0], [0.3, 1], [2.4, 1], [3.0, 0]]);
      if (t > this.state.next && this.state.count < 28) {
        this.state.next = t + 0.065;
        this.state.count++;
        const obj = Math.random() < 0.6 ? makeEnvelope() : makeIngot(0.9 + Math.random() * 0.4);
        obj.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
        const pos = new THREE.Vector3((Math.random() - 0.5) * 7.6, 6.4 + Math.random() * 1.5, -1.2 + Math.random() * 2.6);
        spawn(obj, pos, new THREE.Vector3((Math.random() - 0.5) * 1.2, -1 - Math.random() * 2, 0), {
          spin: new THREE.Vector3((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8),
          life: 3.2 + Math.random() * 0.8,
        });
      }
    },
  },
};

let current = null;   // { name, def, t }
let queued = null;
function play(name) {
  if (!ACTIONS[name]) return;
  if (current) { queued = name; syncButtons(); return; }
  current = { name, def: ACTIONS[name], t: 0 };
  if (current.def.start) current.def.start();
  syncButtons();
}
function syncButtons() {
  document.querySelectorAll('[data-action]').forEach((b) => {
    b.setAttribute('aria-pressed', current && current.name === b.dataset.action ? 'true' : 'false');
    b.toggleAttribute('data-queued', queued === b.dataset.action);
  });
}

// ---------- 把姿勢套到模型上 ----------
// 轉頭的上限：再大，眼睛會掃進脖子的毛裡
const LOOK_YAW_MAX = 1.25;   // 剛好能把臉完全轉向鏡頭（羊本身已經先偏 0.3）
const LOOK_DOWN_MAX = 0.4;
const LOOK_UP_MAX = 0.5;
let lookOverride = null;   // 檢查用：強制頭轉到某個角度
const EAR_DROOP = 0.25;   // 耳朵平常微微下垂
const EAR_SWING = 0.4;    // 耳朵穿過羊角中間，擺幅要小才不會穿過角
function applyPose(time, dt) {
  place.rotation.y = pose.yaw + pose.spin;
  root.position.set(pose.x, pose.y, 0);
  root.scale.set(SHEEP_SCALE * pose.sx, SHEEP_SCALE * pose.sy, SHEEP_SCALE * pose.sx);
  root.rotation.x = pose.roll;
  torso.rotation.z = pose.pitch;

  if (lookOverride) {
    look.targetYaw = lookOverride.yaw;
    look.targetPitch = lookOverride.pitch;
  } else if (hasPointer) {
    lookLocal.copy(lookPoint);
    torso.worldToLocal(lookLocal).sub(head.position);
    look.targetYaw = clamp(Math.atan2(-lookLocal.z, lookLocal.x), -LOOK_YAW_MAX, LOOK_YAW_MAX);
    look.targetPitch = clamp(Math.atan2(lookLocal.y, Math.hypot(lookLocal.x, lookLocal.z)), -LOOK_DOWN_MAX, LOOK_UP_MAX);
  } else {
    look.targetYaw = 0;
    look.targetPitch = 0;
  }
  const lw = pose.lookWeight;
  look.yaw += (look.targetYaw * lw - look.yaw) * (1 - Math.exp(-dt * 7));
  look.pitch += (look.targetPitch * lw - look.pitch) * (1 - Math.exp(-dt * 7));
  head.rotation.set(pose.headRoll, pose.headYaw + look.yaw, pose.headPitch + look.pitch);

  legs.fl.rotation.z = pose.fl; legs.fr.rotation.z = pose.fr;
  legs.bl.rotation.z = pose.bl; legs.br.rotation.z = pose.br;
  ears[0].pivot.rotation.x = EAR_DROOP - pose.earL * EAR_SWING;
  ears[1].pivot.rotation.x = -(EAR_DROOP - pose.earR * EAR_SWING);
  tail.rotation.y = pose.tail;
  eyes.forEach((e) => { e.scale.y = EYE_HEIGHT * (1 - 0.9 * pose.blink); });

  const breath = 1 + 0.012 * Math.sin(time * 1.8);
  for (const p of woolPuffs) {
    const j = pose.jiggle ? pose.jiggle * 0.14 * Math.sin(time * 33 + p.phase) : 0;
    p.mesh.scale.setScalar(p.r * (breath + j + pose.flare));
  }

  shadow.position.x = pose.x;
  const lift = clamp(pose.y / 1.6, 0, 1);
  shadow.scale.setScalar(1 - lift * 0.35);
  shadow.material.opacity = 1 - lift * 0.5;
}

// ---------- 互動：滑鼠看哪頭就轉哪、點羊隨機做動作、拖曳轉身 ----------
const pointer = new THREE.Vector2();
const raycaster = new THREE.Raycaster();
const lookPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -2.4);   // 羊前方 z = 2.4 的平面
const lookPoint = new THREE.Vector3();
const lookLocal = new THREE.Vector3();
let hasPointer = false;
function toNdc(ev) {
  const r = stageEl.getBoundingClientRect();
  return pointer.set(((ev.clientX - r.left) / r.width) * 2 - 1, -(((ev.clientY - r.top) / r.height) * 2 - 1));
}
window.addEventListener('pointermove', (ev) => {
  raycaster.setFromCamera(toNdc(ev), camera);
  hasPointer = raycaster.ray.intersectPlane(lookPlane, lookPoint) !== null;
});
document.documentElement.addEventListener('pointerleave', () => { hasPointer = false; });

let drag = null;
stageEl.addEventListener('pointerdown', (ev) => {
  drag = { x: ev.clientX, startYaw: userYaw, moved: false, id: ev.pointerId };
  stageEl.setPointerCapture(ev.pointerId);
});
stageEl.addEventListener('pointermove', (ev) => {
  if (!drag) return;
  const dx = ev.clientX - drag.x;
  if (Math.abs(dx) > 6) drag.moved = true;
  if (drag.moved) userYaw = drag.startYaw + dx * 0.012;
});
function endDrag(ev) {
  if (!drag) return;
  const wasClick = !drag.moved;
  drag = null;
  if (!wasClick) return;
  raycaster.setFromCamera(toNdc(ev), camera);
  if (raycaster.intersectObject(root, true).length) {
    const pool = ['jump', 'spin', 'shake', 'rear'];
    play(pool[Math.floor(Math.random() * pool.length)]);
  }
}
stageEl.addEventListener('pointerup', endDrag);
stageEl.addEventListener('pointercancel', () => { drag = null; });

document.querySelectorAll('[data-action]').forEach((b) => {
  b.addEventListener('click', () => play(b.dataset.action));
});

// ---------- 尺寸與主迴圈 ----------
function resize() {
  const r = stageEl.getBoundingClientRect();
  if (!r.width || !r.height) return;
  renderer.setSize(r.width, r.height, false);
  camera.aspect = r.width / r.height;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(stageEl);
resize();

const clock = new THREE.Clock();
let timeScale = 1;   // 檢查用：0 = 停格
let time = 0;

/** 把整個場景往前推 dt 秒（不畫） */
function tick(dt) {
  time += dt;
  resetPose(time, dt);
  if (current) {
    current.t += dt;
    current.def.update(Math.min(current.t, current.def.dur));
    if (current.t >= current.def.dur) {
      if (current.def.end) current.def.end();
      current = null;
      if (queued) { const next = queued; queued = null; play(next); } else syncButtons();
    }
  }
  applyPose(time, dt);
  updateParticles(dt);
}
function frame() {
  tick(Math.min(clock.getDelta(), 0.05) * timeScale);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
frame();

// 給檢查用：從主控台觸發動作、停格在某一秒、逐格推進、讀目前狀態
function stopCurrent() {
  if (current && current.def.end) current.def.end();
  current = null;
  queued = null;
}
const STEP = 1 / 60;
window.sheepDemo = {
  play,
  seek(name, t) { stopCurrent(); play(name); current.t = t; timeScale = 0; },
  /** 停住即時播放，改用固定步長往前推 seconds 秒再畫一格 */
  step(seconds) {
    timeScale = 0;
    for (let t = 0; t < seconds - 1e-9; t += STEP) tick(STEP);
    place.updateMatrixWorld(true);
    renderer.render(scene, camera);
  },
  resume() { timeScale = 1; },
  /** 強制頭轉到 yaw / pitch（弧度）；不帶參數＝恢復跟著游標 */
  look(yaw, pitch = 0) { lookOverride = yaw === undefined ? null : { yaw, pitch }; },
  get pose() { return { ...pose }; },
  get current() { return current ? current.name : null; },
  get queued() { return queued; },
  get particleCount() { return particles.length; },
};
