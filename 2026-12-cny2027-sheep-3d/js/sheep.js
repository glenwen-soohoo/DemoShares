// cny2027 立體綿羊：模型與動作全部用程式產生，沒有外部模型檔。
// 座標約定：羊面向 +X（跟主視覺一樣朝右），鏡頭在 +Z，地面是 y = 0。
// 剃毛：身體側面（+Z 那一面）正中央一圈的毛可以用電剪剃掉，露出皮上的字（福、吉、喜…每次隨機一個，見 sheep-glyphs.js）。
// 走路：舞台標 data-mode="walk" 時（活動頁用）舞台不接滑鼠、畫布蓋滿整個視窗；
//       羊站在畫面上哪裡、多大隻、面朝哪、腳步多大，由 sheep-walk.js 每格給。
//       剃毛的滑鼠事件也由那一頁的剃毛區塊轉進來（shearInput）。
// 定格與拍照（活動頁的拍照牆用）：hold(動作) 播到最有戲的那一刻停住，release() 放下來；
//       snapshot() 把畫面上某一塊重畫到另一張 canvas，拿去合成照片。
import * as THREE from '../vendor/three.module.min.js';
import { GLYPHS, GLYPH_COLS, GLYPH_CELL, GLYPH_EM, GLYPH_SHEET } from './sheep-glyphs.js';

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
const stageEl = document.querySelector('#sheep-stage, #stage');
const WALK_MODE = stageEl.dataset.mode === 'walk';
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

// ---------- 可以剃的毛：材質多一道「剃過的地方不畫」 ----------
// 做法：一張遮罩貼圖記錄身體側面哪裡剃過了（白＝剃掉）。身體的毛在畫每個點時，
// 先換算回軀幹座標、去遮罩查那個位置，剃過就不畫，等於沿著側面往身體裡挖一個洞。
// 洞是順著鏡頭的視線斜斜挖進去的（uShearTilt），所以從正側面看，洞口的形狀就是遮罩的形狀，不會被洞壁擋住一截。
// 洞底是另一層比毛小一圈的皮（bodySkin），字畫在皮上。
// 遮罩跟著軀幹走，所以剃完之後羊照樣可以跳、轉圈、抖毛，洞不會跑掉。
const shearUniforms = {
  uShearInv: { value: new THREE.Matrix4() },      // 世界座標 → 軀幹座標（每格更新）
  uShearMask: { value: null },                    // 遮罩貼圖
  uShearRect: { value: new THREE.Vector3() },     // 可剃區域圓心 x、y，與遮罩涵蓋的寬度（軀幹座標）
  uShearZ: { value: 0 },                          // 只挖朝鏡頭這一側：軀幹座標 z 大於這個值的毛
  uShearTilt: { value: new THREE.Vector3() },     // 洞往鏡頭方向每前進 1，x、y 各偏多少；第三個值是皮所在的深度
  uFuMap: { value: null },                        // 皮上的字
  uFuColor: { value: new THREE.Color(COLOR.envelope) },
  uRimColor: { value: new THREE.Color(COLOR.gold) },
  uRimWidth: { value: 0 },                        // 切口描邊的寬度（遮罩座標）
  uShadeOffset: { value: new THREE.Vector2() },   // 毛在皮上的影子往哪邊落（遮罩座標）
};
const SHEAR_GLSL = {
  vertDecl: 'uniform mat4 uShearInv;\nvarying vec3 vShearPos;',
  vertBody: 'vShearPos = (uShearInv * modelMatrix * vec4(transformed, 1.0)).xyz;',
  fragDecl: [
    'uniform sampler2D uShearMask;', 'uniform sampler2D uFuMap;', 'uniform vec3 uShearRect;', 'uniform float uShearZ;', 'uniform vec3 uShearTilt;',
    'uniform vec3 uFuColor;', 'uniform vec3 uRimColor;', 'uniform float uRimWidth;', 'uniform vec2 uShadeOffset;',
    'varying vec3 vShearPos;',
  ].join('\n'),
  // 毛：剃過的地方透明度歸零，交給 alphaTest 丟掉
  wool: [
    'vec2 shearUv = (vShearPos.xy - (vShearPos.z - uShearTilt.z) * uShearTilt.xy - uShearRect.xy) / uShearRect.z + 0.5;',
    'diffuseColor.a *= 1.0 - texture2D(uShearMask, shearUv).r * step(uShearZ, vShearPos.z);',
  ].join('\n'),
  // 皮：畫上字，再疊一層旁邊的毛投下來的影子
  skin: [
    'vec2 shearUv = (vShearPos.xy - (vShearPos.z - uShearTilt.z) * uShearTilt.xy - uShearRect.xy) / uShearRect.z + 0.5;',
    'float shearSide = step(0.0, vShearPos.z);',
    'diffuseColor.rgb = mix(diffuseColor.rgb, uFuColor, texture2D(uFuMap, shearUv).r * shearSide);',
    'diffuseColor.rgb *= mix(0.843, 1.0, smoothstep(0.3, 0.7, texture2D(uShearMask, shearUv + uShadeOffset).r));',
  ].join('\n'),
  // 皮：切口邊緣描一圈金邊（附近有還沒剃的毛，就算在邊緣上）
  skinRim: [
    'float shearNear = 1.0;',
    'for (int i = 0; i < 8; i++) {',
    '  float a = float(i) * 0.7853982;',
    '  shearNear = min(shearNear, texture2D(uShearMask, shearUv + vec2(cos(a), sin(a)) * uRimWidth).r);',
    '}',
    'gl_FragColor.rgb = mix(gl_FragColor.rgb, uRimColor, (1.0 - smoothstep(0.35, 0.65, shearNear)) * shearSide);',
  ].join('\n'),
};
/** 在內建材質的著色器裡插入剃毛用的程式。inserts = [[插在哪一行後面, 要插的內容], ...] */
function patchShear(material, cacheKey, inserts) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shearUniforms);
    const after = (src, anchor, code) => {
      if (!src.includes(anchor)) console.warn('[sheep] 著色器裡找不到', anchor);
      return src.replace(anchor, `${anchor}\n${code}`);
    };
    shader.vertexShader = after(after(shader.vertexShader, '#include <common>', SHEAR_GLSL.vertDecl), '#include <begin_vertex>', SHEAR_GLSL.vertBody);
    shader.fragmentShader = after(shader.fragmentShader, '#include <common>', SHEAR_GLSL.fragDecl);
    for (const [anchor, code] of inserts) shader.fragmentShader = after(shader.fragmentShader, anchor, code);
  };
  material.customProgramCacheKey = () => cacheKey;
  return material;
}
// alphaToCoverage：讓切口邊緣跟其他輪廓一樣有抗鋸齒
const CUTOUT = { alphaTest: 0.5, alphaToCoverage: true };
// 毛被挖開後看得到毛球的內側，所以兩面都畫
MAT.fleece = patchShear(new THREE.MeshToonMaterial({ color: COLOR.wool, gradientMap, side: THREE.DoubleSide, ...CUTOUT }), 'fleece', [['#include <color_fragment>', SHEAR_GLSL.wool]]);
MAT.fleeceOutline = patchShear(new THREE.MeshBasicMaterial({ color: COLOR.gold, side: THREE.BackSide, ...CUTOUT }), 'fleece-outline', [['#include <color_fragment>', SHEAR_GLSL.wool]]);
MAT.shearSkin = patchShear(toon(COLOR.skin), 'shear-skin', [['#include <color_fragment>', SHEAR_GLSL.skin], ['#include <opaque_fragment>', SHEAR_GLSL.skinRim]]);

