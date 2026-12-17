// 台灣黑熊：粗線條布偶風範例之二，頭身一體、會站會坐。照 3d-character skill 的骨架卡從頭設計，不沿用羊的比例、腿與動作。
// 另外兩個粗線條布偶風範例：character.js（綿羊，四腳站、頭身分開）、character-plush-magpie.js（藍鵲，兩腳站的鳥）。挑骨架最接近的那個起手。
//
// 骨架卡
//   輪廓：頭和身體是同一顆蛋形，中間只有一點點腰，像填充玩偶。臉長在蛋的上半部，沒有脖子
//   預設姿勢：站著，短腿直直撐在肚子下面；短手垂在肚子兩側。坐下是拍照姿勢：腿往前伸、腳底朝前
//   會動的地方：整顆身體（彈、壓扁、左右晃）；上半部可以彎（點頭、歪頭、轉頭時整塊布一起彎，不是一顆頭在脖子上轉）；
//              手、腳、耳朵、眨眼
//   招牌動作：揮手、歪頭、開心跳、搖搖擺擺走；拍照姿勢：坐下、抱抱、睡著（坐著睡）
//   最好認的特徵：胸前白色 V 字、淺色口鼻加大黑鼻子、頭頂兩個圓耳朵
//
// 座標約定：角色面向 +X（朝右），鏡頭在 +Z，地面是 y = 0。
// 階層：place → root（整顆身體）→ 布料（身體、口鼻、V 字一起彎）、headG（眼睛、耳朵、腮紅，跟著上半部轉）、手、腳
import * as THREE from './vendor/three.module.min.js';

// ---------- 角色卡 ----------
const COLOR = {
  body: 0x342d2b,      // 黑熊的毛：深褐黑，卡通著色下純黑會糊成一片
  muzzle: 0xd3a878,    // 口鼻
  chest: 0xf4ead6,     // 胸前 V 字
  earIn: 0x6e5a52,     // 耳朵內側
  pad: 0x9c8f87,       // 腳底肉墊：玩偶常用的灰色絨布
  blush: 0xe8938f,
  nose: 0x161011,
  eye: 0x1c100d,
  outline: 0x17100e,
};
const SCALE = 1.35;
const BASE_YAW = -1.1;     // 玩偶最好看的是斜前方
let viewYaw = 0;
const OUTLINE = 0.028;

// ---------- 場景 ----------
const stageEl = document.querySelector('#stage');
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
stageEl.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(28, 16 / 9, 0.1, 100);
camera.position.set(0, 3.3, 11);
camera.lookAt(0, 1.6, 0);

scene.add(new THREE.AmbientLight(0xfff1e0, 1.45));
const sun = new THREE.DirectionalLight(0xffffff, 1.75);
sun.position.set(-3, 6, 5);
scene.add(sun);

// ---------- 材質 ----------
const gradientMap = new THREE.DataTexture(new Uint8Array([150, 215, 255]), 3, 1, THREE.RedFormat);
gradientMap.minFilter = gradientMap.magFilter = THREE.NearestFilter;
gradientMap.needsUpdate = true;
const toon = (color) => new THREE.MeshToonMaterial({ color, gradientMap });
const MAT = {
  body: toon(COLOR.body),
  muzzle: toon(COLOR.muzzle),
  chest: toon(COLOR.chest),
  earIn: toon(COLOR.earIn),
  pad: toon(COLOR.pad),
  blush: new THREE.MeshBasicMaterial({ color: COLOR.blush, transparent: true, opacity: 0.85 }),
  nose: toon(COLOR.nose),
  eye: new THREE.MeshBasicMaterial({ color: COLOR.eye }),
  glint: new THREE.MeshBasicMaterial({ color: 0xffffff }),
  outline: new THREE.MeshBasicMaterial({ color: COLOR.outline, side: THREE.BackSide }),
};

