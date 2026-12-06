/**
 * FLYBRAIN — High-Performance Connectome Visualizer & Expandable Drone Simulator
 *
 * Implements:
 * - 3D Fruit Fly Central Nervous System (Brain on left, VNC extending horizontally right)
 * - 12,053 representative neurons from MaleCNS v1.0 with authentic soma coordinates
 * - 24,000 synaptic connection lines with subtle alpha
 * - Dynamic neural activity pulses and traveling waves with sparse active set updates
 * - UnrealBloomPass glowing particle postprocessing with ON/OFF performance toggle
 * - OrbitControls and cluster raycasting hover inspection
 * - Expandable Picture-in-Picture Drone Viewport (Minimized, Normal, Maximized)
 *   with Chase, Free Orbit, and Top-Down Camera Modes
 * - Dominant neural behavior status & scientific explanations
 * - 8-column neural population legend with live activity bars and Hz readouts
 * - WebSocket connection to Python MaleCNS simulation with standalone fallback
 * - Real-time FPS & Simulation RTF monitor
 */

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { createDrone, createSwatter } from "./models.js";
import { createRoom } from "./room.js";

// ================================================================= DOM Elements
const $ = (id) => document.getElementById(id);

const elStatusDot = $("statusDot");
const elStatusPill = $("statusPill");
const elBehaviorTitle = $("behaviorTitle");
const elBehaviorExpl = $("behaviorExpl");
const elTelemetryStrip = $("telemetryStrip");
const elLegendGrid = $("legendGrid");
const elTooltip = $("tooltip");

// Drone PIP Elements
const elDronePip = $("dronePip");
const elPipCanvas = $("pipCanvas");
const elPipAlt = $("pipAlt");
const elPipSpd = $("pipSpd");
const elPipMode = $("pipMode");
const btnPipMin = $("btnPipMin");
const btnPipNorm = $("btnPipNorm");
const btnPipMax = $("btnPipMax");
const btnPipCycle = $("btnPipCycle");
const btnCamChase = $("btnCamChase");
const btnCamOrbit = $("btnCamOrbit");
const btnCamTop = $("btnCamTop");

// Main canvas & quality toggle
const elMainCanvas = $("cnsCanvas");
const btnToggleBloom = $("btnToggleBloom");

// Mode & Env buttons
const btnModeNeural = $("btnModeNeural");
const btnModeBaseline = $("btnModeBaseline");
const btnModeManual = $("btnModeManual");
const btnEnvBedroom = $("btnEnvBedroom");
const btnEnvArena = $("btnEnvArena");
const btnEnvCourse = $("btnEnvCourse");

// Control buttons
const btnPause = $("btnPause");
const btnReset = $("btnReset");
const btnPoke = $("btnPoke");
const btnSwat = $("btnSwat");

// FPS & RTF display elements
const elFpsVal = $("fpsVal");
const elRtfVal = $("rtfVal");

// ================================================================= State
let ws = null;
let isConnected = false;
let isPaused = false;
let isBloomEnabled = true;
let activeMode = "neural";
let activeEnv = "bedroom";
let filterCategory = -1; // -1 = show all, 0..7 = filter single category
let filterDirty = false;
let cnsData = null;
let nNeurons = 0;

// PIP Drone State: "normal", "minimized", "maximized"
let pipMode = "normal";
let pipCamMode = "chase"; // "chase", "orbit", "top"

// Particle arrays & animation state
let pointCloud = null;
let lineSegments = null;
let particlePositions = null;
let particleColors = null;
let baseColors = null;
let activityLevels = null; // 0..1 per neuron
let spikeDecayRates = null;
let neuronMetas = [];
const activeNeuronIndices = new Set(); // Sparse set: only update active neurons

// Legend categories
const CATEGORIES = [
  { name: "Optic lobes", color: "#00e5ff", total: 104707, hz: 0, act: 0 },
  { name: "Mushroom body", color: "#a855f7", total: 4501, hz: 0, act: 0 },
  { name: "Central complex", color: "#facc15", total: 2977, hz: 0, act: 0 },
  { name: "Descending neurons", color: "#ff2a85", total: 1322, hz: 0, act: 0 },
  { name: "Leg neuropils", color: "#94a3b8", total: 4512, hz: 0, act: 0 },
  { name: "Antennal lobe", color: "#38bdf8", total: 3745, hz: 0, act: 0 },
  { name: "Wing motor circuitry", color: "#10b981", total: 204, hz: 0, act: 0 },
  { name: "Haltere-related populations", color: "#f97316", total: 1420, hz: 0, act: 0 }
];

// Telemetry & Behavior State
let currentBehavior = "SCANNING";
let currentExplanation = "Coordinated optic flow and haltere gyroscopic stabilization.";
let droneState = { pos: [-1.5, 0.0, 1.0], vel: [0, 0, 0], yaw: 0, throttle: 0, forward: 0, escape: false };
let targetDroneState = { pos: [-1.5, 0.0, 1.0], yaw: 0 };
let telemetryState = { alt_m: 1.0, speed_mps: 0.35, dist_obstacle_m: 2.5, dist_target_m: 3.0, collisions: 0, neural_activity_pct: 12.5, rtf: 1.0 };

// Performance tracking
let frameCounter = 0;
let lastFpsCheck = performance.now();
let measuredFps = 60;

// Device pixel ratio cap (prevents 4K GPU stalling on high-DPI Windows screens)
const DPR = Math.min(1.25, window.devicePixelRatio || 1);

