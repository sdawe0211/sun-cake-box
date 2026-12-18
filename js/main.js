import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/* ───────────── 資料 ───────────── */
const FLAVORS = {
  plain:      { name: '原味',     cut: 'assets/cakes/cut02.glb' },
  honey:      { name: '蜂蜜',     cut: 'assets/cakes/cut04.glb' },
  tieguanyin: { name: '鐵觀音',   cut: 'assets/cakes/cut05.glb' },
  kumquat:    { name: '金舞桔',   cut: 'assets/cakes/cut06.glb', limited: true },
  mugwort:    { name: '艾草紅豆', cut: 'assets/cakes/cut07.glb', limited: true },
  osmanthus:  { name: '桂花烏龍', cut: 'assets/cakes/cut08.glb', limited: true },
};
// 中央格 = 說明卡（不放糕餅）。春節／中秋／端午各去掉一個限定口味；客製化則少一個原味
const ring = (a, c) => [[a, 'plain', 'honey'], ['tieguanyin', 'card', 'plain'], ['honey', 'tieguanyin', c]];
// stk：封條貼紙底色；rib：撕條底色；txt：印刷文字色
const THEMES = [
  { id: 'spring', name: '春節', img: 'assets/stickers/springfestival.png', bg: '#ece0c9', accent: '#b83a26', stk: '#b83a26', rib: '#d65a3f', txt: '#f7dfa0', layout: ring('kumquat', 'kumquat') },
  { id: 'custom', name: '客製化', img: 'assets/stickers/custom.png',       bg: '#d5e0dc', accent: '#12636d', stk: '#12636d', rib: '#1d8794', txt: '#f4dc98', layout: [['kumquat', 'plain', 'honey'], ['tieguanyin', 'card', 'mugwort'], ['honey', 'tieguanyin', 'osmanthus']] },
  { id: 'moon',   name: '中秋', img: 'assets/stickers/midautumn.png',      bg: '#d8dce8', accent: '#14295a', stk: '#14295a', rib: '#26448a', txt: '#f2d48c', layout: ring('osmanthus', 'osmanthus') },
  { id: 'dragon', name: '端午', img: 'assets/stickers/dragonboat.png',     bg: '#e3e4cc', accent: '#5c6a2b', stk: '#5c6a2b', rib: '#7d8d3b', txt: '#f7e9ae', layout: ring('mugwort', 'mugwort') },
];

const SLOT_X = [-0.102, 0, 0.102];
const SLOT_Z = [-0.102, 0, 0.102];
const FLOOR_Y = 0.0094;
const CAKE_XZ = 0.95, CAKE_Y = 0.74;     // 闔上時蛋糕頂 ≤ 盒蓋底面 (2.7cm)
const STICKER_H = 0.06;                  // 盒蓋圖示貼紙直徑 6 cm（原 12cm 縮小 50%）
const PANEL_W = 380;                     // 右欄寬（含邊距），用來把 3D 畫面往左讓位

const $ = (id) => document.getElementById(id);
const rad = (d) => d * Math.PI / 180;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const easeInOut = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeOutBack = (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/* ───────────── 場景 ───────────── */
const canvas = $('c');
const COARSE = matchMedia('(pointer: coarse)').matches;     // 觸控裝置：降低像素比與陰影解析度
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, COARSE ? 1.5 : 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;

const camera = new THREE.PerspectiveCamera(32, 1, 0.01, 20);
const HOME = { pos: new THREE.Vector3(0.02, 0.4, 0.62), target: new THREE.Vector3(0, 0.012, 0.02) };
camera.position.copy(HOME.pos);

const controls = new OrbitControls(camera, canvas);
controls.target.copy(HOME.target);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.zoomToCursor = true;
controls.minDistance = 0.06;
controls.maxDistance = 1.8;
controls.screenSpacePanning = true;
controls.update();

const key = new THREE.DirectionalLight(0xfff1dc, 2.5);
key.position.set(0.38, 0.75, 0.5);
key.castShadow = true;
key.shadow.mapSize.set(COARSE ? 2048 : 4096, COARSE ? 2048 : 4096);
Object.assign(key.shadow.camera, { left: -0.5, right: 0.5, top: 0.5, bottom: -0.5, near: 0.1, far: 2.2 });
key.shadow.bias = -0.0002; key.shadow.normalBias = 0.0007; key.shadow.radius = 4;
scene.add(key);
const fill = new THREE.DirectionalLight(0xdde8ff, 0.8);
fill.position.set(-0.6, 0.35, -0.25);
scene.add(fill);
scene.add(new THREE.HemisphereLight(0xffffff, 0xd9c7a8, 0.5));

const floor = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.ShadowMaterial({ opacity: 0.2 }));
floor.rotation.x = -Math.PI / 2; floor.position.y = -0.0016; floor.receiveShadow = true;
scene.add(floor);

