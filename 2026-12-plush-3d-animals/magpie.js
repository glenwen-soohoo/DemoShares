// 台灣藍鵲：粗線條布偶風範例之三，兩隻腳的鳥。照 3d-character skill 的骨架卡從頭設計，不沿用羊與熊的比例、腿與動作。
// 另外兩個粗線條布偶風範例：character.js（綿羊，四腳站、頭身分開）、character-plush-bear.js（黑熊，頭身一體、會站會坐）。挑骨架最接近的那個起手。
//
// 骨架卡
//   輪廓：頭和身體是同一顆蛋形（跟黑熊同一個做法），身體往前傾一點，後面拖一條比身體還長的尾巴
//   站法：兩隻細細的紅腳，三趾朝前、一趾朝後；露出來的腿很短，大部分藏在肚子的毛裡
//   身體繞哪轉：前傾、啄地都繞身體底部；縮成一團時身體往下坐，把腿埋起來
//   頭：鳥的頭轉得快、停得住，一下子轉過去、停一下、再一下子轉回來，不是慢慢晃
//   翅膀：平常收在身體兩側，翅尖在背後交叉；拍翅膀時先往外轉到側面，再上下拍
//   尾巴：藍色，靠近末端一道黑、尖端白；落地或停下時往上一翹，這是藍鵲最好認的動作
//   招牌動作：拍翅膀、跳跳、歪頭、啄一啄；拍照姿勢：展翅、縮成一團睡
//   最好認的特徵：黑頭藍身、紅嘴紅腳、黃色眼圈、黑白相間的長尾巴
//
// 座標約定：角色面向 +X（朝右），鏡頭在 +Z，地面是 y = 0。
// 階層：place → root（跳、壓扁、左右晃；腳掛這裡）→ bodyG（以身體底部為支點前傾）→ 布料（身體）、headG（眼睛、嘴）、翅膀、尾巴
import * as THREE from './vendor/three.module.min.js';

// ---------- 角色卡 ----------
const COLOR = {
  blue: 0x3466c2,      // 身體、尾巴的藍
  wing: 0x2b55a8,      // 翅膀深一點，收起來時才分得出翅膀和身體
  black: 0x22222c,     // 頭、脖子、尾巴上的黑帶
  white: 0xf4f2ea,     // 翅尖、尾尖
  red: 0xd8392f,       // 嘴、腳
  iris: 0xf2c230,      // 黃色眼圈
  eye: 0x120c0a,
  outline: 0x111528,
};
const SCALE = 1.3;
const BASE_YAW = -0.62;   // 多側一點，長尾巴才看得出來
let viewYaw = 0;
const OUTLINE = 0.026;

// ---------- 場景 ----------
const stageEl = document.querySelector('#stage');
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
stageEl.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(28, 16 / 9, 0.1, 100);
camera.position.set(-0.3, 2.65, 11.5);
camera.lookAt(-0.3, 1.35, 0);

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
  painted: new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap, vertexColors: true }),   // 一塊布上有好幾個顏色（頭黑身藍、尾巴的黑帶白尖）
  red: toon(COLOR.red),
  iris: toon(COLOR.iris),
  eye: new THREE.MeshBasicMaterial({ color: COLOR.eye }),
  lid: new THREE.MeshBasicMaterial({ color: COLOR.iris }),
  glint: new THREE.MeshBasicMaterial({ color: 0xffffff }),
  outline: new THREE.MeshBasicMaterial({ color: COLOR.outline, side: THREE.BackSide }),
};
const C = (hex) => new THREE.Color(hex);
/** 依每個頂點的位置決定顏色，塗進幾何的 color 屬性 */
function paint(geo, pick) {
  const pos = geo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const c = pick(v.fromBufferAttribute(pos, i));
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}
/** 沿 -X 方向長的橢球，尖端在 -X；bands 由尖端往回：[[x 小於多少, 顏色], ...]，其餘用 base */
function bandedEllipsoid(base, bands, rows = 48) {
  const g = new THREE.SphereGeometry(1, 20, rows).rotateZ(Math.PI / 2);   // 原本的 +Y 極轉到 -X
  const baseC = C(base);
  const bandC = bands.map(([x, hex]) => [x, C(hex)]);
  return paint(g, (p) => { for (const [x, c] of bandC) if (p.x < x) return c; return baseC; });
}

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
const root = new THREE.Group();   // 原點在身體底部，前傾、跳都繞這裡
place.add(root);