// ================================================================= 3D Setup: CNS Viewport
const renderer = new THREE.WebGLRenderer({
  canvas: elMainCanvas,
  antialias: true,
  powerPreference: "high-performance",
  stencil: false
});
renderer.setPixelRatio(DPR);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x040711);
scene.fog = new THREE.FogExp2(0x040711, 0.045);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0.0, 0.5, 9.2);

const controls = new OrbitControls(camera, elMainCanvas);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.target.set(0.0, -0.1, 0.0);
controls.minDistance = 2.0;
controls.maxDistance = 20.0;
controls.maxPolarAngle = Math.PI * 0.85;

// Post-processing: UnrealBloom for luminous neural glow
const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(scene, camera);
composer.addPass(renderPass);

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(Math.floor(window.innerWidth * DPR), Math.floor(window.innerHeight * DPR)),
  1.1, // strength
  0.4, // radius
  0.25 // threshold
);
composer.addPass(bloomPass);

const outputPass = new OutputPass();
composer.addPass(outputPass);

// ================================================================= 3D Setup: Secondary PIP Drone View
const pipRenderer = new THREE.WebGLRenderer({
  canvas: elPipCanvas,
  antialias: true,
  powerPreference: "high-performance"
});
pipRenderer.setPixelRatio(DPR);
pipRenderer.toneMapping = THREE.ACESFilmicToneMapping;
pipRenderer.shadowMap.enabled = true;
pipRenderer.shadowMap.type = THREE.PCFSoftShadowMap;

const pipScene = new THREE.Scene();
pipScene.background = new THREE.Color(0x070b14);

const pmremGenerator = new THREE.PMREMGenerator(pipRenderer);
pipScene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;

const pipCamera = new THREE.PerspectiveCamera(42, 330 / 200, 0.1, 50);
pipCamera.position.set(-3.8, 2.2, 3.2);

const pipControls = new OrbitControls(pipCamera, elPipCanvas);
pipControls.enableDamping = true;
pipControls.dampingFactor = 0.06;
pipControls.target.set(-1.2, 0.8, 0.0);
pipControls.minDistance = 0.8;
pipControls.maxDistance = 16.0;

// Room environment in PIP
let pipRoom = createRoom(pipScene);
const pipDroneRoot = new THREE.Group();
pipScene.add(pipDroneRoot);
const pipDrone = createDrone();
pipDrone.group.scale.setScalar(1.5);
pipDroneRoot.add(pipDrone.group);

// Drone trail in PIP
const TRAIL_N = 180;
const trailGeo = new THREE.BufferGeometry();
const trailPos = new Float32Array(TRAIL_N * 3);
const trailCol = new Float32Array(TRAIL_N * 3);
trailGeo.setAttribute("position", new THREE.BufferAttribute(trailPos, 3));
trailGeo.setAttribute("color", new THREE.BufferAttribute(trailCol, 3));
const trailLine = new THREE.Line(
  trailGeo,
  new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85 })
);
pipScene.add(trailLine);
let trailIdx = 0;

// Drone coordinate converter: sim (Z up) -> Three.js (Y up)
function simToThree(x, y, z) {
  return new THREE.Vector3(x, z, -y);
}

// ================================================================= Particle Texture
function createParticleTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");

  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0.0, "rgba(255, 255, 255, 1.0)");
  gradient.addColorStop(0.2, "rgba(224, 242, 254, 0.85)");
  gradient.addColorStop(0.5, "rgba(56, 189, 248, 0.35)");
  gradient.addColorStop(0.8, "rgba(14, 165, 233, 0.1)");
  gradient.addColorStop(1.0, "rgba(0, 0, 0, 0.0)");

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);

  const texture = new THREE.CanvasTexture(canvas);
  texture.premultiplyAlpha = true;
  return texture;
}

const particleTexture = createParticleTexture();

// ================================================================= Load & Build 3D CNS
async function loadCNSData() {
  try {
    let res = await fetch("./live/cns_data.json");
    if (!res.ok) {
      res = await fetch("cns_data.json");
    }
    cnsData = await res.json();
    console.log(`[FLYBRAIN] Loaded 3D CNS: ${cnsData.n_neurons} neurons, ${cnsData.n_lines} connections.`);
    buildNervousSystem(cnsData);
  } catch (err) {
    console.error("[FLYBRAIN] Failed to load cns_data.json:", err);
  }
}

