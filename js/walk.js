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

// Verified via Esri World Imagery (Z17) + Wikidata Q10927044:
// - National Pinbei Senior High School: 22.7590°N, 120.5438°E (track: 22.7587°N, 120.5416°E)
// - Yanpu Water Treatment Plant (AVOIDED): north of Pinbei Rd at 22.7602°N, 120.5439°E
// - Target Museum Plot: Open flat Taiwan Sugar Pengcuo Farm farmland directly south of
//   Pinbei HS and immediately east of 12 m Juguang Rd (lng ~120.5409)
const MODEL_LNG = 120.5420;
const MODEL_LAT = 22.75715;
const MUSEUM_SPAN_METERS = 96.0; // Real architectural span (~96 m x 79 m x 19 m)
const MODEL_YAW = -Math.PI * 0.38; // Front entrance arch faces WSW toward Juguang Rd; east facade opens to Dawu Mountain
const TERRAIN_EXAGGERATION = 1.25;

// Landmarks for subtle toggleable HTML markers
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
    lat: 22.7590,
    label: "國立屏北高中",
    className: "arch-marker",
    offset: [0, -14],
  },
  {
    lng: 120.54085,
    lat: 22.75715,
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

// 5 Cinematic Camera Presets
const PRESETS = {
  aerial: {
    center: [MODEL_LNG + 0.00025, MODEL_LAT + 0.0002],
    zoom: 16.55,
    pitch: 62,
    bearing: 52,
    duration: 2200,
  },
  entrance: {
    center: [MODEL_LNG - 0.00035, MODEL_LAT - 0.00008],
    zoom: 18.05,
    pitch: 78,
    bearing: 74,
    duration: 2000,
  },
  dawu: {
    center: [MODEL_LNG + 0.00015, MODEL_LAT - 0.00005],
    zoom: 17.15,
    pitch: 80,
    bearing: 118, // Looking directly ESE across the museum toward real 3D 北大武山 (22.6269, 120.7614)
    duration: 2400,
  },
  topdown: {
    center: [MODEL_LNG, MODEL_LAT + 0.0003],
    zoom: 16.85,
    pitch: 6,
    bearing: 0,
    duration: 1800,
  },
  pinbei: {
    center: [MODEL_LNG + 0.0002, MODEL_LAT + 0.00035],
    zoom: 17.25,
    pitch: 68,
    bearing: -158, // From National Pinbei HS campus looking SSW toward the museum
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
    sunPos: [140, 58, 45], // Rising in the east-southeast over Dawu Mountain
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
    sunPos: [75, 165, 60], // High bright midday sun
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
    sunPos: [-140, 44, 35], // Warm low sunset from the west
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
const elevReadout = document.getElementById("elevReadout");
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
  zoom: 14.8,
  pitch: 45,
  bearing: 32,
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
// 5. Three.js Custom 3D Layer (Accurate GLB Grounding + PBR)
// ============================================================
let modelAltitude = 34.0; // Initial estimate (Yanpu ~27m ASL * 1.25); auto-synced via queryTerrainElevation
let terrainSynced = false;
let lastElevQuery = 0;

function createArchitecturalPad() {
  const padGroup = new THREE.Group();

  // Subtle curved stone plaza & soft contact shadow beneath the museum
  // Tapered skirt extends -3 m below y=0 so the building never floats over micro-slopes
  const plazaGeo = new THREE.CylinderGeometry(54, 62, 3.0, 64);
  plazaGeo.scale(1.06, 1.0, 0.86);
  const plazaMat = new THREE.MeshStandardMaterial({
    color: 0xd9d4ca,
    roughness: 0.92,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: 2,
    polygonOffsetUnits: 2,
  });
  const plaza = new THREE.Mesh(plazaGeo, plazaMat);
  plaza.position.y = -1.52;
  padGroup.add(plaza);

  // Soft radial contact shadow right under the white shell
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  const grad = ctx.createRadialGradient(128, 128, 22, 128, 128, 124);
  grad.addColorStop(0, "rgba(18, 20, 24, 0.42)");
  grad.addColorStop(0.62, "rgba(18, 20, 24, 0.18)");
  grad.addColorStop(1, "rgba(18, 20, 24, 0.0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const shadowTex = new THREE.CanvasTexture(canvas);
  const shadowGeo = new THREE.PlaneGeometry(116, 98);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.y = 0.05;
  padGroup.add(shadowMesh);

  // Subtle east ecological reflection pond facing Dawu Mountain
  const pondGeo = new THREE.CircleGeometry(22, 48);
  pondGeo.rotateX(-Math.PI / 2);
  pondGeo.scale(0.85, 1.0, 1.45);
  const pondMat = new THREE.MeshStandardMaterial({
    color: 0x3b5c6e,
    roughness: 0.14,
    metalness: 0.55,
    transparent: true,
    opacity: 0.82,
  });
  const pond = new THREE.Mesh(pondGeo, pondMat);
  pond.position.set(56, 0.08, 8);
  padGroup.add(pond);

  return padGroup;
}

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

    // Realistic PBR environment reflections for glass curtain wall & white shell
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
    this.museumRoot.add(createArchitecturalPad());
    this.scene.add(this.museumRoot);

    this.applyLighting(currentTime);

    // Pre-allocated matrices for zero GC churn per frame
    this.mProj = new THREE.Matrix4();
    this.mModel = new THREE.Matrix4();
    this.mRotX = new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(1, 0, 0), Math.PI / 2);
    this.mRotY = new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(0, 1, 0), MODEL_YAW);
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
        // Center X/Z at origin and place bottom flush at y = 0
        model.position.set(-center.x * s, -box.min.y * s, -center.z * s);

        // Enhance PBR readability under real outdoor sky
        model.traverse((child) => {
          if (child.isMesh && child.material) {
            const mats = Array.isArray(child.material) ? child.material : [child.material];
            for (const mat of mats) {
              if ("envMapIntensity" in mat) mat.envMapIntensity = 0.85;
              mat.needsUpdate = true;
            }
          }
        });

        this.museumRoot.add(model);
        this.modelLoaded = true;
        if (loaderFill) loaderFill.style.width = "100%";
        if (loaderPct) loaderPct.textContent = "載入完成，正在飛往白色山丘基地…";
        setTimeout(() => loaderEl?.classList.add("is-done"), 280);

        this.syncTerrainElevation(true);
        this.map.triggerRepaint();

        // Smooth initial cinematic fly-in to the museum
        this.map.flyTo({
          ...PRESETS.aerial,
          duration: 2400,
          essential: true,
        });
      },
      (xhr) => {
        if (xhr.lengthComputable && xhr.total > 0) {
          const pct = Math.min(99, Math.round((xhr.loaded / xhr.total) * 100));
          if (loaderFill) loaderFill.style.width = `${pct}%`;
          if (loaderPct) loaderPct.textContent = `載入 3D 建築模型中… ${pct}%`;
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

  syncTerrainElevation(force = false) {
    if (!this.map || typeof this.map.queryTerrainElevation !== "function") return;
    const now = performance.now();
    if (!force && now - lastElevQuery < 350) return;
    lastElevQuery = now;

    const elev = this.map.queryTerrainElevation([MODEL_LNG, MODEL_LAT], { exaggerated: true });
    if (typeof elev === "number" && Number.isFinite(elev) && elev > 0) {
      modelAltitude = elev;
      terrainSynced = true;
      const rawMeters = Math.round(elev / TERRAIN_EXAGGERATION);
      if (elevReadout) elevReadout.textContent = `海拔約 ${rawMeters} m`;
    }
  },

  render(gl, matrixOrOptions) {
    if (!terrainSynced) this.syncTerrainElevation(false);

    const rawMatrix =
      Array.isArray(matrixOrOptions) ||
      matrixOrOptions instanceof Float32Array ||
      matrixOrOptions instanceof Float64Array
        ? matrixOrOptions
        : matrixOrOptions?.defaultProjectionData?.mainMatrix;

    if (!rawMatrix) return;

    const merc = maplibregl.MercatorCoordinate.fromLngLat([MODEL_LNG, MODEL_LAT], modelAltitude);
    const s = merc.meterInMercatorCoordinateUnits();

    this.mModel
      .makeTranslation(merc.x, merc.y, merc.z)
      .scale(this.vScale.set(s, -s, s))
      .multiply(this.mRotX)
      .multiply(this.mRotY);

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

map.on("sourcedata", (e) => {
  if (e.sourceId === "terrain-dem" && e.isSourceLoaded) {
    museumLayer.syncTerrainElevation(true);
    map.triggerRepaint();
  }
});

map.on("idle", () => {
  museumLayer.syncTerrainElevation(true);
});

// ============================================================
// 6. UI Interactions: Presets, Time of Day, Auto-Orbit, Help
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

// Smooth continuous auto-orbit around the museum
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

// Pause auto-orbit automatically when user drags the map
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

// Help modal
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