// 身體：頭和身體是同一條輪廓轉一圈的一整顆，脖子只收一點點
const PROFILE = [[0, 0], [0.34, 0.03], [0.53, 0.13], [0.63, 0.3], [0.66, 0.5], [0.63, 0.72], [0.55, 0.9], [0.48, 1.03],
  [0.465, 1.15], [0.48, 1.29], [0.465, 1.43], [0.41, 1.57], [0.3, 1.68], [0.15, 1.75], [0, 1.77]];   // [半徑, 高度]，由下往上
const DEPTH = 1.0;
const profile = new THREE.SplineCurve(PROFILE.map(([r, y]) => new THREE.Vector2(r, y))).getSpacedPoints(110);
profile[0].x = 0;
profile[profile.length - 1].x = 0;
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

// 上半部用彎的：每個頂點依高度決定跟著頭轉多少，鳥頭轉得快也不會在脖子裂開
const PIVOT = new THREE.Vector3(0, 1.0, 0);
const BEND_FROM = 0.84;
const BEND_TO = 1.2;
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

// 頭、脖子、上胸是黑的，往下是藍的；交界前面低、後面高，像戴了一頂黑色連帽
const HOOD_BACK = 1.02;
const HOOD_FRONT = 0.86;
const blueC = C(COLOR.blue);
const blackC = C(COLOR.black);
addCloth(paint(new THREE.LatheGeometry(profile, 56).scale(DEPTH, 1, 1), (p) => {
  const front = p.x / (Math.hypot(p.x, p.z) || 1);   // 1 是正前方，-1 是正後方
  const line = HOOD_BACK + (HOOD_FRONT - HOOD_BACK) * (front + 1) / 2;
  return p.y > line ? blackC : blueC;
}), MAT.painted);
addCloth(new THREE.LatheGeometry(offsetProfile(profile, OUTLINE), 56).scale(DEPTH, 1, 1), MAT.outline, false);

// 嘴：紅色、粗短、尖端微微往下勾，烘進身體座標跟頭一起彎
const BEAK_Y = 1.36;
function beakGeo(e) {
  const g = new THREE.ConeGeometry(0.115 + e, 0.34 + e * 2, 20, 1);
  g.translate(0, 0.17, 0);                    // 底部在原點、尖端朝 +Y
  g.scale(1, 1, 0.82);
  g.rotateZ(-Math.PI / 2 - 0.05);             // 尖端轉到正前方，只往下勾一點點，勾太多整隻看起來在低頭
  g.translate(R(BEAK_Y) * DEPTH - 0.05, BEAK_Y, 0);
  return g;
}
addCloth(beakGeo(0), MAT.red);
addCloth(beakGeo(OUTLINE * 0.8), MAT.outline, false);

// 眼睛、翅膀掛在群組上
const headG = new THREE.Group();
headG.position.copy(PIVOT);
root.add(headG);
const toHead = (v) => v.sub(PIVOT);
// 眼睛：黃色眼圈、黑眼珠、一點反光，長在頭的兩側偏前（鳥的眼睛在側面，玩偶往前挪一點才看得到兩隻）
const EYE_Y = 1.49;
const eyes = [1, -1].map((side) => {
  const th = side * 0.56;
  const g = new THREE.Group();
  g.position.copy(toHead(onBody(th, EYE_Y, 1.0)));
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), bodyNormal(th, EYE_Y));
  const iris = new THREE.Mesh(UNIT_SPHERE, MAT.iris);
  iris.scale.set(0.1, 0.1, 0.022);
  g.add(iris);
  const pupil = new THREE.Mesh(UNIT_SPHERE, MAT.eye);
  pupil.position.set(0.008, 0, 0.014);
  pupil.scale.set(0.064, 0.07, 0.024);
  g.add(pupil);
  const glint = new THREE.Mesh(UNIT_SPHERE, MAT.glint);
  glint.position.set(0.026, 0.03, 0.034);
  glint.scale.set(0.02, 0.018, 0.012);
  g.add(glint);
  // 閉眼用一條往下彎的線。只把眼睛壓扁的話，黃眼圈和黑眼珠會擠成一條疊在一起的扁條，很怪。
  // 線用眼圈的黃：頭是黑的，黑線畫上去看不到
  const lid = new THREE.Mesh(taperedTube([new THREE.Vector3(-0.085, 0.014, 0.024), new THREE.Vector3(0, -0.03, 0.03), new THREE.Vector3(0.085, 0.014, 0.024)], 0.015, 0.015, 8), MAT.lid);
  lid.visible = false;
  g.add(lid);
  headG.add(g);
  return { g, open: [iris, pupil, glint], lid };
});