const UNIT_SPHERE = new THREE.SphereGeometry(1, 24, 16);
const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);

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
/** shearable：身體上的毛，用可以剃的材質 */
function puff(parent, x, y, z, r, shearable = false) {
  const m = ellipsoid(parent, shearable ? MAT.fleece : MAT.wool, x, y, z, r, r, r, shearable ? MAT.fleeceOutline : MAT.outline);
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

// 身體的胖瘦改這裡：BODY_R 是毛球底下那顆身體的半徑（x 身長、y 高、z 往鏡頭方向的厚度）。
// 皮、毛球排在哪、剃毛用的深度都跟著它算。y 加太多肚子會蓋住腿、背會高過頭頂；x 加太多胸口會把頭埋進去。
const BODY = { x: -0.03, y: 1.16 };
const BODY_R = { x: 0.70, y: 0.54, z: 0.55 };
const bodyCore = ellipsoid(torso, MAT.fleece, tx(BODY.x), ty(BODY.y), 0, BODY_R.x, BODY_R.y, BODY_R.z, MAT.fleeceOutline);
// 毛底下的皮：比毛小一圈，平常完全被毛包住，剃開才看得到
const bodySkin = new THREE.Mesh(UNIT_SPHERE, MAT.shearSkin);
bodySkin.position.copy(bodyCore.position);
bodySkin.scale.set(BODY_R.x - 0.015, BODY_R.y - 0.015, BODY_R.z - 0.015);
torso.add(bodySkin);
const bodyPuffs = [];              // 身體表面那一圈毛球（抖毛時東西從這裡甩出來）
const PUFF_COUNT = 36;             // 毛球有幾顆、多大顆：顆數多輪廓比較碎，顆粒大比較蓬
const PUFF_R = { min: 0.19, range: 0.09 };
for (let i = 0; i < PUFF_COUNT; i++) {
  const k = (i + 0.5) / PUFF_COUNT;
  const phi = Math.acos(1 - 2 * k);
  const theta = Math.PI * (1 + Math.sqrt(5)) * i;
  const nx = Math.sin(phi) * Math.cos(theta);
  const ny = Math.cos(phi);
  const nz = Math.sin(phi) * Math.sin(theta);
  bodyPuffs.push(puff(torso, tx(BODY.x + nx * (BODY_R.x - 0.03)), ty(BODY.y + ny * (BODY_R.y - 0.02)), nz * (BODY_R.z - 0.02), PUFF_R.min + rand() * PUFF_R.range, true));
}
// 胸口到脖子
puff(torso, tx(0.60), ty(1.40), 0, 0.30, true);
puff(torso, tx(0.72), ty(1.47), 0, 0.22, true);      // 脖子只留一顆小的：再大，頭轉向鏡頭時眼睛會埋進去

// 尾巴
const tail = new THREE.Group();
tail.position.set(tx(BODY.x - BODY_R.x - 0.05), ty(BODY.y + 0.08), 0);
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
const LEG_Z = BODY_R.z * 0.5;       // 左右腳站多開：跟著身體的厚度
const legs = {
  fl: makeLeg(torso, tx(0.42), ty(0.72), LEG_Z),
  fr: makeLeg(torso, tx(0.42), ty(0.72), -LEG_Z),
  bl: makeLeg(root, -0.42, LEG_LEN, LEG_Z),
  br: makeLeg(root, -0.42, LEG_LEN, -LEG_Z),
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
  new THREE.PlaneGeometry(3.0, 1.5),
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
// 掉落物最多落到羊前方這麼遠；再往鏡頭靠近會掉到畫面下緣外面。走路模式的腳底很貼近畫布下緣，所以更近
const FRONT_LIMIT = WALK_MODE ? 0.5 : 1.9;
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

/** 地上的東西提早收掉（活動頁用：羊要換地方站了，不要讓掉在原地的東西跟著牠走） */
function fadeDrops() {
  for (const p of particles) p.life = Math.min(p.life, 0.4);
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
  // 剃毛時轉成正側面（yaw = 0）；走路時朝向由外面給
  pose.yaw = walk.on ? walk.yaw : THREE.MathUtils.lerp(BASE_YAW + userYaw, 0, EASE.io(shear.w));
  pose.spin = 0; pose.roll = 0; pose.pitch = 0;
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
  if (shear.on) setShear(false);          // 剃到一半按別的動作：先放下電剪
  if (hold) releasePose(2);               // 定格中按別的動作：這個先收尾，下一個排在後面
  if (current) { queued = name; syncButtons(); return; }
  current = { name, def: ACTIONS[name], t: 0 };
  if (current.def.start) current.def.start();
  syncButtons();
}

// ---------- 定格：動作播到最有戲的那一刻停住，飛在半空中的東西也一起停（活動頁拍照牆的「擺 Pose」用）----------
const HOLD_AT = { jump: 0.59, rear: 1.3, spin: 0.68, shake: 0.8, butt: 1.52, rain: 1.47 };   // 各動作停在第幾秒
let hold = null;   // { name, frozen }：frozen = 已經播到定格的那一刻
/** 做這個動作，播到定格的那一刻停住。正在做別的動作就直接換過來，不排隊 */
// lift：離地高度打幾折（1 = 原本的高度）。畫面上方空間不夠時，外面傳小於 1 的值讓牠跳低一點；放下來之後同一個動作維持同樣的折數，不會突然彈高
function holdPose(name, lift = 1) {
  if (!ACTIONS[name]) return;
  if (shear.on) setShear(false);
  stopCurrent();
  hold = { name, frozen: false };
  current = { name, def: ACTIONS[name], t: 0, lift };
  if (current.def.start) current.def.start();
  syncButtons();
}
/** 解除定格：動作從停住的地方接著播完。rate 大於 1 是快轉收尾 */
function releasePose(rate = 1) {
  if (!hold) return;
  hold = null;
  if (current) current.rate = rate;
}
const shearBtn = document.querySelector('[data-shear]');
const regrowBtn = document.querySelector('[data-regrow]');
function syncButtons() {
  document.querySelectorAll('[data-action]').forEach((b) => {
    b.setAttribute('aria-pressed', current && current.name === b.dataset.action ? 'true' : 'false');
    b.toggleAttribute('data-queued', queued === b.dataset.action);
  });
  if (!shearBtn || !regrowBtn) return;      // 活動頁上沒有這兩顆按鈕
  shearBtn.setAttribute('aria-pressed', shear.on ? 'true' : 'false');
  shearBtn.toggleAttribute('data-queued', queued === 'shear');
  regrowBtn.disabled = shear.shaved === 0 || shear.regrowT >= 0;   // 沒剃過、或正在長：沒有東西可以長回來
}

// ---------- 剃毛：羊轉成正側面，游標變成電剪，剃掉側面中間那一塊毛，露出皮上的字 ----------
const SHEAR = {
  center: new THREE.Vector2(tx(BODY.x), ty(BODY.y)),   // 可剃區域的圓心：身體側面正中央（軀幹座標）
  radius: 0.36,     // 可剃區域的半徑。再大會碰到腿根
  extent: 0.44,     // 遮罩涵蓋的半寬：比圓大一圈，貼圖邊緣一定是「沒剃」
  zMin: 0.1,        // 只挖朝鏡頭這一側的毛
  skinZ: BODY_R.z - 0.06,   // 游標換算到身上時用的深度（皮在這一帶的高度）
  brush: 0.085,     // 電剪一刀的半寬（跟電剪刀頭的寬度一致）
  doneAt: 0.9,      // 剃掉這個比例就算剃完，剩下的碎毛一次清掉
  turn: 0.45,       // 轉成正側面要幾秒
  regrow: 0.6,      // 毛長回來要幾秒
};

// 遮罩：黑＝毛還在，白＝剃掉了
const MASK_PX = 384;
const MASK_R = (SHEAR.radius / (SHEAR.extent * 2)) * MASK_PX;
const maskCanvas = document.createElement('canvas');
maskCanvas.width = maskCanvas.height = MASK_PX;
const mctx = maskCanvas.getContext('2d');
mctx.fillStyle = '#000';
mctx.fillRect(0, 0, MASK_PX, MASK_PX);
const maskTex = new THREE.CanvasTexture(maskCanvas);
maskTex.generateMipmaps = false;
maskTex.minFilter = THREE.LinearFilter;
const maskPx = (v) => (v / (SHEAR.extent * 2) + 0.5) * MASK_PX;   // 區域座標（圓心為原點）→ 遮罩像素

// 皮上的字：從 sheep-glyphs.js 那張字圖裡取一格畫到貼圖上。不靠頁面載字型，所以每一頁、每台裝置看到的字都一樣
const FU_PX = 512;
const FU_EM = Math.round(((SHEAR.radius * 1.2) / (SHEAR.extent * 2)) * FU_PX);
const fuCanvas = document.createElement('canvas');
fuCanvas.width = fuCanvas.height = FU_PX;
const fctx = fuCanvas.getContext('2d');
const fuTex = new THREE.CanvasTexture(fuCanvas);
fuTex.generateMipmaps = false;
fuTex.minFilter = THREE.LinearFilter;
let glyphSheet = null;                                              // 解開之後的字圖
let glyphIndex = Math.floor(Math.random() * GLYPHS.length);         // 現在身上是第幾個字
function drawGlyph() {
  fctx.fillStyle = '#000';
  fctx.fillRect(0, 0, FU_PX, FU_PX);
  if (glyphSheet) {
    const size = FU_EM / GLYPH_EM;                                  // 字圖的一格畫成這麼大，字級剛好是 FU_EM
    const sx = (glyphIndex % GLYPH_COLS) * GLYPH_CELL;
    const sy = Math.floor(glyphIndex / GLYPH_COLS) * GLYPH_CELL;
    fctx.drawImage(glyphSheet, sx, sy, GLYPH_CELL, GLYPH_CELL, (FU_PX - size) / 2, (FU_PX - size) / 2, size, size);
  }
  fuTex.needsUpdate = true;
}
/** 換一個字。不指定就隨機挑一個跟現在不一樣的；可以傳字或第幾個（給檢查用） */
function setGlyph(which) {
  let i = typeof which === 'number' ? which : GLYPHS.indexOf(which);
  if (i < 0 || i >= GLYPHS.length) {
    i = Math.floor(Math.random() * (GLYPHS.length - 1));
    if (i >= glyphIndex) i += 1;
  }
  glyphIndex = i;
  drawGlyph();
}
drawGlyph();
{
  // 字圖是寫在 JS 裡的 PNG：解開之後畫上去。毛還蓋著的時候就解完了，使用者看不到空白的皮
  const ready = (sheet) => { glyphSheet = sheet; drawGlyph(); };
  const bytes = Uint8Array.from(atob(GLYPH_SHEET), (c) => c.charCodeAt(0));
  if (window.createImageBitmap) {
    createImageBitmap(new Blob([bytes], { type: 'image/png' })).then(ready, () => {});
  } else {
    const img = new Image();
    img.onload = () => ready(img);
    img.src = `data:image/png;base64,${GLYPH_SHEET}`;
  }
}

shearUniforms.uShearMask.value = maskTex;
shearUniforms.uFuMap.value = fuTex;
shearUniforms.uShearRect.value.set(SHEAR.center.x, SHEAR.center.y, SHEAR.extent * 2);
shearUniforms.uShearZ.value = SHEAR.zMin;
// 鏡頭看向可剃區域的那條視線，在軀幹座標裡有多斜（羊站在正側面、沒有在動的時候）
const SHEAR_TILT = new THREE.Vector2();
function measureShearTilt() {
  place.updateMatrixWorld(true);
  const view = torso.worldToLocal(camera.position.clone()).sub(new THREE.Vector3(SHEAR.center.x, SHEAR.center.y, SHEAR.skinZ));
  SHEAR_TILT.set(view.x / view.z, view.y / view.z);
  shearUniforms.uShearTilt.value.set(SHEAR_TILT.x, SHEAR_TILT.y, SHEAR.skinZ);
}
root.scale.setScalar(SHEEP_SCALE);
measureShearTilt();
shearUniforms.uRimWidth.value = OUTLINE / (SHEAR.extent * 2);
shearUniforms.uShadeOffset.value.set(-0.45, 0.89).multiplyScalar(0.085 / (SHEAR.extent * 2));   // 光從左上來，影子落在切口的左上內側

// 剃了多少：把區域切成小格記錄，不用回頭讀貼圖
const GRID = 40;
const gridInside = new Uint8Array(GRID * GRID);
const gridCut = new Uint8Array(GRID * GRID);
const gridPos = (i) => (((i + 0.5) / GRID) * 2 - 1) * SHEAR.extent;
let gridTotal = 0;
for (let j = 0; j < GRID; j++) {
  for (let i = 0; i < GRID; i++) {
    if (Math.hypot(gridPos(i), gridPos(j)) <= SHEAR.radius) { gridInside[j * GRID + i] = 1; gridTotal++; }
  }
}
function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const u = len2 ? clamp(((px - ax) * dx + (py - ay) * dy) / len2, 0, 1) : 0;
  return Math.hypot(px - (ax + dx * u), py - (ay + dy * u));
}
/** 從 a 到 b 劃一刀（區域座標，圓心為原點）。回傳這一刀新剃掉幾格 */
function cutSegment(ax, ay, bx, by) {
  if (distToSegment(0, 0, ax, ay, bx, by) > SHEAR.radius + SHEAR.brush) return 0;   // 整刀都在可剃區域外
  mctx.save();
  mctx.beginPath();
  mctx.arc(MASK_PX / 2, MASK_PX / 2, MASK_R, 0, Math.PI * 2);
  mctx.clip();                                                   // 只有圓裡面剃得掉
  mctx.strokeStyle = '#fff';
  mctx.lineCap = 'round';
  mctx.lineWidth = (SHEAR.brush / SHEAR.extent) * MASK_PX;
  mctx.beginPath();
  mctx.moveTo(maskPx(ax), MASK_PX - maskPx(ay));
  mctx.lineTo(maskPx(bx), MASK_PX - maskPx(by));
  mctx.stroke();
  mctx.restore();
  maskTex.needsUpdate = true;

  const cell = (v) => clamp(Math.floor((v / (SHEAR.extent * 2) + 0.5) * GRID), 0, GRID - 1);
  const i0 = cell(Math.min(ax, bx) - SHEAR.brush);
  const i1 = cell(Math.max(ax, bx) + SHEAR.brush);
  const j0 = cell(Math.min(ay, by) - SHEAR.brush);
  const j1 = cell(Math.max(ay, by) + SHEAR.brush);
  let fresh = 0;
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      const k = j * GRID + i;
      if (gridInside[k] && !gridCut[k] && distToSegment(gridPos(i), gridPos(j), ax, ay, bx, by) <= SHEAR.brush) { gridCut[k] = 1; fresh++; }
    }
  }
  return fresh;
}

