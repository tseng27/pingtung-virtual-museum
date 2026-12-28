import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

// ============================================================
// 1. Site Branding & Verified Real-World Coordinates
// ============================================================
const CFG = window.MUSEUM_CONFIG || {
  MUSEUM_NAME_ZH: "白色山丘美術館",
  MUSEUM_NAME_EN: "WHITE HILL ART MUSEUM",
};

document.querySelectorAll("[data-cfg]").forEach((el) => {
  const key = el.getAttribute("data-cfg");
  if (CFG[key]) el.textContent = CFG[key];
});
document.title = `3D 實景地圖漫遊｜${CFG.MUSEUM_NAME_ZH}`;

// Verified via Esri World Imagery (Z17) + OpenStreetMap Overpass + Wikidata Q10927044:
// - 屏北路一段 (Pinbei Rd Sec. 1): tree-lined East-West road at lat ~22.7591–22.7596
// - 莒光路 (Juguang Rd, 12m): North-South road at lng ~120.54075
// - 國立屏北高中 (National Pinbei HS): 22.75887°N, 120.54367°E (athletic track at 22.7587°N, 120.5416°E)
// - 鹽埔淨水廠 (Yanpu Water Treatment Plant — AVOIDED): 22.76012°N, 120.5446°E (NE across Pinbei Rd)
// - Target Museum Park Plot: Lush green Taiwan Sugar Pengcuo Farm block directly WEST (left)
//   of the Pinbei HS athletic track, abutting 屏北路一段 on the north and 莒光路 on the east!
const MODEL_LNG = 120.53965;
const MODEL_LAT = 22.75835;
const SITE_ALIGN_YAW = 0.11; // ~6.3° CCW to align north edge parallel with 屏北路一段 & east edge with 莒光路
const MUSEUM_SPAN_METERS = 88.0; // Real architectural span inside the 146 x 114 m landscaped park
const MUSEUM_LOCAL_YAW = -Math.PI * 0.22; // Sweeping entrance toward plaza/Pinbei Rd, east glass facade toward Dawu Mt
const TERRAIN_EXAGGERATION = 1.25;

// Verified OSM Landmarks
const LANDMARKS = [
  {
    lng: MODEL_LNG,
    lat: MODEL_LAT,
    label: CFG.MUSEUM_NAME_ZH,
    className: "arch-marker is-museum",
    offset: [0, -34],
  },
  {
    lng: 120.5436,
    lat: 22.7589,
    label: "國立屏北高中",
    className: "arch-marker",
    offset: [0, -14],
  },
  {
    lng: 120.5393,
    lat: 22.75918,
    label: "屏北路一段",
    className: "arch-marker",
    offset: [0, -10],
  },
  {
    lng: 120.54085,
    lat: 22.75705,
    label: "莒光路 (12m)",
    className: "arch-marker",
    offset: [0, -10],
  },
  {
    lng: 120.5565,
    lat: 22.7510,
    label: "北大武山方向 ↗ 3092m",
    className: "arch-marker is-mountain",
    offset: [0, -12],
  },
];

// 5 Cinematic Camera Presets centered on the new green farmland block beside 屏北路一段
const PRESETS = {
  aerial: {
    center: [MODEL_LNG + 0.00045, MODEL_LAT + 0.00015],
    zoom: 16.55,
    pitch: 62,
    bearing: 56,
    duration: 2100,
  },
  entrance: {
    center: [MODEL_LNG - 0.0001, MODEL_LAT + 0.00005],
    zoom: 18.15,
    pitch: 72,
    bearing: 142, // Approaching from 屏北路一段 entrance driveway looking SE into the plaza & white arch
    duration: 2000,
  },
  dawu: {
    center: [MODEL_LNG + 0.00015, MODEL_LAT - 0.00005],
    zoom: 17.15,
    pitch: 80,
    bearing: 118, // Looking ESE across the museum, pond & Pinbei track directly toward real 3D 北大武山
    duration: 2300,
  },
  topdown: {
    center: [MODEL_LNG + 0.00015, MODEL_LAT + 0.0001],
    zoom: 17.1,
    pitch: 6,
    bearing: 0,
    duration: 1800,
  },
  pinbei: {
    center: [MODEL_LNG + 0.00035, MODEL_LAT + 0.00015],
    zoom: 17.35,
    pitch: 68,
    bearing: -102, // From National Pinbei HS campus & athletic track looking WSW toward the museum park
    duration: 2100,
  },
};