// ---------- 翅膀：收起來平貼在背的兩側，前寬後尖，兩邊翅尖在尾巴根上方靠攏 ----------
// 翅膀不能做成一片直立的板子：身體越往後越窄，板子的後半段會離開身體、往兩側豎起來。
// 所以翅膀的每一點都照身體表面的形狀貼上去：沿著一條從肩膀斜斜繞到背後的路線，
// 往兩邊展開成寬度，再往外長出一點厚度。原點在肩膀，張開時先繞 Y 往外轉到側面，再繞 X 往上抬
const WING = { y0: 0.88, y1: 0.56, th0: 1.35, th1: 2.92, h: 0.22, t: 0.075 };   // th 是繞身體的角度：0 正前方、π 正後方
const wingWhite = C(COLOR.white);
const wingBlue = C(COLOR.wing);
function wingPoint(side, u, v, out) {
  const th = side * (WING.th0 + (WING.th1 - WING.th0) * u);
  const y = WING.y0 + (WING.y1 - WING.y0) * u;
  const rm = R(y);
  const dTh = (WING.th1 - WING.th0) * rm;      // 路線往後走的弧長
  const dY = WING.y1 - WING.y0;
  const len = Math.hypot(dTh, dY);
  const h = WING.h * (0.3 + 0.7 * Math.sqrt(1 - u));   // 前寬後尖
  const yy = y + v * h * (dTh / len);
  const tt = th - side * v * h * (dY / len) / rm;
  return onBody(tt, yy, 1 + out / R(yy));
}
function wingGeo(side, e) {
  const g = new THREE.SphereGeometry(1, 24, 40).rotateZ(Math.PI / 2);   // x：1 前端、-1 翅尖；y：寬；z：厚
  const pos = g.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const P0 = wingPoint(side, 0, 0, 0);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const u = (1 - x) / 2 * (1 + e) - e * 0.5;   // 描邊頭尾各多一點
    const out = -0.03 + (WING.t + 0.03) * 0.5 * (1 + z) + e * z;   // 內面埋進身體，外面長出厚度
    const p = wingPoint(side, Math.min(1, Math.max(-0.08, u)), y * (1 + e / WING.h), out).sub(P0);
    pos.setXYZ(i, p.x, p.y, p.z);
    const c = u > 0.88 ? wingWhite : wingBlue;
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  if (side < 0) g.index.array.reverse();   // 右邊是鏡像，面要翻回來，光影和描邊才不會反
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
const wings = {};
[['L', 1], ['R', -1]].forEach(([k, side]) => {
  const pivot = new THREE.Group();
  pivot.position.copy(wingPoint(side, 0, 0, 0));
  pivot.add(new THREE.Mesh(wingGeo(side, 0), MAT.painted));
  pivot.add(new THREE.Mesh(wingGeo(side, OUTLINE * 0.9), MAT.outline));
  root.add(pivot);
  wings[k] = pivot;
});

// ---------- 尾巴：比身體還長，藍色、末端一道黑、尖端白 ----------
const TAIL_DROOP = 0.38;
const tail = new THREE.Group();
tail.position.copy(onBody(Math.PI, 0.46, 0.86));
root.add(tail);
const TAIL_BANDS = [[-0.8, COLOR.white], [-0.58, COLOR.black]];   // 尖端那段比較窄，色帶要給寬一點才看得到
function feather(x, y, z, rx, ry, rz, yaw) {
  const m = new THREE.Mesh(bandedEllipsoid(COLOR.blue, TAIL_BANDS, 60), MAT.painted);
  m.position.set(x, y, z);
  m.scale.set(rx, ry, rz);
  m.rotation.y = yaw;
  addOutline(m, rx, ry, rz, MAT.outline, 0.02);
  tail.add(m);
  return m;
}
// 中間兩根最長，兩側各一根短一點、往外張，像一把收起來的扇子
// 玩偶的尾巴是一片有厚度的布，不是一根細棍：做寬、做厚一點
const tailSide = [1, -1].map((s) => feather(-0.62, -0.04, s * 0.1, 0.68, 0.075, 0.17, -s * 0.14));
feather(-0.86, 0.01, 0, 0.95, 0.085, 0.2, 0);

// ---------- 腳：兩隻細細的紅腳，三趾朝前、一趾朝後 ----------
const STAND_Y = 0.24;     // 腳露出來的長度，也就是身體離地多高
const HIP = { x: 0.06, y: 0.14, z: 0.16 };
const LEG_LEN = HIP.y + STAND_Y;
const legs = {};
[['L', 1], ['R', -1]].forEach(([k, side]) => {
  const g = new THREE.Group();
  g.position.set(HIP.x, HIP.y, side * HIP.z);
  const shin = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -LEG_LEN * 0.5, 0), new THREE.Vector3(0, -LEG_LEN, 0)];
  g.add(new THREE.Mesh(taperedTube(shin, 0.045, 0.034, 10), MAT.red));
  g.add(new THREE.Mesh(taperedTube(shin, 0.045 + 0.02, 0.034 + 0.02, 10), MAT.outline));
  const toe = (yaw, len) => {
    const t = new THREE.Group();
    t.position.set(0, -LEG_LEN + 0.025, 0);
    t.rotation.y = yaw;
    const pts = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(len * 0.6, -0.008, 0), new THREE.Vector3(len, -0.012, 0)];
    t.add(new THREE.Mesh(taperedTube(pts, 0.03, 0.018, 8), MAT.red));
    t.add(new THREE.Mesh(taperedTube(pts, 0.03 + 0.016, 0.018 + 0.016, 8), MAT.outline));
    g.add(t);
  };
  toe(-0.5, 0.16); toe(0, 0.19); toe(0.5, 0.16); toe(Math.PI, 0.1);
  root.add(g);
  legs[k] = g;
});
const SIDE = { L: 1, R: -1 };
const BASE_LEAN = -0.16;   // 鳥站著身體往前傾一點，尾巴才翹得起來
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