/* ───────────── 載入 ───────────── */
// 發布到網路時，glb 由平台資產提供網址；本機沒有對照表就直接用相對路徑
const MANIFEST = await fetch('assets-manifest.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
const A = (p) => MANIFEST[p] || p;
const manager = new THREE.LoadingManager();
manager.onProgress = (_, a, b) => { $('bar').style.width = (a / b * 100) + '%'; };
const gltfLoader = new GLTFLoader(manager);
const texLoader = new THREE.TextureLoader(manager);

// 包裝材質：0.3 cm 灰紙板（顏色取自 包裝.blend 的 Material.002）
const board = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
board.color.setRGB(0.26225, 0.25415, 0.23074, THREE.LinearSRGBColorSpace);

const thumbTex = {};
const [boxGltf, cakeGltf, cardGltf] = await Promise.all([
  gltfLoader.loadAsync(A('assets/box.glb')),
  gltfLoader.loadAsync(A('assets/cakes/cake01.glb')),
  gltfLoader.loadAsync(A('assets/card.glb')),
  ...THEMES.map(async (t) => {
    const tex = await texLoader.loadAsync(t.img);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    thumbTex[t.id] = tex;
  }),
]);

const supplyTex = await texLoader.loadAsync('assets/stickers/supply-chain.png');
supplyTex.colorSpace = THREE.SRGBColorSpace;
supplyTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

const box = boxGltf.scene;
// 托盤由 13 張 0.3 cm 灰紙板疊成：在側邊做出「層縫、層間色差、紙纖維顆粒」的細節（只改外觀，不動幾何）
const LAYER = 0.003, LAYER_Y0 = -0.0015;           // 每層厚度、第一層底面高度（公尺）
const trayMat = board.clone();
trayMat.onBeforeCompile = (sh) => {
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(position, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * normal);');
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;\nfloat h11(float n){ return fract(sin(n * 127.1) * 43758.5453); }')
    .replace('#include <color_fragment>', `#include <color_fragment>
      float sideMask = 1.0 - smoothstep(0.35, 0.7, abs(vWN.y));         // 只處理垂直的側面
      float Lc = (vWP.y - ${LAYER_Y0.toFixed(4)}) / ${LAYER.toFixed(4)};
      float li = floor(Lc + 0.0001); float lf = fract(Lc + 0.0001);
      float seam = smoothstep(0.0, 0.09, lf) * smoothstep(1.0, 0.91, lf);   // 層與層之間的細縫
      float tone = 0.90 + 0.16 * h11(li);                                    // 每層略有深淺
      float fib = h11(floor((vWP.x + vWP.z) * 1400.0) + li * 17.0);          // 紙纖維顆粒
      float fib2 = h11(floor((vWP.x - vWP.z) * 2600.0) + li * 31.0);
      vec3 edgeCol = diffuseColor.rgb * tone * (0.88 + 0.10 * fib + 0.06 * fib2);
      edgeCol *= 0.38 + 0.62 * seam;
      diffuseColor.rgb = mix(diffuseColor.rgb, edgeCol, sideMask);`);
};
trayMat.customProgramCacheKey = () => 'tray-layers';
box.traverse((o) => {
  if (o.isMesh) { o.material = /^Plates/.test(o.name) ? trayMat : board; o.castShadow = o.receiveShadow = true; }
});
scene.add(box);
const findNode = (root, re) => { let r = null; root.traverse((o) => { if (!r && re.test(o.name)) r = o; }); return r; };
const lid = findNode(box, /^Lid$/);
const back = findNode(box, /^SideWall$/);
const front = findNode(box, /^front[_ ]wall$/);

/* 非紅供應鏈：貼在盒蓋右下角（從正面看），寬度為盒蓋寬的 15.75%（原 35% 縮到 45%）；四個主題都有 */
{
  lid.geometry.computeBoundingBox();
  const bb = lid.geometry.boundingBox;
  const lidW = bb.max.x - bb.min.x;
  const SUPPLY_SCALE = 0.35 * 0.45;               // 原本 35% 再縮到 45% → 盒蓋寬的 15.75%
  const w = lidW * SUPPLY_SCALE, h = w * supplyTex.image.height / supplyTex.image.width;
  const mat = new THREE.MeshStandardMaterial({ map: supplyTex, transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.rotation.x = -Math.PI / 2; m.receiveShadow = true;
  const right = bb.max.x - 0.014;                 // 距右緣 1.4 cm
  const bottom = bb.max.z - 0.020;                // 距前緣 2 cm（讓出前緣的撕線貼紙）
  m.position.set(right - w / 2, bb.max.y + 0.0003, bottom - h / 2);
  m.name = 'supply-chain';
  lid.add(m);
}

const cakeGroup = new THREE.Group();
scene.add(cakeGroup);
const cakes = [];
const ringMeshes = [];
const gold = new THREE.MeshBasicMaterial({ color: 0xffc94d, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false });
const pickProxies = [];
for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
  if (r === 1 && c === 1) continue;                 // 中央格留給說明卡
  const cake = cakeGltf.scene.clone(true);
  cake.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  const baseY = FLOOR_Y + 0.0003;
  cake.position.set(SLOT_X[c], baseY, SLOT_Z[r]);
  cake.rotation.y = ((r * 3 + c) * 2.399) % (Math.PI * 2);
  cake.scale.set(CAKE_XZ, CAKE_Y, CAKE_XZ);
  cakeGroup.add(cake);
  cakes.push({ obj: cake, r, c, baseY });
  const rg = new THREE.Mesh(new THREE.RingGeometry(0.0475, 0.0505, 72), gold);
  rg.rotation.x = -Math.PI / 2;
  rg.position.set(SLOT_X[c], FLOOR_Y + 0.0006, SLOT_Z[r]);
  rg.visible = false;
  rg.userData.sel = false;
  scene.add(rg);
  ringMeshes.push(rg);
  // 點選用的隱形圓柱（避免對 10 萬面的糕餅逐面做射線檢測）
  const px = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 18), new THREE.MeshBasicMaterial({ visible: false }));
  px.position.set(SLOT_X[c], FLOOR_Y + 0.01, SLOT_Z[r]);
  px.userData.idx = cakes.length - 1;
  scene.add(px);
  pickProxies.push(px);
}

/* ───────────── 說明卡（Blender 建模：assets/card.glb，9.7 × 9.7 cm，厚 2.5 mm） ───────────── */
const card = cardGltf.scene;
const cardMeshes = [];
card.traverse((o) => {
  if (!o.isMesh) return;
  o.castShadow = o.receiveShadow = true;
  o.userData.slot = o.material.name;
  cardMeshes.push(o);
});
const CARD_REST = new THREE.Vector3(0, FLOOR_Y + 0.0004, 0);
card.position.copy(CARD_REST);
scene.add(card);
const boxMeshes = [];
box.traverse((o) => { if (o.isMesh) boxMeshes.push(o); });

const SERIF = '"Noto Serif TC","Source Han Serif TC","Noto Serif CJK TC","Songti TC","PMingLiU","MingLiU",serif';
const CS = 1024;
function canvasOf() { const cv = document.createElement('canvas'); cv.width = cv.height = CS; return [cv, cv.getContext('2d')]; }
function toTex(cv) {
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;                 // glTF 的 UV 原點在左上
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tex;
}
function drawFront(t) {
  const [cv, g] = canvasOf();
  g.fillStyle = '#f7f2e7'; g.fillRect(0, 0, CS, CS);
  // 上方 20%：說明文字
  g.fillStyle = t.stk; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  g.font = `900 74px ${SERIF}`;
  g.fillText('填寫表單，', 64, 96);
  g.fillText('把思念傳向彼方', 64, 184);
  // 下方 60%：QR code 色塊（先用純色代替）；中間 20%~40% 留白
  g.fillStyle = t.stk;
  g.fillRect(CS - 64 - 540, CS - 64 - 540, 540, 540);
  return toTex(cv);
}
// 背面圖樣：延用各主題圖示的語彙（青海波＋主題主角）
function waves(g, y0, r, c1, c2) {
  g.save(); g.beginPath(); g.rect(0, y0, CS, CS - y0); g.clip();
  for (let row = 0; row < 14; row++) {
    const cy = y0 + row * r * 0.55;
    for (let col = -1; col < CS / (r * 2) + 2; col++) {
      const cx = col * r * 2 + (row % 2 ? r : 0);
      for (let k = 4; k >= 1; k--) { g.beginPath(); g.arc(cx, cy, r * k / 4, 0, Math.PI * 2); g.fillStyle = k % 2 ? c1 : c2; g.fill(); }
    }
  }
  g.restore();
}
function cloud(g, x, y, s, col) {
  g.fillStyle = col; g.beginPath();
  g.arc(x, y, 46 * s, Math.PI, 0); g.arc(x + 62 * s, y - 14 * s, 62 * s, Math.PI, 0); g.arc(x + 140 * s, y, 42 * s, Math.PI, 0);
  g.lineTo(x + 182 * s, y + 30 * s); g.lineTo(x - 46 * s, y + 30 * s); g.closePath(); g.fill();
}
function blossom(g, cx, cy, R, col, hole) {
  g.fillStyle = col;
  for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * 2 * Math.PI / 5; g.beginPath(); g.arc(cx + Math.cos(a) * R * 0.62, cy + Math.sin(a) * R * 0.62, R * 0.52, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = hole; g.beginPath(); g.arc(cx, cy, R * 0.22, 0, Math.PI * 2); g.fill();
}
function bamboo(g, x, top, w, col, node) {
  g.fillStyle = col; g.fillRect(x, top, w, CS - top);
  g.fillStyle = node;
  for (let y = top + 120; y < CS; y += 170) g.fillRect(x - 4, y, w + 8, 10);
}
function leaf(g, x, y, len, ang, col) {
  g.save(); g.translate(x, y); g.rotate(ang); g.fillStyle = col; g.beginPath(); g.ellipse(len / 2, 0, len / 2, len * 0.1, 0, 0, Math.PI * 2); g.fill(); g.restore();
}
function drawBack(t) {
  const [cv, g] = canvasOf();
  if (t.id === 'spring') {
    g.fillStyle = '#e9a23a'; g.fillRect(0, 0, CS, CS);
    g.fillStyle = '#f8dc8a'; g.beginPath(); g.arc(700, 330, 190, 0, Math.PI * 2); g.fill();
    cloud(g, 120, 250, 1.1, '#fff6e2'); cloud(g, 520, 560, 0.8, '#fff6e2');
    waves(g, 700, 120, '#b83a26', '#e9a23a');
  } else if (t.id === 'custom') {
    g.fillStyle = '#12636d'; g.fillRect(0, 0, CS, CS);
    blossom(g, 512, 360, 260, '#f4c76a', '#12636d');
    g.fillStyle = '#12636d'; g.beginPath(); g.arc(512, 360, 40, 0, Math.PI * 2); g.fill();
    waves(g, 720, 120, '#e08a7e', '#12636d');
  } else if (t.id === 'moon') {
    g.fillStyle = '#14295a'; g.fillRect(0, 0, CS, CS);
    g.fillStyle = '#f0cf86'; g.beginPath(); g.arc(640, 330, 200, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#14295a'; g.beginPath(); g.arc(700, 290, 170, 0, Math.PI * 2); g.fill();      // 月牙
    g.fillStyle = '#ffffff';
    for (const [x, y, w] of [[90, 210, 360], [150, 290, 300], [60, 520, 320], [200, 600, 260]]) { g.beginPath(); g.roundRect(x, y, w, 46, 23); g.fill(); }
    waves(g, 730, 120, '#e9b657', '#14295a');
  } else {
    g.fillStyle = '#f4c960'; g.fillRect(0, 0, CS, CS);
    bamboo(g, 170, 140, 64, '#66683a', '#f4c960'); bamboo(g, 320, 40, 64, '#66683a', '#f4c960'); bamboo(g, 500, 220, 64, '#66683a', '#f4c960'); bamboo(g, 760, 90, 56, '#66683a', '#f4c960');
    leaf(g, 234, 330, 220, -0.5, '#66683a'); leaf(g, 384, 240, 240, -0.35, '#66683a'); leaf(g, 150, 480, 200, Math.PI + 0.5, '#66683a'); leaf(g, 816, 300, 200, -0.4, '#66683a');
    waves(g, 760, 120, '#b8863a', '#f4c960');
  }
  return toTex(cv);
}
const cardTex = {};
function applyCardTextures(t) {
  const c = (cardTex[t.id] ||= { front: drawFront(t), back: drawBack(t) });
  for (const m of cardMeshes) {
    const n = m.userData.slot;
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0 });
    if (n === 'card_front') mat.map = c.front;
    else if (n === 'card_back') mat.map = c.back;
    else mat.color.set('#ddd5c4');
    m.material = mat;
  }
}