const UNIT_SPHERE = new THREE.SphereGeometry(1, 28, 18);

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
/** 把方向 dir 投到橢球（中心 c、半徑 r）表面，k 小於 1 就往裡面縮一點 */
function onSurface(c, r, dir, k = 1) {
  const d = new THREE.Vector3(dir.x / r.x, dir.y / r.y, dir.z / r.z);
  const s = k / d.length();
  return new THREE.Vector3(c.x + dir.x * s, c.y + dir.y * s, c.z + dir.z * s);
}
/** 沿曲線、由粗到細的管子 */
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
      pos.push(p.x + r * (Math.cos(a) * n.x + Math.sin(a) * b.x), p.y + r * (Math.cos(a) * n.y + Math.sin(a) * b.y), p.z + r * (Math.cos(a) * n.z + Math.sin(a) * b.z));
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

// ---------- 角色 ----------
const place = new THREE.Group();
scene.add(place);
const root = new THREE.Group();
place.add(root);

// 身體：頭和身體是同一條輪廓轉一圈做出來的一整顆，只有一點點腰。
// 拆成兩顆球疊起來會在接縫多一圈描邊，看起來就是「一顆頭放在身體上」，不是玩偶
const PROFILE = [[0, 0], [0.42, 0.03], [0.64, 0.12], [0.76, 0.3], [0.8, 0.55], [0.77, 0.8], [0.7, 1.02], [0.665, 1.18],
  [0.665, 1.36], [0.645, 1.56], [0.57, 1.76], [0.41, 1.93], [0.21, 2.03], [0, 2.06]];   // [半徑, 高度]，由下往上
const DEPTH = 0.92;   // 前後比左右薄一點
const profile = new THREE.SplineCurve(PROFILE.map(([r, y]) => new THREE.Vector2(r, y))).getSpacedPoints(72);
profile[0].x = 0;
profile[profile.length - 1].x = 0;
/** 身體在高度 y 的半徑 */
function R(y) {
  for (let i = 1; i < profile.length; i++) {
    const a = profile[i - 1];
    const b = profile[i];
    if (a.y !== b.y && (y - a.y) * (y - b.y) <= 0) return a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y);
  }
  return 0;
}
/** 身體表面上的一點：theta 0 是正前方、正的往左（+Z），k 小於 1 往裡縮 */
function onBody(theta, y, k = 1) {
  const r = R(y) * k;
  return new THREE.Vector3(r * Math.cos(theta) * DEPTH, y, r * Math.sin(theta));
}
function bodyNormal(theta, y) {
  const dr = (R(y + 0.01) - R(y - 0.01)) / 0.02;
  return new THREE.Vector3(Math.cos(theta) / DEPTH, -dr, Math.sin(theta)).normalize();
}
/** 把輪廓往外推 e，做描邊用 */
function offsetProfile(pts, e) {
  const out = pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return new THREE.Vector2(p.x + ((b.y - a.y) / l) * e, p.y - ((b.x - a.x) / l) * e);
  });
  out[0].set(0, pts[0].y - e);
  out[out.length - 1].set(0, pts[pts.length - 1].y + e);
  return out;
}