function buildNervousSystem(data) {
  const neurons = data.neurons;
  const lines = data.lines;
  nNeurons = neurons.length;
  neuronMetas = neurons;

  // 1. Point Cloud (Neurons)
  const geometry = new THREE.BufferGeometry();
  particlePositions = new Float32Array(nNeurons * 3);
  particleColors = new Float32Array(nNeurons * 3);
  baseColors = new Float32Array(nNeurons * 3);
  activityLevels = new Float32Array(nNeurons);
  spikeDecayRates = new Float32Array(nNeurons);

  const hexColors = CATEGORIES.map((c) => new THREE.Color(c.color));

  for (let i = 0; i < nNeurons; i++) {
    const n = neurons[i];
    const pos = n.p;
    particlePositions[i * 3 + 0] = pos[0];
    particlePositions[i * 3 + 1] = pos[1];
    particlePositions[i * 3 + 2] = pos[2];

    const cIdx = Math.max(0, Math.min(7, n.c));
    const col = hexColors[cIdx];

    // Base resting tint: subtle, dim glow
    baseColors[i * 3 + 0] = col.r * 0.42;
    baseColors[i * 3 + 1] = col.g * 0.42;
    baseColors[i * 3 + 2] = col.b * 0.42;

    particleColors[i * 3 + 0] = baseColors[i * 3 + 0];
    particleColors[i * 3 + 1] = baseColors[i * 3 + 1];
    particleColors[i * 3 + 2] = baseColors[i * 3 + 2];

    activityLevels[i] = 0.0;
    spikeDecayRates[i] = 0.88 + Math.random() * 0.06;
  }

  geometry.setAttribute("position", new THREE.BufferAttribute(particlePositions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(particleColors, 3));

  const material = new THREE.PointsMaterial({
    size: 0.11,
    vertexColors: true,
    map: particleTexture,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });

  pointCloud = new THREE.Points(geometry, material);
  scene.add(pointCloud);

  // 2. Synaptic Connections (Line Segments)
  const lineGeo = new THREE.BufferGeometry();
  const nLines = lines.length;
  const linePos = new Float32Array(nLines * 6);
  const lineCol = new Float32Array(nLines * 6);

  const defaultLineColor = new THREE.Color(0x38bdf8);

  for (let i = 0; i < nLines; i++) {
    const [idxA, idxB] = lines[i];
    if (idxA < nNeurons && idxB < nNeurons) {
      const pA = neurons[idxA].p;
      const pB = neurons[idxB].p;

      linePos[i * 6 + 0] = pA[0];
      linePos[i * 6 + 1] = pA[1];
      linePos[i * 6 + 2] = pA[2];

      linePos[i * 6 + 3] = pB[0];
      linePos[i * 6 + 4] = pB[1];
      linePos[i * 6 + 5] = pB[2];

      const cIdx = neurons[idxA].c;
      const col = hexColors[cIdx] || defaultLineColor;

      lineCol[i * 6 + 0] = col.r * 0.18;
      lineCol[i * 6 + 1] = col.g * 0.18;
      lineCol[i * 6 + 2] = col.b * 0.18;

      lineCol[i * 6 + 3] = col.r * 0.12;
      lineCol[i * 6 + 4] = col.g * 0.12;
      lineCol[i * 6 + 5] = col.b * 0.12;
    }
  }

  lineGeo.setAttribute("position", new THREE.BufferAttribute(linePos, 3));
  lineGeo.setAttribute("color", new THREE.BufferAttribute(lineCol, 3));

  const lineMat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.25,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });

  lineSegments = new THREE.LineSegments(lineGeo, lineMat);
  scene.add(lineSegments);

  renderLegend();
  updatePipCanvasSize();
}

// ================================================================= Neural Population Legend UI
function renderLegend() {
  if (!elLegendGrid) return;
  elLegendGrid.innerHTML = "";

  CATEGORIES.forEach((cat, idx) => {
    const col = document.createElement("div");
    col.className = `legend-item ${filterCategory === idx ? "active" : ""}`;
    col.id = `legItem_${idx}`;

    col.innerHTML = `
      <div class="leg-header">
        <span class="leg-dot" style="background:${cat.color}; box-shadow: 0 0 8px ${cat.color};"></span>
        <span class="leg-title">${cat.name}</span>
      </div>
      <div class="leg-bar-bg">
        <div class="leg-bar-fill" id="legFill_${idx}" style="background:${cat.color}; box-shadow: 0 0 6px ${cat.color}; width: 0%;"></div>
      </div>
      <div class="leg-stats">
        <span class="leg-hz" id="legHz_${idx}">0.0 Hz</span>
        <span class="leg-count">${(cat.total || 0).toLocaleString()} n</span>
      </div>
    `;

    col.addEventListener("click", () => {
      toggleCategoryFilter(idx);
    });

    elLegendGrid.appendChild(col);
  });
}

function updateLegendValues() {
  CATEGORIES.forEach((cat, idx) => {
    const fill = document.getElementById(`legFill_${idx}`);
    const hz = document.getElementById(`legHz_${idx}`);
    if (fill) fill.style.width = `${Math.min(100, Math.round(cat.act * 100))}%`;
    if (hz) hz.innerText = `${cat.hz.toFixed(1)} Hz`;
  });
}

function toggleCategoryFilter(idx) {
  if (filterCategory === idx) {
    filterCategory = -1;
  } else {
    filterCategory = idx;
  }

  filterDirty = true;

  for (let i = 0; i < 8; i++) {
    const item = document.getElementById(`legItem_${i}`);
    if (item) item.classList.toggle("active", filterCategory === i);
  }

  if (filterCategory >= 0 && neuronMetas.length > 0) {
    let sumX = 0, sumY = 0, sumZ = 0, count = 0;
    for (let i = 0; i < nNeurons; i++) {
      if (neuronMetas[i].c === filterCategory) {
        sumX += particlePositions[i * 3 + 0];
        sumY += particlePositions[i * 3 + 1];
        sumZ += particlePositions[i * 3 + 2];
        count++;
      }
    }
    if (count > 0) {
      controls.target.set(sumX / count, sumY / count, sumZ / count);
    }
  } else {
    controls.target.set(0.0, -0.1, 0.0);
  }
}

// ================================================================= Raycaster Hover Inspection
const raycaster = new THREE.Raycaster();
raycaster.params.Points.threshold = 0.16;
const mouse = new THREE.Vector2(-999, -999);
let hoveredNeuronIdx = -1;

