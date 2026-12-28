/* 白色山丘｜3D 互動走逛
 * 館名一律讀取 js/site-config.js 的 window.MUSEUM_CONFIG
 * 座標：glTF Y 軸向上；+X = 東（大武山方向）、-Z = 北；單位：公尺
 * 下列座標皆由 assets/models/pingtung_zaha_museum_4F.glb 的節點邊界框與建模腳本換算而得。
 */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const CFG = window.MUSEUM_CONFIG || {};
const NAME_ZH = CFG.MUSEUM_NAME_ZH || "白色山丘美術館";
const NAME_EN = CFG.MUSEUM_NAME_EN || "";

document.querySelectorAll("[data-cfg]").forEach((el) => {
  const k = el.getAttribute("data-cfg");
  if (CFG[k]) el.textContent = CFG[k];
});
document.title = "白色山丘｜3D 互動走逛｜" + NAME_ZH + (NAME_EN ? " " + NAME_EN : "");

const $ = (id) => document.getElementById(id);
const EYE = 1.65;
const MODEL_URL = "assets/models/pingtung_zaha_museum_4F.glb";

/* ---------------- 樓層高度（由 GLB 邊界框確認） ---------------- */
const LEVEL_Y = { B1: 0.25, "1F": 4.55, "2F": 9.5, "3F": 14.0 };

/* ---------------- 導覽點 ----------------
 * pos：腳底位置 [x, y, z]；look：視線目標 [x, y, z]
 */
const WAYPOINTS = [
  { id: "plaza", lv: "OUT", group: "戶外", no: "01", name: "主入口大開放廣場", chip: "戶外 · 主入口大開放廣場",
    pos: [-45.5, 4.62, 3.0], look: [-8, 9.0, 0.5] },
  { id: "c1", lv: "OUT", group: "戶外", no: "02", name: "雕塑庭園（《預言》主草坡）", chip: "戶外 · 雕塑庭園（《預言》主草坡）",
    pos: [-40.0, 1.58, -21.0], look: [-30, 6.5, -26.5] },
  { id: "c2", lv: "OUT", group: "戶外", no: "03", name: "流線金屬草坪", chip: "戶外 · 流線金屬草坪",
    pos: [-28.0, 4.31, 13.0], look: [-23, 5.8, 25] },
  { id: "pond", lv: "OUT", group: "戶外", no: "04", name: "東側水岸拱門與生態池", chip: "戶外 · 東側水岸拱門與生態池",
    pos: [34.0, 3.62, 15.0], look: [39, 3.0, 25] },

  { id: "b1_1", lv: "B1", group: "B1 覆土綠丘層", no: "B1-1", name: "大型沉浸投影黑盒主廳", chip: "B1 · B1-1 大型沉浸投影黑盒主廳",
    pos: [-15.5, 0.25, -8.7], look: [4, 2.2, -8.7] },
  { id: "b1_2", lv: "B1", group: "B1 覆土綠丘層", no: "B1-2", name: "AI 聲光裝置暗展廳", chip: "B1 · B1-2 AI 聲光裝置暗展廳",
    pos: [14.0, 0.25, -8.9], look: [27, 2.2, -8.9] },

  { id: "f1_lobby", lv: "1F", group: "1F 廣場主入口層", no: "1F-1", name: "挑高迎賓大廳", chip: "1F · 1F-1 挑高迎賓大廳",
    pos: [-11.5, 4.75, 1.0], look: [8, 7.5, -1] },
  { id: "f1_cafe", lv: "1F", group: "1F 廣場主入口層", no: "1F-3", name: "咖啡與文創區", chip: "1F · 1F-3 咖啡與文創區",
    pos: [4.0, 4.55, 13.0], look: [13, 5.8, 13] },

  { id: "f2_a", lv: "2F", group: "2F 展覽層", no: "2F-1", name: "展廳 A（大型沉浸投影廳）", chip: "2F · 2F-1 展廳 A 大型沉浸投影廳",
    pos: [-17.5, 9.5, -9.8], look: [2, 11.2, -9.8] },
  { id: "f2_b", lv: "2F", group: "2F 展覽層", no: "2F-2", name: "展廳 B（雕塑與 AI 裝置翼）", chip: "2F · 2F-2 展廳 B 雕塑與 AI 裝置翼",
    pos: [-4.5, 9.5, 12.9], look: [10, 11.2, 12.9] },

  { id: "f3_c", lv: "3F", group: "3F 天空展廳層", no: "3F-1", name: "天空展廳 C（大武山全景帷幕）", chip: "3F · 3F-1 天空展廳 C 大武山全景帷幕",
    pos: [8.5, 14.0, -1.0], look: [60, 12, -1] },
];
const WP = Object.fromEntries(WAYPOINTS.map((w) => [w.id, w]));
const FLOOR_DEFAULT = { OUT: "plaza", B1: "b1_1", "1F": "f1_lobby", "2F": "f2_a", "3F": "f3_c" };

/* 各層室內節點（自動帶路用） */
const HUB = {
  B1: [-1.0, 0.25, 3.0],
  "1F": [-1.0, 4.7, 1.0],
  "2F": [-1.0, 9.5, 0.5],
  "3F": [1.0, 14.0, 0.0],
};
const LOBBY_DOOR_OUT = [-24.5, 4.6, 1.5];
const LOBBY_DOOR_IN = [-17.5, 4.7, 1.2];

function levelOfY(y) {
  if (y < 2.6) return "B1";
  if (y < 7.2) return "1F";
  if (y < 11.9) return "2F";
  return "3F";
}

/* ---------------- Renderer / Scene ---------------- */
const stage = $("stage");
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.appendChild(renderer.domElement);
const canvas = renderer.domElement;
canvas.tabIndex = 0;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene();
envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 16, 8), new THREE.MeshBasicMaterial({ color: "#cfd8e0", side: THREE.BackSide })));
const envTex = pmrem.fromScene(envScene, 0.04).texture;
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 4000);
camera.rotation.order = "YXZ";