// 電剪：刀口在原點、朝左上；機身往右下延伸，像右手拿著。刀頭是一排梳齒，比機身寬
const CLIPPER_Z = 1.2;         // 電剪所在的深度（世界座標）：在毛的前面
const CLIPPER_SCALE = 1.0;
const CLIPPER_TILT = -0.6;
function box(parent, mat, x, y, z, w, h, d, outlineMat, t = 0.018) {
  const m = new THREE.Mesh(UNIT_BOX, mat);
  m.position.set(x, y, z);
  m.scale.set(w, h, d);
  if (outlineMat) addOutline(m, w / 2, h / 2, d / 2, outlineMat, t);
  parent.add(m);
  return m;
}
const clipper = new THREE.Group();
const clipperBody = new THREE.Group();
clipper.add(clipperBody);
clipper.rotation.set(0.15, -0.3, 0);
clipper.visible = false;
scene.add(clipper);
for (let i = 0; i < 6; i++) box(clipperBody, MAT.wool, -0.015, -0.105 + i * 0.042, 0, 0.07, 0.024, 0.05, MAT.outlineDeep, 0.01);   // 梳齒
box(clipperBody, MAT.wool, 0.045, 0, 0, 0.05, 0.24, 0.05, MAT.outlineDeep, 0.012);                                               // 刀座
box(clipperBody, MAT.gold, 0.13, 0, 0, 0.12, 0.19, 0.12, MAT.outlineDeep);                                                       // 機頭
const clipperGrip = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.3, 6, 16), MAT.envelope);                                    // 機身
clipperGrip.rotation.z = Math.PI / 2;
clipperGrip.position.set(0.4, 0, 0);
addOutline(clipperGrip, 0.1, 0.25, 0.1, MAT.outline, 0.018);
clipperBody.add(clipperGrip);
ellipsoid(clipperBody, MAT.gold, 0.33, 0, 0.095, 0.06, 0.035, 0.02, null);                                                       // 開關