window.addEventListener("pointermove", (e) => {
  mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
  mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;

  if (elTooltip && pointCloud) {
    raycaster.setFromCamera(mouse, camera);
    const intersects = raycaster.intersectObject(pointCloud);

    if (intersects.length > 0) {
      const hit = intersects[0];
      const idx = hit.index;
      if (idx !== hoveredNeuronIdx && idx < nNeurons) {
        hoveredNeuronIdx = idx;
        const meta = neuronMetas[idx];
        const cat = CATEGORIES[meta.c] || CATEGORIES[0];
        const actHz = (cat.hz * (0.8 + 0.4 * Math.random())).toFixed(1);

        elTooltip.style.display = "block";
        elTooltip.style.left = `${e.clientX + 16}px`;
        elTooltip.style.top = `${e.clientY + 12}px`;

        let locus = "Central Brain";
        if (meta.p[0] > 0.0) locus = "Ventral Nerve Cord (VNC)";
        if (meta.p[0] > 1.2) locus = "Thoracic Ganglion T2/T3";
        if (meta.t.startsWith("DN")) locus = "Descending Motor Pathway";
        if (meta.t.startsWith("T4") || meta.t.startsWith("T5")) locus = "Optic Lobe (Lobula Plate)";

        elTooltip.innerHTML = `
          <div class="tip-header">
            <span class="tip-dot" style="background:${cat.color};"></span>
            <b>${meta.t || "Neuron"} ${meta.s ? `(${meta.s})` : ""}</b>
          </div>
          <div class="tip-row"><span class="tip-k">Category:</span> <span class="tip-v" style="color:${cat.color}">${cat.name}</span></div>
          <div class="tip-row"><span class="tip-k">Locus:</span> <span class="tip-v">${locus}</span></div>
          <div class="tip-row"><span class="tip-k">Rate:</span> <span class="tip-v" style="color:#ffffff">${actHz} Hz</span></div>
          <div class="tip-row"><span class="tip-k">Connectome ID:</span> <span class="tip-v">#${meta.id || idx}</span></div>
        `;
      }
    } else {
      if (hoveredNeuronIdx !== -1) {
        hoveredNeuronIdx = -1;
        elTooltip.style.display = "none";
      }
    }
  }
});

// ================================================================= WebSocket Communication
function connectWebSocket() {
  const wsUrl = `ws://${location.hostname || "localhost"}:8765`;
  console.log(`[FLYBRAIN] Connecting to simulation WebSocket: ${wsUrl}...`);

  ws = new WebSocket(wsUrl);

  ws.onopen = () => {
    isConnected = true;
    console.log("[FLYBRAIN] WebSocket connected to MaleCNS simulation backend!");
    updateConnectionStatus("LIVE", true);
  };

  ws.onmessage = (event) => {
    try {
      const packet = JSON.parse(event.data);
      handleServerPacket(packet);
    } catch (e) {
      console.warn("[FLYBRAIN] Error parsing WS packet:", e);
    }
  };

  ws.onclose = () => {
    isConnected = false;
    console.warn("[FLYBRAIN] WebSocket closed. Switching to standalone client simulation.");
    updateConnectionStatus("STANDALONE", false);
    setTimeout(connectWebSocket, 3000);
  };

  ws.onerror = () => {
    isConnected = false;
  };
}

function sendAction(actionObj) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(actionObj));
  } else {
    if (actionObj.action === "toggle_pause") isPaused = !isPaused;
    if (actionObj.action === "mode") activeMode = actionObj.mode;
    if (actionObj.action === "env") activeEnv = actionObj.env;
    if (actionObj.action === "reset") resetLocalDrone();
    if (actionObj.action === "poke") triggerLocalSpikes(actionObj.target);
  }
}

function updateConnectionStatus(statusText, live) {
  if (elStatusPill) elStatusPill.innerText = statusText;
  if (elStatusDot) {
    elStatusDot.className = `status-dot ${live ? "live" : "standalone"}`;
  }
}

// ================================================================= Handle Incoming Server Packets
function handleServerPacket(packet) {
  if (packet.type === "state") {
    // 1. Behavior & Explanation
    if (packet.behavior && elBehaviorTitle) {
      currentBehavior = packet.behavior;
      elBehaviorTitle.innerText = currentBehavior;
      elBehaviorTitle.className = `status-title ${currentBehavior === "GIANT FIBER ESCAPE" ? "alert" : ""}`;
    }
    if (packet.explanation && elBehaviorExpl) {
      currentExplanation = packet.explanation;
      elBehaviorExpl.innerText = currentExplanation;
    }

    // 2. Status
    if (packet.status) {
      if (packet.status === "PAUSED") {
        isPaused = true;
        updateConnectionStatus("PAUSED", false);
      } else {
        isPaused = false;
        updateConnectionStatus("LIVE", true);
      }
    }

    // 3. Category Activity
    if (packet.categories) {
      CATEGORIES.forEach((c) => {
        const remote = packet.categories[c.name];
        if (remote) {
          c.hz = remote.hz;
          c.act = remote.activity;
        }
      });
      updateLegendValues();
    }

    // 4. Drone Telemetry & Transform
    if (packet.drone) {
      targetDroneState = packet.drone;
    }
    if (packet.telemetry) {
      telemetryState = packet.telemetry;
      updateTelemetryStrip(telemetryState);
    }

    // 5. Active Spikes
    if (packet.active_neurons && packet.active_neurons.length > 0) {
      triggerActiveNeurons(packet.active_neurons);
    }
  }
}