/* ---------------- Sky dome ---------------- */
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: {
    top: { value: new THREE.Color("#7ea6cf") },
    mid: { value: new THREE.Color("#c9d8e4") },
    bottom: { value: new THREE.Color("#efe6d6") },
    sunDir: { value: new THREE.Vector3(1, 0.3, 0.2).normalize() },
    sunColor: { value: new THREE.Color("#fff1d6") },
    sunGlow: { value: 0.6 },
  },
  vertexShader: "varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
  fragmentShader: [
    "uniform vec3 top; uniform vec3 mid; uniform vec3 bottom; uniform vec3 sunDir; uniform vec3 sunColor; uniform float sunGlow;",
    "varying vec3 vP;",
    "void main(){",
    "  vec3 d = normalize(vP);",
    "  float h = d.y;",
    "  vec3 c = mix(bottom, mid, smoothstep(-0.02, 0.16, h));",
    "  c = mix(c, top, smoothstep(0.14, 0.7, h));",
    "  float s = max(dot(d, normalize(sunDir)), 0.0);",
    "  c += sunColor * (pow(s, 220.0) * 1.6 + pow(s, 7.0) * 0.28 * sunGlow);",
    "  gl_FragColor = vec4(c, 1.0);",
    "}",
  ].join("\n"),
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(1800, 40, 20), skyMat);
sky.frustumCulled = false;
scene.add(sky);

/* ---------------- Distant Dawu mountain (east / southeast) ---------------- */
function ridgeLine(seed, base, amp, sharp) {
  // returns height function of angle-parameter t
  return (t) => {
    let v = 0;
    v += Math.sin(t * 2.1 + seed) * 0.5;
    v += Math.sin(t * 4.7 + seed * 2.3) * 0.28;
    v += Math.sin(t * 9.3 + seed * 0.7) * 0.14;
    v += Math.sin(t * 17.0 + seed * 1.9) * 0.06;
    const peak = Math.pow(Math.max(0, Math.cos((t - seed) * 0.9)), sharp);
    return base + amp * (0.55 + 0.45 * v) + amp * 0.9 * peak;
  };
}
const mountainMats = [];
function mountainBand(radius, fn, color, zShift) {
  const seg = 360;
  const pos = [];
  const idx = [];
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    const x = Math.cos(a) * radius;
    const z = Math.sin(a) * radius + zShift;
    // mountains are taller toward east (+X) and southeast
    const east = Math.max(0, Math.cos(a - 0.35));
    const h = 6 + fn(a * 3.0) * (0.25 + 0.95 * Math.pow(east, 1.4)) ;
    pos.push(x, -4, z, x, h, z);
  }
  for (let i = 0; i < seg; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, fog: true });
  mountainMats.push(m);
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  scene.add(mesh);
}
mountainBand(1500, ridgeLine(0.4, 40, 150, 3.0), "#8d99a8", 0);
mountainBand(1250, ridgeLine(2.2, 20, 105, 2.2), "#74818c", 80);
mountainBand(1000, ridgeLine(4.1, 8, 60, 1.6), "#5f6f66", -60);

/* ---------------- Ground extension ---------------- */
const groundMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.64, 0.71, 0.44), roughness: 1 });
const ground = new THREE.Mesh(new THREE.CircleGeometry(1700, 64), groundMat);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.12;
ground.receiveShadow = true;
scene.add(ground);

scene.fog = new THREE.Fog("#d9dfe2", 260, 1500);