// 上半部怎麼彎：每個頂點依高度決定跟著頭轉多少，肚子不動、臉全轉，中間平滑過渡。
// 這樣點頭、歪頭時是整塊布一起彎，沒有脖子的接縫
const PIVOT = new THREE.Vector3(0, 1.12, 0);
const BEND_FROM = 0.9;
const BEND_TO = 1.32;
const bendW = (y) => { const t = Math.min(1, Math.max(0, (y - BEND_FROM) / (BEND_TO - BEND_FROM))); return t * t * (3 - 2 * t); };
const cloth = [];
function addCloth(geo, mat, withNormals = true) {
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false;
  root.add(m);
  const pos = geo.attributes.position;
  const W = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) W[i] = bendW(pos.getY(i));
  cloth.push({ geo, base: pos.array.slice(), baseN: withNormals ? geo.attributes.normal.array.slice() : null, W });
  return m;
}
function clothEllipsoid(mat, c, r) {
  return addCloth(UNIT_SPHERE.clone().applyMatrix4(new THREE.Matrix4().compose(c, new THREE.Quaternion(), r)), mat);
}
function bend(ax, ay, az) {
  const P = PIVOT;
  for (const c of cloth) {
    const p = c.geo.attributes.position.array;
    const nn = c.baseN ? c.geo.attributes.normal.array : null;
    const b = c.base;
    const n = c.baseN;
    for (let i = 0, j = 0; i < c.W.length; i++, j += 3) {
      const w = c.W[i];
      if (w === 0) {
        p[j] = b[j]; p[j + 1] = b[j + 1]; p[j + 2] = b[j + 2];
        if (nn) { nn[j] = n[j]; nn[j + 1] = n[j + 1]; nn[j + 2] = n[j + 2]; }
        continue;
      }
      const ca = Math.cos(ax * w), sa = Math.sin(ax * w), cb = Math.cos(ay * w), sb = Math.sin(ay * w), cc = Math.cos(az * w), sc = Math.sin(az * w);
      // 跟 THREE.Euler 的 XYZ 順序同一個矩陣，w = 1 時跟 headG 完全對齊
      const m11 = cb * cc, m12 = -cb * sc, m13 = sb;
      const m21 = ca * sc + sa * sb * cc, m22 = ca * cc - sa * sb * sc, m23 = -sa * cb;
      const m31 = sa * sc - ca * sb * cc, m32 = sa * cc + ca * sb * sc, m33 = ca * cb;
      const x = b[j] - P.x, y = b[j + 1] - P.y, z = b[j + 2] - P.z;
      p[j] = P.x + m11 * x + m12 * y + m13 * z;
      p[j + 1] = P.y + m21 * x + m22 * y + m23 * z;
      p[j + 2] = P.z + m31 * x + m32 * y + m33 * z;
      if (nn) {
        const u = n[j], v = n[j + 1], s = n[j + 2];
        nn[j] = m11 * u + m12 * v + m13 * s;
        nn[j + 1] = m21 * u + m22 * v + m23 * s;
        nn[j + 2] = m31 * u + m32 * v + m33 * s;
      }
    }
    c.geo.attributes.position.needsUpdate = true;
    if (nn) c.geo.attributes.normal.needsUpdate = true;
  }
}

addCloth(new THREE.LatheGeometry(profile, 56).scale(DEPTH, 1, 1), MAT.body);
addCloth(new THREE.LatheGeometry(offsetProfile(profile, OUTLINE), 56).scale(DEPTH, 1, 1), MAT.outline, false);

// 口鼻：一塊往前凸的淺色絨布，鼻子大而黑，鼻子下面一條線
const MUZZLE_Y = 1.37;
const MUZZLE_X = R(MUZZLE_Y) * DEPTH - 0.07;
clothEllipsoid(MAT.muzzle, new THREE.Vector3(MUZZLE_X, MUZZLE_Y, 0), new THREE.Vector3(0.24, 0.18, 0.24));
clothEllipsoid(MAT.nose, new THREE.Vector3(MUZZLE_X + 0.2, 1.445, 0), new THREE.Vector3(0.075, 0.06, 0.105));
clothEllipsoid(MAT.glint, new THREE.Vector3(MUZZLE_X + 0.255, 1.475, 0.03), new THREE.Vector3(0.012, 0.012, 0.022));
addCloth(taperedTube([new THREE.Vector3(MUZZLE_X + 0.242, 1.39, 0), new THREE.Vector3(MUZZLE_X + 0.236, 1.35, 0), new THREE.Vector3(MUZZLE_X + 0.226, 1.31, 0)], 0.012, 0.01, 8), MAT.nose);