// Synchronized MapLibre Sky + Three.js Lighting Presets
const TIME_PRESETS = {
  sunrise: {
    sky: {
      "sky-color": "#3a5985",
      "sky-horizon-blend": 0.62,
      "horizon-color": "#f4b982",
      "horizon-fog-blend": 0.65,
      "fog-color": "#e9c5a2",
      "fog-ground-blend": 0.25,
    },
    sunPos: [140, 58, 45],
    sunColor: 0xffd2a1,
    sunIntensity: 3.1,
    hemiSky: 0xffe4c4,
    hemiGround: 0x5c5247,
    hemiIntensity: 1.05,
    fillColor: 0x89a8d8,
    fillIntensity: 0.7,
    exposure: 0.98,
  },
  day: {
    sky: {
      "sky-color": "#4f88c6",
      "sky-horizon-blend": 0.5,
      "horizon-color": "#d9e8f5",
      "horizon-fog-blend": 0.55,
      "fog-color": "#d6e4f0",
      "fog-ground-blend": 0.18,
    },
    sunPos: [75, 165, 60],
    sunColor: 0xfffaf2,
    sunIntensity: 2.95,
    hemiSky: 0xe6f1ff,
    hemiGround: 0x6b6a64,
    hemiIntensity: 1.2,
    fillColor: 0xc2d8f0,
    fillIntensity: 0.55,
    exposure: 0.95,
  },
  sunset: {
    sky: {
      "sky-color": "#263354",
      "sky-horizon-blend": 0.68,
      "horizon-color": "#e88a5a",
      "horizon-fog-blend": 0.7,
      "fog-color": "#c9856c",
      "fog-ground-blend": 0.3,
    },
    sunPos: [-140, 44, 35],
    sunColor: 0xffa66b,
    sunIntensity: 3.25,
    hemiSky: 0xffcfb0,
    hemiGround: 0x3b3340,
    hemiIntensity: 0.95,
    fillColor: 0x6d7ea8,
    fillIntensity: 0.65,
    exposure: 0.96,
  },
};

// ============================================================
// 2. DOM References & WebGL Support Check
// ============================================================
const loaderEl = document.getElementById("loader");
const loaderFill = document.getElementById("loaderFill");
const loaderPct = document.getElementById("loaderPct");
const fallbackEl = document.getElementById("fallback");
const orbitBtn = document.getElementById("orbitBtn");
const labelsBtn = document.getElementById("labelsBtn");
const helpBtn = document.getElementById("helpBtn");
const helpModal = document.getElementById("helpModal");
const helpClose = document.getElementById("helpClose");

function showFallback(message) {
  loaderEl?.classList.add("is-done");
  if (!fallbackEl) return;
  fallbackEl.hidden = false;
  fallbackEl.innerHTML = `
    <div class="fallback-box">
      <h2>無法啟動 3D 實景地圖</h2>
      <p>${message}</p>
      <a class="pill is-active" href="index.html">返回官網首頁</a>
    </div>
  `;
}

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl")));
  } catch {
    return false;
  }
}

if (!window.maplibregl || !hasWebGL()) {
  showFallback("您的瀏覽器目前未啟用 WebGL 或無法載入 MapLibre 元件，請改用新版 Chrome、Edge 或 Safari 瀏覽。");
  throw new Error("WebGL or MapLibre unavailable");
}

// ============================================================
// 3. Initialize MapLibre GL JS with Free Satellite & 3D Terrain
// ============================================================
const initialParams = new URLSearchParams(window.location.search);
let autoOrbit = initialParams.get("mode") === "orbit";
let showLabels = true;
let currentTime = "sunrise";