/* ---------------- Lights ---------------- */
const hemi = new THREE.HemisphereLight("#dfeaf5", "#6f7a52", 0.85);
scene.add(hemi);
const sun = new THREE.DirectionalLight("#fff2dc", 2.6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -110; sun.shadow.camera.right = 110;
sun.shadow.camera.top = 110; sun.shadow.camera.bottom = -110;
sun.shadow.camera.near = 10; sun.shadow.camera.far = 420;
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.04;
scene.add(sun);
scene.add(sun.target);

const interiorLights = [];
function addInterior(x, y, z, color, intensity, dist) {
  const l = new THREE.PointLight(color, intensity, dist, 1.6);
  l.position.set(x, y, z);
  l.userData.base = intensity;
  scene.add(l);
  interiorLights.push(l);
}
// positions at gallery centres (GLB bounding boxes)
addInterior(-8, 3.4, -8.7, "#8fa8ff", 60, 34);   // B1-1
addInterior(20, 3.4, -8.9, "#c79bff", 45, 26);   // B1-2
addInterior(-1, 9.0, 1.0, "#ffe2b8", 70, 40);    // 1F lobby
addInterior(8, 7.4, 13.0, "#ffd9a0", 40, 22);    // 1F cafe
addInterior(-8, 12.8, -9.8, "#b9c8ff", 55, 32);  // 2F A
addInterior(2, 12.6, 12.9, "#ffe0b0", 45, 26);   // 2F B
addInterior(17, 17.2, -1.0, "#fff0d8", 60, 32);  // 3F C

/* ---------------- Day / dusk ---------------- */
let dusk = false;
const LIGHT = {
  day: {
    top: "#6f9ccb", mid: "#c6d7e6", bottom: "#f1e8d8", sunColor: "#fff3dc", glow: 0.55,
    sunPos: [120, 95, -70], sunLight: "#fff1d8", sunI: 2.8, hemiSky: "#dfeaf5", hemiGround: "#6f7a52", hemiI: 0.9,
    fog: "#d6dee3", fogNear: 280, fogFar: 1550, exposure: 1.05, interior: 0.35,
    mountains: ["#8d99a8", "#74818c", "#5f6f66"], ground: "#a3b570",
  },
  dusk: {
    top: "#2d3a5c", mid: "#b98a86", bottom: "#f0b27a", sunColor: "#ffd0a0", glow: 1.3,
    sunPos: [-150, 16, 40], sunLight: "#ffb27a", sunI: 1.7, hemiSky: "#a89cc0", hemiGround: "#6a5f4c", hemiI: 0.85,
    fog: "#c9a08c", fogNear: 200, fogFar: 1300, exposure: 1.12, interior: 1.8,
    mountains: ["#5d5870", "#4a485c", "#3d3f45"], ground: "#6d7350",
  },
};
function applyLight(isDusk, instant) {
  dusk = isDusk;
  const L = dusk ? LIGHT.dusk : LIGHT.day;
  skyMat.uniforms.top.value.set(L.top);
  skyMat.uniforms.mid.value.set(L.mid);
  skyMat.uniforms.bottom.value.set(L.bottom);
  skyMat.uniforms.sunColor.value.set(L.sunColor);
  skyMat.uniforms.sunGlow.value = L.glow;
  skyMat.uniforms.sunDir.value.set(...L.sunPos).normalize();
  sun.color.set(L.sunLight);
  sun.intensity = L.sunI;
  sun.position.set(...L.sunPos);
  hemi.color.set(L.hemiSky);
  hemi.groundColor.set(L.hemiGround);
  hemi.intensity = L.hemiI;
  scene.fog.color.set(L.fog);
  scene.fog.near = L.fogNear;
  scene.fog.far = L.fogFar;
  renderer.toneMappingExposure = L.exposure;
  interiorLights.forEach((l) => { l.intensity = l.userData.base * L.interior; });
  mountainMats.forEach((m, i) => m.color.set(L.mountains[i]));
  groundMat.color.set(L.ground);
  document.querySelectorAll("[data-light-toggle]").forEach((b) => {
    if (b.id === "landLightBtn") b.textContent = dusk ? "日間" : "暮色";
    else b.textContent = dusk ? "切換至日間" : "切換至暮色";
    b.setAttribute("data-short", dusk ? "日間" : "暮色");
  });
  document.body.classList.toggle("is-dusk", dusk);
}
applyLight(false, true);

/* ---------------- Model loading ---------------- */
const loaderEl = $("loader");
const loaderFill = $("loaderFill");
const loaderPct = $("loaderPct");
let modelRoot = null;
const walkable = [];
const obstacles = [];
const roomShells = [];

const WALKABLE_RE = /(grass|farmland|road|shoulder|parking|service|plaza|ramp|pond_edge|slab|terrace|path|bridge|ramp_in|g1_lobby|g1_court)/i;
const OBSTACLE_RE = /(trunk|bench|stone|steel|crystal|arch_sculp|b1_wall|wall_white|core|portal|bus)/i;

function setProgress(p, text) {
  loaderFill.style.width = Math.round(p * 100) + "%";
  loaderPct.textContent = text || ("載入 3D 模型中… " + Math.round(p * 100) + "%");
}

/* 將實心展廳量體轉為可走入的中空展間：保留原色牆面，內側另貼淺色內牆 */
const HOLLOW_RE = /^(21_B1-1|22_B1-2|23_B1-3|24_B1-4|32_1F-2|33_1F-3|35_1F-5|40_2F-1|41_2F-2|51_3F-1)/;
const ROOM_INNER = {
  "21_B1-1": "#1b2036", "22_B1-2": "#232744", "23_B1-3": "#8d8e92", "24_B1-4": "#6f8a94",
  "32_1F-2": "#d9e2ee", "33_1F-3": "#f1e4cc", "35_1F-5": "#3a3d4c",
  "40_2F-1": "#2a3150", "41_2F-2": "#e3e9f1", "51_3F-1": "#eef3f8",
};

function outlineOf(mesh) {
  const pos = mesh.geometry.attributes.position;
  mesh.updateWorldMatrix(true, false);
  const v = new THREE.Vector3();
  let minY = Infinity;
  const pts = [];
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
    pts.push(v.clone());
    if (v.y < minY) minY = v.y;
  }
  let maxY = -Infinity;
  pts.forEach((p) => { if (p.y > maxY) maxY = p.y; });
  const uniq = [];
  pts.forEach((p) => {
    if (Math.abs(p.y - minY) > 0.05) return;
    if (!uniq.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 0.02)) uniq.push(p);
  });
  const cx = uniq.reduce((s, p) => s + p.x, 0) / uniq.length;
  const cz = uniq.reduce((s, p) => s + p.z, 0) / uniq.length;
  uniq.sort((a, b) => Math.atan2(a.z - cz, a.x - cx) - Math.atan2(b.z - cz, b.x - cx));
  return { poly: uniq, y0: minY, y1: maxY, cx, cz };
}