// ================================================================= Sparse Particle Glow & Activity Pulses
function triggerActiveNeurons(indices) {
  if (!activityLevels) return;

  const len = indices.length;
  for (let k = 0; k < len; k++) {
    const idx = indices[k];
    if (idx < nNeurons) {
      activityLevels[idx] = 1.0;
      activeNeuronIndices.add(idx);
    }
  }
}

function triggerLocalSpikes(target) {
  if (!neuronMetas || neuronMetas.length === 0) return;
  const count = 120;
  for (let k = 0; k < count; k++) {
    const rIdx = Math.floor(Math.random() * nNeurons);
    if (activityLevels) {
      activityLevels[rIdx] = 1.0;
      activeNeuronIndices.add(rIdx);
    }
  }
  currentBehavior = "OBSTACLE RESPONSE";
  currentExplanation = "Optical looming stimulus injected into peripheral lobula plate circuits.";
  if (elBehaviorTitle) elBehaviorTitle.innerText = currentBehavior;
  if (elBehaviorExpl) elBehaviorExpl.innerText = currentExplanation;
}

// High-performance sparse neural update: only touches neurons with active spikes!
function updateNeuralVisuals(dt) {
  if (!pointCloud || !particleColors || !activityLevels) return;

  const hexColors = CATEGORIES.map((c) => new THREE.Color(c.color));
  const isFiltered = filterCategory >= 0;

  // If filter was toggled, update baseline colors once
  if (filterDirty) {
    for (let i = 0; i < nNeurons; i++) {
      const meta = neuronMetas[i];
      const cIdx = meta.c;
      const catCol = hexColors[cIdx] || hexColors[0];
      const categoryDim = isFiltered && cIdx !== filterCategory ? 0.08 : 1.0;

      baseColors[i * 3 + 0] = catCol.r * 0.42 * categoryDim;
      baseColors[i * 3 + 1] = catCol.g * 0.42 * categoryDim;
      baseColors[i * 3 + 2] = catCol.b * 0.42 * categoryDim;

      if (activityLevels[i] <= 0.01) {
        particleColors[i * 3 + 0] = baseColors[i * 3 + 0];
        particleColors[i * 3 + 1] = baseColors[i * 3 + 1];
        particleColors[i * 3 + 2] = baseColors[i * 3 + 2];
      }
    }
    filterDirty = false;
    pointCloud.geometry.attributes.color.needsUpdate = true;
  }

  // Iterate ONLY through actively firing or decaying neurons
  if (activeNeuronIndices.size > 0) {
    for (const idx of activeNeuronIndices) {
      activityLevels[idx] *= spikeDecayRates[idx];
      const act = activityLevels[idx];

      if (act > 0.04) {
        const meta = neuronMetas[idx];
        const cIdx = meta.c;
        const catCol = hexColors[cIdx] || hexColors[0];
        const categoryDim = isFiltered && cIdx !== filterCategory ? 0.08 : 1.0;

        particleColors[idx * 3 + 0] = THREE.MathUtils.lerp(catCol.r * 0.7, 1.0, act) * categoryDim;
        particleColors[idx * 3 + 1] = THREE.MathUtils.lerp(catCol.g * 0.7, 1.0, act) * categoryDim;
        particleColors[idx * 3 + 2] = THREE.MathUtils.lerp(catCol.b * 0.7, 1.0, act) * categoryDim;
      } else {
        activityLevels[idx] = 0.0;
        particleColors[idx * 3 + 0] = baseColors[idx * 3 + 0];
        particleColors[idx * 3 + 1] = baseColors[idx * 3 + 1];
        particleColors[idx * 3 + 2] = baseColors[idx * 3 + 2];
        activeNeuronIndices.delete(idx);
      }
    }
    pointCloud.geometry.attributes.color.needsUpdate = true;
  }

  // Subtle auto-rotation
  if (controls && !controls.state) {
    const time = performance.now() * 0.001;
    scene.rotation.y = Math.sin(time * 0.08) * 0.06;
  }
}

// ================================================================= Secondary PIP Drone View: Expandable & Responsive
function setPipMode(mode) {
  pipMode = mode;
  elDronePip.classList.remove("minimized", "normal", "maximized");
  elDronePip.classList.add(mode);

  if (btnPipMin) btnPipMin.classList.toggle("active", mode === "minimized");
  if (btnPipNorm) btnPipNorm.classList.toggle("active", mode === "normal");
  if (btnPipMax) btnPipMax.classList.toggle("active", mode === "maximized");

  // Re-size WebGL canvas to fit container
  setTimeout(updatePipCanvasSize, 50);
  setTimeout(updatePipCanvasSize, 300);
}

function cyclePipMode() {
  if (pipMode === "normal") setPipMode("maximized");
  else if (pipMode === "maximized") setPipMode("minimized");
  else setPipMode("normal");
}

function setPipCamMode(mode) {
  pipCamMode = mode;
  if (btnCamChase) btnCamChase.classList.toggle("active", mode === "chase");
  if (btnCamOrbit) btnCamOrbit.classList.toggle("active", mode === "orbit");
  if (btnCamTop) btnCamTop.classList.toggle("active", mode === "top");
}

function updatePipCanvasSize() {
  if (pipMode === "minimized") return;
  const wrap = elPipCanvas.parentElement;
  if (!wrap) return;
  const rect = wrap.getBoundingClientRect();
  const width = Math.max(10, Math.floor(rect.width));
  const height = Math.max(10, Math.floor(rect.height));

  pipRenderer.setSize(width, height, false);
  pipCamera.aspect = width / height;
  pipCamera.updateProjectionMatrix();
}