const map = new maplibregl.Map({
  container: "map",
  antialias: true,
  maxPitch: 85,
  minZoom: 11,
  maxZoom: 19.2,
  center: PRESETS.aerial.center,
  zoom: 15.2,
  pitch: 48,
  bearing: 42,
  style: {
    version: 8,
    sources: {
      "esri-satellite": {
        type: "raster",
        tiles: [
          "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        ],
        tileSize: 256,
        maxzoom: 19,
        attribution: "Imagery © Esri, Maxar, Earthstar Geographics",
      },
      "esri-labels": {
        type: "raster",
        tiles: [
          "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
        ],
        tileSize: 256,
        maxzoom: 18,
        attribution: "Labels © Esri",
      },
      "terrain-dem": {
        type: "raster-dem",
        tiles: [
          "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png",
        ],
        encoding: "terrarium",
        tileSize: 256,
        maxzoom: 15,
        attribution: "Terrain © AWS / Mapzen",
      },
    },
    layers: [
      {
        id: "satellite-layer",
        type: "raster",
        source: "esri-satellite",
        paint: {
          "raster-saturation": -0.04,
          "raster-contrast": 0.04,
        },
      },
      {
        id: "labels-layer",
        type: "raster",
        source: "esri-labels",
        layout: {
          visibility: "visible",
        },
        paint: {
          "raster-opacity": 0.85,
        },
      },
    ],
    terrain: {
      source: "terrain-dem",
      exaggeration: TERRAIN_EXAGGERATION,
    },
    sky: TIME_PRESETS.sunrise.sky,
  },
});

map.addControl(
  new maplibregl.NavigationControl({ visualizePitch: true, showCompass: true, showZoom: true }),
  "bottom-right"
);

// ============================================================
// 4. Subtle Architectural HTML Markers
// ============================================================
const htmlMarkers = LANDMARKS.map((lm) => {
  const el = document.createElement("div");
  el.className = lm.className;
  el.textContent = lm.label;
  const marker = new maplibregl.Marker({ element: el, offset: lm.offset })
    .setLngLat([lm.lng, lm.lat])
    .addTo(map);
  return { marker, el };
});

function updateLabelVisibility() {
  if (map.getLayer("labels-layer")) {
    map.setLayoutProperty("labels-layer", "visibility", showLabels ? "visible" : "none");
  }
  for (const m of htmlMarkers) {
    m.el.classList.toggle("is-hidden", !showLabels);
  }
  labelsBtn.classList.toggle("is-active", showLabels);
  labelsBtn.setAttribute("aria-pressed", String(showLabels));
}

// ============================================================
// 5. Full A-00 3D Site Masterplan Builder (~146 m x 114 m)
//    Local coords inside siteGroup (meters, Y-up):
//      -Z = North (屏北路一段)   +Z = South
//      +X = East (莒光路 & 屏北高中操場 & 北大武山)   -X = West
// ============================================================
function makeRoundedRectShape(w, h, r) {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

function makeExtrudedFlat(shape, depth, yTop, material) {
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 36 });
  geo.rotateX(Math.PI / 2); // Shape (x, y) -> world (x, -depth..0, y)
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.y = yTop;
  return mesh;
}