function buildRoomShell(mesh) {
  const { poly, y0, y1, cx, cz } = outlineOf(mesh);
  if (poly.length < 6) return;
  const n = poly.length;
  // 門洞：朝向建築中心 (1, 0) 的一段
  let doorIdx = 0, best = Infinity;
  const eastOpen = mesh.name.startsWith("51_3F-1");
  for (let i = 0; i < n; i++) {
    const mx = (poly[i].x + poly[(i + 1) % n].x) / 2;
    const mz = (poly[i].z + poly[(i + 1) % n].z) / 2;
    const d = eastOpen ? -mx : Math.hypot(mx - 1.0, mz - 0.0);
    if (d < best) { best = d; doorIdx = i; }
  }
  const doorSpan = Math.max(2, Math.round(n * (mesh.name.startsWith("51_3F-1") ? 0.2 : 0.07)));
  const isDoor = (i) => {
    for (let k = -doorSpan; k <= doorSpan; k++) if (((doorIdx + k) % n + n) % n === i) return true;
    return false;
  };
  const key = Object.keys(ROOM_INNER).find((k) => mesh.name.startsWith(k));
  const innerColor = key ? ROOM_INNER[key] : "#e8e6e0";
  const outerMat = mesh.material.clone();
  outerMat.side = THREE.DoubleSide;
  const innerMat = new THREE.MeshStandardMaterial({ color: innerColor, roughness: 0.85, side: THREE.BackSide });
  const positions = [];
  const segs = [];
  for (let i = 0; i < n; i++) {
    if (isDoor(i)) continue;
    const a = poly[i], b = poly[(i + 1) % n];
    segs.push([a.x, a.z, b.x, b.z]);
    // shrink slightly inward for inner face
    const shrink = (p) => {
      const dx = cx - p.x, dz = cz - p.z; const l = Math.hypot(dx, dz) || 1;
      return [p.x + dx / l * 0.06, p.z + dz / l * 0.06];
    };
    const [ax, az] = shrink(a), [bx, bz] = shrink(b);
    positions.push(
      a.x, y0, a.z, b.x, y0, b.z, b.x, y1, b.z,
      a.x, y0, a.z, b.x, y1, b.z, a.x, y1, a.z,
    );
    // store inner separately below
    positions.push(
      ax, y0, az, bx, y0, bz, bx, y1, bz,
      ax, y0, az, bx, y1, bz, ax, y1, az,
    );
  }
  // split outer/inner: interleaved per segment (6 outer verts then 6 inner)
  const outer = [], inner = [];
  for (let s = 0; s < positions.length; s += 36) {
    for (let k = 0; k < 18; k++) outer.push(positions[s + k]);
    for (let k = 18; k < 36; k++) inner.push(positions[s + k]);
  }
  const mk = (arr, mat) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(arr, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
    return m;
  };
  mk(outer, outerMat);
  mk(inner, innerMat);
  // 門楣
  mesh.visible = false;
  roomShells.push({ name: mesh.name, segs, y0, y1 });
}

new GLTFLoader().load(MODEL_URL, (gltf) => {
  modelRoot = gltf.scene;
  const meshes = [];
  modelRoot.traverse((o) => { if (o.isMesh) meshes.push(o); });
  meshes.forEach((m) => {
    const label = (m.name || "") + " " + (m.material && m.material.name || "");
    m.castShadow = !/glass|water|crystal/i.test(label);
    m.receiveShadow = true;
    if (m.material) {
      m.material.side = THREE.DoubleSide;
      if (/steel/i.test(label)) { m.material.metalness = 0.85; m.material.roughness = 0.18; m.material.envMap = envTex; m.material.envMapIntensity = 1.2; m.material.color.set("#dfe4e8"); }
      if (/water/i.test(label)) { m.material.roughness = 0.08; m.material.metalness = 0.2; }
    }
    if (WALKABLE_RE.test(label) && !/roof/i.test(label)) walkable.push(m);
    if (OBSTACLE_RE.test(label)) obstacles.push(m);
    if (HOLLOW_RE.test(m.name)) buildRoomShell(m);
  });
  // 自動縮放：Seed3D 等 AI 生成模型多為正規化 1–2 m 尺度，換算成實際約 95 m 跨度並貼齊地面 y = 0
  {
    const box0 = new THREE.Box3().setFromObject(modelRoot);
    const size0 = box0.getSize(new THREE.Vector3());
    const span0 = Math.max(size0.x, size0.z);
    if (span0 > 0 && span0 < 50) modelRoot.scale.multiplyScalar(95.7 / span0);
    modelRoot.updateMatrixWorld(true);
    const box1 = new THREE.Box3().setFromObject(modelRoot);
    const c = box1.getCenter(new THREE.Vector3());
    modelRoot.position.x -= c.x;
    modelRoot.position.z -= c.z;
    modelRoot.position.y -= box1.min.y;
    modelRoot.updateMatrixWorld(true);
  }
  scene.add(modelRoot);
  setProgress(1, "準備完成");
  onModelReady();
}, (ev) => {
  if (ev.total) setProgress(Math.min(0.98, ev.loaded / ev.total));
  else setProgress(Math.min(0.9, ev.loaded / 7293052));
}, (err) => {
  console.error(err);
  loaderPct.textContent = "3D 模型載入失敗，請重新整理頁面。";
});

/* ---------------- Controls state ---------------- */
const orbit = new OrbitControls(camera, canvas);
orbit.enableDamping = true;
orbit.dampingFactor = 0.06;
orbit.minDistance = 28;
orbit.maxDistance = 420;
orbit.minPolarAngle = 0.12;
orbit.maxPolarAngle = Math.PI / 2 - 0.04;
orbit.target.set(0, 8, 0);
orbit.enabled = false;

let mode = "landing"; // landing | walk | orbit
let yaw = 0, pitch = 0;
const feet = new THREE.Vector3(-45.5, 4.62, 3.0);
let currentWp = WAYPOINTS[0];
let glide = null;

const keys = new Set();
const joy = { x: 0, y: 0, active: false };

function setLookFromDir(dx, dz) {
  yaw = Math.atan2(-dx, -dz);
}
function applyCameraFromFeet() {
  camera.position.set(feet.x, feet.y + EYE, feet.z);
  camera.rotation.set(pitch, yaw, 0);
}
function lookAtPoint(target) {
  const dx = target[0] - feet.x, dy = target[1] - (feet.y + EYE), dz = target[2] - feet.z;
  yaw = Math.atan2(-dx, -dz);
  pitch = Math.atan2(dy, Math.hypot(dx, dz));
}

/* ---------------- Floor sampling ---------------- */
const downRay = new THREE.Raycaster();
const DOWN = new THREE.Vector3(0, -1, 0);
function groundAt(x, z, fromY) {
  downRay.set(new THREE.Vector3(x, fromY, z), DOWN);
  downRay.far = 30;
  const hits = downRay.intersectObjects(walkable, false);
  for (const h of hits) {
    if (h.point.y <= fromY + 0.01) return h.point.y;
  }
  return null;
}