// 胸前 V 字：兩條由粗到細的帶子，從胸口中間往兩側肩膀斜上，貼著身體表面
[1, -1].forEach((side) => {
  const pts = [];
  for (let i = 0; i <= 10; i++) {
    const s = i / 10;
    pts.push(onBody(side * (-0.04 + 0.96 * s), 0.84 + 0.24 * Math.pow(s, 1.25), 0.99));
  }
  addCloth(taperedTube(pts, 0.11, 0.045), MAT.chest);
});
// 兩條在中間交叉的地方補一顆，不然 V 的底部會有一道缺口
clothEllipsoid(MAT.chest, onBody(0, 0.84, 0.985), new THREE.Vector3(0.06, 0.1, 0.1));

// 眼睛、腮紅、耳朵掛在 headG：位置在上半部、彎曲權重已經是 1，跟布料一起轉
const headG = new THREE.Group();
headG.position.copy(PIVOT);
root.add(headG);
const toHead = (v) => v.sub(PIVOT);
const EYE_HEIGHT = 0.06;
const eyes = [1, -1].map((side) => {
  const th = side * 0.43;
  const e = new THREE.Mesh(UNIT_SPHERE, MAT.eye);
  e.position.copy(toHead(onBody(th, 1.6, 1.0)));
  e.scale.set(0.048, EYE_HEIGHT, 0.03);
  e.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), bodyNormal(th, 1.6));
  const glint = new THREE.Mesh(UNIT_SPHERE, MAT.glint);
  glint.position.set(0.3, 0.35, 0.8);
  glint.scale.set(0.32, 0.26, 0.45);
  e.add(glint);
  headG.add(e);
  return e;
});
[1, -1].forEach((side) => {
  const th = side * 0.66;
  const b = new THREE.Mesh(UNIT_SPHERE, MAT.blush);
  b.position.copy(toHead(onBody(th, 1.4, 0.998)));
  b.scale.set(0.075, 0.045, 0.012);
  b.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), bodyNormal(th, 1.4));
  headG.add(b);
});
// 圓耳朵：頭頂兩側，耳根埋進頭裡，往外張一點
const ears = [1, -1].map((side) => {
  const pivot = new THREE.Group();
  pivot.position.copy(toHead(onBody(side * 1.3, 1.9, 0.85)));
  pivot.rotation.x = -side * 0.5;
  ellipsoid(pivot, MAT.body, 0, 0.11, 0, 0.08, 0.17, 0.18);
  ellipsoid(pivot, MAT.earIn, 0.06, 0.1, 0, 0.03, 0.11, 0.115, null);
  headG.add(pivot);
  return pivot;
});