function createMasterplanPark() {
  const site = new THREE.Group();
  site.rotation.y = SITE_ALIGN_YAW;

  // --- Shared Architectural Materials ---
  const matLawn = new THREE.MeshStandardMaterial({ color: 0x678356, roughness: 0.94, metalness: 0.0 });
  const matLawnLight = new THREE.MeshStandardMaterial({ color: 0x769461, roughness: 0.92, metalness: 0.0 });
  const matBerm = new THREE.MeshStandardMaterial({ color: 0x6e8b5b, roughness: 0.93, metalness: 0.0 });
  const matEarthSkirt = new THREE.MeshStandardMaterial({ color: 0x4b5643, roughness: 0.98, metalness: 0.0 });
  const matCurb = new THREE.MeshStandardMaterial({ color: 0xcbc6bc, roughness: 0.85, metalness: 0.03 });
  const matPlaza = new THREE.MeshStandardMaterial({ color: 0xe3ddd2, roughness: 0.84, metalness: 0.04 });
  const matPath = new THREE.MeshStandardMaterial({ color: 0xd8d1c5, roughness: 0.86, metalness: 0.03 });
  const matPaver = new THREE.MeshStandardMaterial({ color: 0x9fa697, roughness: 0.9, metalness: 0.02 });
  const matAsphalt = new THREE.MeshStandardMaterial({ color: 0x5c6166, roughness: 0.92, metalness: 0.02 });
  const matLine = new THREE.MeshBasicMaterial({ color: 0xf0eee8 });
  const matWater = new THREE.MeshStandardMaterial({
    color: 0x225a73,
    roughness: 0.2,
    metalness: 0.18,
    envMapIntensity: 0.55,
  });
  const matWhiteStone = new THREE.MeshStandardMaterial({ color: 0xf0ece4, roughness: 0.55, metalness: 0.05 });
  const matMirrorSteel = new THREE.MeshStandardMaterial({ color: 0xe8ecf0, roughness: 0.08, metalness: 0.95, envMapIntensity: 1.5 });
  const matBronze = new THREE.MeshStandardMaterial({ color: 0x9f8564, roughness: 0.32, metalness: 0.78 });
  const matWood = new THREE.MeshStandardMaterial({ color: 0x9b7653, roughness: 0.78, metalness: 0.04 });

  // 1. Landscaped Park Base (146 m x 114 m) with graceful sloped green earth embankment
  //    Elevates park plateau +1.25 m above center DEM so SW micro-slope never clips the lawn,
  //    while the stepped green turf embankment blends softly into the surrounding farmland.
  site.position.y = 1.15;

  const bermBase = makeRoundedRectShape(156, 124, 20);
  site.add(makeExtrudedFlat(bermBase, 5.5, -0.55, matEarthSkirt));

  const bermMid = makeRoundedRectShape(151, 119, 18);
  site.add(makeExtrudedFlat(bermMid, 0.9, 0.05, matBerm));

  const lawnShape = makeRoundedRectShape(144, 112, 15);
  site.add(makeExtrudedFlat(lawnShape, 0.65, 0.55, matLawn));

  // Subtle architectural stone perimeter curb
  const curbOuter = makeRoundedRectShape(145.4, 113.4, 15.7);
  const curbHole = makeRoundedRectShape(143.6, 111.6, 14.8);
  curbOuter.holes.push(curbHole);
  site.add(makeExtrudedFlat(curbOuter, 0.45, 0.68, matCurb));

  // 2. B1 Earth-Bermed Green Hillock (覆土堆疊地形 — gently terraced contour rings under the museum)
  const contourSpecs = [
    { rx: 52, rz: 41, h: 0.55, y: 0.55, x: -6, z: 2, mat: matLawnLight },
    { rx: 45, rz: 35, h: 0.65, y: 1.05, x: -6, z: 2, mat: matBerm },
    { rx: 38, rz: 29, h: 0.65, y: 1.6, x: -6, z: 2, mat: matLawnLight },
  ];
  for (const c of contourSpecs) {
    const geo = new THREE.CylinderGeometry(c.rx * 0.92, c.rx, c.h, 56);
    geo.scale(1, 1, c.rz / c.rx);
    const m = new THREE.Mesh(geo, c.mat);
    m.position.set(c.x, c.y + c.h / 2, c.z);
    site.add(m);
  }

  // Soft radial contact shadow right beneath the white museum shell
  const shCanvas = document.createElement("canvas");
  shCanvas.width = 256;
  shCanvas.height = 256;
  const ctx = shCanvas.getContext("2d");
  const grad = ctx.createRadialGradient(128, 128, 28, 128, 128, 122);
  grad.addColorStop(0, "rgba(18, 22, 26, 0.36)");
  grad.addColorStop(0.65, "rgba(18, 22, 26, 0.14)");
  grad.addColorStop(1, "rgba(18, 22, 26, 0.0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const shadowMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(102, 86).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shCanvas), transparent: true, depthWrite: false })
  );
  shadowMesh.position.set(-6, 2.28, 2);
  site.add(shadowMesh);

  // 3. Open Entrance Plaza (主入口大開放廣場 — sweeping stone forecourt facing 屏北路一段 / NW)
  const plazaShape = new THREE.Shape();
  plazaShape.moveTo(-54, -26);
  plazaShape.quadraticCurveTo(-22, -34, 8, -28);
  plazaShape.quadraticCurveTo(16, -12, 8, 8);
  plazaShape.quadraticCurveTo(-24, 16, -54, 6);
  plazaShape.quadraticCurveTo(-60, -10, -54, -26);
  site.add(makeExtrudedFlat(plazaShape, 0.35, 0.85, matPlaza));

  // Subtle architectural stone paving grid lines on the entrance plaza
  for (let gx = -48; gx <= 4; gx += 8) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 28), matCurb);
    line.position.set(gx, 0.87, -10);
    site.add(line);
  }
  // Wide gentle architectural entrance steps leading up to the museum plinth
  for (let step = 0; step < 4; step++) {
    const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(22 - step * 1.2, 0.35, 1.8), matPlaza);
    stepMesh.position.set(-22, 0.95 + step * 0.32, -24 + step * 1.5);
    site.add(stepMesh);
  }

  // 4. Visitor Ecological Parking Lot & Service Driveway connecting straight to 屏北路一段 (North edge, z = -56..-38)
  const parkingPad = makeRoundedRectShape(76, 17, 4);
  const parkingMesh = makeExtrudedFlat(parkingPad, 0.25, 0.72, matPaver);
  parkingMesh.position.set(-16, 0.72, -45.5);
  site.add(parkingMesh);

  // Access driveway connecting north directly onto 屏北路一段 (z = -54 to -66)
  const mainDrive = new THREE.Mesh(new THREE.BoxGeometry(11, 0.35, 16), matAsphalt);
  mainDrive.position.set(-16, 0.56, -59);
  site.add(mainDrive);

  // West service driveway leading to B1-3 loading dock
  const serviceDrive = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.26, 34), matAsphalt);
  serviceDrive.position.set(-61, 0.62, -28);
  site.add(serviceDrive);

  // Painted car stalls (14 visitor bays) + 2 tour-bus drop-off bays
  for (let i = 0; i < 15; i++) {
    const sx = -48 + i * 3.2;
    const stallLine = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 5.2), matLine);
    stallLine.position.set(sx, 0.75, -49.5);
    site.add(stallLine);
    if (i < 14) {
      const stop = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.14, 0.22), matCurb);
      stop.position.set(sx + 1.6, 0.79, -51.7);
      site.add(stop);
    }
  }
  // 2 Tour bus bays on east wing of parking lot
  for (let b = 0; b < 3; b++) {
    const bx = 2 + b * 4.6;
    const busLine = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 11.5), matLine);
    busLine.position.set(bx, 0.75, -45.5);
    site.add(busLine);
  }

  // 5. Curved Zaha-Style Pedestrian Walkways (流線步道 looping around the entire sculpture park)
  const walkPts = [
    new THREE.Vector3(-42, 0.72, -34),
    new THREE.Vector3(-58, 0.72, -8),
    new THREE.Vector3(-52, 0.72, 28),
    new THREE.Vector3(-14, 0.72, 46),
    new THREE.Vector3(28, 0.72, 44),
    new THREE.Vector3(56, 0.72, 24),
    new THREE.Vector3(58, 0.72, -14),
    new THREE.Vector3(34, 0.72, -34),
    new THREE.Vector3(-4, 0.72, -35),
  ];
  const walkCurve = new THREE.CatmullRomCurve3(walkPts, true);
  const walkGeo = new THREE.TubeGeometry(walkCurve, 96, 1.85, 8, true);
  walkGeo.scale(1, 0.08, 1); // Flatten into a sleek 3.7 m wide stone ribbon path
  const walkMesh = new THREE.Mesh(walkGeo, matPath);
  walkMesh.position.y = 0.68;
  site.add(walkMesh);

  // 6. East Ecological Reflection Pond (東側生態倒影水池 facing 北大武山) + Curved Footbridge
  const pondShape = new THREE.Shape();
  pondShape.moveTo(34, -14);
  pondShape.bezierCurveTo(48, -24, 65, -14, 64, 4);
  pondShape.bezierCurveTo(63, 22, 52, 34, 38, 30);
  pondShape.bezierCurveTo(28, 27, 30, 14, 34, 6);
  pondShape.bezierCurveTo(38, -2, 26, -8, 34, -14);

  // Stone pond coping edge
  const copingGeo = new THREE.ExtrudeGeometry(pondShape, { depth: 0.35, bevelEnabled: true, bevelSize: 1.1, bevelThickness: 0.12, curveSegments: 36 });
  copingGeo.rotateX(Math.PI / 2);
  const copingMesh = new THREE.Mesh(copingGeo, matCurb);
  copingMesh.position.y = 0.76;
  site.add(copingMesh);

  // Reflective water surface
  site.add(makeExtrudedFlat(pondShape, 0.18, 0.95, matWater));

  // Sleek curved pedestrian footbridge crossing the ecological pond
  const bridgeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(31, 0.9, 10),
    new THREE.Vector3(46, 1.9, 13),
    new THREE.Vector3(62, 0.9, 16),
  ]);
  const bridgeGeo = new THREE.TubeGeometry(bridgeCurve, 28, 1.4, 8, false);
  bridgeGeo.scale(1, 0.18, 1);
  const bridgeMesh = new THREE.Mesh(bridgeGeo, matWood);
  bridgeMesh.position.y = 0.85;
  site.add(bridgeMesh);

  // 7. Four Outdoor Sculpture Clusters (戶外雕塑園區 4 組雕塑聚落 per A-00)
  // Cluster 1: 《預言》主草坡巨石雕塑群 (West/SW main grass slope)
  const c1 = new THREE.Group();
  c1.position.set(-48, 0.65, 16);
  const c1Plinth = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.8, 0.35, 32), matCurb);
  c1Plinth.position.y = 0.18;
  c1.add(c1Plinth);
  const monoliths = [
    { x: -2.2, z: -1.4, h: 6.4, r: 1.15, tilt: 0.14 },
    { x: 1.6, z: 0.8, h: 8.2, r: 1.35, tilt: -0.1 },
    { x: -0.4, z: 2.8, h: 4.8, r: 1.0, tilt: 0.08 },
  ];
  for (const m of monoliths) {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(m.r, 1), matWhiteStone);
    rock.scale.set(0.95, m.h / (m.r * 2), 0.72);
    rock.position.set(m.x, m.h * 0.48 + 0.3, m.z);
    rock.rotation.set(m.tilt, m.x, -m.tilt * 0.6);
    c1.add(rock);
  }
  site.add(c1);

  // Cluster 2: 樹蔭林間區 — Brushed bronze architectural pavilion frames (North-East shaded grove)
  const c2 = new THREE.Group();
  c2.position.set(34, 0.65, -34);
  for (let k = 0; k < 3; k++) {
    const frame = new THREE.Mesh(new THREE.TorusGeometry(3.2 - k * 0.45, 0.24, 10, 4), matBronze);
    frame.rotation.z = Math.PI / 4;
    frame.rotation.y = k * 0.38;
    frame.position.set((k - 1) * 3.4, 3.0, k * 1.4);
    c2.add(frame);
  }
  site.add(c2);

  // Cluster 3: 水岸互動區 — Iconic giant stone waterfront arch spanning the east pond edge
  const c3 = new THREE.Group();
  c3.position.set(52, 0.75, -2);
  const arch = new THREE.Mesh(new THREE.TorusGeometry(6.8, 1.05, 16, 40, Math.PI), matWhiteStone);
  arch.rotation.y = 0.45;
  arch.position.y = 0.4;
  c3.add(arch);
  site.add(c3);

  // Cluster 4: 南側活動草坪區 — Mirror-polished stainless steel twisted ring + curved wood benches
  const c4 = new THREE.Group();
  c4.position.set(-12, 0.65, 40);
  const c4Plinth = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 6.0, 0.3, 32), matCurb);
  c4Plinth.position.y = 0.15;
  c4.add(c4Plinth);
  const mirrorRing = new THREE.Mesh(new THREE.TorusKnotGeometry(3.1, 0.68, 72, 16, 2, 3), matMirrorSteel);
  mirrorRing.position.y = 4.4;
  c4.add(mirrorRing);
  site.add(c4);

  // Curved architectural rest benches along the south lawn (休憩座椅區)
  for (let b = 0; b < 3; b++) {
    const bench = new THREE.Mesh(new THREE.TorusGeometry(7.5, 0.48, 8, 20, Math.PI * 0.35), matWood);
    bench.rotation.x = Math.PI / 2;
    bench.rotation.z = -0.6 + b * 0.5;
    bench.position.set(14 + b * 2.5, 1.05, 36 + b * 2);
    site.add(bench);
  }

  // 8. Stylized Architectural Landscape Trees (InstancedMesh for smooth 60fps!)
  const treeCoords = [
    // Along 屏北路一段 frontage & parking perimeter
    [-64, -50], [-56, -51], [-46, -53], [-34, -53], [-24, -53], [-6, -53],
    [6, -53], [18, -52], [30, -50], [42, -48], [52, -46], [62, -42],
    // North-East grove around Cluster 2
    [22, -40], [28, -42], [44, -38], [52, -34], [58, -28], [46, -28],
    // West service edge & Cluster 1 backdrop
    [-65, -36], [-66, -22], [-66, -8], [-65, 8], [-64, 24], [-60, 38],
    [-56, 44], [-44, 48], [-34, 46],
    // South lawn perimeter
    [-22, 50], [-6, 51], [10, 51], [24, 50], [38, 48], [50, 44], [60, 38],
    // East edge along 莒光路 (low clusters leaving Dawu Mountain view open)
    [67, -26], [68, -14], [68, 26], [65, 34],
  ];

  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.32, 3.2, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5d5246, roughness: 0.92 });
  const canopyGeo = new THREE.IcosahedronGeometry(2.8, 2);
  canopyGeo.scale(1.0, 0.78, 1.0);
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x557348, roughness: 0.88, metalness: 0.0 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
  const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCoords.length);
  const dummy = new THREE.Object3D();

  treeCoords.forEach(([tx, tz], idx) => {
    const scale = 0.85 + ((idx * 37) % 10) * 0.045;
    dummy.position.set(tx, 0.55 + 1.6 * scale, tz);
    dummy.scale.set(scale, scale, scale);
    dummy.rotation.set(0, idx * 0.9, 0);
    dummy.updateMatrix();
    trunks.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(tx, 0.55 + 4.1 * scale, tz);
    dummy.scale.set(scale * 1.08, scale * 0.95, scale * 1.05);
    dummy.updateMatrix();
    canopies.setMatrixAt(idx, dummy.matrix);
  });
  trunks.instanceMatrix.needsUpdate = true;
  canopies.instanceMatrix.needsUpdate = true;
  site.add(trunks);
  site.add(canopies);

  return site;
}