function updateDronePIP(dt) {
  if (pipMode === "minimized" || !pipDroneRoot) return;

  // Smooth position interpolation
  droneState.pos[0] += (targetDroneState.pos[0] - droneState.pos[0]) * 0.25;
  droneState.pos[1] += (targetDroneState.pos[1] - droneState.pos[1]) * 0.25;
  droneState.pos[2] += (targetDroneState.pos[2] - droneState.pos[2]) * 0.25;
  droneState.yaw += (targetDroneState.yaw - droneState.yaw) * 0.25;

  const [x, y, z] = droneState.pos;
  // Position drone with slight vertical clearance above floor
  const p3 = simToThree(x, y, z + 0.12);
  pipDroneRoot.position.copy(p3);
  pipDroneRoot.rotation.y = droneState.yaw;

  // Animate drone 3D model (rotors spinning, blur discs, LED beacons)
  if (pipDrone && pipDrone.update) {
    pipDrone.update(dt, {
      flying: true,
      throttle: droneState.throttle || 0.1,
      escape: droneState.escape || false,
      time: performance.now() * 0.001
    });
  }

  // Update flight trail
  if (trailPos) {
    trailPos[trailIdx * 3 + 0] = p3.x;
    trailPos[trailIdx * 3 + 1] = p3.y;
    trailPos[trailIdx * 3 + 2] = p3.z;

    const col = droneState.escape ? new THREE.Color(0xff2a85) : new THREE.Color(0x00e5ff);
    trailCol[trailIdx * 3 + 0] = col.r;
    trailCol[trailIdx * 3 + 1] = col.g;
    trailCol[trailIdx * 3 + 2] = col.b;

    trailIdx = (trailIdx + 1) % TRAIL_N;
    trailGeo.attributes.position.needsUpdate = true;
    trailGeo.attributes.color.needsUpdate = true;
  }

  // Camera Mode Handling
  if (pipCamMode === "chase") {
    const chaseDist = pipMode === "maximized" ? 3.4 : 2.6;
    const chaseHeight = pipMode === "maximized" ? 1.5 : 1.2;
    const targetCamX = p3.x - chaseDist * Math.cos(droneState.yaw);
    const targetCamZ = p3.z + chaseDist * Math.sin(droneState.yaw);
    const targetCamY = p3.y + chaseHeight;

    pipCamera.position.lerp(new THREE.Vector3(targetCamX, targetCamY, targetCamZ), 0.12);
    pipControls.target.lerp(p3, 0.18);
  } else if (pipCamMode === "top") {
    pipCamera.position.set(0.0, 6.2, 0.01);
    pipControls.target.set(0.0, 0.0, 0.0);
  }

  // Update HUD text
  if (elPipAlt) elPipAlt.innerText = `${droneState.pos[2].toFixed(2)}m`;
  if (elPipSpd) elPipSpd.innerText = `${(telemetryState.speed_mps || 0).toFixed(2)}m/s`;
  if (elPipMode) elPipMode.innerText = activeMode.toUpperCase();
}

function updateTelemetryStrip(tel) {
  const act = tel.neural_activity_pct !== undefined ? tel.neural_activity_pct : 14.2;
  const alt = tel.alt_m !== undefined ? tel.alt_m.toFixed(2) : "1.15";
  const spd = tel.speed_mps !== undefined ? tel.speed_mps.toFixed(2) : "0.38";
  const obs = tel.dist_obstacle_m !== undefined ? tel.dist_obstacle_m.toFixed(2) : "2.10";
  const rtf = tel.rtf !== undefined ? `${tel.rtf.toFixed(1)}x` : "1.0x";
  const status = isPaused ? "PAUSED" : "RUNNING";

  if (elFpsVal) elFpsVal.innerText = measuredFps;
  if (elRtfVal) elRtfVal.innerText = rtf;

  if (elTelemetryStrip) {
    elTelemetryStrip.innerHTML = `
      <span>FPS: <b id="fpsVal">${measuredFps}</b></span>
      <span class="sep">·</span>
      <span>RTF: <b id="rtfVal">${rtf}</b></span>
      <span class="sep">·</span>
      <span>Neural activity: <b>${act}%</b></span>
      <span class="sep">·</span>
      <span>Behaviour: <b>${currentBehavior}</b></span>
      <span class="sep">·</span>
      <span>Alt: <b>${alt} m</b></span>
      <span class="sep">·</span>
      <span>Speed: <b>${spd} m/s</b></span>
      <span class="sep">·</span>
      <span>Obstacle: <b>${obs} m</b></span>
      <span class="sep">·</span>
      <span>Simulation: <b>${status}</b></span>
    `;
  }
}