// ---------- 手腳：短短一截，一整段，從身體裡長出來 ----------
function limbProfile(len, bury, rTop, rMid, rPaw, e) {
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const Rl = (y) => { const t = (y + len) / len; return rPaw + (rMid - rPaw) * smooth(0.1, 0.45, t) + (rTop - rMid) * smooth(0.55, 1, t); };
  const rc = 0.1;
  const pts = [new THREE.Vector2(0, -len - e)];
  for (let k = 0; k <= 6; k++) {
    const a = -Math.PI / 2 + (k / 6) * (Math.PI / 2);
    pts.push(new THREE.Vector2(Rl(-len + rc) - rc + rc * Math.cos(a) + e, -len + rc + (rc + e) * Math.sin(a)));
  }
  for (let i = 1; i <= 12; i++) {
    const y = -len + rc + (i / 12) * (len + bury - rc);
    pts.push(new THREE.Vector2(Rl(Math.min(y, 0)) + e, y));
  }
  pts.push(new THREE.Vector2(0, bury + e));
  return new THREE.LatheGeometry(pts, 24);
}
function makeLimb(x, y, z, len, rTop, rMid, rPaw) {
  const g = new THREE.Group();         // 原點在關節，長度方向是 -Y
  g.position.set(x, y, z);
  g.add(new THREE.Mesh(limbProfile(len, 0.3, rTop, rMid, rPaw, 0), MAT.body));
  g.add(new THREE.Mesh(limbProfile(len, 0.3, rTop, rMid, rPaw, OUTLINE), MAT.outline));
  root.add(g);
  return g;
}
// 手：肩膀埋在身體側面，垂在肚子兩側、略往前
const ARM_LEN = 0.48;
const ARM_Z = 0.35;      // 往前擺
const ARM_S = 0.55;      // 往外張
const arms = { L: makeLimb(0.18, 1.0, 0.56, ARM_LEN, 0.15, 0.145, 0.16), R: makeLimb(0.18, 1.0, -0.56, ARM_LEN, 0.15, 0.145, 0.16) };
// 手掌心也有一塊灰色肉墊：手舉起來的時候才分得出手跟黑色身體
for (const k in arms) ellipsoid(arms[k], MAT.pad, 0, -ARM_LEN + 0.004, 0, 0.085, 0.022, 0.085, null);
// 腳：站著時直直撐在肚子下面；坐下時往前伸、腳底朝前，有灰色肉墊和三顆趾頭
const LEG_LEN = 0.5;
const LEG_Z = 0.06;
const LEG_S = 0.04;
const STAND_Y = 0.2;     // 站著時身體離地多高（腿長減掉埋進身體的部分）
const SIT = { z: 1.39, s: 0.24 };   // 坐下時腿要再往前轉多少、往外張多少
const HIP_X = 0.02;         // 站著時腿在肚子正下方；坐下時髖部往前移，腿才伸得出去
const SIT_HIP_X = 0.22;
const legs = { L: makeLimb(HIP_X, 0.3, 0.32, LEG_LEN, 0.22, 0.2, 0.22), R: makeLimb(HIP_X, 0.3, -0.32, LEG_LEN, 0.22, 0.2, 0.22) };
for (const k in legs) {
  ellipsoid(legs[k], MAT.pad, -0.02, -LEG_LEN + 0.004, 0, 0.1, 0.025, 0.1, null);
  [-0.085, 0, 0.085].forEach((z) => ellipsoid(legs[k], MAT.pad, 0.13, -LEG_LEN + 0.008, z, 0.035, 0.022, 0.035, null));
}
const SIDE = { L: 1, R: -1 };

// 地上的影子
const sc = document.createElement('canvas');
sc.width = sc.height = 128;
const sctx = sc.getContext('2d');
const sg = sctx.createRadialGradient(64, 64, 4, 64, 64, 62);
sg.addColorStop(0, 'rgba(20,40,28,0.45)');
sg.addColorStop(1, 'rgba(20,40,28,0)');
sctx.fillStyle = sg;
sctx.fillRect(0, 0, 128, 128);
const shadow = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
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
  // 待機：玩偶站著，整顆輕輕呼吸，上半部慢慢左右晃
  pose.x = 0; pose.y = STAND_Y * SCALE; pose.sx = 1; pose.sy = 1 + 0.012 * Math.sin(time * 1.6);
  pose.yaw = BASE_YAW + viewYaw; pose.roll = 0.015 * Math.sin(time * 0.7); pose.pitch = 0;
  pose.headPitch = 0.03 * Math.sin(time * 0.9); pose.headYaw = 0.08 * Math.sin(time * 0.5); pose.headRoll = 0.04 * Math.sin(time * 0.7 + 1);
  pose.armL = 0.04 * Math.sin(time * 1.6); pose.armR = 0.04 * Math.sin(time * 1.6 + 0.5); pose.armLS = 0; pose.armRS = 0;
  pose.legL = 0; pose.legR = 0; pose.legLS = 0; pose.legRS = 0; pose.hipX = 0;
  pose.earL = 0; pose.earR = 0; pose.blink = 0; pose.shut = 0;
  if (time > idle.blinkAt) { idle.blinkT = 0; idle.blinkAt = time + 2.2 + Math.random() * 3.5; }
  if (idle.blinkT >= 0) {
    idle.blinkT += dt;
    pose.blink = Math.sin(clamp(idle.blinkT / 0.18, 0, 1) * Math.PI);
    if (idle.blinkT > 0.18) idle.blinkT = -1;
  }
  if (time > idle.earAt) { idle.earT = 0; idle.earSide = Math.random() < 0.5 ? 0 : 1; idle.earAt = time + 4 + Math.random() * 4; }
  if (idle.earT >= 0) {
    idle.earT += dt;
    const v = 0.5 * Math.sin(clamp(idle.earT / 0.35, 0, 1) * Math.PI * 2);
    if (idle.earSide) pose.earR += v; else pose.earL += v;
    if (idle.earT > 0.35) idle.earT = -1;
  }
}