// ============================================================
// 6. Three.js Custom 3D Layer — 100% Locked to Terrain Every Frame!
//    ROOT CAUSE FIX:
//    In MapLibre GL JS v4.7.1, mercatorMatrix has its Z=0 plane at
//    transform.elevation (terrain height at camera center), and
//    map.queryTerrainElevation([lng, lat]) returns:
//      terrain.getElevationForLngLatZoom(lngLat, tileZoom) - transform.elevation
//    Therefore we MUST query queryTerrainElevation EVERY frame inside render()
//    and accept negative & zero values (NOT elev > 0!) so the building & park
//    stay 100% anchored to the exact terrain mesh vertex with zero bobbing or drift!
// ============================================================
const museumLayer = {
  id: "white-hill-museum-3d",
  type: "custom",
  renderingMode: "3d",

  onAdd(mapInstance, gl) {
    this.map = mapInstance;
    this.camera = new THREE.Camera();
    this.scene = new THREE.Scene();

    this.renderer = new THREE.WebGLRenderer({
      canvas: mapInstance.getCanvas(),
      context: gl,
      antialias: true,
    });
    this.renderer.autoClear = false;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = TIME_PRESETS[currentTime].exposure;

    // Realistic PBR environment reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    pmrem.dispose();

    // Synchronized architectural lights
    this.hemiLight = new THREE.HemisphereLight(0xffe4c4, 0x5c5247, 1.05);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffd2a1, 3.1);
    this.sunLight.position.set(140, 58, 45);
    this.scene.add(this.sunLight);

    this.fillLight = new THREE.DirectionalLight(0x89a8d8, 0.7);
    this.fillLight.position.set(-90, 75, -80);
    this.scene.add(this.fillLight);

    // Root group in real-world meters (Y-up, base flush at y=0)
    this.museumRoot = new THREE.Group();
    this.siteGroup = createMasterplanPark();
    this.museumRoot.add(this.siteGroup);
    this.scene.add(this.museumRoot);

    this.applyLighting(currentTime);

    // Pre-allocated matrices (zero per-frame allocations)
    this.mProj = new THREE.Matrix4();
    this.mModel = new THREE.Matrix4();
    this.mRotX = new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(1, 0, 0), Math.PI / 2);
    this.vScale = new THREE.Vector3();

    // Load 12.74 MB Seed3D 3.0 GLB
    const loader = new GLTFLoader();
    loader.load(
      "assets/models/pingtung_zaha_museum_4F.glb",
      (gltf) => {
        const model = gltf.scene;
        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const maxHoriz = Math.max(size.x, size.z) || 1;
        const s = MUSEUM_SPAN_METERS / maxHoriz;
        model.scale.setScalar(s);

        // Wrap in a pivot so we can center, ground on the +2.25m earth-bermed hill, and orient cleanly
        const pivot = new THREE.Group();
        model.position.set(-center.x * s, -box.min.y * s, -center.z * s);
        pivot.add(model);
        pivot.position.set(-6, 2.22, 2); // Centered atop the sculpted B1 green mound
        pivot.rotation.y = MUSEUM_LOCAL_YAW;

        model.traverse((child) => {
          if (child.isMesh && child.material) {
            const mats = Array.isArray(child.material) ? child.material : [child.material];
            for (const mat of mats) {
              if ("envMapIntensity" in mat) mat.envMapIntensity = 0.85;
              mat.needsUpdate = true;
            }
          }
        });

        this.siteGroup.add(pivot);
        this.modelLoaded = true;
        if (loaderFill) loaderFill.style.width = "100%";
        if (loaderPct) loaderPct.textContent = "載入完成，正在飛往白色山丘基地…";
        setTimeout(() => loaderEl?.classList.add("is-done"), 260);

        this.map.triggerRepaint();

        // Smooth initial cinematic fly-in
        this.map.flyTo({
          ...PRESETS.aerial,
          duration: 2200,
          essential: true,
        });
      },
      (xhr) => {
        if (xhr.lengthComputable && xhr.total > 0) {
          const pct = Math.min(99, Math.round((xhr.loaded / xhr.total) * 100));
          if (loaderFill) loaderFill.style.width = `${pct}%`;
          if (loaderPct) loaderPct.textContent = `載入 3D 建築模型與全區景觀中… ${pct}%`;
        } else {
          const mb = (xhr.loaded / (1024 * 1024)).toFixed(1);
          if (loaderPct) loaderPct.textContent = `載入 3D 建築模型中… ${mb} MB`;
        }
      },
      (err) => {
        console.error("GLB load error:", err);
        showFallback("3D 建築模型載入失敗，請檢查網路連線後重新整理頁面。");
      }
    );
  },

  applyLighting(timeKey) {
    const p = TIME_PRESETS[timeKey] || TIME_PRESETS.sunrise;
    if (this.sunLight) {
      this.sunLight.position.set(p.sunPos[0], p.sunPos[1], p.sunPos[2]);
      this.sunLight.color.setHex(p.sunColor);
      this.sunLight.intensity = p.sunIntensity;
    }
    if (this.hemiLight) {
      this.hemiLight.color.setHex(p.hemiSky);
      this.hemiLight.groundColor.setHex(p.hemiGround);
      this.hemiLight.intensity = p.hemiIntensity;
    }
    if (this.fillLight) {
      this.fillLight.color.setHex(p.fillColor);
      this.fillLight.intensity = p.fillIntensity;
    }
    if (this.renderer) {
      this.renderer.toneMappingExposure = p.exposure;
    }
  },

  render(gl, matrixOrOptions) {
    const rawMatrix =
      Array.isArray(matrixOrOptions) ||
      matrixOrOptions instanceof Float32Array ||
      matrixOrOptions instanceof Float64Array
        ? matrixOrOptions
        : matrixOrOptions?.defaultProjectionData?.mainMatrix;

    if (!rawMatrix) return;

    // Query exact relative terrain height EVERY frame (includes negative values!)
    // Matches MapLibre v4.7.1 mercatorMatrix Z=0 origin at transform.elevation.
    const elev =
      typeof this.map.queryTerrainElevation === "function"
        ? this.map.queryTerrainElevation([MODEL_LNG, MODEL_LAT])
        : 0;
    const altitude = typeof elev === "number" && Number.isFinite(elev) ? elev : 0;

    const merc = maplibregl.MercatorCoordinate.fromLngLat([MODEL_LNG, MODEL_LAT], altitude);
    const s = merc.meterInMercatorCoordinateUnits();

    this.mModel
      .makeTranslation(merc.x, merc.y, merc.z)
      .scale(this.vScale.set(s, -s, s))
      .multiply(this.mRotX);

    this.mProj.fromArray(rawMatrix);
    this.camera.projectionMatrix.copy(this.mProj).multiply(this.mModel);

    this.renderer.resetState();
    this.renderer.render(this.scene, this.camera);

    if (autoOrbit || !this.modelLoaded) {
      this.map.triggerRepaint();
    }
  },
};