// Standalone simulation fallback
let localSimT = 0;
function runLocalSimStep(dt) {
  if (isConnected || isPaused) return;

  localSimT += dt;
  const time = localSimT;

  const tOptic = 30 + 15 * Math.sin(time * 1.5);
  const tMB = 12 + 6 * Math.sin(time * 0.8 + 1.0);
  const tCX = 22 + 10 * Math.cos(time * 1.2);
  const tDN = 18 + 12 * Math.sin(time * 2.1);
  const tLeg = 6 + 4 * Math.sin(time * 0.5);
  const tAL = 14 + 5 * Math.sin(time * 0.9);
  const tWing = 32 + 14 * Math.cos(time * 2.5);
  const tHal = 45 + 18 * Math.sin(time * 3.0);

  const rates = [tOptic, tMB, tCX, tDN, tLeg, tAL, tWing, tHal];
  CATEGORIES.forEach((c, idx) => {
    c.hz = rates[idx];
    c.act = Math.min(1.0, rates[idx] / 60.0);
  });
  updateLegendValues();

  // Sparse spike firing
  if (nNeurons > 0) {
    const nSpikes = Math.floor(10 + Math.random() * 15);
    const spikeIdxs = [];
    for (let k = 0; k < nSpikes; k++) {
      spikeIdxs.push(Math.floor(Math.random() * nNeurons));
    }
    triggerActiveNeurons(spikeIdxs);
  }

  // Local simulated drone physics
  const speed = 0.35;
  const yawRate = 0.25 * Math.sin(time * 0.7);
  targetDroneState.yaw += yawRate * dt;
  targetDroneState.pos[0] += Math.cos(targetDroneState.yaw) * speed * dt;
  targetDroneState.pos[1] += Math.sin(targetDroneState.yaw) * speed * dt;
  targetDroneState.pos[2] = 1.0 + 0.15 * Math.sin(time * 1.4);

  if (Math.abs(targetDroneState.pos[0]) > 2.2) targetDroneState.pos[0] = -Math.sign(targetDroneState.pos[0]) * 2.0;
  if (Math.abs(targetDroneState.pos[1]) > 2.2) targetDroneState.pos[1] = -Math.sign(targetDroneState.pos[1]) * 2.0;

  if (Math.abs(yawRate) > 0.18) {
    currentBehavior = yawRate > 0 ? "TURNING RIGHT" : "TURNING LEFT";
    currentExplanation = "Differential descending activation adjusts asymmetric wing power steering.";
  } else if (Math.sin(time * 1.4) > 0.6) {
    currentBehavior = "ASCENDING";
    currentExplanation = "Upward visual optic flow increases bilateral descending wing elevation.";
  } else {
    currentBehavior = "SCANNING";
    currentExplanation = "Coordinated optic flow and haltere gyroscopic stabilization.";
  }

  if (elBehaviorTitle) elBehaviorTitle.innerText = currentBehavior;
  if (elBehaviorExpl) elBehaviorExpl.innerText = currentExplanation;

  updateTelemetryStrip({
    alt_m: targetDroneState.pos[2],
    speed_mps: speed,
    dist_obstacle_m: 2.15,
    dist_target_m: 1.80,
    collisions: 0,
    neural_activity_pct: 14.5,
    rtf: 1.0
  });
}

function resetLocalDrone() {
  targetDroneState = { pos: [-1.5, 0.0, 1.0], yaw: 0, escape: false };
  droneState = { pos: [-1.5, 0.0, 1.0], vel: [0, 0, 0], yaw: 0, throttle: 0, forward: 0, escape: false };
}