// 地上的影子
const sc = document.createElement('canvas');
sc.width = sc.height = 128;
const sctx = sc.getContext('2d');
const sg = sctx.createRadialGradient(64, 64, 4, 64, 64, 62);
sg.addColorStop(0, 'rgba(20,40,28,0.45)');
sg.addColorStop(1, 'rgba(20,40,28,0)');
sctx.fillStyle = sg;
sctx.fillRect(0, 0, 128, 128);
const shadow = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
shadow.rotation.x = -Math.PI / 2;
shadow.position.set(-0.5, 0.01, 0);
place.add(shadow);

// ---------- 姿勢：每格歸零，大家往上疊 ----------
const pose = {};
const idle = { blinkAt: 1.5, blinkT: -1, lookAt: 2.5, look: 0, lookTo: 0 };
function resetPose(time, dt) {
  // 待機：輕輕呼吸，尾巴慢慢上下，頭每隔幾秒「喀」一下轉向別處再停住
  pose.x = 0; pose.y = STAND_Y * SCALE; pose.sx = 1; pose.sy = 1 + 0.012 * Math.sin(time * 1.8);
  pose.yaw = BASE_YAW + viewYaw; pose.roll = 0; pose.pitch = 0;
  pose.headPitch = 0.02 * Math.sin(time * 1.1); pose.headYaw = 0; pose.headRoll = 0;
  pose.wingL = 0; pose.wingR = 0; pose.wingLS = 0; pose.wingRS = 0;
  pose.tail = 0.04 * Math.sin(time * 1.3); pose.tailYaw = 0;
  pose.legL = 0; pose.legR = 0; pose.tuck = 0;
  pose.blink = 0; pose.shut = 0;
  if (time > idle.blinkAt) { idle.blinkT = 0; idle.blinkAt = time + 2.2 + Math.random() * 3.5; }
  if (idle.blinkT >= 0) {
    idle.blinkT += dt;
    pose.blink = Math.sin(clamp(idle.blinkT / 0.16, 0, 1) * Math.PI);
    if (idle.blinkT > 0.16) idle.blinkT = -1;
  }
  // 鳥的頭不是慢慢晃：一下子轉過去、停住，過一陣子再轉
  if (time > idle.lookAt) { idle.lookTo = [-0.35, 0, 0.3][Math.floor(Math.random() * 3)]; idle.lookAt = time + 1.6 + Math.random() * 2.4; }
  idle.look += (idle.lookTo - idle.look) * Math.min(1, dt * 18);
  pose.headYaw += idle.look; pose.headRoll += idle.look * 0.25;
}