map.on("style.load", () => {
  map.addLayer(museumLayer);
  updateLabelVisibility();
});

// ============================================================
// 7. UI Interactions: Presets, Time of Day, Auto-Orbit, Help
// ============================================================
const presetBtns = document.querySelectorAll(".preset-btn");
presetBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    const key = btn.getAttribute("data-preset");
    const preset = PRESETS[key];
    if (!preset) return;
    stopOrbit();
    presetBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
    map.flyTo({ ...preset, essential: true });
  });
});

const timeBtns = document.querySelectorAll(".seg-btn");
timeBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    const key = btn.getAttribute("data-time");
    if (!TIME_PRESETS[key]) return;
    currentTime = key;
    timeBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
    if (typeof map.setSky === "function") {
      map.setSky(TIME_PRESETS[key].sky);
    }
    museumLayer.applyLighting(key);
    map.triggerRepaint();
  });
});

let orbitRaf = null;
let lastOrbitTs = 0;

function orbitStep(ts) {
  if (!autoOrbit) return;
  if (!lastOrbitTs) lastOrbitTs = ts;
  const dt = Math.min(0.05, (ts - lastOrbitTs) / 1000);
  lastOrbitTs = ts;
  map.setBearing((map.getBearing() + dt * 7.5) % 360);
  orbitRaf = requestAnimationFrame(orbitStep);
}