const shear = {
  on: false,
  w: 0,            // 0 = 平常的朝向，1 = 已經轉成正側面
  appear: 0,       // 電剪出現的程度
  buzz: 0,         // 剛剃到毛：電剪震動、羊怕癢
  hover: false,    // 游標在舞台上（電剪跟著游標）；不在就停在羊身邊
  last: null,      // 上一個游標位置（區域座標），兩個位置之間連成一刀
  shaved: 0,       // 已經剃掉幾格
  debris: 0,
  regrowT: -1,     // 毛正在長回來的進度（秒）；-1 = 沒有在長
};
const shearTarget = new THREE.Vector3();
const clipPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -CLIPPER_Z);
const localRay = new THREE.Ray();
const restPos = new THREE.Vector3();
const dropPos = new THREE.Vector3();
const restRay = new THREE.Ray();
const WOOL_Z = BODY_R.z + 0.2;  // 毛的表面大概在這個深度（軀幹座標）：剃下來的毛從這裡掉
/** 區域座標上的一點，對到毛表面的世界座標 */
function woolSurface(x, y, out) {
  out.set(SHEAR.center.x + x + (WOOL_Z - SHEAR.skinZ) * SHEAR_TILT.x, SHEAR.center.y + y + (WOOL_Z - SHEAR.skinZ) * SHEAR_TILT.y, WOOL_Z);
  return torso.localToWorld(out);
}
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function syncShearMatrix() {
  place.updateMatrixWorld(true);
  shearUniforms.uShearInv.value.copy(torso.matrixWorld).invert();
}