// ---------- 一次性動作 ----------
const ACTIONS = {
  // 揮手：靠鏡頭那隻手舉到頭旁邊左右搖，上半部歪向那一邊
  wave: { label: '揮手', dur: 2.8, peak: 1.1, update(t) {
    const up = key(t, [[0, 0], [0.5, 1, EASE.back], [2.3, 1], [2.8, 0]]);
    const shake = key(t, [[0.5, 0], [0.7, 1], [2.1, 1], [2.3, 0]]);
    // 手要舉在身體前面一點，往正側舉會被頭擋住、跟黑色身體糊在一起
    pose.armLS += 1.45 * up + 0.3 * Math.sin((t - 0.5) * Math.PI * 2 * 2.2) * shake;
    pose.armL += 0.95 * up;
    pose.headRoll += 0.18 * up; pose.headYaw += 0.12 * up;
    pose.roll -= 0.05 * up;
  } },
  // 歪頭：先歪一邊、停一下、再歪另一邊，耳朵跟著抖
  tilt: { label: '歪頭', dur: 2.6, peak: 0.7, update(t) {
    pose.headRoll += key(t, [[0, 0], [0.45, 0.42, EASE.back], [1.2, 0.42], [1.6, -0.32, EASE.back], [2.2, -0.32], [2.6, 0]]);
    pose.headYaw += key(t, [[0, 0], [0.45, 0.18], [1.2, 0.18], [1.6, -0.1], [2.2, -0.1], [2.6, 0]]);
    pose.headPitch += 0.08 * key(t, [[0, 0], [0.45, 1], [2.2, 1], [2.6, 0]]);
    pose.earL += 0.7 * key(t, [[0.4, 0], [0.5, 1], [0.64, 0]]);
    pose.earR += 0.7 * key(t, [[1.5, 0], [1.6, 1], [1.74, 0]]);
    pose.blink = Math.max(pose.blink, key(t, [[0.9, 0], [0.98, 1], [1.06, 0]]));
  } },
  // 開心跳：雙手舉高、眼睛瞇起來，原地彈兩下，腳在空中往前踢
  hop: { label: '開心跳', dur: 2.1, peak: 0.62, update(t) {
    const h = hop(t, 0.35, 0.5, 0.34) + hop(t, 1.05, 0.5, 0.34);
    pose.y += h * SCALE;
    const s = key(t, [[0, 0], [0.25, -0.1], [0.42, 0.08], [0.8, 0], [0.86, -0.12], [1.12, 0.08], [1.5, 0], [1.58, -0.12], [1.8, 0.03], [2.1, 0]]);
    pose.sy += s; pose.sx -= s * 0.5;
    const up = key(t, [[0, 0], [0.3, 1, EASE.back], [1.7, 1], [2.1, 0]]);
    pose.armLS += 1.5 * up; pose.armRS += 1.5 * up;
    pose.legL += 0.5 * Math.min(1, h * 6); pose.legR += 0.5 * Math.min(1, h * 6);
    pose.headPitch += 0.15 * up;
    pose.shut = Math.max(pose.shut, 0.85 * up);
  } },
  // 搖搖擺擺走：短腿輪流踏，整顆身體左右搖
  walk: { label: '搖搖擺擺走', dur: 3.8, peak: 1.35, update(t) {
    const w = key(t, [[0, 0], [0.6, 1], [3.2, 1], [3.8, 0]]);
    const f = Math.PI * 2 * 1.3;
    const s = Math.sin(t * f);
    pose.legL -= 0.38 * s * w; pose.legR += 0.38 * s * w;
    pose.y += 0.04 * Math.abs(Math.cos(t * f)) * SCALE * w;
    pose.roll += 0.13 * s * w;
    pose.yaw += 0.05 * s * w;
    pose.armL += 0.4 * s * w; pose.armR -= 0.4 * s * w;
    pose.headRoll -= 0.08 * s * w;
  } },
};
let current = null;
function play(name) {
  if (!ACTIONS[name]) return;
  relax();
  current = { def: ACTIONS[name], t: 0 };
}