/* ---------------- Horizontal collision ---------------- */
const sideRay = new THREE.Raycaster();
const wallSegs = [];
function rebuildSegs() {
  wallSegs.length = 0;
  roomShells.forEach((r) => r.segs.forEach((s) => wallSegs.push({ s, y0: r.y0, y1: r.y1 })));
}
function segDist(px, pz, s) {
  const [ax, az, bx, bz] = s;
  const vx = bx - ax, vz = bz - az;
  const L2 = vx * vx + vz * vz || 1;
  let t = ((px - ax) * vx + (pz - az) * vz) / L2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + vx * t), pz - (az + vz * t));
}
const RADIUS = 0.42;
function blocked(nx, nz, fy) {
  // room shell walls
  for (const w of wallSegs) {
    if (fy + 0.3 < w.y0 || fy > w.y1) continue;
    if (segDist(nx, nz, w.s) < RADIUS) return true;
  }
  // mesh obstacles: cast short rays at body height in 4 directions
  const origin = new THREE.Vector3(nx, fy + 1.0, nz);
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (const [dx, dz] of dirs) {
    sideRay.set(origin, new THREE.Vector3(dx, 0, dz));
    sideRay.far = RADIUS;
    if (sideRay.intersectObjects(obstacles, false).length) return true;
  }
  // pond water
  const g = groundAt(nx, nz, fy + 1.2);
  if (g !== null && g < 0.0 && fy < 1.5) return true;
  // site bounds
  if (Math.abs(nx) > 140 || Math.abs(nz) > 120) return true;
  return false;
}

/* ---------------- Movement ---------------- */
function tryMove(dx, dz) {
  const fromY = feet.y + 1.2;
  const cand = [[feet.x + dx, feet.z + dz], [feet.x + dx, feet.z], [feet.x, feet.z + dz]];
  for (const [nx, nz] of cand) {
    if (blocked(nx, nz, feet.y)) continue;
    const g = groundAt(nx, nz, fromY);
    if (g === null) continue;
    const dy = g - feet.y;
    if (dy > 0.6 || dy < -0.75) continue;
    feet.set(nx, g, nz);
    return true;
  }
  return false;
}

/* ---------------- Auto glide ---------------- */
function routeTo(wp) {
  const pts = [];
  const startLevel = levelOfY(feet.y);
  const inside = isInsideBuilding(feet.x, feet.z, feet.y);
  const destInside = wp.lv !== "OUT";
  pts.push([feet.x, feet.y, feet.z]);
  if (inside && destInside) {
    if (startLevel !== wp.lv) {
      pts.push(HUB[startLevel]);
      const order = ["B1", "1F", "2F", "3F"];
      const a = order.indexOf(startLevel), b = order.indexOf(wp.lv);
      const step = a < b ? 1 : -1;
      for (let i = a + step; i !== b; i += step) pts.push(HUB[order[i]]);
      pts.push(HUB[wp.lv]);
    }
  } else if (inside && !destInside) {
    if (startLevel !== "1F") {
      pts.push(HUB[startLevel]);
      const order = ["B1", "1F", "2F", "3F"];
      const a = order.indexOf(startLevel), b = 1;
      const step = a < b ? 1 : -1;
      for (let i = a + step; i !== b; i += step) pts.push(HUB[order[i]]);
      pts.push(HUB["1F"]);
    }
    pts.push(LOBBY_DOOR_IN, LOBBY_DOOR_OUT, [-34, 4.62, 3.0]);
    if (wp.id !== "plaza") pts.push([-40, 4.62, 3.0]);
  } else if (!inside && destInside) {
    if (Math.hypot(feet.x + 37, feet.z - 3) > 14) pts.push([-40, 4.62, 3.0]);
    pts.push(LOBBY_DOOR_OUT, LOBBY_DOOR_IN, HUB["1F"]);
    if (wp.lv !== "1F") {
      const order = ["B1", "1F", "2F", "3F"];
      const a = 1, b = order.indexOf(wp.lv);
      const step = a < b ? 1 : -1;
      for (let i = a + step; i !== b; i += step) pts.push(HUB[order[i]]);
      pts.push(HUB[wp.lv]);
    }
  } else {
    // outdoor to outdoor: via plaza if far
    if (Math.hypot(feet.x - wp.pos[0], feet.z - wp.pos[2]) > 30) pts.push([-40, 4.62, 3.0]);
  }
  pts.push(wp.pos.slice());
  // remove duplicates
  const out = [];
  pts.forEach((p) => {
    const q = out[out.length - 1];
    if (!q || Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) > 0.3) out.push(p);
  });
  return out;
}
function isInsideBuilding(x, z, y) {
  // B1 footprint roughly ellipse cx 2, cz 0, a 36, b 25 ; above ground inside curtain
  const q = ((x - 2) / 36) ** 2 + (z / 25) ** 2;
  if (y < 2.6) return q < 1.05;
  const q1 = ((x - 2) / 34) ** 2 + (z / 23.5) ** 2;
  return q1 < 1.0 && y > 3.5;
}

function startGlide(wp) {
  if (mode !== "walk") enterWalk(false);
  const pts = routeTo(wp);
  if (pts.length < 2) { arrive(wp); return; }
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])), false, "centripetal", 0.5);
  const len = curve.getLength();
  glide = { curve, len, t: 0, wp, speed: Math.max(6, Math.min(16, len / 6)) };
  $("stopBtn").hidden = false;
  setHint("自動帶路中 · 前往 " + wp.name);
  closeModals();
}
function stopGlide(msg) {
  if (!glide) return;
  glide = null;
  $("stopBtn").hidden = true;
  setHint(defaultHint());
  if (msg) flashHint(msg);
}
function arrive(wp) {
  currentWp = wp;
  feet.set(wp.pos[0], wp.pos[1], wp.pos[2]);
  // snap to ground if close
  const g = groundAt(feet.x, feet.z, feet.y + 1.2);
  if (g !== null && Math.abs(g - feet.y) < 2.2) feet.y = g;
  lookAtPoint(wp.look);
  glide = null;
  $("stopBtn").hidden = true;
  $("locText").textContent = wp.chip;
  updateFloorSel(wp.lv);
  setHint(defaultHint());
  highlightMap();
}