function setShear(on) {
  if (shear.on === on) return;
  if (on) {
    // 動作做到一半：排在它後面。排隊中再按一次＝取消
    if (hold) releasePose(2);
    if (current) { queued = queued === 'shear' ? null : 'shear'; syncButtons(); return; }
    if (shear.shaved >= gridTotal) startRegrow();          // 已經剃光了：毛先長回來才有得剃
    userYaw = wrapAngle(BASE_YAW + userYaw) - BASE_YAW;    // 轉身走近的那一邊
  }
  shear.on = on;
  shear.last = null;
  shear.hover = false;
  drag = null;
  stageEl.classList.toggle('is-shearing', on);
  syncButtons();
}

/** 剃毛模式下游標移動：電剪跟過去，經過的地方剃掉 */
function shearPointer(ev) {
  raycaster.setFromCamera(toNdc(ev), camera);
  shear.hover = raycaster.ray.intersectPlane(clipPlane, shearTarget) !== null;
  if (shear.w < 0.9) { shear.last = null; return; }        // 還在轉身：先不下刀
  syncShearMatrix();
  localRay.copy(raycaster.ray).applyMatrix4(shearUniforms.uShearInv.value);
  const k = (SHEAR.skinZ - localRay.origin.z) / localRay.direction.z;
  const x = localRay.origin.x + localRay.direction.x * k - SHEAR.center.x;
  const y = localRay.origin.y + localRay.direction.y * k - SHEAR.center.y;
  if (shear.last) shearCut(shear.last.x, shear.last.y, x, y); else shearCut(x, y, x, y);
  shear.last = { x, y };
}

/** 活動頁用：舞台不接滑鼠，剃毛區塊把它收到的滑鼠事件轉進來。kind = down / move / up / leave */
function shearInput(kind, ev) {
  if (!shear.on) return;
  if (kind === 'leave') { shear.last = null; shear.hover = false; return; }   // 游標離開：電剪回到羊身邊
  const finger = ev.pointerType !== 'mouse';
  if (kind === 'up') { if (finger) shear.last = null; return; }
  if (kind === 'down' && finger) shear.last = null;                           // 手指每次按下去是新的一刀
  shearPointer(ev);
}

function shearCut(ax, ay, bx, by) {
  if (shear.regrowT >= 0) return;                          // 毛正在長回來
  const fresh = cutSegment(ax, ay, bx, by);
  if (!fresh) return;
  const first = shear.shaved === 0;
  shear.shaved += fresh;
  shear.buzz = 1;
  shear.debris += fresh;
  while (shear.debris >= 36) {
    shear.debris -= 36;
    spawn(makeWoolBit(), woolSurface(bx, by, dropPos), new THREE.Vector3((Math.random() - 0.5) * 2.4, 0.8 + Math.random() * 1.8, 0.5 + Math.random() * 1.2), { life: 1.1 + Math.random() * 0.5, bounce: 0.2 });
  }
  if (first) syncButtons();
  if (shear.shaved >= gridTotal * SHEAR.doneAt) finishShear();
}