// ---------- 拍照姿勢 ----------
const STILL_IN = 0.9;
const STILL_OUT = 0.6;
/** 坐下：身體往下坐到地上，兩隻腿往前伸、張開，腳底朝前 */
function sitDown(w) {
  pose.y -= STAND_Y * SCALE * w;
  pose.legL += SIT.z * w; pose.legR += SIT.z * w;
  pose.legLS += SIT.s * w; pose.legRS += SIT.s * w;
  pose.hipX += (SIT_HIP_X - HIP_X) * w;
}
const STILLS = {
  sit: { label: '坐下', apply: (w, t) => {
    sitDown(w);
    pose.headRoll += 0.08 * w;
  } },
  // 抱抱：雙手往前伸，身體往前傾一點，頭歪一點
  hug: { label: '抱抱', apply: (w, t) => {
    pose.armL += 1.05 * w; pose.armR += 1.05 * w;
    pose.armLS += (-0.35 + 0.05 * sway(t, 2.4)) * w; pose.armRS += (-0.35 + 0.05 * sway(t, 2.4, 1)) * w;
    pose.pitch -= 0.08 * w;
    pose.headRoll += 0.16 * w; pose.headPitch += 0.06 * w;
  } },
  // 睡著：坐下來，眼睛閉上，上半部往前垂、歪向一邊
  sleep: { label: '睡著', apply: (w, t) => {
    sitDown(w);
    pose.shut = Math.max(pose.shut, w);
    pose.headPitch += (-0.32 + 0.03 * sway(t, 4)) * w; pose.headRoll += 0.22 * w;
    pose.roll += 0.05 * w; pose.sy += 0.015 * sway(t, 4) * w;
    pose.armLS -= 0.1 * w; pose.armRS -= 0.1 * w;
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
    pose.roll += 0.02 * sway(s.t, 1.6) * w;
  }
}

// ---------- 套到模型 ----------
const EAR_SWING = 0.5;
function applyPose() {
  place.rotation.y = pose.yaw;
  root.position.set(pose.x, pose.y, 0);
  root.scale.set(SCALE * pose.sx, SCALE * pose.sy, SCALE * pose.sx);
  root.rotation.set(pose.roll, 0, pose.pitch);
  bend(pose.headRoll, pose.headYaw, pose.headPitch);
  headG.rotation.set(pose.headRoll, pose.headYaw, pose.headPitch);
  for (const k in arms) arms[k].rotation.set(-SIDE[k] * (ARM_S + pose['arm' + k + 'S']), 0, ARM_Z + pose['arm' + k]);
  for (const k in legs) legs[k].position.x = HIP_X + pose.hipX;
  for (const k in legs) legs[k].rotation.set(0, -SIDE[k] * (LEG_S + pose['leg' + k + 'S']), LEG_Z + pose['leg' + k]);
  ears[0].rotation.z = -pose.earL * EAR_SWING;
  ears[1].rotation.z = -pose.earR * EAR_SWING;
  const shut = clamp(Math.max(pose.blink, pose.shut), 0, 1);
  eyes.forEach((e) => { e.scale.y = EYE_HEIGHT * (1 - 0.88 * shut); });
  const lift = clamp((pose.y - STAND_Y * SCALE) / 1.6, 0, 1);   // 站著那一點高度不算離地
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
  camera.position.set(0, 1.6 + 1.3 * k, 11 * k);
  camera.lookAt(0, 1.6, 0);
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