/* ---------------- UI helpers ---------------- */
const isTouch = window.matchMedia("(pointer: coarse)").matches || "ontouchstart" in window;
function defaultHint() {
  if (mode === "orbit") return "拖曳環繞 · 滾輪或雙指縮放";
  return isTouch ? "左下搖桿移動 · 滑動畫面上環視" : "WASD 移動 · 拖曳環視 · Shift 快走";
}
function setHint(t) { $("hintBar").textContent = t; }
let flashTimer = 0;
function flashHint(t) {
  setHint(t);
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => setHint(defaultHint()), 1800);
}
function updateFloorSel(lv) {
  document.querySelectorAll("#floorSel button").forEach((b) => b.classList.toggle("is-active", b.dataset.floor === lv));
}

function setMode(next) {
  mode = next;
  document.body.classList.toggle("is-landing", next === "landing");
  document.body.classList.toggle("mode-orbit", next === "orbit");
  document.body.classList.toggle("mode-walk", next === "walk");
  $("hud").hidden = next === "landing";
  $("modeBtn").textContent = next === "orbit" ? "返回步行" : "環繞建築";
  $("orbitBackBtn").hidden = next !== "orbit";
  orbit.enabled = next !== "walk";
  if (next === "orbit") {
    stopGlide();
    orbit.target.set(2, 8, 0);
    setHint(defaultHint());
    $("locText").textContent = "全景 · 環繞建築";
  }
  if (next === "walk") {
    setHint(defaultHint());
    if (currentWp) $("locText").textContent = currentWp.chip;
  }
}
function enterWalk(resetToPlaza) {
  if (resetToPlaza || mode === "landing") {
    const wp = WAYPOINTS[0];
    currentWp = wp;
    feet.set(...wp.pos);
    lookAtPoint(wp.look);
    $("locText").textContent = wp.chip;
    updateFloorSel("OUT");
  } else if (mode === "orbit") {
    // keep current feet
  }
  setMode("walk");
  canvas.focus({ preventScroll: true });
}
function enterOrbit() {
  if (mode === "walk") { /* keep feet */ }
  camera.position.set(-120, 78, 105);
  orbit.target.set(2, 8, 0);
  setMode("orbit");
  orbit.update();
}

/* ---------------- Modals ---------------- */
function openModal(id) { $(id).hidden = false; }
function closeModals() { $("mapModal").hidden = true; $("helpModal").hidden = true; }
document.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", closeModals));
document.querySelectorAll(".modal").forEach((m) => m.addEventListener("click", (e) => { if (e.target === m) closeModals(); }));