/** 剃完：剩下的碎毛清掉，羊開心跳一下，字的旁邊蹦出錢幣和紅包 */
function finishShear() {
  mctx.fillStyle = '#fff';
  mctx.beginPath();
  mctx.arc(MASK_PX / 2, MASK_PX / 2, MASK_R, 0, Math.PI * 2);
  mctx.fill();
  maskTex.needsUpdate = true;
  gridCut.set(gridInside);
  shear.shaved = gridTotal;
  shear.debris = 0;
  for (let i = 0; i < 16; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * SHEAR.radius;
    woolSurface(Math.cos(a) * r, Math.sin(a) * r, dropPos);
    const isWool = i < 7;
    const obj = isWool ? makeWoolBit() : Math.random() < 0.65 ? makeCoin(0.9 + Math.random() * 0.3) : makeEnvelope(0.55 + Math.random() * 0.15);
    if (!isWool) obj.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    spawn(obj, dropPos, new THREE.Vector3((Math.random() - 0.5) * 4.4, 2.6 + Math.random() * 2.6, 0.6 + Math.random() * 1.4), {
      spin: isWool ? undefined : new THREE.Vector3((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12),
      life: isWool ? 1.2 + Math.random() * 0.5 : 2.6 + Math.random() * 0.8,
      bounce: isWool ? 0.2 : 0.32,
    });
  }
  setShear(false);
  play('jump');
}

function startRegrow() {
  if (shear.shaved === 0 || shear.regrowT >= 0) return;
  shear.regrowT = 0;
  shear.last = null;
  syncButtons();
}

/** 每格：轉身、電剪的位置與震動、羊怕癢的反應、毛長回來 */
function updateShear(time, dt) {
  shear.w = clamp(shear.w + (shear.on ? dt : -dt) / SHEAR.turn, 0, 1);
  if (shear.on && shear.w >= 1) userYaw = 0;               // 剃完離開時回到預設朝向，有字的那一面還是對著鏡頭
  shear.buzz = Math.max(0, shear.buzz - dt / 0.2);

  const b = shear.buzz;
  if (b > 0) {
    pose.jiggle = Math.max(pose.jiggle, 0.25 * b);
    const flutter = Math.sin(time * 34) * 0.5 * b;
    pose.earL += flutter;
    pose.earR -= flutter;
    pose.tail += Math.sin(time * 28) * 0.6 * b;
  }

  if (shear.regrowT >= 0) {
    // 洞從外圈往圓心收起來
    shear.regrowT += dt;
    const u = clamp(shear.regrowT / SHEAR.regrow, 0, 1);
    const r = MASK_R * (1 - EASE.io(u));
    mctx.fillStyle = '#000';
    mctx.beginPath();
    mctx.rect(0, 0, MASK_PX, MASK_PX);
    if (r > 0.5) mctx.arc(MASK_PX / 2, MASK_PX / 2, r, 0, Math.PI * 2);
    mctx.fill('evenodd');
    maskTex.needsUpdate = true;
    pose.jiggle = Math.max(pose.jiggle, Math.sin(u * Math.PI) * 0.6);
    if (u >= 1) {
      gridCut.fill(0);
      shear.shaved = 0;
      shear.debris = 0;
      shear.regrowT = -1;
      setGlyph();                                            // 毛整個蓋回去了：底下換一個字，下次剃開不一樣
      syncButtons();
    }
  }

  shear.appear = clamp(shear.appear + (shear.on ? dt : -dt) / 0.22, 0, 1);
  if (shear.appear > 0) {
    // 沒有游標時停在可剃的那一塊上面，看得出要剃哪裡。順著視線投到電剪所在的深度，畫面上才會對在同一點
    restPos.set(SHEAR.center.x + 0.1, SHEAR.center.y - 0.08, SHEAR.skinZ);
    torso.localToWorld(restPos);
    restRay.origin.copy(camera.position);
    restRay.direction.copy(restPos).sub(camera.position).normalize();
    restRay.intersectPlane(clipPlane, restPos);
    const goal = shear.hover ? shearTarget : restPos;
    if (!clipper.visible) clipper.position.copy(goal);
    clipper.position.lerp(goal, 1 - Math.exp(-dt * (shear.hover ? 45 : 9)));
    clipper.scale.setScalar(CLIPPER_SCALE * Math.max(EASE.back(shear.appear), 0.001));
    clipperBody.position.set(Math.sin(time * 95) * 0.007 * b, Math.cos(time * 81) * 0.007 * b, 0);
    clipperBody.rotation.z = CLIPPER_TILT + Math.sin(time * 70) * 0.025 * b;
  }
  clipper.visible = shear.appear > 0;
}

// ---------- 走路（活動頁用）----------
// 羊在場景裡留在原點不動。畫布蓋滿整個視窗，「站在畫面上哪裡、多大隻」是把鏡頭的取景框平移、縮放（setViewOffset）：
// 羊走到哪、放多大，看起來都跟站在正中央一樣，不會因為靠近畫面邊緣被透視拉歪。
// 這裡只負責把腳步擺出來；站在哪、多大、面朝哪、腳步多大由外面每格給（sheep-walk.js）。
const WALK_SWING = 0.5;          // 正常走路時，腿前後各擺多少（弧度）
const WALK_CADENCE_MAX = 3.4;    // 一秒最多跨幾個來回；再快腿會糊成一片
const walk = {
  on: WALK_MODE,
  placed: false,    // 外面給過位置了沒；還沒給之前先不畫在畫面裡
  sized: false,     // 外面給過大小了沒
  x: 0,             // 羊的中心在畫布上的水平位置（CSS px，從畫布左緣算）
  footY: 0,         // 腳底踩在畫布上多高的位置（CSS px，從畫布上緣算）
  yaw: BASE_YAW,    // 朝向：0 = 朝右的正側面，-π = 朝左；中間的 -π/2 是面向鏡頭
  gait: 0,          // 腳步大小：0 = 站著，1 = 正常走，再大是小跑
  phase: 0,
  heightPx: 112,    // 羊在畫面上多高（頭頂的毛到腳底）
  offsetX: 0,       // 把轉身的軸心移到羊的正中間，掉頭時才不會整隻橫移
  top: 0,           // 頭頂的高度（世界座標）
  halfWidth: 0,     // 鼻尖到尾巴的一半（世界座標）
  w: 0, h: 0,       // 畫布大小（CSS px）
  refH: 1, groundY: 0, pxPerUnit: 1,
  kHeight: 1, kGround: 0, kUnit: 1,   // 取景框的比例：羊的身高、地面的位置、橫向一個單位，各佔基準高度的多少
};
if (walk.on) {
  const bounds = new THREE.Box3().setFromObject(root);
  walk.top = bounds.max.y;
  walk.halfWidth = (bounds.max.x - bounds.min.x) / 2;
  walk.offsetX = place.position.x - (bounds.min.x + bounds.max.x) / 2;
  place.position.x = 0;
  root.position.x = walk.offsetX;
  measureShearTilt();              // 羊站的位置移過了，看向可剃區域的那條視線要重量
  // 用沒有平移的鏡頭量一次：地面、頭頂各落在畫面多高，橫向一個單位多寬
  const probe = camera.clone();
  probe.aspect = 1;
  probe.updateProjectionMatrix();
  probe.updateMatrixWorld(true);
  const point = new THREE.Vector3();
  const groundNdc = point.set(0, 0, 0).project(probe).y;
  const topNdc = point.set(0, walk.top, 0).project(probe).y;
  walk.kHeight = (topNdc - groundNdc) / 2;
  walk.kGround = (1 - groundNdc) / 2;
  walk.kUnit = point.set(1, walk.top / 2, 0).project(probe).x / 2;
}
/** 羊要多高（px）、腳底踩在畫布上哪個高度（px，從上緣算）。可以每格改，下一次 setWalk 生效 */
function sizeWalk(heightPx, footY) {
  walk.sized = true;
  walk.heightPx = heightPx;
  walk.footY = footY;
  walk.refH = heightPx / walk.kHeight;
  walk.groundY = walk.kGround * walk.refH;
  walk.pxPerUnit = walk.kUnit * walk.refH;
}
function applyWalkView() {
  if (!walk.w || !walk.h) return;
  const x = walk.placed ? walk.x : -walk.refH;     // 還沒給位置：先放在畫面外
  camera.setViewOffset(walk.refH, walk.refH, walk.refH / 2 - x, walk.groundY - walk.footY, walk.w, walk.h);
}
/** 外面每格給：站在畫布上哪裡（px）、面朝哪、腳步多大 */
function setWalk(x, yaw, gait) {
  // 已經落地的東西留在原地：羊在畫面上走了多少，它們就在場景裡往反方向退多少
  if (walk.placed && x !== walk.x) {
    const dx = (x - walk.x) / walk.pxPerUnit;
    for (const p of particles) p.obj.position.x -= dx;
  }
  walk.placed = true;
  walk.x = x; walk.yaw = yaw; walk.gait = gait;
  applyWalkView();
}
/** 這一格在地上走了 px 這麼遠：腳步跟著往前推。腳步大小決定一步多長，腳才不會在地上滑 */
function advanceWalk(px, dt) {
  const swing = WALK_SWING * clamp(walk.gait, 0.3, 1.4);
  const stridePx = 4 * LEG_LEN * SHEEP_SCALE * Math.sin(swing) * walk.pxPerUnit;
  walk.phase += Math.min((px / stridePx) * Math.PI * 2, WALK_CADENCE_MAX * Math.PI * 2 * dt);
}
/** 每格：把腳步疊到姿勢上 */
function updateWalk() {
  const g = Math.min(walk.gait, 1.4);
  if (!walk.on || g < 0.001) return;
  const s = Math.sin(walk.phase);
  const swing = WALK_SWING * g * s;
  pose.fl += swing; pose.br += swing;       // 對角的兩隻腳一起擺
  pose.fr -= swing; pose.bl -= swing;
  pose.y -= SHEEP_SCALE * LEG_LEN * (1 - Math.cos(swing));   // 腿擺開時身體跟著降一點，腳才會一直踩在地上
  pose.roll += 0.035 * g * s;
  pose.headPitch += 0.07 * g * Math.sin(walk.phase * 2 + 0.5);
  pose.tail += 0.45 * g * s;
  pose.earL += 0.35 * g * Math.sin(walk.phase * 2);
  pose.earR += 0.35 * g * Math.sin(walk.phase * 2 + 1);
  pose.lookWeight *= 1 - 0.85 * Math.min(g, 1);              // 走路時看前面，停下來才轉頭看游標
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
  root.position.set(pose.x + walk.offsetX, pose.y, 0);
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

  shadow.position.x = pose.x + walk.offsetX;
  const lift = clamp(pose.y / 1.6, 0, 1);
  shadow.scale.setScalar(1 - lift * 0.35);
  shadow.material.opacity = 1 - lift * 0.5;
}

// ---------- 互動：滑鼠看哪頭就轉哪、點羊隨機做動作、拖曳轉身；剃毛時游標改成電剪 ----------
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

/** 被點到：隨機做一個動作 */
const POKE_ACTIONS = ['jump', 'spin', 'shake', 'rear'];
function poke() { play(POKE_ACTIONS[Math.floor(Math.random() * POKE_ACTIONS.length)]); }

let drag = null;
function capturePointer(ev) {
  try { stageEl.setPointerCapture(ev.pointerId); } catch (e) { /* 指標已經放開：不用抓 */ }
}
stageEl.addEventListener('pointerdown', (ev) => {
  if (shear.on) {
    // 剃毛時不轉身。手指每次按下去是新的一刀，不要跟上一刀連起來
    if (ev.pointerType !== 'mouse') { shear.last = null; capturePointer(ev); }
    shearPointer(ev);
    return;
  }
  drag = { x: ev.clientX, startYaw: userYaw, moved: false, id: ev.pointerId };
  capturePointer(ev);
});
stageEl.addEventListener('pointermove', (ev) => {
  if (shear.on) { shearPointer(ev); return; }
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
  if (raycaster.intersectObject(root, true).length) poke();
}
stageEl.addEventListener('pointerup', (ev) => {
  if (shear.on && ev.pointerType !== 'mouse') shear.last = null;
  endDrag(ev);
});
stageEl.addEventListener('pointercancel', () => { drag = null; shear.last = null; });
stageEl.addEventListener('pointerleave', () => { shear.last = null; shear.hover = false; });   // 游標離開舞台：電剪回到羊身邊

document.querySelectorAll('[data-action]').forEach((b) => {
  b.addEventListener('click', () => play(b.dataset.action));
});
if (shearBtn) shearBtn.addEventListener('click', () => setShear(!shear.on));
if (regrowBtn) regrowBtn.addEventListener('click', startRegrow);

// ---------- 尺寸與主迴圈 ----------
function resize() {
  const r = stageEl.getBoundingClientRect();
  if (!r.width || !r.height) return;
  renderer.setSize(r.width, r.height, false);
  if (walk.on) {
    walk.w = r.width; walk.h = r.height;
    if (!walk.sized) sizeWalk(walk.heightPx, r.height - 16);   // 外面還沒給大小：先站在畫布下緣
    applyWalkView();
    return;
  }
  camera.aspect = r.width / r.height;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(stageEl);
resize();

const clock = new THREE.Clock();
let timeScale = 1;   // 檢查用：0 = 停格
let time = 0;

/** 把整個場景往前推 dt 秒（不畫） */
const tickHooks = [];   // 外面掛進來、每格最先跑的程式（活動頁用它依捲動位置決定羊站哪）
let poseTime = 0;       // 羊自己的時間（呼吸、眨眼、毛的抖動）：定格時停住
function tick(dt) {
  time += dt;
  const poseDt = hold && hold.frozen ? 0 : dt;   // 定格：整隻羊停在那一格，朝向照樣聽外面的（還是可以拖著轉）
  poseTime += poseDt;
  for (const fn of tickHooks) fn(time, dt);
  resetPose(poseTime, poseDt);
  if (hold) pose.blink = 0;                      // 要定格的動作不眨眼，免得剛好停在閉眼的那一格
  if (current) {
    if (hold && hold.name === current.name) {
      // 要定格的動作：播到那一刻就停，之後每格都擺同一個姿勢
      if (!hold.frozen) {
        current.t = Math.min(current.t + dt, HOLD_AT[hold.name]);
        hold.frozen = current.t >= HOLD_AT[hold.name];
      }
    } else current.t += dt * (current.rate || 1);
    current.def.update(Math.min(current.t, current.def.dur));
    if (current.lift) pose.y *= current.lift;
    if (current.t >= current.def.dur) {
      if (current.def.end) current.def.end();
      current = null;
      if (queued) {
        const next = queued;
        queued = null;
        if (next === 'shear') setShear(true); else play(next);
      } else syncButtons();
    }
  }
  updateWalk();
  updateShear(time, dt);
  applyPose(poseTime, poseDt);
  updateParticles(poseDt);                       // 定格：飛在半空中的錢幣紅包也停在原地
}
function render() {
  syncShearMatrix();     // 毛的著色器要用這一格的軀幹位置去查遮罩
  renderer.render(scene, camera);
}
/**
 * 拍照用（活動頁的拍照牆）：把視窗座標 rect 那一塊重畫一次，貼到 ctx 的 (dx, dy, dw, dh)。
 * 那一塊有一部分捲到畫面外也拍得到，因為是把鏡頭的取景框直接對準那一塊重畫，不是從畫面上截。
 * 畫完把畫布畫回原樣，使用者看不到中間這一格。
 */
function snapshot(ctx, rect, dx, dy, dw, dh) {
  if (!walk.on || !walk.w || !walk.h || !rect.width || !rect.height) return false;
  const canvasRect = stageEl.getBoundingClientRect();
  const fit = Math.min(1, walk.w / rect.width, walk.h / rect.height);   // 那一塊比畫布大（極窄的螢幕）：縮到畫得下
  const vw = rect.width * fit;
  const vh = rect.height * fit;
  const ratio0 = renderer.getPixelRatio();
  const ratio = clamp(dw / vw, ratio0, 3);                             // 輸出要多細就畫多細，不要拿小圖放大
  if (ratio !== ratio0) renderer.setPixelRatio(ratio);
  camera.setViewOffset(walk.refH, walk.refH,
    walk.refH / 2 - walk.x + (rect.left - canvasRect.left), walk.groundY - walk.footY + (rect.top - canvasRect.top),
    rect.width, rect.height);
  renderer.setViewport(0, walk.h - vh, vw, vh);                        // 畫在畫布左上角那一塊
  render();
  ctx.drawImage(renderer.domElement, 0, 0, Math.floor(vw * ratio), Math.floor(vh * ratio), dx, dy, dw, dh);
  if (ratio !== ratio0) renderer.setPixelRatio(ratio0);
  renderer.setViewport(0, 0, walk.w, walk.h);
  applyWalkView();
  render();
  return true;
}
function frame() {
  tick(Math.min(clock.getDelta(), 0.05) * timeScale);
  render();
  requestAnimationFrame(frame);
}
frame();

// 給檢查用：從主控台觸發動作、停格在某一秒、逐格推進、讀目前狀態
function stopCurrent() {
  if (current && current.def.end) current.def.end();
  current = null;
  queued = null;
  hold = null;
}
const STEP = 1 / 60;
window.sheepDemo = {
  play,
  seek(name, t) { stopCurrent(); play(name); current.t = t; timeScale = 0; },
  /** 停住即時播放，改用固定步長往前推 seconds 秒再畫一格 */
  step(seconds) {
    timeScale = 0;
    for (let t = 0; t < seconds - 1e-9; t += STEP) tick(STEP);
    render();
  },
  resume() { timeScale = 1; },
  /** 進入／離開剃毛模式 */
  shear(on = true) { setShear(on); },
  /** 直接在可剃區域劃一刀。座標以區域半徑為 1、圓心為原點、往右往上為正 */
  shearStroke(x0, y0, x1, y1) { shearCut(x0 * SHEAR.radius, y0 * SHEAR.radius, x1 * SHEAR.radius, y1 * SHEAR.radius); },
  /** 剃毛模式下，把別的元素收到的滑鼠事件轉進來（活動頁的剃毛區塊用） */
  shearInput,
  regrow: startRegrow,
  get shearState() {
    return { on: shear.on, turned: shear.w, coverage: shear.shaved / gridTotal, regrowing: shear.regrowT >= 0, hover: shear.hover };
  },
  /** 強制頭轉到 yaw / pitch（弧度）；不帶參數＝恢復跟著游標 */
  look(yaw, pitch = 0) { lookOverride = yaw === undefined ? null : { yaw, pitch }; },
  /** 被點到時的反應（隨機一個動作） */
  poke,
  /** 做這個動作並定格在最有戲的那一刻；release() 解除，動作接著播完（傳 2 是兩倍速收尾） */
  hold: holdPose,
  release: releasePose,
  get held() { return hold ? { name: hold.name, frozen: hold.frozen } : null; },
  /** 拍照：把視窗座標 rect 那一塊畫到另一張 canvas 的 ctx 上 */
  snapshot,
  fadeDrops,
  /** 皮上現在是哪個字；setGlyph 可以指定（傳字或第幾個），不傳就隨機換一個。給檢查用 */
  get glyph() { return GLYPHS[glyphIndex]; },
  get glyphs() { return GLYPHS.slice(); },
  setGlyph,
  /** 視窗座標上的這一點有沒有落在羊身上 */
  hitTest(clientX, clientY) {
    raycaster.setFromCamera(toNdc({ clientX, clientY }), camera);
    return raycaster.intersectObject(root, true).length > 0;
  },
  /** 每格最先呼叫 fn(time, dt)。用 step() 固定步長推進時也會跑到 */
  onTick(fn) { tickHooks.push(fn); },
  /** 走路（舞台標了 data-mode="walk" 才有） */
  walk: WALK_MODE ? {
    size: sizeWalk,
    set: setWalk,
    advance: advanceWalk,
    /** halfWidthRatio：羊的半寬是身高的幾倍（算能走的範圍用） */
    get metrics() { return { halfWidthRatio: (walk.halfWidth * walk.kUnit) / walk.kHeight, halfWidthPx: walk.halfWidth * walk.pxPerUnit, heightPx: walk.heightPx, pxPerUnit: walk.pxPerUnit }; },
    get state() { return { x: walk.x, footY: walk.footY, heightPx: walk.heightPx, yaw: walk.yaw, gait: walk.gait, phase: walk.phase }; },
  } : null,
  get pose() { return { ...pose }; },
  get current() { return current ? current.name : null; },
  get queued() { return queued; },
  get particleCount() { return particles.length; },
};