/* ───────────── 開闔姿態（盒蓋、後牆、前牆繞 X 軸；父子關係沿用原檔） ───────────── */
const pose = { lid: 0, back: 0, front: 0 };      // 度，正值 = 打開
function applyPose() {
  lid.rotation.set(-rad(pose.lid), 0, 0);
  back.rotation.set(-rad(pose.back), 0, 0);
  front.rotation.set(rad(pose.front), 0, 0);
}
function masterToPose(u) {
  const p1 = easeInOut(clamp01(u / 0.6));
  const p2 = easeInOut(clamp01((u - 0.6) / 0.4));
  pose.lid = 108.8 * p1 - 18.8 * p2;
  pose.back = 90 * p2;
  pose.front = 90 * p2;
}
const master = { v: 0, from: 0, to: 0, t0: 0, dur: 1, running: false };
function tweenMaster(to, dur = 2600) {
  master.from = master.v; master.to = to; master.t0 = performance.now();
  master.dur = dur * Math.max(0.35, Math.abs(to - master.v)); master.running = true;
}
applyPose();
box.updateMatrixWorld(true);

/* ───────────── 撕線封條貼紙 ───────────── */
// 貼紙橫跨「盒蓋前緣 ⇄ 前牆」交界。剖面折線 (z, y)，閉合姿態、已外推 0.3~0.4 mm 避免穿模
const PROF = [[0.1483, 0.0303], [0.1603, 0.0303], [0.1603, 0.0288], [0.1634, 0.0288], [0.1634, 0.0158]];
const CUM = [0, 0.0120, 0.0135, 0.0166, 0.0296];
const LP = 0.0296;                  // 貼紙剖面總長 2.96 cm
const SA = 0.0085, SB = 0.0225;     // 兩條撕線（虛線）位置；中間 1.4 cm 為撕條
const SMID = (SA + SB) / 2;
const XSEAL = 0.125;                // 貼紙貼合範圍 ±12.5 cm（比盒寬 32 cm 短）
const XTAB = 0.15;                  // 拉片末端 ±15 cm，仍在盒寬 ±16 cm 之內
const TABW = XTAB - XSEAL;
const RIB_S = [SA, 0.0120, 0.0135, 0.0166, SB];

function prof(s) {
  s = Math.min(LP, Math.max(0, s));
  let i = 0; while (i < 3 && s > CUM[i + 1]) i++;
  const t = (s - CUM[i]) / (CUM[i + 1] - CUM[i]);
  return [PROF[i][0] + (PROF[i + 1][0] - PROF[i][0]) * t, PROF[i][1] + (PROF[i + 1][1] - PROF[i][1]) * t];
}

function stripGeo(xs, ss, tabs) {
  const nx = xs.length, ns = ss.length;
  const pos = new Float32Array(nx * ns * 3), uv = new Float32Array(nx * ns * 2);
  for (let i = 0; i < nx; i++) for (let j = 0; j < ns; j++) {
    const x = xs[i], s = ss[j];
    let [z, y] = prof(s);
    const idx = i * ns + j;
    pos.set([x, y, z], idx * 3);
    uv.set([(x + XTAB) / (2 * XTAB), 1 - s / LP], idx * 2);
  }
  const index = [];
  for (let i = 0; i < nx - 1; i++) for (let j = 0; j < ns - 1; j++) {
    const a = i * ns + j, b = (i + 1) * ns + j, c = (i + 1) * ns + j + 1, d = i * ns + j + 1;
    index.push(a, b, c, a, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

const NCOL = 120;
const ribXs = Array.from({ length: NCOL + 1 }, (_, i) => -XTAB + (2 * XTAB) * i / NCOL);
const DX = 2 * XTAB / NCOL;
const ROWQ = (RIB_S.length - 1) * 6;     // 每一欄的索引數

const tearMat = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0, side: THREE.DoubleSide, transparent: true, alphaTest: 0.4, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
const peelMat = tearMat.clone();

const ribbon = new THREE.Mesh(stripGeo(ribXs, RIB_S, true), tearMat);
ribbon.receiveShadow = true;
scene.add(ribbon);

// 上緣（貼在盒蓋）、下緣（貼在前牆）：留在原處，並跟著各自的部件轉動
function marginPiece(parent, s0, s1) {
  const g = stripGeo([-XSEAL, XSEAL], [s0, s1], false);
  g.applyMatrix4(parent.matrixWorld.clone().invert());
  const m = new THREE.Mesh(g, tearMat);
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
marginPiece(lid, 0, SA);
marginPiece(front, SB, LP);

// 被撕下的條：動態網格，沿曲線從撕開點延伸到手
const PK = 44, PR = RIB_S.length;
const peelGeo = new THREE.BufferGeometry();
peelGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((PK + 1) * PR * 3), 3));
peelGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((PK + 1) * PR * 2), 2));
{
  const idx = [];
  for (let k = 0; k < PK; k++) for (let j = 0; j < PR - 1; j++) {
    const a = k * PR + j, b = (k + 1) * PR + j, c = (k + 1) * PR + j + 1, d = k * PR + j + 1;
    idx.push(a, b, c, a, c, d);
  }
  peelGeo.setIndex(idx);
}
const peeled = new THREE.Mesh(peelGeo, peelMat);
peeled.frustumCulled = false;
peeled.visible = false;
scene.add(peeled);