/* ---------------- Guide map ---------------- */
let mapLv = "OUT";
// map projection: x east -> right, z south -> down. site x -75..75, z -60..60
function mapXY(x, z) {
  const sx = 160 + x * 1.75;
  const sy = 125 + z * 1.75;
  return [sx, sy];
}
const MAP_SHAPES = {
  OUT: [
    '<ellipse cx="163.5" cy="125" rx="86" ry="72" fill="#cfdcbb" stroke="#9fb48a"/>',
    '<ellipse cx="95" cy="130" rx="27" ry="19" fill="#e6e0d2" stroke="#bdb5a3"/>',
    '<ellipse cx="165" cy="126" rx="60" ry="46" fill="#fbfbf8" stroke="#c9c9c2" stroke-width="1.5"/>',
    '<ellipse cx="232" cy="170" rx="31" ry="21" fill="#a9cdd3" stroke="#7fa9b0"/>',
    '<text x="60" y="30" font-size="9" fill="#666">莒光路</text>',
    '<text x="150" y="22" font-size="9" fill="#666">屏北路一段（北）</text>',
    '<text x="262" y="120" font-size="9" fill="#666">大武山 →</text>',
  ],
  B1: [
    '<ellipse cx="163.5" cy="125" rx="64" ry="45" fill="#d5d6d8" stroke="#8d8f94"/>',
    '<ellipse cx="146" cy="141" rx="27" ry="16" fill="#2a3050" opacity=".85"/>',
    '<ellipse cx="195" cy="141" rx="18" ry="13" fill="#3a3f66" opacity=".85"/>',
    '<ellipse cx="136" cy="106" rx="16" ry="11" fill="#9a9b9f"/>',
    '<ellipse cx="181" cy="104" rx="14" ry="9" fill="#6f8a94"/>',
  ],
  "1F": [
    '<ellipse cx="163.5" cy="125" rx="59" ry="42" fill="#efece3" stroke="#bdb5a3"/>',
    '<ellipse cx="95" cy="130" rx="27" ry="19" fill="#e6e0d2" stroke="#bdb5a3"/>',
    '<ellipse cx="158" cy="127" rx="23" ry="16" fill="#f7f2e4" stroke="#c9bfa6"/>',
    '<ellipse cx="174" cy="148" rx="13" ry="9" fill="#ecd9b4"/>',
    '<ellipse cx="193" cy="113" rx="16" ry="11" fill="#c5d3e6"/>',
  ],
  "2F": [
    '<ellipse cx="163.5" cy="125" rx="59" ry="42" fill="#f4f3ef" stroke="#ccc"/>',
    '<ellipse cx="146" cy="142.5" rx="26" ry="16" fill="#3a4266" opacity=".85"/>',
    '<ellipse cx="163.5" cy="148" rx="19" ry="12" fill="#c3d0e2"/>',
    '<line x1="135" y1="139" x2="181" y2="107" stroke="#fff" stroke-width="4"/>',
  ],
  "3F": [
    '<ellipse cx="163.5" cy="125" rx="59" ry="42" fill="#f4f3ef" stroke="#ccc"/>',
    '<ellipse cx="181" cy="123" rx="30" ry="21" fill="#dfe6ec" stroke="#b7c2cc"/>',
    '<ellipse cx="190" cy="123" rx="21" ry="13" fill="#c9d9e8"/>',
    '<ellipse cx="153" cy="125" rx="12" ry="14" fill="#e6dcc6"/>',
    '<text x="262" y="120" font-size="9" fill="#666">大武山 →</text>',
  ],
};
function drawMap() {
  const svg = $("mapSvg");
  let html = MAP_SHAPES[mapLv].join("");
  WAYPOINTS.forEach((w, i) => {
    const [sx, sy] = mapXY(w.pos[0], w.pos[2]);
    const dim = mapLv !== "OUT" && w.lv !== mapLv;
    const cur = currentWp && currentWp.id === w.id;
    html += '<g class="mk' + (dim ? " is-dim" : "") + (cur ? " is-current" : "") + '" data-wp="' + w.id + '" transform="translate(' + sx.toFixed(1) + ',' + sy.toFixed(1) + ')">' +
      '<circle r="8.5"/><text>' + (i + 1) + '</text></g>';
  });
  svg.innerHTML = html;
  document.querySelectorAll(".map-tabs button").forEach((b) => b.classList.toggle("is-active", b.dataset.maplv === mapLv));
}
function buildMapList() {
  const list = $("mapList");
  const groups = [];
  WAYPOINTS.forEach((w, i) => {
    let g = groups.find((x) => x.name === w.group);
    if (!g) { g = { name: w.group, items: [] }; groups.push(g); }
    g.items.push({ w, i });
  });
  list.innerHTML = groups.map((g) => '<div class="map-group"><h3>' + g.name + '</h3><ul>' +
    g.items.map(({ w, i }) => '<li><button type="button" class="map-item" data-wp="' + w.id + '"><span class="mi-no">' + String(i + 1).padStart(2, "0") + '</span><span>' + (w.no === String(i + 1).padStart(2, "0") ? "" : w.no + " ") + w.name + '</span><span class="mi-go">前往 ›</span></button></li>').join("") +
    "</ul></div>").join("");
}
function highlightMap() {
  document.querySelectorAll(".map-item").forEach((b) => b.classList.toggle("is-current", currentWp && b.dataset.wp === currentWp.id));
  if (!$("mapModal").hidden) drawMap();
}
function goWaypoint(id) {
  const wp = WP[id];
  if (!wp) return;
  if (mode !== "walk") enterWalk(false);
  startGlide(wp);
}
buildMapList();
drawMap();
document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-wp]");
  if (t) goWaypoint(t.dataset.wp);
});
document.querySelectorAll(".map-tabs button").forEach((b) => b.addEventListener("click", () => { mapLv = b.dataset.maplv; drawMap(); }));

/* ---------------- Buttons ---------------- */
$("enterWalkBtn").addEventListener("click", () => enterWalk(true));
$("enterOrbitBtn").addEventListener("click", () => enterOrbit());
$("modeBtn").addEventListener("click", () => { if (mode === "orbit") { setMode("walk"); applyCameraFromFeet(); } else enterOrbit(); });
$("orbitBackBtn").addEventListener("click", () => { setMode("walk"); applyCameraFromFeet(); });
$("mapBtn").addEventListener("click", () => { highlightMap(); drawMap(); openModal("mapModal"); });
$("quickMapBtn").addEventListener("click", () => { highlightMap(); drawMap(); openModal("mapModal"); });
$("landMapBtn").addEventListener("click", () => { drawMap(); openModal("mapModal"); });
$("helpBtn").addEventListener("click", () => openModal("helpModal"));
$("stopBtn").addEventListener("click", () => stopGlide("已停止帶路"));
document.querySelectorAll("[data-light-toggle]").forEach((b) => b.addEventListener("click", () => applyLight(!dusk)));
$("fsBtn").addEventListener("click", () => {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
  else document.exitFullscreen?.();
});
document.querySelectorAll("#floorSel button").forEach((b) => b.addEventListener("click", () => goWaypoint(FLOOR_DEFAULT[b.dataset.floor])));

/* ---------------- Keyboard ---------------- */
const MOVE_KEYS = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "ShiftLeft", "ShiftRight"]);
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (!$("mapModal").hidden || !$("helpModal").hidden) { closeModals(); return; }
    if (glide) stopGlide("已停止帶路");
    return;
  }
  if (MOVE_KEYS.has(e.code)) {
    if (mode === "walk") {
      keys.add(e.code);
      if (glide && e.code.indexOf("Shift") !== 0) stopGlide();
      e.preventDefault();
    }
  }
});
window.addEventListener("keyup", (e) => keys.delete(e.code));
window.addEventListener("blur", () => keys.clear());

/* ---------------- Pointer look / drag ---------------- */
let lookPointer = null;
canvas.addEventListener("pointerdown", (e) => {
  if (mode !== "walk") return;
  lookPointer = { id: e.pointerId, x: e.clientX, y: e.clientY };
  canvas.setPointerCapture?.(e.pointerId);
});
canvas.addEventListener("pointermove", (e) => {
  if (mode !== "walk" || !lookPointer || lookPointer.id !== e.pointerId) return;
  const dx = e.clientX - lookPointer.x, dy = e.clientY - lookPointer.y;
  lookPointer.x = e.clientX; lookPointer.y = e.clientY;
  yaw -= dx * 0.0042;
  pitch -= dy * 0.0036;
  pitch = Math.max(-1.25, Math.min(1.25, pitch));
});
const endLook = (e) => { if (lookPointer && lookPointer.id === e.pointerId) lookPointer = null; };
canvas.addEventListener("pointerup", endLook);
canvas.addEventListener("pointercancel", endLook);