// 頭快速轉到 v、停住：frames 裡每一段都用很短的時間轉過去
const SNAP = 0.1;

// ---------- 一次性動作 ----------
const ACTIONS = {
  // 拍翅膀：翅膀張到側面上下拍四下，身體跟著往上竄一點，尾巴張開
  flap: { label: '拍翅膀', dur: 2.4, peak: 0.95, update(t) {
    const open = key(t, [[0, 0], [0.3, 1, EASE.out], [1.9, 1], [2.4, 0]]);
    const beat = 0.5 + 0.5 * Math.sin((t - 0.3) * Math.PI * 2 * 2.4);
    pose.wingLS += 1.2 * open; pose.wingRS += 1.2 * open;
    pose.wingL += (0.25 + 1.05 * beat) * open; pose.wingR += (0.25 + 1.05 * beat) * open;
    pose.y += 0.06 * beat * open * SCALE;
    pose.tail += 0.25 * open;
    pose.headPitch += 0.12 * open;
    pose.legL += 0.15 * open; pose.legR -= 0.05 * open;
  } },
  // 跳跳：雙腳一起蹦兩下，落地時尾巴往上一翹，這是藍鵲最好認的動作
  hop: { label: '跳跳', dur: 2.2, peak: 0.5, update(t) {
    const h = hop(t, 0.3, 0.42, 0.45) + hop(t, 1.0, 0.42, 0.45);
    pose.y += h * SCALE;
    const s = key(t, [[0, 0], [0.22, -0.1], [0.36, 0.08], [0.72, 0], [0.76, -0.12], [1.06, 0.08], [1.42, 0], [1.46, -0.12], [1.7, 0.02], [2.2, 0]]);
    pose.sy += s; pose.sx -= s * 0.5;
    pose.tuck = Math.max(pose.tuck, Math.min(0.55, h * 3));
    const flick = key(t, [[0.7, 0], [0.8, 1, EASE.out], [1.0, 0.2], [1.42, 0], [1.52, 1, EASE.out], [1.9, 0]]);
    pose.tail += 0.6 * flick;
    pose.pitch += 0.12 * flick;
    pose.wingL += 0.4 * Math.min(1, h * 5); pose.wingR += 0.4 * Math.min(1, h * 5);
  } },
  // 歪頭：頭「喀」一下轉向一邊、歪著盯一下，再「喀」轉到另一邊
  tilt: { label: '歪頭', dur: 2.4, peak: 0.6, update(t) {
    pose.headYaw += key(t, [[0, 0], [0.25, 0], [0.25 + SNAP, 0.55, EASE.out], [1.1, 0.55], [1.1 + SNAP, -0.45, EASE.out], [1.9, -0.45], [2.0 + SNAP, 0, EASE.out]]);
    pose.headRoll += key(t, [[0, 0], [0.25, 0], [0.25 + SNAP, 0.4, EASE.out], [1.1, 0.4], [1.1 + SNAP, -0.35, EASE.out], [1.9, -0.35], [2.0 + SNAP, 0, EASE.out]]);
    pose.tailYaw += key(t, [[0.2, 0], [0.4, -0.15], [1.1, -0.15], [1.3, 0.12], [1.9, 0.12], [2.3, 0]]);
    pose.blink = Math.max(pose.blink, key(t, [[0.7, 0], [0.76, 1], [0.82, 0]]));
  } },
  // 啄一啄：身體往前壓，頭往下啄三下，尾巴往上翹撐住平衡
  peck: { label: '啄一啄', dur: 2.6, peak: 0.9, update(t) {
    const down = key(t, [[0, 0], [0.4, 1], [2.1, 1], [2.6, 0]]);
    const p = (t0) => key(t, [[t0, 0], [t0 + 0.1, 1, EASE.in], [t0 + 0.3, 0]]);
    const pk = p(0.5) + p(0.95) + p(1.4);
    pose.pitch -= 0.42 * down;
    pose.headPitch -= (0.25 * down + 0.4 * pk);
    pose.tail += 0.55 * down;
    pose.y -= 0.03 * pk * SCALE;
    pose.legL -= 0.1 * down; pose.legR -= 0.1 * down;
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
const STILLS = {
  // 展翅：兩邊翅膀張開抬高，尾巴翹起來，頭抬一點
  spread: { label: '展翅', apply: (w, t) => {
    pose.wingLS += 1.25 * w; pose.wingRS += 1.25 * w;
    pose.wingL += (0.75 + 0.06 * sway(t, 1.8)) * w; pose.wingR += (0.75 + 0.06 * sway(t, 1.8, 1)) * w;
    pose.tail += 0.3 * w;
    pose.headPitch += 0.12 * w;
    pose.pitch += 0.06 * w;
  } },
  // 縮成一團睡：腳收進肚子、身體坐低、羽毛蓬起來，頭往前縮，眼睛閉上
  sleep: { label: '縮成一團睡', apply: (w, t) => {
    pose.y -= STAND_Y * SCALE * w;
    pose.tuck = Math.max(pose.tuck, w);
    pose.sx += 0.06 * w; pose.sy += (-0.05 + 0.015 * sway(t, 3.6)) * w;
    pose.shut = Math.max(pose.shut, w);
    pose.headPitch -= 0.3 * w; pose.headRoll += 0.12 * w; pose.headYaw += 0.15 * w;
    pose.pitch += 0.08 * w;
    pose.tail += 0.08 * w;   // 身體坐低了，尾巴要抬一點才不會插進地面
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
function applyPose() {
  place.rotation.y = pose.yaw;
  root.position.set(pose.x, pose.y, 0);
  root.scale.set(SCALE * pose.sx, SCALE * pose.sy, SCALE * pose.sx);
  const lean = BASE_LEAN + pose.pitch;
  root.rotation.set(pose.roll, 0, lean);
  // 身體前傾時頭要抬回來：鳥站著是頭保持水平、身體斜，不是整隻往前倒
  const headPitch = pose.headPitch - BASE_LEAN;
  bend(pose.headRoll, pose.headYaw, headPitch);
  headG.rotation.set(pose.headRoll, pose.headYaw, headPitch);
  for (const k in wings) wings[k].rotation.set(-SIDE[k] * pose['wing' + k], SIDE[k] * pose['wing' + k + 'S'], 0);
  tail.rotation.set(0, pose.tailYaw, TAIL_DROOP - lean * 0.6 - pose.tail);
  tailSide.forEach((m, i) => { m.rotation.y = -[1, -1][i] * (0.14 + 0.3 * clamp(pose.tail, 0, 1)); });   // 尾巴翹起時兩側羽毛張開
  for (const k in legs) {
    legs[k].rotation.z = -lean + pose['leg' + k];   // 身體前傾時腳還是直的踩在地上
    legs[k].scale.y = 1 - 0.9 * pose.tuck;
  }
  const shut = clamp(Math.max(pose.blink, pose.shut), 0, 1);
  // 前半段把眼睛壓扁，過了一半換成閉眼的線
  eyes.forEach((e) => {
    const closed = shut > 0.5;
    e.open.forEach((m) => { m.visible = !closed; });
    e.lid.visible = closed;
    e.g.scale.y = closed ? 1 : 1 - 1.6 * shut;
  });
  const lift = clamp((pose.y - STAND_Y * SCALE) / 1.6, 0, 1);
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
  camera.position.set(-0.3, 1.35 + 1.3 * k, 11.5 * k);
  camera.lookAt(-0.3, 1.35, 0);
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