/* 貼紙貼圖：依主題配色重新繪製（一張圖含上緣、撕條、下緣與兩端拉片） */
function makeTearTexture(t) {
  const PPM = 10000;
  const W = Math.round(2 * XTAB * PPM), H = Math.round(LP * PPM);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const X = (x) => (x + XTAB) * PPM, Y = (s) => s * PPM;
  g.clearRect(0, 0, W, H);

  const rr = 46;
  const shape = new Path2D();
  shape.rect(X(-XSEAL), 0, X(XSEAL) - X(-XSEAL), H);
  shape.moveTo(X(-XSEAL), Y(SA)); shape.lineTo(rr, Y(SA)); shape.arcTo(0, Y(SA), 0, Y(SA) + rr, rr);
  shape.lineTo(0, Y(SB) - rr); shape.arcTo(0, Y(SB), rr, Y(SB), rr); shape.lineTo(X(-XSEAL), Y(SB)); shape.closePath();
  shape.moveTo(X(XSEAL), Y(SA)); shape.lineTo(W - rr, Y(SA)); shape.arcTo(W, Y(SA), W, Y(SA) + rr, rr);
  shape.lineTo(W, Y(SB) - rr); shape.arcTo(W, Y(SB), W - rr, Y(SB), rr); shape.lineTo(X(XSEAL), Y(SB)); shape.closePath();
  g.save(); g.clip(shape);
  g.fillStyle = t.stk; g.fillRect(0, 0, W, H);
  g.fillStyle = t.rib; g.fillRect(0, Y(SA), W, Y(SB) - Y(SA));
  g.strokeStyle = t.txt; g.globalAlpha = 0.85; g.lineWidth = 4; g.setLineDash([16, 11]);
  for (const s of [SA, SB]) { g.beginPath(); g.moveTo(0, Y(s)); g.lineTo(W, Y(s)); g.stroke(); }
  g.setLineDash([]); g.globalAlpha = 1;
  const fy = Y((0.0166 + SB) / 2) + 2;
  g.textBaseline = 'middle'; g.textAlign = 'left';
  const font = (px, w = 700) => `${w} ${px}px "Microsoft JhengHei","PingFang TC","Noto Sans TC","Noto Sans CJK TC",sans-serif`;
  const label = ['◀ ', '沿虛線撕開 ', 'TEAR OPEN', ' ▶'];
  g.font = font(32);
  let total = 0; for (const s of label) total += g.measureText(s).width;
  for (const cx of [-0.083, -0.028, 0.028, 0.083]) {
    let x = X(cx) - total / 2;
    label.forEach((s, i) => { g.fillStyle = t.txt; g.fillText(s, x, fy); x += g.measureText(s).width; });
  }
  g.font = font(44, 800); g.fillStyle = t.txt; g.textAlign = 'center';
  g.fillText('拉 ▶', X(-0.1375), Y(SMID)); g.fillText('◀ 拉', X(0.1375), Y(SMID));
  g.restore();

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}
const tearTex = {};
for (const t of THEMES) tearTex[t.id] = makeTearTexture(t);

/* 撕開互動 */
const tear = { pending: false, dir: 0, xt: 0, drag: false, done: false, hand: new THREE.Vector3(), fading: false, fadeT0: 0 };
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const handPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.2);
const tmp = new THREE.Vector3();
// 觸控用的隱形放大命中區：兩端拉片、以及被撕下那條的「手」（手指比滑鼠粗，原本的拉片只有 2.5×1.4 cm）
const hitMat = new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide });
const tabL = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.07), hitMat);
const tabR = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.07), hitMat);
tabL.position.set(-0.15, 0.0235, 0.165); tabR.position.set(0.15, 0.0235, 0.165);
scene.add(tabL, tabR);
const handProxy = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), hitMat);
scene.add(handProxy);

function setNdc(e) {
  const r = canvas.getBoundingClientRect();
  ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
}
function pickTargets() {
  const list = [];
  if (!tear.done && !tear.pending) { if (tear.dir) list.push(peeled, handProxy); else list.push(ribbon, tabL, tabR); }
  return list;
}
function setHint() {
  let step, text;
  if (cardS.mode === 'held' || cardS.mode === 'up') { step = '04　說明卡'; text = '拖曳旋轉卡片，點空白處放回。'; }
  else if (tear.pending) { step = '00　封存中'; text = '盒蓋闔上後，撕線貼紙會貼回。'; }
  else if (tear.done) { step = '03　開啟'; text = '封條已撕開，禮盒完全展開。'; }
  else if (tear.dir) { step = '02　撕開'; text = '沿著撕線，繼續拉向另一端。'; }
  else { step = '01　封存'; text = '抓住盒蓋前緣貼紙左端或右端的拉片，沿撕線拉開。'; }
  $('stepNo').textContent = step; $('hintText').textContent = text;
  $('btnReseal').classList.toggle('on', tear.done);
}

canvas.addEventListener('pointerdown', (e) => {
  if (tear.done || tear.pending || e.button !== 0) return;
  setNdc(e);
  const hit = ray.intersectObjects(pickTargets(), false)[0];
  if (!hit) return;
  if (!tear.dir) {
    if (hit.object !== tabL && hit.object !== tabR && Math.abs(hit.point.x) < XSEAL - 0.01) return;       // 只能從兩端拉片起撕
    tear.dir = (hit.object === tabL || (hit.object !== tabR && hit.point.x < 0)) ? 1 : -1;
    tear.xt = tear.dir > 0 ? -XSEAL : XSEAL;
    tear.hand.set(hit.point.x, hit.point.y, 0.2);
    peeled.visible = true;
    setHint();
  } else if (hit.object !== peeled && hit.object !== handProxy) return;
  tear.drag = true;
  controls.enabled = false;
  canvas.setPointerCapture(e.pointerId);
  canvas.style.cursor = 'grabbing';
  e.stopImmediatePropagation();
}, { capture: true });

canvas.addEventListener('pointermove', (e) => {
  setNdc(e);
  if (tear.drag) {
    if (ray.ray.intersectPlane(handPlane, tmp)) {
      tear.hand.set(tmp.x, Math.min(0.26, Math.max(0.004, tmp.y)), 0.2);
      if (tear.dir > 0) tear.xt = Math.max(tear.xt, Math.min(XSEAL, tmp.x));      // 撕開點只前進、不倒退
      else tear.xt = Math.min(tear.xt, Math.max(-XSEAL, tmp.x));
    }
  } else if (!tear.done) {
    const hit = ray.intersectObjects(pickTargets(), false)[0];
    const ok = hit && (tear.dir ? (hit.object === peeled || hit.object === handProxy) : (hit.object === tabL || hit.object === tabR || Math.abs(hit.point.x) >= XSEAL - 0.01));
    canvas.style.cursor = ok ? 'grab' : '';
  }
});
const endDrag = () => {
  if (!tear.drag) return;
  tear.drag = false; controls.enabled = true; canvas.style.cursor = '';
  if (!tear.done && tear.dir && Math.abs(tear.xt) > XSEAL - 0.006) completeTear();
};
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);