function startOrbit() {
  autoOrbit = true;
  lastOrbitTs = 0;
  orbitBtn.classList.add("is-active");
  orbitBtn.setAttribute("aria-pressed", "true");
  if (!orbitRaf) orbitRaf = requestAnimationFrame(orbitStep);
}

function stopOrbit() {
  autoOrbit = false;
  orbitBtn.classList.remove("is-active");
  orbitBtn.setAttribute("aria-pressed", "false");
  if (orbitRaf) {
    cancelAnimationFrame(orbitRaf);
    orbitRaf = null;
  }
}

orbitBtn.addEventListener("click", () => {
  if (autoOrbit) stopOrbit();
  else startOrbit();
});

map.on("dragstart", () => {
  if (autoOrbit) stopOrbit();
});

if (autoOrbit) {
  map.once("idle", () => startOrbit());
}

labelsBtn.addEventListener("click", () => {
  showLabels = !showLabels;
  updateLabelVisibility();
});

function closeHelp() {
  helpModal.hidden = true;
}
helpBtn.addEventListener("click", () => {
  helpModal.hidden = false;
});
helpClose.addEventListener("click", closeHelp);
helpModal.addEventListener("click", (e) => {
  if (e.target === helpModal) closeHelp();
});
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !helpModal.hidden) closeHelp();
});