// ================================================================= User Interface & Event Listeners
function setupUIEventListeners() {
  // Mode selection buttons
  if (btnModeNeural) btnModeNeural.addEventListener("click", () => setMode("neural"));
  if (btnModeBaseline) btnModeBaseline.addEventListener("click", () => setMode("baseline"));
  if (btnModeManual) btnModeManual.addEventListener("click", () => setMode("manual"));

  // Env selection buttons
  if (btnEnvBedroom) btnEnvBedroom.addEventListener("click", () => setEnv("bedroom"));
  if (btnEnvArena) btnEnvArena.addEventListener("click", () => setEnv("arena"));
  if (btnEnvCourse) btnEnvCourse.addEventListener("click", () => setEnv("course"));

  // PIP Window Controls
  if (btnPipMin) btnPipMin.addEventListener("click", () => setPipMode("minimized"));
  if (btnPipNorm) btnPipNorm.addEventListener("click", () => setPipMode("normal"));
  if (btnPipMax) btnPipMax.addEventListener("click", () => setPipMode("maximized"));
  if (btnPipCycle) btnPipCycle.addEventListener("click", cyclePipMode);

  // PIP Camera Modes
  if (btnCamChase) btnCamChase.addEventListener("click", () => setPipCamMode("chase"));
  if (btnCamOrbit) btnCamOrbit.addEventListener("click", () => setPipCamMode("orbit"));
  if (btnCamTop) btnCamTop.addEventListener("click", () => setPipCamMode("top"));

  // Performance Glow Toggle
  if (btnToggleBloom) {
    btnToggleBloom.addEventListener("click", () => {
      isBloomEnabled = !isBloomEnabled;
      btnToggleBloom.innerText = isBloomEnabled ? "GLOW: ON" : "GLOW: OFF";
      btnToggleBloom.classList.toggle("active", isBloomEnabled);
    });
  }

  // Simulation controls
  if (btnPause) {
    btnPause.addEventListener("click", () => {
      sendAction({ action: "toggle_pause" });
      isPaused = !isPaused;
      btnPause.innerText = isPaused ? "RESUME" : "PAUSE";
    });
  }
  if (btnReset) {
    btnReset.addEventListener("click", () => {
      sendAction({ action: "reset" });
    });
  }
  if (btnPoke) {
    btnPoke.addEventListener("click", () => {
      sendAction({ action: "poke", target: "LC4_L", hz: 220.0, ms: 80.0 });
      triggerLocalSpikes("LC4_L");
    });
  }
  if (btnSwat) {
    btnSwat.addEventListener("click", () => {
      sendAction({ action: "poke", target: "DNp01_L", hz: 350.0, ms: 50.0 });
      currentBehavior = "GIANT FIBER ESCAPE";
      currentExplanation = "High-velocity looming visual stimulus triggers giant fiber DNp01 jump reflex.";
      if (elBehaviorTitle) {
        elBehaviorTitle.innerText = currentBehavior;
        elBehaviorTitle.className = "status-title alert";
      }
      if (elBehaviorExpl) elBehaviorExpl.innerText = currentExplanation;
      triggerLocalSpikes("DNp01");
    });
  }

  // Keyboard controls
  window.addEventListener("keydown", (e) => {
    if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;

    if (e.code === "Space") {
      e.preventDefault();
      sendAction({ action: "toggle_pause" });
      isPaused = !isPaused;
      if (btnPause) btnPause.innerText = isPaused ? "RESUME" : "PAUSE";
    } else if (e.key === "r" || e.key === "R") {
      sendAction({ action: "reset" });
    } else if (e.key === "v" || e.key === "V") {
      cyclePipMode();
    } else if (e.key === "c" || e.key === "C") {
      const modes = ["chase", "orbit", "top"];
      const nextIdx = (modes.indexOf(pipCamMode) + 1) % modes.length;
      setPipCamMode(modes[nextIdx]);
    } else if (e.key === "m" || e.key === "M") {
      const modes = ["neural", "baseline", "manual"];
      const nextIdx = (modes.indexOf(activeMode) + 1) % modes.length;
      setMode(modes[nextIdx]);
    } else if (e.key === "e" || e.key === "E") {
      const envs = ["bedroom", "arena", "course"];
      const nextIdx = (envs.indexOf(activeEnv) + 1) % envs.length;
      setEnv(envs[nextIdx]);
    } else if (e.key === "p" || e.key === "P") {
      sendAction({ action: "poke", target: "LC4_L", hz: 220.0, ms: 80.0 });
      triggerLocalSpikes("LC4_L");
    } else if (e.key === "s" || e.key === "S") {
      sendAction({ action: "poke", target: "DNp01_L", hz: 350.0, ms: 50.0 });
      currentBehavior = "GIANT FIBER ESCAPE";
      currentExplanation = "Bilateral LC4/LPLC2 looming triggers giant fiber DNp01 jump reflex.";
      if (elBehaviorTitle) {
        elBehaviorTitle.innerText = currentBehavior;
        elBehaviorTitle.className = "status-title alert";
      }
      if (elBehaviorExpl) elBehaviorExpl.innerText = currentExplanation;
      triggerLocalSpikes("DNp01");
    } else if (activeMode === "manual") {
      let fwd = 0.0, yaw = 0.0, thr = 0.0;
      if (e.key === "w" || e.key === "W") fwd = 0.4;
      if (e.key === "s" || e.key === "S") fwd = -0.4;
      if (e.key === "a" || e.key === "A") yaw = 0.5;
      if (e.key === "d" || e.key === "D") yaw = -0.5;
      if (e.key === "i" || e.key === "I") thr = 0.4;
      if (e.key === "k" || e.key === "K") thr = -0.4;
      if (fwd !== 0 || yaw !== 0 || thr !== 0) {
        sendAction({ action: "manual_cmd", throttle: thr, yaw: yaw, forward: fwd, lateral: 0.0 });
      }
    }
  });

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setSize(window.innerWidth, window.innerHeight);
    updatePipCanvasSize();
  });
}

function setMode(mode) {
  activeMode = mode;
  sendAction({ action: "mode", mode: mode });
  if (btnModeNeural) btnModeNeural.classList.toggle("active", mode === "neural");
  if (btnModeBaseline) btnModeBaseline.classList.toggle("active", mode === "baseline");
  if (btnModeManual) btnModeManual.classList.toggle("active", mode === "manual");
}

function setEnv(env) {
  activeEnv = env;
  sendAction({ action: "env", env: env });
  if (btnEnvBedroom) btnEnvBedroom.classList.toggle("active", env === "bedroom");
  if (btnEnvArena) btnEnvArena.classList.toggle("active", env === "arena");
  if (btnEnvCourse) btnEnvCourse.classList.toggle("active", env === "course");
}

// ================================================================= Main Animation Loop
let lastTime = performance.now();

function animate() {
  requestAnimationFrame(animate);

  const now = performance.now();
  const dt = Math.min(0.1, (now - lastTime) * 0.001);
  lastTime = now;

  // FPS calculation
  frameCounter++;
  if (now - lastFpsCheck >= 1000) {
    measuredFps = Math.round((frameCounter * 1000) / (now - lastFpsCheck));
    frameCounter = 0;
    lastFpsCheck = now;
    if (elFpsVal) elFpsVal.innerText = measuredFps;
  }

  // 1. Controls update
  controls.update();
  pipControls.update();

  // 2. Standalone fallback step if WebSocket is not connected
  if (!isConnected) {
    runLocalSimStep(dt);
  }

  // 3. Update particle colors & activity pulses (sparse, fast!)
  updateNeuralVisuals(dt);

  // 4. Update PIP drone flight
  updateDronePIP(dt);

  // 5. Render main nervous system (with bloom or direct)
  if (isBloomEnabled) {
    composer.render();
  } else {
    renderer.render(scene, camera);
  }

  // 6. Render secondary PIP drone viewport
  if (pipMode !== "minimized") {
    pipRenderer.render(pipScene, pipCamera);
  }
}

// ================================================================= Initialization
async function init() {
  setupUIEventListeners();
  await loadCNSData();
  connectWebSocket();
  animate();
}

window.addEventListener("DOMContentLoaded", init);