function completeTear() {
  tear.done = true;
  tear.xt = tear.dir > 0 ? XSEAL : -XSEAL;
  tear.fading = true; tear.fadeT0 = performance.now();
  setHint();
  setTimeout(() => tweenMaster(1), 500);
}

function showSeal() {
  tear.pending = false;
  ribbon.visible = true;
  ribbon.geometry.setDrawRange(0, Infinity);
  setHint();
}
// 重新封上：先把盒子闔好（instant=true 則立即），盒蓋蓋好之後撕線貼紙才出現
function reseal(instant = false) {
  releaseCard(true);
  tear.dir = 0; tear.drag = false; tear.done = false; tear.fading = false;
  peeled.visible = false; peelMat.opacity = 1;
  controls.enabled = true; canvas.style.cursor = '';
  if (instant || master.v === 0) {
    master.running = false; master.v = 0; masterToPose(0); applyPose();
    showSeal();
  } else {
    tear.pending = true; ribbon.visible = false;
    tweenMaster(0, 2000);
    setHint();
  }
}
$('btnReseal').onclick = () => reseal();

// 每幀：更新撕條可見範圍與被撕下那條的形狀
const _S = new THREE.Vector3(), _C = new THREE.Vector3(), _H = new THREE.Vector3(), _T = new THREE.Vector3(), _P = new THREE.Vector3(), _prev = new THREE.Vector3();
const W0 = new THREE.Vector3(0, -1, 0);
function updateTear(now) {
  if (!tear.dir) return;
  const dir = tear.dir;
  if (tear.done) {
    ribbon.geometry.setDrawRange(0, 0);       // 撕完：貼在盒上的撕條全部移除（含另一端的拉片）
  } else if (dir > 0) {
    const start = Math.min(NCOL, Math.ceil((tear.xt + XTAB - 1e-6) / DX));
    ribbon.geometry.setDrawRange(start * ROWQ, (NCOL - start) * ROWQ);
  } else {
    const count = Math.max(0, Math.floor((tear.xt + XTAB + 1e-6) / DX));
    ribbon.geometry.setDrawRange(0, count * ROWQ);
  }
  let target;
  if (tear.drag) target = tear.hand;
  else if (tear.fading) target = _H.set(tear.xt - dir * 0.03, 0.002, 0.23);
  else target = _H.set(tear.xt - dir * 0.025, 0.014, 0.19);
  if (!tear.drag) tear.hand.lerp(target, 0.12);
  const hand = tear.hand;
  handProxy.position.copy(hand);

  const [zm, ym] = prof(SMID);
  _S.set(tear.xt, ym, zm);
  const dist = _S.distanceTo(hand);
  _C.copy(_S).lerp(hand, 0.5); _C.y += 0.018 + dist * 0.15; _C.z += 0.03;
  const pos = peelGeo.attributes.position, uv = peelGeo.attributes.uv;
  let arc = 0;
  const uS = (tear.xt + XTAB) / (2 * XTAB);
  for (let k = 0; k <= PK; k++) {
    const u = k / PK;
    _P.set(0, 0, 0).addScaledVector(_S, (1 - u) * (1 - u)).addScaledVector(_C, 2 * u * (1 - u)).addScaledVector(hand, u * u);
    _T.set(0, 0, 0).addScaledVector(_S, -2 * (1 - u)).addScaledVector(_C, 2 * (1 - 2 * u)).addScaledVector(hand, 2 * u).normalize();
    if (k) arc += _P.distanceTo(_prev);
    _prev.copy(_P);
    const w = W0.clone().addScaledVector(_T, -W0.dot(_T)).normalize();
    const f = smooth(0, 0.14, u);
    for (let j = 0; j < PR; j++) {
      const off = RIB_S[j] - SMID;
      const [zj, yj] = prof(RIB_S[j]);
      pos.setXYZ(k * PR + j,
        _P.x + f * w.x * off,
        _P.y + (1 - f) * (yj - ym) + f * w.y * off,
        _P.z + (1 - f) * (zj - zm) + f * w.z * off);
      uv.setXY(k * PR + j, uS - dir * arc / (2 * XTAB), 1 - RIB_S[j] / LP);
    }
  }
  pos.needsUpdate = true; uv.needsUpdate = true;
  peelGeo.computeVertexNormals();
  peelGeo.computeBoundingSphere();      // 動態網格：每幀更新，射線才點得到

  if (tear.fading) {
    const p = clamp01((now - tear.fadeT0) / 1100);
    peelMat.opacity = 1 - p;
    if (p >= 1) { peeled.visible = false; tear.fading = false; ribbon.geometry.setDrawRange(0, 0); }
  }
}


/* ───────────── 說明卡互動：點選拿起 → 拖曳旋轉 → 點空白處飛回；點糕餅顯示口味 ───────────── */
const cardS = { mode: 'rest', t0: 0, dur: 1, p0: new THREE.Vector3(), q0: new THREE.Quaternion(), s0: 1, scale: 1, dragging: false, last: { x: 0, y: 0 }, vel: { x: 0, y: 0 } };
let tagIdx = -1;
let CARD_DIST = 0.28;
const _fwd = new THREE.Vector3(), _R = new THREE.Vector3(), _U = new THREE.Vector3(), _Z = new THREE.Vector3(), _m = new THREE.Matrix4(), _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion();
const IDQ = new THREE.Quaternion();

function heldPose(outPos, outQuat) {
  camera.updateMatrixWorld();
  camera.matrixWorld.extractBasis(_R, _U, _Z);
  _fwd.copy(_Z).negate();
  outPos.copy(camera.position).addScaledVector(_fwd, CARD_DIST);
  // 卡片區域座標：x=右、y=正面法線（朝向鏡頭）、z=向下（卡片上緣在 -z）
  _m.makeBasis(_R, _Z, _U.clone().negate());
  outQuat.setFromRotationMatrix(_m);
}
const isOpen = () => pose.lid > 60 && !master.running;
function cardHit() { setNdc_cached(); return ray.intersectObjects(cardMeshes, false)[0]; }
let _lastEvt = null;
function setNdc_cached() { if (_lastEvt) setNdc(_lastEvt); }