/* ---------------- Joystick ---------------- */
const joyEl = $("joystick");
const knob = $("joyKnob");
let joyId = null;
function joyUpdate(e) {
  const r = joyEl.getBoundingClientRect();
  let dx = e.clientX - (r.left + r.width / 2);
  let dy = e.clientY - (r.top + r.height / 2);
  const max = r.width / 2 - 14;
  const len = Math.hypot(dx, dy);
  if (len > max) { dx = dx / len * max; dy = dy / len * max; }
  joy.x = dx / max; joy.y = dy / max;
  knob.style.transform = "translate(" + dx + "px," + dy + "px)";
}
function joyReset() {
  joy.x = 0; joy.y = 0; joy.active = false; joyId = null;
  knob.style.transform = "";
}
joyEl.addEventListener("pointerdown", (e) => {
  joyId = e.pointerId; joy.active = true;
  joyEl.setPointerCapture?.(e.pointerId);
  if (glide) stopGlide();
  joyUpdate(e);
  e.preventDefault();
});
joyEl.addEventListener("pointermove", (e) => { if (joyId === e.pointerId) joyUpdate(e); });
joyEl.addEventListener("pointerup", (e) => { if (joyId === e.pointerId) joyReset(); });
joyEl.addEventListener("pointercancel", (e) => { if (joyId === e.pointerId) joyReset(); });

/* ---------------- Resize ---------------- */
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

/* ---------------- Ready ---------------- */
let ready = false;
function onModelReady() {
  ready = true;
  rebuildSegs();
  $("enterWalkBtn").disabled = false;
  $("enterOrbitBtn").disabled = false;
  loaderEl.classList.add("is-done");
  $("fallback").classList.add("is-hidden");
  const params = new URLSearchParams(location.search);
  const m = params.get("mode");
  const spot = params.get("spot");
  if (m === "orbit") enterOrbit();
  else if (m === "walk" || spot) {
    enterWalk(true);
    if (spot && WP[spot]) startGlide(WP[spot]);
  }
  // debug hook
  window.__walk = { feet, camera, setPose(pos, look) { feet.set(...pos); lookAtPoint(look); }, get yaw(){return yaw;}, WAYPOINTS, goWaypoint, scene, get mode() { return mode; }, renderer };
}

/* landing camera */
camera.position.set(-125, 70, 110);
camera.lookAt(0, 8, 0);
orbit.enabled = true;
orbit.autoRotate = true;
orbit.autoRotateSpeed = 0.45;
orbit.target.set(2, 8, 0);

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (mode === "landing" || mode === "orbit") {
    orbit.autoRotate = mode === "landing";
    orbit.update();
  } else if (mode === "walk") {
    if (glide) {
      glide.t += (glide.speed * dt) / glide.len;
      const t = Math.min(1, glide.t);
      const p = glide.curve.getPointAt(t);
      const ahead = glide.curve.getPointAt(Math.min(1, t + 0.02));
      feet.copy(p);
      const dx = ahead.x - p.x, dz = ahead.z - p.z;
      if (Math.hypot(dx, dz) > 0.01) {
        const targetYaw = Math.atan2(-dx, -dz);
        let d = targetYaw - yaw;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        yaw += d * Math.min(1, dt * 3.2);
        pitch += (0 - pitch) * Math.min(1, dt * 2.5);
      }
      if (t >= 1) arrive(glide.wp);
    } else {
      let f = 0, s = 0;
      if (keys.has("KeyW") || keys.has("ArrowUp")) f += 1;
      if (keys.has("KeyS") || keys.has("ArrowDown")) f -= 1;
      if (keys.has("KeyD") || keys.has("ArrowRight")) s += 1;
      if (keys.has("KeyA") || keys.has("ArrowLeft")) s -= 1;
      if (joy.active) { f += -joy.y; s += joy.x; }
      const mag = Math.hypot(f, s);
      if (mag > 0.05) {
        const fast = keys.has("ShiftLeft") || keys.has("ShiftRight");
        const speed = (fast ? 9.5 : 4.2) * Math.min(1, mag) * dt;
        const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
        const rx = Math.cos(yaw), rz = -Math.sin(yaw);
        const nx = (fx * f + rx * s) / mag;
        const nz = (fz * f + rz * s) / mag;
        tryMove(nx * speed, nz * speed);
        // location chip: nearest waypoint within radius on same level
        updateChipByProximity();
      }
    }
    applyCameraFromFeet();
  }
  sky.position.copy(camera.position);
  renderer.render(scene, camera);
}
function updateChipByProximity() {
  let best = null, bd = 9;
  const lv = levelOfY(feet.y);
  for (const w of WAYPOINTS) {
    if (w.lv !== "OUT" && w.lv !== lv) continue;
    if (w.lv === "OUT" && lv !== "1F" && lv !== "B1") continue;
    if (w.lv === "OUT" && isInsideBuilding(feet.x, feet.z, feet.y)) continue;
    const d = Math.hypot(w.pos[0] - feet.x, w.pos[2] - feet.z);
    if (d < bd) { bd = d; best = w; }
  }
  if (best && best !== currentWp) {
    currentWp = best;
    $("locText").textContent = best.chip;
    updateFloorSel(best.lv);
  } else if (!best) {
    const inside = isInsideBuilding(feet.x, feet.z, feet.y);
    const label = inside ? lv + " · 館內動線" : "戶外 · 園區步道";
    if ($("locText").textContent !== label && (!currentWp || Math.hypot(currentWp.pos[0] - feet.x, currentWp.pos[2] - feet.z) > 12)) {
      $("locText").textContent = label;
      updateFloorSel(inside ? lv : "OUT");
    }
  }
}
animate();