function pickCard() {
  if (cardS.mode !== 'rest') return;
  cardS.mode = 'up'; cardS.t0 = performance.now(); cardS.dur = 750;
  cardS.p0.copy(card.position); cardS.q0.copy(card.quaternion); cardS.s0 = card.scale.x;
  cardS.scale = 1; cardS.vel.x = cardS.vel.y = 0;
  controls.enabled = false;
  setHint();
}
function releaseCard(instant = false) {
  if (cardS.mode === 'rest' || cardS.mode === 'down') { if (!instant) return; }
  cardS.dragging = false;
  if (instant) {
    cardS.mode = 'rest'; card.position.copy(CARD_REST); card.quaternion.copy(IDQ); card.scale.setScalar(1);
    controls.enabled = true; setHint(); return;
  }
  cardS.mode = 'down'; cardS.t0 = performance.now(); cardS.dur = 850;
  cardS.p0.copy(card.position); cardS.q0.copy(card.quaternion); cardS.s0 = card.scale.x;
  controls.enabled = true;
  setHint();
}
function updateCard(now) {
  const shade = cardS.mode === 'rest' || cardS.mode === 'down';
  for (const m of cardMeshes) m.castShadow = shade;        // 拿在手上時不在盒上投影
  if (cardS.mode === 'up') {
    const p = clamp01((now - cardS.t0) / cardS.dur), e = easeInOut(p);
    const target = new THREE.Vector3(); heldPose(target, _qa);
    card.position.lerpVectors(cardS.p0, target, e); card.position.y += Math.sin(Math.PI * e) * 0.04;
    card.quaternion.slerpQuaternions(cardS.q0, _qa, e);
    card.scale.setScalar(cardS.s0 + (cardS.scale - cardS.s0) * e);
    if (p >= 1) cardS.mode = 'held';
  } else if (cardS.mode === 'held') {
    const target = new THREE.Vector3(); heldPose(target, _qa);
    card.position.copy(target);
    card.scale.setScalar(cardS.scale);
    if (!cardS.dragging && (Math.abs(cardS.vel.x) > 1e-4 || Math.abs(cardS.vel.y) > 1e-4)) {
      applySpin(cardS.vel.x, cardS.vel.y);
      cardS.vel.x *= 0.94; cardS.vel.y *= 0.94;
    }
  } else if (cardS.mode === 'down') {
    const p = clamp01((now - cardS.t0) / cardS.dur), e = easeInOut(p);
    card.position.lerpVectors(cardS.p0, CARD_REST, e); card.position.y += Math.sin(Math.PI * e) * 0.05;
    card.quaternion.slerpQuaternions(cardS.q0, IDQ, e);
    card.scale.setScalar(cardS.s0 + (1 - cardS.s0) * e);
    if (p >= 1) { cardS.mode = 'rest'; card.position.copy(CARD_REST); card.quaternion.copy(IDQ); card.scale.setScalar(1); }
  }
}
function applySpin(dx, dy) {                          // 依螢幕方向旋轉：左右 → 繞鏡頭上方向，上下 → 繞鏡頭右方向
  camera.matrixWorld.extractBasis(_R, _U, _Z);
  _qa.setFromAxisAngle(_U, dx); _qb.setFromAxisAngle(_R, dy);
  card.quaternion.premultiply(_qa).premultiply(_qb);
}

function pickables() { return [...pickProxies, ...cardMeshes, ...boxMeshes]; }
function clickCake(idx) {
  const ck = cakes[idx], k = theme.layout[ck.r][ck.c];
  if (selFlavor === k && tagIdx === idx) selectFlavor(null); else selectFlavor(k, idx);
}

let down = null;
const ptrs = new Map();                                       // 觸控：記錄手指，用於雙指縮放說明卡
const pinchDist = () => { const [a, b] = [...ptrs.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
canvas.addEventListener('pointerdown', (e) => {
  _lastEvt = e;
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 2 && cardS.mode === 'held') { cardS.pinch0 = pinchDist(); cardS.scale0 = cardS.scale; cardS.dragging = false; cardS.pinched = true; down = null; return; }
  down = { x: e.clientX, y: e.clientY };
  if (cardS.mode === 'held' && e.button === 0) {
    setNdc(e);
    if (ray.intersectObjects(cardMeshes, false)[0]) {
      cardS.dragging = true; cardS.last = { x: e.clientX, y: e.clientY }; cardS.vel.x = cardS.vel.y = 0;
      canvas.setPointerCapture(e.pointerId); canvas.style.cursor = 'grabbing';
    }
  }
});
canvas.addEventListener('pointermove', (e) => {
  _lastEvt = e;
  if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (cardS.mode === 'held' && ptrs.size === 2 && cardS.pinch0) {
    cardS.scale = Math.min(1.7, Math.max(0.7, cardS.scale0 * pinchDist() / cardS.pinch0));
    return;
  }
  if (cardS.dragging) {
    const dx = (e.clientX - cardS.last.x) * 0.012, dy = (e.clientY - cardS.last.y) * 0.012;
    cardS.last = { x: e.clientX, y: e.clientY };
    applySpin(dx, dy);
    const cl = (v) => Math.max(-0.08, Math.min(0.08, v));      // 慣性上限，避免快速甩動後轉不停
    cardS.vel.x = cl(dx); cardS.vel.y = cl(dy);
    return;
  }
  if (tear.drag) return;
  if (cardS.mode === 'held') { setNdc(e); canvas.style.cursor = ray.intersectObjects(cardMeshes, false)[0] ? 'grab' : 'default'; return; }
  if (tear.done && cardS.mode === 'rest' && isOpen()) {
    setNdc(e);
    const h = ray.intersectObjects(pickables(), false)[0];
    canvas.style.cursor = h && (h.object.userData.idx !== undefined || cardMeshes.includes(h.object)) ? 'pointer' : '';
  }
});
const endPtr = (e) => { ptrs.delete(e.pointerId); if (ptrs.size === 0) { cardS.pinched = false; cardS.pinch0 = 0; } };
canvas.addEventListener('pointercancel', endPtr);
canvas.addEventListener('pointerup', (e) => {
  _lastEvt = e;
  const wasPinch = cardS.pinched;
  endPtr(e);
  if (wasPinch) return;
  if (cardS.dragging) { cardS.dragging = false; canvas.style.cursor = 'grab'; return; }
  if (!down || e.button !== 0) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5;
  down = null;
  if (moved || tear.drag) return;
  setNdc(e);
  if (cardS.mode === 'held') { if (!ray.intersectObjects(cardMeshes, false)[0]) releaseCard(); return; }   // 點空白處 → 飛回
  if (!(tear.done && cardS.mode === 'rest' && isOpen())) return;
  const h = ray.intersectObjects(pickables(), false)[0];
  if (!h) return;
  if (cardMeshes.includes(h.object)) pickCard();
  else if (h.object.userData.idx !== undefined) clickCake(h.object.userData.idx);
});
addEventListener('keydown', (e) => { if (e.key === 'Escape') releaseCard(); });
canvas.addEventListener('wheel', (e) => {
  if (cardS.mode !== 'held') return;
  e.preventDefault(); e.stopPropagation();
  cardS.scale = Math.min(1.7, Math.max(0.7, cardS.scale * (e.deltaY > 0 ? 0.93 : 1.07)));
}, { passive: false, capture: true });
// 點右欄／左下說明：卡片先飛回
$('col').addEventListener('pointerdown', () => releaseCard(), true);
$('guide').addEventListener('pointerdown', () => releaseCard(), true);

// 糕餅口味標籤：跟著被點選的糕餅（細線指向糕餅，不加底框）
const _tp = new THREE.Vector3();
function updateTag() {
  const tag = $('tag');
  if (tagIdx < 0 || !selFlavor || pose.lid < 60 || cardS.mode !== 'rest') { tag.style.display = 'none'; return; }
  const ck = cakes[tagIdx];
  _tp.set(SLOT_X[ck.c], ck.obj.position.y + 0.02 * CAKE_Y + 0.012, SLOT_Z[ck.r]).project(camera);
  if (_tp.z > 1) { tag.style.display = 'none'; return; }
  tag.style.display = 'block';
  tag.style.left = ((_tp.x * 0.5 + 0.5) * canvas.clientWidth) + 'px';
  tag.style.top = ((-_tp.y * 0.5 + 0.5) * canvas.clientHeight) + 'px';
}

/* ───────────── 主題 / 盒蓋圖示貼紙 ───────────── */
let sticker = null, stickerAnim = null, theme = null, selFlavor = null;

function makeIconSticker(t) {
  const tex = thumbTex[t.id];
  const aspect = tex.image.width / tex.image.height;
  const mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(STICKER_H * aspect, STICKER_H), mat);
  m.rotation.x = -Math.PI / 2; m.receiveShadow = true;
  return m;
}

function setTheme(id) {
  const t = THEMES.find((x) => x.id === id);
  if (theme === t) return;
  const first = !theme;
  theme = t;
  releaseCard(true);
  if (!first && (tear.dir || tear.done || tear.pending || master.v > 0)) reseal(true);   // 換主題：禮盒回到尚未撕開的狀態
  document.querySelectorAll('.theme').forEach((b) => b.setAttribute('aria-pressed', b.dataset.id === id));
  const root = document.documentElement.style;
  root.setProperty('--bg', t.bg); root.setProperty('--accent', t.accent);
  $('themeName').textContent = t.name;
  $('themeSub').textContent = t.id === 'custom' ? '禮盒　年度精選　八入　附說明卡' : '禮盒　八入　附說明卡';

  tearMat.map = tearTex[t.id]; tearMat.needsUpdate = true;
  peelMat.map = tearTex[t.id]; peelMat.needsUpdate = true;

  if (sticker) { sticker.parent?.remove(sticker); sticker.material.dispose(); sticker.geometry.dispose(); }
  sticker = makeIconSticker(t);
  lid.geometry.computeBoundingBox();
  const bb = lid.geometry.boundingBox;
  const topY = bb.max.y + 0.0003;
  sticker.position.set((bb.min.x + bb.max.x) / 2, topY, (bb.min.z + bb.max.z) / 2 - 0.01);   // 直接貼在盒蓋上，換主題時立即切換、不做動畫
  lid.add(sticker);
  stickerAnim = null;

  applyCardTextures(t);
  buildFlavors();
  selectFlavor(null);
}

function buildFlavors() {
  const counts = {};
  theme.layout.flat().filter((k) => k !== 'card').forEach((k) => { counts[k] = (counts[k] || 0) + 1; });
  const order = Object.keys(counts).sort((a, b) => (FLAVORS[b].limited ? 1 : 0) - (FLAVORS[a].limited ? 1 : 0));
  const ul = $('flavors'); ul.innerHTML = '';
  for (const k of order) {
    const f = FLAVORS[k];
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.className = 'flavor'; b.dataset.key = k; b.setAttribute('aria-pressed', 'false');
    b.innerHTML = `<span><span class="nm">${f.name}</span>${f.limited ? '<em>限定</em>' : ''}</span><span class="n">${counts[k]}</span>`;
    b.onclick = () => selectFlavor(selFlavor === k ? null : k);
    li.appendChild(b); ul.appendChild(li);
  }
}
function selectFlavor(k, idx = -1) {
  selFlavor = k; tagIdx = k ? idx : -1;
  const tag = $('tag');
  if (k && idx >= 0) { const f = FLAVORS[k]; tag.innerHTML = `<b>${f.name}</b>${f.limited ? '<em>限定</em>' : ''}`; } else tag.style.display = 'none';
  document.querySelectorAll('.flavor').forEach((b) => b.setAttribute('aria-pressed', b.dataset.key === k));
  cakes.forEach((ck, i) => { ringMeshes[i].userData.sel = !!k && theme.layout[ck.r][ck.c] === k; });
  if (k) showViewer(k); else hideViewer();
  if (k && mqSheet.matches && !colEl.classList.contains('open')) { colEl.classList.add('open'); colEl.scrollTop = 0; }   // 手機直式：選了口味就展開抽屜，切面在最上面
  updateToggle();
}

/* ───────────── 口味切面小視窗（與主畫面共用同一個 WebGL，以 scissor 畫在面板位置） ───────────── */
const vc = $('vc');
const vscene = new THREE.Scene();
vscene.environment = scene.environment;
vscene.environmentIntensity = 0.75;
{
  const l = new THREE.DirectionalLight(0xfff1dc, 2.2); l.position.set(0.2, 0.5, 0.4); vscene.add(l);
  vscene.add(new THREE.HemisphereLight(0xffffff, 0xd9c7a8, 0.5));
}
const vcam = new THREE.PerspectiveCamera(30, 2, 0.01, 5);
const vctl = new OrbitControls(vcam, vc);
const VHOME = () => { vcam.position.set(0, 0.11, 0.23); vctl.target.set(0, 0.012, 0); vctl.update(); };
VHOME();
vctl.enableDamping = true; vctl.zoomToCursor = true; vctl.minDistance = 0.08; vctl.maxDistance = 1;
let vroot = null, viewerOn = false;
const vcache = {};
const vmsg = $('vcMsg');
async function showViewer(k) {
  $('viewerBox').classList.add('on');
  $('viewerName').textContent = FLAVORS[k].name;
  viewerOn = true;
  if (vroot) { vscene.remove(vroot); vroot = null; }
  vmsg.textContent = '載入切面中…'; vmsg.style.display = 'block';
  try {
    const gl = await (vcache[k] ||= gltfLoader.loadAsync(A(FLAVORS[k].cut)));
    if (selFlavor !== k) return;
    vroot = gl.scene.clone(true);
    vscene.add(vroot);
    VHOME();
    vmsg.style.display = 'none';
    $('viewerBox').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  } catch (err) {
    delete vcache[k];                                  // 失敗不快取，下次點選會重試
    console.error('切面載入失敗', k, err);
    if (selFlavor === k) vmsg.textContent = '切面載入失敗，請再點一次口味重試';
  }
}
function hideViewer() { viewerOn = false; $('viewerBox').classList.remove('on'); }
$('viewerClose').onclick = () => selectFlavor(null);
function resizeViewer() {
  const r = vc.getBoundingClientRect();
  if (r.width && r.height) { vcam.aspect = r.width / r.height; vcam.updateProjectionMatrix(); }
}
const _sz = new THREE.Vector2();
function renderViewer() {
  const r = vc.getBoundingClientRect();
  if (!viewerOn || !vroot || r.width < 2 || r.height < 2) return;
  const cr = canvas.getBoundingClientRect(), col = $('col').getBoundingClientRect();
  renderer.getSize(_sz);
  const kx = _sz.x / cr.width, ky = _sz.y / cr.height;           // CSS 像素 → 畫布座標（手機網址列伸縮時兩者可能不同）
  const l = Math.max(r.left, col.left), t = Math.max(r.top, col.top), rt = Math.min(r.right, col.right), b = Math.min(r.bottom, col.bottom);
  if (rt - l < 2 || b - t < 2) return;                          // 只畫在欄位可見範圍內（欄位捲動時不外溢）
  renderer.setScissorTest(true);
  renderer.setViewport((r.left - cr.left) * kx, (cr.bottom - r.bottom) * ky, r.width * kx, r.height * ky);
  renderer.setScissor((l - cr.left) * kx, (cr.bottom - b) * ky, (rt - l) * kx, (b - t) * ky);
  renderer.setClearColor(0xffffff, 0.3);
  renderer.clear();
  vctl.update();
  renderer.render(vscene, vcam);
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, _sz.x, _sz.y);
  renderer.setClearColor(0x000000, 0);
}
// 主畫面：直式手機只畫在抽屜上方，抽屜區域留給切面視窗（抽屜本身不鋪底色，否則會蓋住切面）
function renderMain() {
  if (mqSheet.matches) {
    const cr = canvas.getBoundingClientRect(), col = $('col').getBoundingClientRect();
    renderer.getSize(_sz);
    const ky = _sz.y / cr.height;
    renderer.setScissorTest(true);
    renderer.setViewport(0, 0, _sz.x, _sz.y);
    renderer.setScissor(0, (cr.bottom - col.top) * ky, _sz.x, Math.max(1, (col.top - cr.top) * ky));
  }
  renderer.render(scene, camera);
  renderer.setScissorTest(false);
}

/* ───────────── UI ───────────── */
THEMES.forEach((t, i) => {
  const li = document.createElement('li');
  const b = document.createElement('button');
  b.className = 'theme'; b.dataset.id = t.id; b.setAttribute('aria-pressed', 'false');
  b.innerHTML = `<span class="no">0${i + 1}</span><img src="${t.img}" alt=""><span class="nm">${t.name}</span>`;
  b.onclick = () => setTheme(t.id);
  li.appendChild(b); $('themes').appendChild(li);
});

/* ───────────── 版面與相機適配（桌機／手機直式抽屜／手機橫式側欄） ───────────── */
let camAnim = null, userMoved = false, lastD = 0, laidOut = false;
const mqSheet = matchMedia('(max-width: 900px) and (orientation: portrait)');
const mqSide = matchMedia('(max-height: 520px) and (orientation: landscape)');
const colEl = $('col'), guideEl = $('guide'), toggle = $('sheetToggle');
const HOME_DIR = new THREE.Vector3(0.02, 0.388, 0.60).normalize();     // 從目標點看向相機的方向（原本的預設視角）
const _p0 = new THREE.Vector3(), _t0 = new THREE.Vector3();
controls.addEventListener('start', () => { _p0.copy(camera.position); _t0.copy(controls.target); });
controls.addEventListener('end', () => {              // 只有鏡頭真的被拖動／縮放過，才算「使用者調整過視角」（點一下不算）
  if (camera.position.distanceTo(_p0) > 0.004 || controls.target.distanceTo(_t0) > 0.004) userMoved = true;
});
function goHome(dur = 900) { camAnim = { t0: performance.now(), dur, p0: camera.position.clone(), tg: controls.target.clone() }; }
$('btnReset').onclick = () => { userMoved = false; layout(); goHome(); };

function updateToggle() {
  const open = colEl.classList.contains('open');
  const label = open ? '收合' : (selFlavor ? FLAVORS[selFlavor].name + '　切面' : '口味與切面');
  toggle.innerHTML = `<span>${label}</span><span>${open ? '－' : '＋'}</span>`;
  toggle.setAttribute('aria-expanded', open);
}
toggle.onclick = () => { colEl.classList.toggle('open'); colEl.scrollTop = 0; updateToggle(); };

// 3D 可用範圍：排除右欄（桌機／橫式）或頂部說明＋底部抽屜（直式）
function freeRect() {
  const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight, cr = colEl.getBoundingClientRect();
  if (mqSheet.matches) { const top = guideEl.getBoundingClientRect().bottom + 6; return { w, h: Math.max(90, cr.top - top), cx: w / 2, cy: top + Math.max(90, cr.top - top) / 2 }; }
  const fw = Math.max(140, cr.left - 8);
  if (mqSide.matches) { const top = guideEl.getBoundingClientRect().bottom + 4, fh = Math.max(90, h - top); return { w: fw, h: fh, cx: fw / 2, cy: top + fh / 2 }; }
  return { w: fw, h, cx: fw / 2, cy: h / 2 };
}
function layout(first = false) {
  const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = mqSheet.matches ? 40 : 32;
  const fr = freeRect();
  const dx = w / 2 - fr.cx, dy = h / 2 - fr.cy;                    // 讓禮盒落在可用範圍的中心
  if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) camera.setViewOffset(w, h, dx, dy, w, h); else camera.clearViewOffset();
  camera.updateProjectionMatrix();

  // 距離：讓 40 cm 寬、38 cm 高的範圍剛好放進可用範圍（桌機維持原本 0.714 m）
  const tn = Math.tan(camera.fov * Math.PI / 360);
  const dFit = Math.max(0.714, 0.43 / (2 * tn * fr.w / h), 0.44 / (2 * tn * fr.h / h));
  HOME.pos.copy(HOME.target).addScaledVector(HOME_DIR, dFit);
  // 拿起說明卡時，卡片佔可用範圍約 78%
  CARD_DIST = Math.max(0.28, 0.0975 / (0.78 * 2 * tn * fr.w / h), 0.097 / (0.78 * 2 * tn * fr.h / h));
  if (first) { camera.position.copy(HOME.pos); controls.target.copy(HOME.target); controls.update(); }
  else if (!userMoved && cardS.mode === 'rest' && Math.abs(dFit - lastD) > 0.01) goHome(700);
  lastD = dFit;
  resizeViewer();
}
function scheduleLayout() { if (laidOut) return; laidOut = true; requestAnimationFrame(() => { laidOut = false; layout(); }); }
addEventListener('resize', scheduleLayout);
mqSheet.addEventListener('change', scheduleLayout);
mqSide.addEventListener('change', scheduleLayout);
new ResizeObserver(scheduleLayout).observe(colEl);
new ResizeObserver(scheduleLayout).observe(guideEl);
updateToggle();
layout(true);

setTheme('spring');
setHint();
$('loading').classList.add('done');

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const now = performance.now();
  const t = clock.getElapsedTime();

  if (master.running) {
    const p = clamp01((now - master.t0) / master.dur);
    master.v = master.from + (master.to - master.from) * easeInOut(p);
    masterToPose(master.v); applyPose();
    if (p >= 1) { master.running = false; if (tear.pending) showSeal(); }
  }
  if (camAnim) {
    const p = easeInOut(clamp01((now - camAnim.t0) / camAnim.dur));
    camera.position.lerpVectors(camAnim.p0, HOME.pos, p);
    controls.target.lerpVectors(camAnim.tg, HOME.target, p);
    if (p >= 1) camAnim = null;
  }
  if (stickerAnim && sticker) {
    const p = clamp01((now - stickerAnim.t0) / stickerAnim.dur);
    const e = easeOutBack(p);
    sticker.position.y = stickerAnim.topY + 0.05 * (1 - e);
    const s = 0.8 + 0.2 * e;
    sticker.scale.set(s, s, s);
    sticker.material.opacity = clamp01(p * 2.2);
    if (p >= 1) { sticker.position.y = stickerAnim.topY; sticker.scale.set(1, 1, 1); sticker.material.opacity = 1; stickerAnim = null; }
  }

  updateTear(now);
  updateCard(now);

  // 盒蓋掀開超過 25° 才顯示位置標示；超過 40° 後被選口味的太陽餅才浮起。
  // 闔上時所有太陽餅一律貼底、不動、不外露。
  const open = smooth(40, 80, pose.lid);
  cakes.forEach((ck, i) => {
    const rg = ringMeshes[i];
    rg.visible = rg.userData.sel && pose.lid > 25;
    const lift = rg.userData.sel ? open * (0.004 + 0.003 * Math.sin(t * 3 + i)) : 0;
    ck.obj.position.y = open === 0 ? ck.baseY : ck.obj.position.y + (ck.baseY + lift - ck.obj.position.y) * 0.15;
  });

  controls.update();
  updateTag();
  renderMain();
  renderViewer();
});
