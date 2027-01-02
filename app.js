import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// ============================================================
// 0. WEBGL PRE-FLIGHT CHECK & PATH RESOLUTION
// ============================================================
function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch {
    return false;
  }
}

const loaderEl = document.getElementById('loader');
const loaderText = document.getElementById('loader-text');
const loaderPct = document.getElementById('loader-pct');
const loaderBar = document.getElementById('loader-bar');

if (!hasWebGL()) {
  loaderText.textContent = 'WebGL Not Supported';
  loaderPct.textContent = '';
  document.getElementById('webgl-fallback').classList.add('visible');
  throw new Error('WebGL unavailable');
}

const IS_GH_PAGES = window.location.hostname.endsWith('github.io');
const MODEL_DIR = IS_GH_PAGES ? './' : './models/';
const ICON_DIR  = IS_GH_PAGES ? './' : './icons/';

// ============================================================
// 1. GAME DATA: 6 PASTEL COLORS, 5 PIECES, 18 TERRAINS, BOM
// ============================================================
const PASTEL_COLORS = [
  { id: 'pastel-red',    name: 'Pastel Red',    short: 'Red',    hex: '#F28B82' },
  { id: 'pastel-orange', name: 'Pastel Orange', short: 'Orange', hex: '#FFB870' },
  { id: 'pastel-green',  name: 'Pastel Green',  short: 'Green',  hex: '#8AD69B' },
  { id: 'pastel-yellow', name: 'Pastel Yellow', short: 'Yellow', hex: '#FDE178' },
  { id: 'pastel-purple', name: 'Pastel Purple', short: 'Purple', hex: '#B798E8' },
  { id: 'pastel-blue',   name: 'Pastel Blue',   short: 'Blue',   hex: '#89C4F4' },
];

const INFRA_DEFS = [
  { id: 'miswe_rover',    slot: 'infra',     name: 'MISWE Rover',         file: MODEL_DIR + 'miswe_rover.glb',    icon: ICON_DIR + 'miswe_rover.png',    hint: '6-Wheel Exploration',          badge: '3D Printed Infrastructure', printFile: '05_Infrastructures/MISWE_Rover.3mf (.stl)',              dims: '101.5 × 72.8 × 55.5 mm' },
  { id: 'power_tower',    slot: 'infra',     name: 'Power Tower Station', file: MODEL_DIR + 'power_tower.glb',    icon: ICON_DIR + 'power_tower.png',    hint: 'Energy Generator',             badge: '3D Printed Infrastructure', printFile: '05_Infrastructures/Power_Tower_Station.3mf (.stl)',       dims: '57.3 × 57.3 × 94.4 mm' },
  { id: 'mars_excavator', slot: 'infra',     name: 'Mars Excavator',      file: MODEL_DIR + 'mars_excavator.glb', icon: ICON_DIR + 'mars_excavator.png', hint: 'Regolith Miner',               badge: '3D Printed Infrastructure', printFile: '05_Infrastructures/Mars_Excavator.3mf (.stl)',            dims: '155.8 × 79.2 × 62.2 mm' },
  { id: 'biodome',        slot: 'infra',     name: 'Biodome',             file: MODEL_DIR + 'biodome.glb',        icon: ICON_DIR + 'biodome.png',        hint: '80mm Habitat Dome',            badge: '3D Printed Infrastructure', printFile: '05_Infrastructures/Biodome_Observation_Dome.3mf (.stl)',  dims: '80.0 × 80.0 × 36.0 mm' },
  { id: 'astronaut',      slot: 'astronaut', name: 'Astronaut',           file: MODEL_DIR + 'astronaut.glb',      icon: ICON_DIR + 'astronaut.png',      hint: 'Player Figure · Can Share Hex', badge: '3D Printed Player Figure', wide: true, printFile: '06_Player_Figures/Astronaut_Player_Figure.3mf (.stl)', dims: '52.8 × 42.3 × 74.2 mm' },
];
const INFRA_BY_ID = new Map(INFRA_DEFS.map(d => [d.id, d]));

const HEX_D = 0.1842;
const DISH_Y = 0.09245;
const CORNER_KEYS = new Set(['0,-2', '-2,0', '2,-2', '-2,2', '2,0', '0,2']);

const CANONICAL_TILES = [
  { q:  0, r: -2, type: 'Ore',   num: 2, variant: 'plain' },
  { q: -1, r: -1, type: 'Bio',   num: 2, variant: 'A' },
  { q:  1, r: -2, type: 'Power', num: 2, variant: 'plain' },
  { q: -2, r:  0, type: 'Water', num: 2, variant: 'plain' },
  { q:  2, r: -2, type: 'Water', num: 2, variant: 'A' },
  { q:  0, r: -1, type: 'Power', num: 3, variant: 'plain' },
  { q: -1, r:  0, type: 'Ore',   num: 3, variant: 'plain' },
  { q:  1, r: -1, type: 'Ore',   num: 3, variant: 'plain' },
  { q: -2, r:  1, type: 'Power', num: 2, variant: 'plain' },
  { q:  2, r: -1, type: 'Bio',   num: 2, variant: 'C' },
  { q: -1, r:  1, type: 'Power', num: 3, variant: 'B' },
  { q:  1, r:  0, type: 'Power', num: 3, variant: 'plain' },
  { q:  0, r:  1, type: 'Bio',   num: 3, variant: 'plain' },
  { q: -2, r:  2, type: 'Ore',   num: 2, variant: 'A' },
  { q:  2, r:  0, type: 'Ore',   num: 2, variant: 'plain' },
  { q: -1, r:  2, type: 'Bio',   num: 2, variant: 'C' },
  { q:  1, r:  1, type: 'Power', num: 2, variant: 'plain' },
  { q:  0, r:  2, type: 'Water', num: 2, variant: 'B' },
];

const TERRAIN_TILES = CANONICAL_TILES.map((t, idx) => {
  const xb = HEX_D * (Math.sqrt(3) / 2) * t.q;
  const yb = HEX_D * (t.r + t.q / 2);
  return {
    ...t,
    key: `${t.q},${t.r}`,
    index: idx,
    pos: new THREE.Vector3(xb, DISH_Y, -yb),
  };
});
const TERRAIN_BY_KEY = new Map(TERRAIN_TILES.map(t => [t.key, t]));

const BOM_GROUPS = [
  {
    group: '01_Board_Frames & Perimeter (49 Pieces)',
    items: [
      { name: 'Standard Hex Frame',         qty: '13×', dims: '212.5 × 184.0 × 20.1 mm', swatch: '#4B4F56', match: n => n.startsWith('Exp_Frame_') && !CORNER_KEYS.has(n.replace('Exp_Frame_', '').replace('_', ',')) },
      { name: 'Corner Hex Frame (Leg)',     qty: '6×',  dims: '212.5 × 184.0 × 20.1 mm', swatch: '#4B4F56', match: n => n.startsWith('Exp_Frame_') && CORNER_KEYS.has(n.replace('Exp_Frame_', '').replace('_', ',')) },
      { name: 'Perimeter Bracket (Std)',    qty: '24×', dims: '75.0 × 43.0 × 23.0 mm',   swatch: 'linear-gradient(135deg,#4B4F56 50%,#1d7a9e 50%)', match: n => n.startsWith('Exp_PerimBracket_Std_') },
      { name: 'Perimeter Bracket (Corner)', qty: '6×',  dims: '75.0 × 43.0 × 23.0 mm',   swatch: 'linear-gradient(135deg,#4B4F56 50%,#1d7a9e 50%)', match: n => n.startsWith('Exp_PerimBracket_Corner_') },
    ],
  },
  {
    group: '02_Terrain_Tiles (18 Pieces)',
    items: [
      { name: 'Mars Terrain — Plain',     qty: '10×', dims: '158.5 × 183.0 × 12.0 mm', swatch: '#C9AE87', match: n => n.startsWith('Exp_Terrain_') && getTileVariantForMesh(n) === 'plain' },
      { name: 'Mars Terrain — Rocks A',   qty: '3×',  dims: '158.5 × 183.0 × 18.8 mm', swatch: '#C9AE87', match: n => n.startsWith('Exp_Terrain_') && getTileVariantForMesh(n) === 'A' },
      { name: 'Mars Terrain — Rocks B',   qty: '2×',  dims: '158.5 × 183.0 × 19.9 mm', swatch: '#C9AE87', match: n => n.startsWith('Exp_Terrain_') && getTileVariantForMesh(n) === 'B' },
      { name: 'Mars Terrain — Rocks C',   qty: '3×',  dims: '158.5 × 183.0 × 21.5 mm', swatch: '#C9AE87', match: n => n.startsWith('Exp_Terrain_') && getTileVariantForMesh(n) === 'C' },
    ],
  },
  {
    group: '03_Terrain_Markers (18 Pieces)',
    items: [
      { name: 'Power Markers (2 & 3)',    qty: '6×',  dims: '50.0 × 50.0 × 4.5 mm', swatch: 'linear-gradient(135deg,#1a1c20 50%,#f5d10a 50%)', match: n => n.startsWith('Exp_Marker_') && getMarkerTypeForMesh(n) === 'Power' },
      { name: 'Bio Leaf Markers (2 & 3)', qty: '4×',  dims: '50.0 × 50.0 × 4.5 mm', swatch: 'linear-gradient(135deg,#1a1c20 50%,#00ae42 50%)', match: n => n.startsWith('Exp_Marker_') && getMarkerTypeForMesh(n) === 'Bio' },
      { name: 'Water Markers (2 & 3)',    qty: '3×',  dims: '50.0 × 50.0 × 4.5 mm', swatch: 'linear-gradient(135deg,#1a1c20 50%,#1c6ef2 50%)', match: n => n.startsWith('Exp_Marker_') && getMarkerTypeForMesh(n) === 'Water' },
      { name: 'Ore Markers (TBD 3D)',     qty: '5×',  dims: '50.0 × 50.0 × 2.6 mm', swatch: 'linear-gradient(135deg,#b85234 60%,#ffffff 60%)', match: n => n.startsWith('Exp_Marker_') && getMarkerTypeForMesh(n) === 'Ore' },
    ],
  },
  {
    group: '04_Central_Hub (5 Pieces)',
    items: [
      { name: 'Central Hub Base & Tower', qty: '1×',  dims: '158.5 × 183.0 × 60.0 mm', swatch: '#3B3E44', match: n => n === 'Exp_Hub_Tower' },
      { name: 'Geodesic Sphere (1.5×)',   qty: '1×',  dims: '88.3 × 87.8 × 74.9 mm',   swatch: '#EEF4FF', match: n => n.includes('Sphere') },
      { name: 'Corner Pillars (1.5×)',    qty: '3×',  dims: '16.2 × 16.3 × 23.7 mm',   swatch: '#EEF4FF', match: n => n.includes('Pillar') },
    ],
  },
  {
    group: '05–06_Playable Pieces (6 Pastel Colors)',
    items: [
      { name: 'MISWE Rover',              qty: 'Var', dims: '101.5 × 72.8 × 55.5 mm', swatch: '#89C4F4', infraId: 'miswe_rover' },
      { name: 'Power Tower Station',      qty: 'Var', dims: '57.3 × 57.3 × 94.4 mm',  swatch: '#FDE178', infraId: 'power_tower' },
      { name: 'Mars Excavator',           qty: 'Var', dims: '155.8 × 79.2 × 62.2 mm', swatch: '#B798E8', infraId: 'mars_excavator' },
      { name: 'Biodome Habitat',          qty: 'Var', dims: '80.0 × 80.0 × 36.0 mm',  swatch: '#8AD69B', infraId: 'biodome' },
      { name: 'Astronaut Player Figure',  qty: 'Var', dims: '52.8 × 42.3 × 74.2 mm',  swatch: '#F28B82', infraId: 'astronaut' },
    ],
  },
  {
    group: 'Bought Hardware & Magnetic Wall (42+)',
    items: [
      { name: 'Corner Support Legs',        qty: '6×',  dims: 'Ø28.0 × 85.0 mm',        swatch: '#1A1C20', match: n => n.startsWith('Exp_Leg_') },
      { name: 'M10 Mounting Bolts',         qty: '6×',  dims: 'M10 (pan head & washer)', swatch: '#D8DCE2', match: n => n.startsWith('Exp_Bolt_') },
      { name: 'Magnetic Wall Tiles (Clear)',qty: '30×', dims: '75.0 × 75.0 × 6.5 mm',   swatch: 'linear-gradient(135deg,#d8ecff 65%,#2a2e38 65%)', match: n => n.startsWith('Exp_MagTile_') },
    ],
  },
];

const ASSEMBLY_STEPS = [
  { step: 1, p: 0.16, title: 'Step 1 of 6 · Support Legs',        desc: '6× black corner support legs elevate the 920 mm board 85 mm off the table.' },
  { step: 2, p: 0.34, title: 'Step 2 of 6 · 19 Hex Frames',       desc: '13× Standard + 6× Corner dark-gray frames interlock flush across all edges.' },
  { step: 3, p: 0.48, title: 'Step 3 of 6 · M10 Corner Bolts',    desc: '6× stainless M10 bolts & washers fasten each corner leg through its frame mount.' },
  { step: 4, p: 0.66, title: 'Step 4 of 6 · Terrains & Hub Tower', desc: '18× Martian terrain tiles and the 1.5× Central Hub drop into frame ledges.' },
  { step: 5, p: 0.84, title: 'Step 5 of 6 · Markers & Pillars',   desc: '18× resource tokens (50 mm) & 3× frosted corner pillars seat flush in sockets.' },
  { step: 6, p: 1.00, title: 'Step 6 of 6 · Geodesic Sphere & Units', desc: 'Crown the hub with the frosted geodesic dome & deploy colony units!' },
];

const SCENARIOS = {
  empty: [],
  early: [
    { key: '0,-1',  infra: 'astronaut',   color: 5, rot: 0.2 },
    { key: '0,-2',  infra: 'miswe_rover', color: 5, rot: 0.5 },
    { key: '-1,1',  infra: 'astronaut',   color: 0, rot: -0.3 },
    { key: '-2,0',  infra: 'biodome',     color: 0, rot: 0.7 },
    { key: '1,0',   infra: 'astronaut',   color: 2, rot: 0.1 },
    { key: '2,-1',  infra: 'biodome',     color: 2, rot: 0.0 },
  ],
  midgame: [
    { key: '0,-2',  infra: 'miswe_rover',    color: 5, rot: 0.4 },
    { key: '-1,-1', infra: 'astronaut',      color: 0, rot: 0.3 },
    { key: '-2,0',  infra: 'biodome',        color: 0, rot: 0.8 },
    { key: '0,-1',  infra: 'astronaut',      color: 4, rot: -0.2 },
    { key: '1,-2',  infra: 'power_tower',    color: 3, rot: 0.2 },
    { key: '1,-2',  infra: 'astronaut',      color: 3, rot: 0.4 }, // Co-occupied example!
    { key: '-1,0',  infra: 'mars_excavator', color: 4, rot: -0.5 },
    { key: '1,-1',  infra: 'power_tower',    color: 5, rot: 1.0 },
    { key: '2,-1',  infra: 'biodome',        color: 2, rot: 0.0 },
    { key: '-1,1',  infra: 'miswe_rover',    color: 1, rot: 1.2 },
    { key: '1,0',   infra: 'mars_excavator', color: 3, rot: 0.7 },
    { key: '1,1',   infra: 'astronaut',      color: 5, rot: -0.4 },
    { key: '-1,2',  infra: 'power_tower',    color: 2, rot: -0.4 },
    { key: '0,2',   infra: 'biodome',        color: 4, rot: 0.3 },
  ],
  metropolis: [
    { key: '0,-2',  infra: 'miswe_rover',    color: 5, rot: 0.4 },
    { key: '0,-2',  infra: 'astronaut',      color: 5, rot: 0.1 },
    { key: '-1,-1', infra: 'biodome',        color: 0, rot: 0.2 },
    { key: '-1,-1', infra: 'astronaut',      color: 0, rot: 0.5 },
    { key: '1,-2',  infra: 'power_tower',    color: 3, rot: 0.0 },
    { key: '-2,0',  infra: 'mars_excavator', color: 1, rot: 0.9 },
    { key: '2,-2',  infra: 'biodome',        color: 2, rot: 0.6 },
    { key: '0,-1',  infra: 'power_tower',    color: 4, rot: 0.3 },
    { key: '0,-1',  infra: 'astronaut',      color: 4, rot: -0.2 },
    { key: '-1,0',  infra: 'mars_excavator', color: 0, rot: -0.6 },
    { key: '1,-1',  infra: 'miswe_rover',    color: 3, rot: 1.1 },
    { key: '-2,1',  infra: 'power_tower',    color: 1, rot: 0.2 },
    { key: '2,-1',  infra: 'biodome',        color: 2, rot: 0.1 },
    { key: '2,-1',  infra: 'astronaut',      color: 2, rot: -0.3 },
    { key: '-1,1',  infra: 'miswe_rover',    color: 1, rot: 1.2 },
    { key: '1,0',   infra: 'mars_excavator', color: 5, rot: 0.7 },
    { key: '0,1',   infra: 'biodome',        color: 3, rot: 0.5 },
    { key: '0,1',   infra: 'astronaut',      color: 3, rot: 0.0 },
    { key: '-2,2',  infra: 'mars_excavator', color: 4, rot: -0.3 },
    { key: '2,0',   infra: 'power_tower',    color: 5, rot: 0.4 },
    { key: '-1,2',  infra: 'biodome',        color: 1, rot: 0.8 },
    { key: '1,1',   infra: 'power_tower',    color: 2, rot: -0.4 },
    { key: '0,2',   infra: 'miswe_rover',    color: 0, rot: 0.2 },
    { key: '0,2',   infra: 'astronaut',      color: 1, rot: -0.5 },
  ],
};

// ============================================================
// 2. PROCEDURAL WEB AUDIO SFX (MUTED BY DEFAULT)
// ============================================================
let audioEnabled = false;
let audioCtx = null;

function ensureAudio() {
  if (!audioEnabled) return null;
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audioCtx = new AC();
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function playSFX(type) {
  const ctx = ensureAudio();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain);
  gain.connect(ctx.destination);

  if (type === 'place') {
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.085);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.start(now); osc.stop(now + 0.12);
  } else if (type === 'click') {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.045);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.start(now); osc.stop(now + 0.06);
  } else if (type === 'remove') {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(310, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.09);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.10);
    osc.start(now); osc.stop(now + 0.11);
  } else if (type === 'chime') {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(660, now + 0.14);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.start(now); osc.stop(now + 0.19);
  }
}

let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('visible'), 2500);
}

// ============================================================
// 3. THREE.JS SCENE, RENDERER, BLOOM & 3 ENVIRONMENT PRESETS
// ============================================================
const wrap = document.getElementById('canvas-wrap');
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: true,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: true,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
wrap.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#04060d');

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.02, 85);
camera.position.set(-0.10, 0.62, 1.08);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.target.set(0, 0.10, 0.01);
controls.minDistance = 0.26;
controls.maxDistance = 2.8;
controls.maxPolarAngle = Math.PI * 0.62;
controls.update();

// Post-processing Composer with Selective Subtle Bloom
const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(scene, camera);
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.22, // subtle sci-fi glow strength
  0.42, // soft radius
  0.88  // high threshold so only luminous dome & bright stars glow
);
const outputPass = new OutputPass();
composer.addPass(renderPass);
composer.addPass(bloomPass);
composer.addPass(outputPass);

let bloomEnabled = true;

// --- Environment 1: Deep Space Nebula + Flickering Stars + Stardust ---
const nebulaUniforms = { uTime: { value: 0 }, uMode: { value: 0.0 } }; // 0=space, 1=studio, 2=mars
const nebulaGeo = new THREE.SphereGeometry(34, 48, 32);
const nebulaMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: nebulaUniforms,
  vertexShader: `
    varying vec3 vDir;
    void main() {
      vDir = normalize(position);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    varying vec3 vDir;
    uniform float uTime;
    uniform float uMode;
    float hash(vec3 p) {
      p = fract(p * 0.3183099 + 0.1);
      p *= 17.0;
      return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
    }
    float noise(vec3 x) {
      vec3 i = floor(x), f = fract(x);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(mix(hash(i+vec3(0,0,0)), hash(i+vec3(1,0,0)), f.x),
            mix(hash(i+vec3(0,1,0)), hash(i+vec3(1,1,0)), f.x), f.y),
        mix(mix(hash(i+vec3(0,0,1)), hash(i+vec3(1,0,1)), f.x),
            mix(hash(i+vec3(0,1,1)), hash(i+vec3(1,1,1)), f.x), f.y), f.z);
    }
    float fbm(vec3 p) {
      float v = 0.0, a = 0.5;
      for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.05; a *= 0.5; }
      return v;
    }
    void main() {
      vec3 d = normalize(vDir);
      if (uMode > 0.5 && uMode < 1.5) {
        // Playroom Studio warm soft gradient dome
        float h = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = mix(vec3(0.14, 0.16, 0.21), vec3(0.28, 0.31, 0.37), smoothstep(0.2, 0.9, h));
        col += vec3(0.08, 0.06, 0.04) * smoothstep(0.65, 1.0, h);
        gl_FragColor = vec4(col, 1.0);
        return;
      }
      float band = exp(-pow(d.y * 1.9 + d.x * 0.65 - 0.12, 2.0) * 3.8);
      float n1 = fbm(d * 3.2 + vec3(uTime * 0.008, 0.0, -uTime * 0.005));
      float n2 = fbm(d * 6.5 - vec3(0.0, uTime * 0.006, 0.0));
      vec3 col = vec3(0.010, 0.015, 0.032);
      col += vec3(0.035, 0.065, 0.145) * band * n1 * 1.15;
      col += vec3(0.085, 0.038, 0.115) * pow(n2, 2.2) * (0.45 + 0.85 * band);
      col += vec3(0.16, 0.055, 0.032) * smoothstep(0.42, 0.92, n1 * n2) * (0.35 + 0.75 * band);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const nebulaSky = new THREE.Mesh(nebulaGeo, nebulaMat);
scene.add(nebulaSky);

// 4,200 Flickering Multi-Spectral Stars
const STAR_COUNT = 4200;
const starPos = new Float32Array(STAR_COUNT * 3);
const starColors = new Float32Array(STAR_COUNT * 3);
const starSizes = new Float32Array(STAR_COUNT);
const starPhases = new Float32Array(STAR_COUNT);
const starSpeeds = new Float32Array(STAR_COUNT);

const starPalette = [
  new THREE.Color('#ffffff'),
  new THREE.Color('#cfe4ff'),
  new THREE.Color('#ffe8c8'),
  new THREE.Color('#ffd0b3'),
  new THREE.Color('#b6d4ff'),
];

for (let i = 0; i < STAR_COUNT; i++) {
  const u = Math.random();
  const v = Math.random();
  const theta = 2 * Math.PI * u;
  const phi = Math.acos(2 * v - 1);
  const r = 14 + Math.random() * 14;
  starPos[i * 3]     = r * Math.sin(phi) * Math.cos(theta);
  starPos[i * 3 + 1] = r * Math.cos(phi);
  starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

  const c = starPalette[Math.floor(Math.random() * starPalette.length)];
  const bright = 0.65 + Math.random() * 0.45;
  starColors[i * 3]     = c.r * bright;
  starColors[i * 3 + 1] = c.g * bright;
  starColors[i * 3 + 2] = c.b * bright;

  const isHero = Math.random() < 0.08;
  starSizes[i]  = isHero ? (3.6 + Math.random() * 3.8) : (1.2 + Math.random() * 2.2);
  starPhases[i] = Math.random() * Math.PI * 2;
  starSpeeds[i] = 1.2 + Math.random() * 4.4;
}

const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
starGeo.setAttribute('aColor', new THREE.BufferAttribute(starColors, 3));
starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSizes, 1));
starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhases, 1));
starGeo.setAttribute('aSpeed', new THREE.BufferAttribute(starSpeeds, 1));

const starUniforms = { uTime: { value: 0 }, uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) } };
const starMat = new THREE.ShaderMaterial({
  uniforms: starUniforms,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: `
    attribute vec3 aColor;
    attribute float aSize;
    attribute float aPhase;
    attribute float aSpeed;
    uniform float uTime;
    uniform float uPixelRatio;
    varying vec3 vColor;
    varying float vTwinkle;
    void main() {
      vColor = aColor;
      float t1 = sin(uTime * aSpeed + aPhase);
      float t2 = sin(uTime * (aSpeed * 2.13) + aPhase * 1.7);
      vTwinkle = 0.42 + 0.38 * t1 + 0.20 * t2;
      vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = aSize * (0.78 + 0.38 * vTwinkle) * uPixelRatio * (12.0 / max(2.0, -mvPos.z));
      gl_Position = projectionMatrix * mvPos;
    }
  `,
  fragmentShader: `
    varying vec3 vColor;
    varying float vTwinkle;
    void main() {
      vec2 uv = gl_PointCoord - vec2(0.5);
      float d = length(uv);
      if (d > 0.5) discard;
      float core = exp(-d * d * 28.0);
      float halo = exp(-d * 6.5) * 0.55;
      float crossGlint = exp(-abs(uv.x) * 26.0) * exp(-abs(uv.y) * 6.0) + exp(-abs(uv.y) * 26.0) * exp(-abs(uv.x) * 6.0);
      float alpha = clamp((core + halo + crossGlint * 0.25) * vTwinkle, 0.0, 1.0);
      gl_FragColor = vec4(vColor * (1.2 + 0.5 * core), alpha);
    }
  `,
});
const starField = new THREE.Points(starGeo, starMat);
scene.add(starField);

// Floating Cosmic Stardust
const DUST_COUNT = 260;
const dustPos = new Float32Array(DUST_COUNT * 3);
const dustPhases = new Float32Array(DUST_COUNT);
for (let i = 0; i < DUST_COUNT; i++) {
  const ang = Math.random() * Math.PI * 2;
  const rad = 0.72 + Math.random() * 2.2;
  dustPos[i * 3]     = Math.cos(ang) * rad;
  dustPos[i * 3 + 1] = -0.35 + Math.random() * 1.45;
  dustPos[i * 3 + 2] = Math.sin(ang) * rad;
  dustPhases[i] = Math.random() * Math.PI * 2;
}
const dustGeo = new THREE.BufferGeometry();
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
dustGeo.setAttribute('aPhase', new THREE.BufferAttribute(dustPhases, 1));
const dustUniforms = { uTime: { value: 0 }, uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) } };
const dustMat = new THREE.ShaderMaterial({
  uniforms: dustUniforms,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: `
    attribute float aPhase;
    uniform float uTime;
    uniform float uPixelRatio;
    varying float vAlpha;
    void main() {
      vec3 p = position;
      p.y += sin(uTime * 0.55 + aPhase) * 0.035;
      vAlpha = 0.30 + 0.45 * (0.5 + 0.5 * sin(uTime * 2.3 + aPhase * 2.0));
      vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
      gl_PointSize = 2.8 * uPixelRatio * (2.2 / max(0.5, -mvPos.z));
      gl_Position = projectionMatrix * mvPos;
    }
  `,
  fragmentShader: `
    varying float vAlpha;
    void main() {
      float d = length(gl_PointCoord - vec2(0.5));
      if (d > 0.5) discard;
      float glow = exp(-d * d * 18.0);
      gl_FragColor = vec4(vec3(0.82, 0.90, 1.0), glow * vAlpha);
    }
  `,
});
const starDust = new THREE.Points(dustGeo, dustMat);
scene.add(starDust);

// Lighting Rig
const hemiLight = new THREE.HemisphereLight(0xdce8ff, 0x3b2c26, 0.90);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight(0xfff6e8, 1.85);
keyLight.position.set(-1.1, 1.8, 0.9);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.near = 0.2;
keyLight.shadow.camera.far = 5.0;
const dShadow = 0.68;
keyLight.shadow.camera.left = -dShadow;
keyLight.shadow.camera.right = dShadow;
keyLight.shadow.camera.top = dShadow;
keyLight.shadow.camera.bottom = -dShadow;
keyLight.shadow.bias = -0.0006;
keyLight.shadow.normalBias = 0.004;
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0x8bb8ff, 0.72);
fillLight.position.set(1.2, 1.1, -0.8);
scene.add(fillLight);

// Playroom HDRI Environment Reflection Map
const pmrem = new THREE.PMREMGenerator(renderer);
const texLoader = new THREE.TextureLoader();
texLoader.load(MODEL_DIR + 'playroom_env.jpg', (tex) => {
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  scene.environment = pmrem.fromEquirectangular(tex).texture;
  tex.dispose();
  pmrem.dispose();
});

// ============================================================
// 4. INTERACTIVE DISH TARGETS, RINGS, RIPPLES & 3D SCALE RULER
// ============================================================
const dishTargets = [];
const dishRingMap = new Map();
const dishGeo = new THREE.CircleGeometry(0.056, 36);
dishGeo.rotateX(-Math.PI / 2);

const ringGeo = new THREE.RingGeometry(0.0385, 0.0435, 48);
ringGeo.rotateX(-Math.PI / 2);

for (const tile of TERRAIN_TILES) {
  const hitMesh = new THREE.Mesh(
    dishGeo,
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.position.set(tile.pos.x, tile.pos.y + 0.001, tile.pos.z);
  hitMesh.userData.tile = tile;
  scene.add(hitMesh);
  dishTargets.push(hitMesh);

  const ring = new THREE.Mesh(
    ringGeo,
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  ring.position.set(tile.pos.x, tile.pos.y + 0.0012, tile.pos.z);
  scene.add(ring);
  dishRingMap.set(tile.key, ring);
}

const selRingGeo = new THREE.RingGeometry(0.034, 0.039, 48);
selRingGeo.rotateX(-Math.PI / 2);
const selRing = new THREE.Mesh(
  selRingGeo,
  new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false })
);
selRing.visible = false;
scene.add(selRing);

// Placement Ripple Rings (animated burst when dropping a piece)
const activeRipples = [];
const rippleGeo = new THREE.RingGeometry(0.030, 0.037, 48);
rippleGeo.rotateX(-Math.PI / 2);
function spawnPlacementRipple(pos, colorHex) {
  const mat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(colorHex),
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(rippleGeo, mat);
  mesh.position.set(pos.x, pos.y + 0.0025, pos.z);
  scene.add(mesh);
  activeRipples.push({ mesh, t: 0 });
}

// 3D Millimeter Scale Reference Ruler
const rulerGroup = new THREE.Group();
const rulerMat = new THREE.LineBasicMaterial({ color: 0x89c4f4, transparent: true, opacity: 0.85 });
const rulerAnchors = [];
function addDimensionLine(p1, p2, labelText, tickDir = new THREE.Vector3(0, 0, 0.018)) {
  const geo = new THREE.BufferGeometry().setFromPoints([
    p1, p2,
    p1.clone().add(tickDir), p1.clone().sub(tickDir),
    p2.clone().add(tickDir), p2.clone().sub(tickDir),
  ]);
  rulerGroup.add(new THREE.LineSegments(geo, rulerMat));
  const el = document.createElement('div');
  el.className = 'ruler-tag';
  el.textContent = labelText;
  document.getElementById('ruler-labels').appendChild(el);
  rulerAnchors.push({ pos: p1.clone().add(p2).multiplyScalar(0.5), el });
}
// 920 mm full board span along front edge
addDimensionLine(new THREE.Vector3(-0.46, 0.095, 0.54), new THREE.Vector3(0.46, 0.095, 0.54), '920 mm Full Board Span');
// 208 mm total height at right edge
addDimensionLine(new THREE.Vector3(0.53, 0.0, 0.0), new THREE.Vector3(0.53, 0.208, 0.0), '208 mm Height', new THREE.Vector3(0.016, 0, 0));
// 212.5 mm single hex frame
addDimensionLine(new THREE.Vector3(-0.106, 0.112, 0.45), new THREE.Vector3(0.106, 0.112, 0.45), '212.5 mm Hex Frame', new THREE.Vector3(0, 0, 0.012));
// 80 mm dish diameter on front-center hex (0,-2)
const frontDish = TERRAIN_BY_KEY.get('0,-2').pos;
addDimensionLine(
  new THREE.Vector3(frontDish.x - 0.04, frontDish.y + 0.014, frontDish.z),
  new THREE.Vector3(frontDish.x + 0.04, frontDish.y + 0.014, frontDish.z),
  'Ø80 mm Dish',
  new THREE.Vector3(0, 0, 0.010)
);
rulerGroup.visible = false;
scene.add(rulerGroup);
let rulerEnabled = false;

// ============================================================
// 4B. 30-EDGE PERIMETER MAGNETIC BRACKETS, IRON PLATES & 75x75mm TILES
// ============================================================
let perimeterVisible = true;
const perimeterRoot = new THREE.Group();
scene.add(perimeterRoot);
const perimeterSlots = []; // { idx, q, r, dq, dr, isCornerNotch, nx, nz, rotY, basePos, bracketGroup, tileGroup, hitBracket, hitTile, attached, snapT }
const perimeterHitTargets = [];

// Shared PBR & Flat Materials for Perimeter Brackets, Blue Iron Plates & Clear Magnetic Tiles
const perimMats = {
  bracketPBR:  new THREE.MeshStandardMaterial({ color: 0x3f434a, roughness: 0.62, metalness: 0.05 }),
  bracketFlat: new THREE.MeshLambertMaterial({ color: 0x565c68 }),
  ironPBR:     new THREE.MeshPhysicalMaterial({ color: 0x16789c, roughness: 0.22, metalness: 0.78, clearcoat: 0.45, envMapIntensity: 1.3 }),
  ironFlat:    new THREE.MeshLambertMaterial({ color: 0x2489b0 }),
  spacerPBR:   new THREE.MeshStandardMaterial({ color: 0xe6e9ef, roughness: 0.45, metalness: 0.0 }),
  spacerFlat:  new THREE.MeshLambertMaterial({ color: 0xeef2f7 }),
  tileFramePBR: new THREE.MeshPhysicalMaterial({
    color: 0xeef6ff, roughness: 0.09, metalness: 0.04,
    transparent: true, opacity: 0.36, clearcoat: 1.0, clearcoatRoughness: 0.08,
    envMapIntensity: 1.45, depthWrite: false,
  }),
  tileFrameFlat: new THREE.MeshLambertMaterial({ color: 0xd6eaff, transparent: true, opacity: 0.55, depthWrite: false }),
  tilePanePBR: new THREE.MeshPhysicalMaterial({
    color: 0xf4f9ff, roughness: 0.06, metalness: 0.02,
    transparent: true, opacity: 0.14, clearcoat: 0.9, envMapIntensity: 1.2, depthWrite: false, side: THREE.DoubleSide,
  }),
  tilePaneFlat: new THREE.MeshLambertMaterial({ color: 0xe8f4ff, transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide }),
  magnetPBR:   new THREE.MeshStandardMaterial({ color: 0x232730, roughness: 0.32, metalness: 0.75 }),
  magnetFlat:  new THREE.MeshLambertMaterial({ color: 0x2b303a }),
  tileEdgeLine: new THREE.LineBasicMaterial({ color: 0xdcecff, transparent: true, opacity: 0.48 }),
  hoverHighlight: new THREE.MeshBasicMaterial({ color: 0x6ce5ff, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide }),
};

const perimHoverMesh = new THREE.Mesh(new THREE.BoxGeometry(0.077, 0.077, 0.010), perimHoverMeshMat());
function perimHoverMeshMat() { return perimMats.hoverHighlight; }
perimHoverMesh.visible = false;
scene.add(perimHoverMesh);

function buildPerimeterSystem() {
  // Enumerate all 19 board hexes & find every exposed outer flat edge (30 total: 24 std + 6 corner-notched)
  const all19 = [{ q: 0, r: 0 }, ...CANONICAL_TILES.map(t => ({ q: t.q, r: t.r }))];
  const hexSet = new Set(all19.map(h => `${h.q},${h.r}`));
  const dirs = [[0, 1], [1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1]];

  // Shared geometries (meters, exact mm from mars perimeter.3mf!)
  const gFlangeStd   = new THREE.BoxGeometry(0.075, 0.003, 0.043);
  const gFinStd      = new THREE.BoxGeometry(0.075, 0.023, 0.003);
  const gIronVertStd = new THREE.BoxGeometry(0.070, 0.018, 0.0008);
  const gIronHorzStd = new THREE.BoxGeometry(0.070, 0.0008, 0.017);

  // Corner-notched bracket (15mm center cutout clearing corner M10 leg bolt)
  const gShelfOut    = new THREE.BoxGeometry(0.075, 0.003, 0.0215);
  const gFlangeWing  = new THREE.BoxGeometry(0.030, 0.003, 0.0215);
  const gFinWing     = new THREE.BoxGeometry(0.030, 0.023, 0.003);
  const gIronVertW   = new THREE.BoxGeometry(0.0275, 0.018, 0.0008);
  const gIronHorzW   = new THREE.BoxGeometry(0.0275, 0.0008, 0.017);
  const gSpacer      = new THREE.CylinderGeometry(0.0062, 0.0062, 0.016, 18);

  // Crystal-clear 75 x 75 x 6.5 mm Magnetic Wall Tile geometries
  const gRailH   = new THREE.BoxGeometry(0.075, 0.0085, 0.0065);
  const gRailV   = new THREE.BoxGeometry(0.0085, 0.058, 0.0065);
  const gPane    = new THREE.BoxGeometry(0.058, 0.058, 0.0016);
  const gMagH    = new THREE.BoxGeometry(0.0175, 0.0034, 0.0038);
  const gMagV    = new THREE.BoxGeometry(0.0034, 0.0175, 0.0038);
  const gRivet   = new THREE.CylinderGeometry(0.0014, 0.0014, 0.0052, 10);
  gRivet.rotateX(Math.PI / 2);
  const gTileOutline = new THREE.EdgesGeometry(new THREE.BoxGeometry(0.075, 0.075, 0.0065));
  const gHitBrk  = new THREE.BoxGeometry(0.076, 0.026, 0.044);
  const gHitTile = new THREE.BoxGeometry(0.076, 0.076, 0.010);

  let idx = 0;
  for (const h of all19) {
    const hx = HEX_D * (Math.sqrt(3) / 2) * h.q;
    const hz = -HEX_D * (h.r + h.q / 2);
    for (const [dq, dr] of dirs) {
      if (hexSet.has(`${h.q + dq},${h.r + dr}`)) continue;

      const nx = (Math.sqrt(3) / 2) * dq;
      const nz = -(dr + dq / 2);
      const rotY = Math.atan2(nx, nz);
      const isCornerNotch = CORNER_KEYS.has(`${h.q},${h.r}`) && (dq * 2 === h.q) && (dr * 2 === h.r);

      const bx = hx + nx * 0.0936;
      const by = 0.0820;
      const bz = hz + nz * 0.0936;
      const basePos = new THREE.Vector3(bx, by, bz);

      // --- 1. Perimeter Bracket + Blue Adhesive Iron Plates ---
      const bGroup = new THREE.Group();
      bGroup.name = isCornerNotch ? `Exp_PerimBracket_Corner_${idx}` : `Exp_PerimBracket_Std_${idx}`;
      bGroup.position.copy(basePos);
      bGroup.rotation.y = rotY;

      const tagMat = (mesh, pbr, flat) => {
        mesh.material = flatColorMode ? flat : pbr;
        mesh.userData.bakedMat = pbr;
        mesh.userData.flatMat = flat;
        mesh.castShadow = !flatColorMode;
        mesh.receiveShadow = true;
        return mesh;
      };

      if (!isCornerNotch) {
        const fl = tagMat(new THREE.Mesh(gFlangeStd), perimMats.bracketPBR, perimMats.bracketFlat);
        fl.position.set(0, 0.0015, 0);
        const fn = tagMat(new THREE.Mesh(gFinStd), perimMats.bracketPBR, perimMats.bracketFlat);
        fn.position.set(0, 0.0115, 0);
        const iv = tagMat(new THREE.Mesh(gIronVertStd), perimMats.ironPBR, perimMats.ironFlat);
        iv.position.set(0, 0.0125, 0.0019);
        const ih = tagMat(new THREE.Mesh(gIronHorzStd), perimMats.ironPBR, perimMats.ironFlat);
        ih.position.set(0, 0.0034, 0.0108);
        bGroup.add(fl, fn, iv, ih);
      } else {
        const so = tagMat(new THREE.Mesh(gShelfOut), perimMats.bracketPBR, perimMats.bracketFlat);
        so.position.set(0, 0.0015, 0.01075);
        bGroup.add(so);
        for (const sx of [-0.0225, 0.0225]) {
          const fw = tagMat(new THREE.Mesh(gFlangeWing), perimMats.bracketPBR, perimMats.bracketFlat);
          fw.position.set(sx, 0.0015, -0.01075);
          const vw = tagMat(new THREE.Mesh(gFinWing), perimMats.bracketPBR, perimMats.bracketFlat);
          vw.position.set(sx, 0.0115, 0);
          const iv = tagMat(new THREE.Mesh(gIronVertW), perimMats.ironPBR, perimMats.ironFlat);
          iv.position.set(sx, 0.0125, 0.0019);
          const ih = tagMat(new THREE.Mesh(gIronHorzW), perimMats.ironPBR, perimMats.ironFlat);
          ih.position.set(sx, 0.0034, 0.0108);
          bGroup.add(fw, vw, iv, ih);
        }
        const sp = tagMat(new THREE.Mesh(gSpacer), perimMats.spacerPBR, perimMats.spacerFlat);
        sp.position.set(0, 0.016, -0.0035);
        bGroup.add(sp);
      }

      const bMeta = isCornerNotch ? {
        badge: '3D Printed Part', badgeClass: '',
        title: 'Perimeter Magnetic Bracket (Corner Notch)',
        file: '01_Board_Frames/Perimeter_Magnetic_Bracket_Corner_x6.3mf (.stl)',
        dims: '75.0 × 43.0 × 23.0 mm',
        color: 'Dark Slate Gray PLA + Blue Adhesive Iron Plates',
        swatch: 'linear-gradient(135deg, #4B4F56 50%, #1d7a9e 50%)',
        note: `Corner edge on Hex (${h.q},${h.r}) • 6× needed. Features a 15 mm center notch clearing the corner M10 leg bolt with twin adhesive steel plates for 75×75 mm magnetic tiles.`,
      } : {
        badge: '3D Printed Part', badgeClass: '',
        title: 'Perimeter Magnetic Bracket (Standard)',
        file: '01_Board_Frames/Perimeter_Magnetic_Bracket_Standard_x24.3mf (.stl)',
        dims: '75.0 × 43.0 × 23.0 mm',
        color: 'Dark Slate Gray PLA + Blue Adhesive Iron Plates',
        swatch: 'linear-gradient(135deg, #4B4F56 50%, #1d7a9e 50%)',
        note: `Outer edge on Hex (${h.q},${h.r}) • 24× needed. Inverted T-bracket slots flush under the hex frame with blue adhesive iron plates holding a 75×75 mm magnetic tile.`,
      };
      bGroup.userData.partMeta = bMeta;
      bGroup.traverse(c => { if (c.isMesh) c.userData.partMeta = bMeta; });

      // Invisible raycast box for effortless bracket clicking
      const hitBracket = new THREE.Mesh(gHitBrk, new THREE.MeshBasicMaterial({ visible: false }));
      hitBracket.position.set(0, 0.0115, 0.005);
      bGroup.add(hitBracket);

      // --- 2. Crystal-Clear 75 x 75 x 6.5 mm Magnetic Wall Tile ---
      const tGroup = new THREE.Group();
      tGroup.name = `Exp_MagTile_${idx}`;
      tGroup.position.copy(basePos);
      tGroup.rotation.y = rotY;

      const tileInner = new THREE.Group();
      tileInner.position.set(0, 0.0414, 0.0057); // Sits flush on iron shelf & against vertical iron plate!

      const rTop = tagMat(new THREE.Mesh(gRailH), perimMats.tileFramePBR, perimMats.tileFrameFlat);
      rTop.position.set(0, 0.03325, 0);
      const rBot = tagMat(new THREE.Mesh(gRailH), perimMats.tileFramePBR, perimMats.tileFrameFlat);
      rBot.position.set(0, -0.03325, 0);
      const rLeft = tagMat(new THREE.Mesh(gRailV), perimMats.tileFramePBR, perimMats.tileFrameFlat);
      rLeft.position.set(-0.03325, 0, 0);
      const rRight = tagMat(new THREE.Mesh(gRailV), perimMats.tileFramePBR, perimMats.tileFrameFlat);
      rRight.position.set(0.03325, 0, 0);
      const pane = tagMat(new THREE.Mesh(gPane), perimMats.tilePanePBR, perimMats.tilePaneFlat);
      const outline = new THREE.LineSegments(gTileOutline, perimMats.tileEdgeLine);
      tileInner.add(rTop, rBot, rLeft, rRight, pane, outline);

      // 8 Dark Internal Neodymium Bar Magnets (2 per edge, visibly encased inside clear rails!)
      for (const sx of [-0.0155, 0.0155]) {
        const mt = tagMat(new THREE.Mesh(gMagH), perimMats.magnetPBR, perimMats.magnetFlat);
        mt.position.set(sx, 0.03325, 0);
        const mb = tagMat(new THREE.Mesh(gMagH), perimMats.magnetPBR, perimMats.magnetFlat);
        mb.position.set(sx, -0.03325, 0);
        tileInner.add(mt, mb);
      }
      for (const sy of [-0.0155, 0.0155]) {
        const ml = tagMat(new THREE.Mesh(gMagV), perimMats.magnetPBR, perimMats.magnetFlat);
        ml.position.set(-0.03325, sy, 0);
        const mr = tagMat(new THREE.Mesh(gMagV), perimMats.magnetPBR, perimMats.magnetFlat);
        mr.position.set(0.03325, sy, 0);
        tileInner.add(ml, mr);
      }
      // 4 Corner Rivets
      for (const rx of [-0.0335, 0.0335]) {
        for (const ry of [-0.0335, 0.0335]) {
          const rv = tagMat(new THREE.Mesh(gRivet), perimMats.spacerPBR, perimMats.spacerFlat);
          rv.position.set(rx, ry, 0);
          tileInner.add(rv);
        }
      }
      tGroup.add(tileInner);

      const tMeta = {
        badge: 'Magnetic Wall Tile', badgeClass: 'hw',
        title: 'Magnetic Wall Tile (75 × 75 mm)',
        file: 'Off-the-shelf Clear Magnetic Tile (Not 3D Printed)',
        dims: '75.0 × 75.0 × 6.5 mm',
        color: 'Crystal-Clear Polycarbonate + 8× Neodymium Bar Magnets',
        swatch: 'linear-gradient(135deg, #d8ecff 60%, #232730 60%)',
        note: `Edge #${idx + 1} on Hex (${h.q},${h.r}) • Snaps vertically onto the perimeter bracket's blue adhesive iron plates. Click any perimeter slot in normal mode to snap or detach!`,
      };
      tGroup.userData.partMeta = tMeta;
      tGroup.traverse(c => { if (c.isMesh) c.userData.partMeta = tMeta; });

      const hitTile = new THREE.Mesh(gHitTile, new THREE.MeshBasicMaterial({ visible: false }));
      hitTile.position.set(0, 0.0414, 0.0057);
      tGroup.add(hitTile);

      perimeterRoot.add(bGroup);
      perimeterRoot.add(tGroup);

      // Register both bracket & magnetic tile for Exploded View + BOM inspection!
      explodableParts.push({ obj: bGroup, basePos: basePos.clone(), targetBasePos: basePos.clone(), radial: 0.28, dy: -0.015, t0: 0.14, t1: 0.54 });
      explodableParts.push({ obj: tGroup, basePos: basePos.clone(), targetBasePos: basePos.clone(), radial: 0.44, dy: 0.068, t0: 0.42, t1: 0.88 });

      const slot = {
        idx, q: h.q, r: h.r, dq, dr, isCornerNotch, nx, nz, rotY, basePos,
        bracketGroup: bGroup, tileGroup: tGroup, tileInner, hitBracket, hitTile,
        attached: true, snapT: 1.0,
      };
      hitBracket.userData.perimSlot = slot;
      hitTile.userData.perimSlot = slot;
      perimeterHitTargets.push(hitBracket, hitTile);
      perimeterSlots.push(slot);
      idx++;
    }
  }
  updateWallCount();
}

function updateWallCount() {
  const attached = perimeterSlots.filter(s => s.attached).length;
  const el = document.getElementById('wall-count');
  if (el) el.textContent = `${attached} / ${perimeterSlots.length}`;
}

function setPerimeterVisible(vis, recordHistory = false) {
  perimeterVisible = vis;
  perimeterRoot.visible = vis;
  if (!vis) perimHoverMesh.visible = false;
  const tog = document.getElementById('tog-perimeter');
  if (tog) tog.classList.toggle('on', vis);
  playSFX('click');
  if (recordHistory) pushHistory();
}

function togglePerimeterTile(slot, forceState = null, opts = {}) {
  const { recordHistory = true, silent = false } = opts;
  const next = forceState !== null ? forceState : !slot.attached;
  if (slot.attached === next) return;
  slot.attached = next;
  if (next) {
    slot.tileGroup.visible = true;
    slot.snapT = silent ? 1.0 : 0.0;
    if (!silent) playSFX('place');
  } else {
    slot.snapT = silent ? 0.0 : 1.0;
    if (silent) slot.tileGroup.visible = false;
    if (!silent) playSFX('remove');
  }
  updateWallCount();
  if (recordHistory) pushHistory();
}

function setAllPerimeterTiles(attachAll) {
  if (!perimeterVisible && attachAll) setPerimeterVisible(true, false);
  for (let i = 0; i < perimeterSlots.length; i++) {
    const s = perimeterSlots[i];
    if (s.attached !== attachAll) {
      s.attached = attachAll;
      if (attachAll) {
        s.tileGroup.visible = true;
        // Staggered wave snap!
        s.snapT = -i * 0.025;
      } else {
        s.snapT = 1.0;
      }
    }
  }
  updateWallCount();
  playSFX(attachAll ? 'chime' : 'remove');
  pushHistory();
  showToast(attachAll ? 'Snapped all 30 magnetic wall tiles!' : 'Detached all 30 magnetic wall tiles');
}

function pickPerimeterSlot(ev) {
  if (!perimeterVisible) return null;
  updatePointerNDC(ev);
  raycaster.setFromCamera(pointerNDC, camera);
  const activeTargets = [];
  for (const s of perimeterSlots) {
    activeTargets.push(s.hitBracket);
    if (s.attached) activeTargets.push(s.hitTile);
  }
  const hits = raycaster.intersectObjects(activeTargets, false);
  return hits.length > 0 ? hits[0].object.userData.perimSlot : null;
}

// ============================================================
// 5. LOAD ASSETS WITH REAL PROGRESS BAR, EXPLODABLE PARTS & FLAT MODE
// ============================================================
const gltfLoader = new GLTFLoader();
const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
gltfLoader.setDRACOLoader(dracoLoader);

let floorMeshRef = null;
let boardRootRef = null;
let flatColorMode = false;
let currentEnv = 'space';

const explodableParts = [];
const terrainMeshByKey = new Map();
const markerMeshByKey = new Map();
const canonicalTerrainPos = new Map();
const canonicalMarkerPos = new Map();
let currentTilePerm = null; // null = canonical, else array of 18 original tile indices per slot

const guideLinesGroup = new THREE.Group();
const guideLineMat = new THREE.LineBasicMaterial({ color: 0x89c4f4, transparent: true, opacity: 0.0, depthWrite: false });
scene.add(guideLinesGroup);
const guideSegments = [];

function getTileVariantForMesh(name) {
  const key = name.replace('Exp_Terrain_', '').replace('_', ',');
  const tile = TERRAIN_BY_KEY.get(key);
  return tile ? tile.variant : 'plain';
}
function getMarkerTypeForMesh(name) {
  const key = name.replace('Exp_Marker_', '').replace('_', ',');
  const tile = TERRAIN_BY_KEY.get(key);
  return tile ? tile.type : 'Power';
}

function getBoardPartMetadata(name) {
  if (name.startsWith('Exp_Frame_')) {
    const key = name.replace('Exp_Frame_', '').replace('_', ',');
    const isCorner = CORNER_KEYS.has(key);
    return isCorner ? {
      badge: '3D Printed Part', badgeClass: '',
      title: 'Corner Hex Frame (Leg Mount)',
      file: '01_Board_Frames/Corner_Hex_Frame_Leg_Mount_x6.3mf (.stl)',
      dims: '212.5 × 184.0 × 20.1 mm',
      color: 'Dark Slate Gray PLA (#4B4F56)',
      swatch: '#4B4F56',
      note: `Outer corner hex (${key}) • 6× needed on board. Includes 30 mm leg counterbore & M10 bolt through-hole.`,
    } : {
      badge: '3D Printed Part', badgeClass: '',
      title: 'Standard Interlocking Hex Frame',
      file: '01_Board_Frames/Standard_Hex_Frame_x13.3mf (.stl)',
      dims: '212.5 × 184.0 × 20.1 mm',
      color: 'Dark Slate Gray PLA (#4B4F56)',
      swatch: '#4B4F56',
      note: `Hex (${key}) • 13× needed on board. Interlocks flush across all 6 flat edges with 8.2 mm inner terrain ledge.`,
    };
  }
  if (name.startsWith('Exp_Terrain_')) {
    const key = name.replace('Exp_Terrain_', '').replace('_', ',');
    const orig = CANONICAL_TILES.find(t => `${t.q},${t.r}` === key);
    const v = orig ? orig.variant : 'plain';
    const vMap = {
      plain: { label: 'Mars Terrain — Plain',           file: '02_Terrain_Tiles/Mars_Terrain_Plain.3mf (.stl)',           dims: '158.5 × 183.0 × 12.0 mm', extra: 'Smooth Martian regolith without rock outcrops.' },
      A:     { label: 'Mars Terrain — Rocks Variant A', file: '02_Terrain_Tiles/Mars_Terrain_Rocks_Variant_A.3mf (.stl)', dims: '158.5 × 183.0 × 18.8 mm', extra: 'Includes 2 sculpted rocks on opposite left/right corners.' },
      B:     { label: 'Mars Terrain — Rocks Variant B', file: '02_Terrain_Tiles/Mars_Terrain_Rocks_Variant_B.3mf (.stl)', dims: '158.5 × 183.0 × 19.9 mm', extra: 'Includes 2 sculpted rocks at top-center & bottom-right.' },
      C:     { label: 'Mars Terrain — Rocks Variant C', file: '02_Terrain_Tiles/Mars_Terrain_Rocks_Variant_C.3mf (.stl)', dims: '158.5 × 183.0 × 21.5 mm', extra: 'Includes 2 larger sculpted rocks at top-left & top-right.' },
    };
    const info = vMap[v] || vMap.plain;
    return {
      badge: '3D Printed Part', badgeClass: '',
      title: info.label,
      file: info.file,
      dims: info.dims,
      color: 'Matte Mars Sand Beige PLA (#C9AE87)',
      swatch: '#C9AE87',
      note: `18× terrains total. Includes 80 mm center dish & 51 mm marker socket. ${info.extra}`,
    };
  }
  if (name.startsWith('Exp_Marker_')) {
    const key = name.replace('Exp_Marker_', '').replace('_', ',');
    const orig = CANONICAL_TILES.find(t => `${t.q},${t.r}` === key);
    const mType = orig ? orig.type : 'Power';
    const mNum = orig ? orig.num : 2;
    if (mType === 'Ore') {
      return {
        badge: 'Not Designed Yet', badgeClass: 'pending',
        title: `Terrain Marker — Mars Ore (${mNum})`,
        file: 'Not designed in 3D yet (2D placeholder disc)',
        dims: '50.0 × 50.0 × 2.6 mm',
        color: 'Mars Terracotta Red + White Outline (#B85234)',
        swatch: 'linear-gradient(135deg, #b85234 60%, #ffffff 60%)',
        note: `5× Ore markers on board. Design a 50 × 4.5 mm 3D disc with 2.4 mm color swap to match the other resource sets.`,
      };
    }
    const mMap = {
      Power: { file: '03_Terrain_Markers/Terrain_Markers_Power_2_and_3_x6.3mf (.stl)',    color: 'Matte Black Base + Yellow PLA (#FFFF00 @ 2.4 mm)', swatch: 'linear-gradient(135deg, #1a1c20 50%, #f5d10a 50%)' },
      Bio:   { file: '03_Terrain_Markers/Terrain_Markers_Bio_Leaf_2_and_3_x6.3mf (.stl)', color: 'Matte Black Base + Green PLA (#00AE42 @ 2.4 mm)',  swatch: 'linear-gradient(135deg, #1a1c20 50%, #00ae42 50%)' },
      Water: { file: '03_Terrain_Markers/Terrain_Markers_Water_2_and_3_x6.3mf (.stl)',    color: 'Matte Black Base + Blue PLA (#0000FF @ 2.4 mm)',   swatch: 'linear-gradient(135deg, #1a1c20 50%, #1c6ef2 50%)' },
    };
    const mi = mMap[mType] || mMap.Power;
    return {
      badge: '3D Printed Part', badgeClass: '',
      title: `Terrain Marker — ${mType} (${mNum})`,
      file: mi.file,
      dims: '50.0 × 50.0 × 4.5 mm',
      color: mi.color,
      swatch: mi.swatch,
      note: `Seats snugly into the 51 mm terrain cutout. Multi-color layer filament swap at Z = 2.4 mm.`,
    };
  }
  if (name === 'Exp_Hub_Tower') {
    return {
      badge: '3D Printed Part', badgeClass: '',
      title: 'Central Hub — Base & Tower (1.5× Scaled)',
      file: '04_Central_Hub/Central_Hub_Base_and_Tower.3mf (.stl)',
      dims: '158.5 × 183.0 × 60.0 mm',
      color: 'Charcoal Dark Gray PLA (#3B3E44)',
      swatch: '#3B3E44',
      note: 'Center Hex (0,0) • 1× needed. Combines the hex base plate with the 1.5× scaled central command hub tower.',
    };
  }
  if (name.includes('Sphere')) {
    return {
      badge: '3D Printed Part', badgeClass: '',
      title: 'Central Hub — Geodesic Sphere (1.5× Scaled)',
      file: '04_Central_Hub/Central_Hub_Geodesic_Sphere.3mf (.stl)',
      dims: '88.3 × 87.8 × 74.9 mm',
      color: 'Frosted Translucent White PLA (#EEF4FF)',
      swatch: '#EEF4FF',
      note: 'Center Hub Dome • 1× needed. Faceted geodesic sphere printed in translucent/natural filament.',
    };
  }
  if (name.includes('Pillar')) {
    return {
      badge: '3D Printed Part', badgeClass: '',
      title: 'Central Hub — Corner Pillar (1.5× Scaled)',
      file: '04_Central_Hub/Central_Hub_Corner_Pillars.3mf (.stl)',
      dims: '16.2 × 16.3 × 23.7 mm',
      color: 'Frosted Translucent Clear/White PLA (#EEF4FF)',
      swatch: '#EEF4FF',
      note: 'Center Hub Pillar • 3× needed (print plate includes 5 with 2 spares). Seats flush into the 3 rectangular tower sockets.',
    };
  }
  if (name.startsWith('Exp_Leg_')) {
    const key = name.replace('Exp_Leg_', '').replace('_', ',');
    return {
      badge: 'Bought Hardware', badgeClass: 'hw',
      title: 'Corner Support Leg',
      file: 'Off-the-shelf Hardware (Not 3D Printed)',
      dims: 'Ø28.0 × 85.0 mm (flared foot)',
      color: 'Matte Black Aluminum / Rubber (#1A1C20)',
      swatch: '#1A1C20',
      note: `Outer corner (${key}) • 6× support legs elevate the 19-hex board off the play surface.`,
    };
  }
  if (name.startsWith('Exp_Bolt_')) {
    const key = name.replace('Exp_Bolt_', '').replace('_', ',');
    return {
      badge: 'Bought Hardware', badgeClass: 'hw',
      title: 'M10 Mounting Bolt & Washer',
      file: 'Off-the-shelf Hardware (Not 3D Printed)',
      dims: 'M10 (pan head & washer)',
      color: 'Brushed Stainless Steel (#D8DCE2)',
      swatch: '#D8DCE2',
      note: `Outer corner (${key}) • 6× M10 bolts secure each corner support leg through the corner frame mount.`,
    };
  }
  return null;
}

function registerExplodablePart(ch) {
  const name = ch.name || '';
  const basePos = ch.position.clone();
  let radial = 0.0, dy = 0.0, t0 = 0.0, t1 = 1.0;

  if (name.startsWith('Exp_Leg_')) {
    radial = 0.22; dy = -0.14; t0 = 0.00; t1 = 0.36;
  } else if (name.startsWith('Exp_Frame_')) {
    radial = 0.22; dy = 0.0; t0 = 0.06; t1 = 0.48;
  } else if (name.startsWith('Exp_Bolt_')) {
    radial = 0.22; dy = 0.068; t0 = 0.18; t1 = 0.56;
  } else if (name.startsWith('Exp_Terrain_')) {
    radial = 0.24; dy = 0.145; t0 = 0.26; t1 = 0.72;
    const key = name.replace('Exp_Terrain_', '').replace('_', ',');
    terrainMeshByKey.set(key, ch);
    canonicalTerrainPos.set(key, basePos.clone());
  } else if (name === 'Exp_Hub_Tower') {
    radial = 0.0; dy = 0.145; t0 = 0.28; t1 = 0.72;
  } else if (name.startsWith('Exp_Marker_')) {
    radial = 0.24; dy = 0.245; t0 = 0.46; t1 = 0.86;
    const key = name.replace('Exp_Marker_', '').replace('_', ',');
    markerMeshByKey.set(key, ch);
    canonicalMarkerPos.set(key, basePos.clone());
  } else if (name.includes('Pillar')) {
    radial = 0.36; dy = 0.265; t0 = 0.52; t1 = 0.90;
  } else if (name.includes('Sphere')) {
    radial = 0.0; dy = 0.355; t0 = 0.62; t1 = 1.00;
  } else {
    return;
  }
  ch.userData.partMeta = getBoardPartMetadata(name);
  const part = { obj: ch, basePos, targetBasePos: basePos.clone(), radial, dy, t0, t1 };
  ch.userData.expPart = part;
  explodableParts.push(part);
}

function buildAssemblyGuideLines() {
  const spherePart = explodableParts.find(p => p.obj.name.includes('Sphere'));
  const centerFrame = explodableParts.find(p => p.obj.name === 'Exp_Frame_0_0');
  if (spherePart && centerFrame) addGuidePair(centerFrame.obj, spherePart.obj);
  for (const leg of explodableParts.filter(p => p.obj.name.startsWith('Exp_Leg_'))) {
    const suffix = leg.obj.name.replace('Exp_Leg_', '');
    const bolt = explodableParts.find(p => p.obj.name === 'Exp_Bolt_' + suffix);
    if (bolt) addGuidePair(leg.obj, bolt.obj);
  }
}
function addGuidePair(botObj, topObj) {
  const geo = new THREE.BufferGeometry().setFromPoints([botObj.position.clone(), topObj.position.clone()]);
  const line = new THREE.Line(geo, guideLineMat);
  guideLinesGroup.add(line);
  guideSegments.push({ line, botObj, topObj });
}

function createFlatBoardMaterial(name, bakedMat) {
  if (name.includes('Floor') || name === 'Circle') return new THREE.MeshLambertMaterial({ color: 0xcbd2dc });
  if (name.startsWith('Exp_Marker_')) return bakedMat;
  if (name.startsWith('Exp_Frame_')) return new THREE.MeshLambertMaterial({ color: 0x5c626e });
  if (name.startsWith('Exp_Terrain_')) return new THREE.MeshLambertMaterial({ color: 0xe2cca5 });
  if (name === 'Exp_Hub_Tower') return new THREE.MeshLambertMaterial({ color: 0x545a66 });
  if (name.includes('Sphere')) return new THREE.MeshLambertMaterial({ color: 0xf4f7fc, flatShading: true });
  if (name.includes('Pillar')) return new THREE.MeshLambertMaterial({ color: 0xf4f7fc });
  if (name.startsWith('Exp_Leg_')) return new THREE.MeshLambertMaterial({ color: 0x2b3038 });
  if (name.startsWith('Exp_Bolt_')) return new THREE.MeshLambertMaterial({ color: 0xdde2e8 });
  return new THREE.MeshLambertMaterial({ color: 0x9aa3b2 });
}

const ghostXrayMat = new THREE.MeshBasicMaterial({
  color: 0x70829d,
  transparent: true,
  opacity: 0.12,
  depthWrite: false,
});

function createPastelMaterial(hexColor, isGhost = false) {
  if (flatColorMode && !isGhost) {
    return new THREE.MeshLambertMaterial({ color: new THREE.Color(hexColor) });
  }
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(hexColor),
    roughness: isGhost ? 0.35 : 0.40,
    metalness: 0.02,
    clearcoat: 0.14,
    clearcoatRoughness: 0.35,
    envMapIntensity: 0.85,
    transparent: isGhost,
    opacity: isGhost ? 0.58 : 1.0,
    depthWrite: !isGhost,
  });
}

const infraTemplates = new Map();
const placedSlots = new Map(); // tileKey -> { infra: entry|null, astronaut: entry|null }
const placedGroup = new THREE.Group();
scene.add(placedGroup);
let nextEntryId = 1;

function getAllPlacedEntries() {
  const out = [];
  for (const pair of placedSlots.values()) {
    if (pair.infra) out.push(pair.infra);
    if (pair.astronaut) out.push(pair.astronaut);
  }
  return out;
}

function instantiateInfra(infraId, colorHex, isGhost = false) {
  const tpl = infraTemplates.get(infraId);
  const clone = tpl.clone(true);
  const mat = createPastelMaterial(colorHex, isGhost);
  clone.traverse((ch) => {
    if (ch.isMesh) {
      ch.material = mat;
      ch.castShadow = !isGhost && !flatColorMode;
      ch.receiveShadow = !isGhost;
    }
  });
  return clone;
}

function loadGLBWithProgress(url, weightStart, weightSpan, label) {
  return new Promise((resolve, reject) => {
    loaderText.textContent = label;
    gltfLoader.load(
      url,
      (gltf) => {
        const pct = Math.min(100, Math.round((weightStart + weightSpan) * 100));
        loaderBar.style.width = `${pct}%`;
        loaderPct.textContent = `${pct}%`;
        resolve(gltf);
      },
      (xhr) => {
        if (xhr.lengthComputable && xhr.total > 0) {
          const frac = Math.min(1, xhr.loaded / xhr.total);
          const pct = Math.min(99, Math.round((weightStart + weightSpan * frac) * 100));
          loaderBar.style.width = `${pct}%`;
          loaderPct.textContent = `${pct}%`;
        }
      },
      reject
    );
  });
}

async function loadAllAssets() {
  try {
    const boardGltf = await loadGLBWithProgress(MODEL_DIR + 'board_baked.glb', 0.0, 0.62, 'Loading Cycles-baked board (67 parts)...');
    const boardRoot = boardGltf.scene;
    boardRootRef = boardRoot;
    boardRoot.traverse((ch) => {
      if (ch.isMesh) {
        if (ch.name.includes('Floor') || ch.name === 'Circle') {
          floorMeshRef = ch;
          ch.visible = false;
        }
        if (ch.material && ch.material.isMeshBasicMaterial) {
          ch.material.toneMapped = false;
        }
        if (ch.name.includes('Sphere') || ch.name.includes('Pillar')) {
          const isSphere = ch.name.includes('Sphere');
          ch.material = new THREE.MeshPhysicalMaterial({
            color: new THREE.Color('#eef4ff'),
            roughness: isSphere ? 0.20 : 0.18,
            metalness: 0.0,
            transmission: isSphere ? 0.48 : 0.60,
            thickness: 0.05,
            ior: 1.46,
            emissive: new THREE.Color('#c8e0ff'),
            emissiveIntensity: isSphere ? 0.50 : 0.24,
            envMapIntensity: 1.1,
            flatShading: isSphere,
          });
        }
        ch.userData.bakedMat = ch.material;
        ch.userData.flatMat = createFlatBoardMaterial(ch.name, ch.material);
        if (flatColorMode) ch.material = ch.userData.flatMat;
        if (!ch.name.includes('Floor') && ch.name !== 'Circle') {
          registerExplodablePart(ch);
        }
      }
    });
    scene.add(boardRoot);
    buildPerimeterSystem();
    buildAssemblyGuideLines();

    const perModelWeight = 0.38 / INFRA_DEFS.length;
    for (let i = 0; i < INFRA_DEFS.length; i++) {
      const def = INFRA_DEFS[i];
      const gltf = await loadGLBWithProgress(
        def.file,
        0.62 + i * perModelWeight,
        perModelWeight,
        `Loading ${def.name} (${i + 1}/${INFRA_DEFS.length})...`
      );
      infraTemplates.set(def.id, gltf.scene);
    }

    loaderBar.style.width = '100%';
    loaderPct.textContent = '100%';
    loaderText.textContent = 'Ready!';
    setTimeout(() => loaderEl.classList.add('done'), 180);

    renderBOMList();
    // Restore shared URL layout if present, else push clean initial history state
    if (!tryLoadFromURLHash()) {
      pushHistory();
    }
    maybeShowOnboarding();
  } catch (err) {
    console.error(err);
    loaderText.textContent = 'Failed to load 3D assets.';
    document.getElementById('loader-sub').textContent =
      'If opened via file://, run Start_Viewer.bat or serve this folder over HTTP.';
  }
}

// ============================================================
// 6. CO-OCCUPANCY PLACEMENT, DRAG/DROP, UNDO/REDO & URL SHARING
// ============================================================
let activeColor = PASTEL_COLORS[5]; // Pastel Blue
let armedInfraId = null;
let selectedEntry = null;
let dragging = null;
let hoveredTile = null;

const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();
const boardPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -DISH_Y);
const tooltipEl = document.getElementById('hex-tooltip');
const pieceFloatBar = document.getElementById('piece-float-bar');

function updatePointerNDC(ev) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointerNDC.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
  pointerNDC.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
}

function pickTerrainTile(ev) {
  updatePointerNDC(ev);
  raycaster.setFromCamera(pointerNDC, camera);
  const hits = raycaster.intersectObjects(dishTargets, false);
  if (hits.length > 0) return hits[0].object.userData.tile;
  const pt = new THREE.Vector3();
  if (raycaster.ray.intersectPlane(boardPlane, pt)) {
    let best = null, bestDist = 0.094;
    for (const t of TERRAIN_TILES) {
      const d = Math.hypot(pt.x - t.pos.x, pt.z - t.pos.z);
      if (d < bestDist) { bestDist = d; best = t; }
    }
    return best;
  }
  return null;
}

function pickPlacedEntry(ev) {
  updatePointerNDC(ev);
  raycaster.setFromCamera(pointerNDC, camera);
  const meshes = [];
  for (const entry of getAllPlacedEntries()) {
    entry.group.traverse((c) => { if (c.isMesh) meshes.push(c); });
  }
  const hits = raycaster.intersectObjects(meshes, false);
  if (hits.length === 0) return null;
  let o = hits[0].object;
  while (o && !o.userData.entry) o = o.parent;
  return o ? o.userData.entry : null;
}

function layoutTileSlots(tileKey) {
  const pair = placedSlots.get(tileKey);
  if (!pair) return;
  const hasBoth = !!(pair.infra && pair.astronaut);
  if (pair.infra) {
    pair.infra.offsetX = hasBoth ? -0.015 : 0.0;
    pair.infra.offsetZ = hasBoth ? -0.012 : 0.0;
    pair.infra.group.position.x = pair.infra.tile.pos.x + pair.infra.offsetX;
    pair.infra.group.position.z = pair.infra.tile.pos.z + pair.infra.offsetZ;
  }
  if (pair.astronaut) {
    pair.astronaut.offsetX = hasBoth ? 0.036 : 0.0;
    pair.astronaut.offsetZ = hasBoth ? 0.024 : 0.0;
    pair.astronaut.group.position.x = pair.astronaut.tile.pos.x + pair.astronaut.offsetX;
    pair.astronaut.group.position.z = pair.astronaut.tile.pos.z + pair.astronaut.offsetZ;
  }
}

function placeInfrastructure(tile, infraId, colorObj, rotY = 0, opts = {}) {
  const { silent = false, recordHistory = true, selectAfter = true } = opts;
  const def = INFRA_BY_ID.get(infraId);
  if (!def || !infraTemplates.has(infraId)) return null;

  let pair = placedSlots.get(tile.key);
  if (!pair) {
    pair = { infra: null, astronaut: null };
    placedSlots.set(tile.key, pair);
  }
  if (pair[def.slot]) {
    removeEntry(pair[def.slot], { recordHistory: false, silent: true });
  }

  const model = instantiateInfra(infraId, colorObj.hex, false);
  const group = new THREE.Group();
  group.position.copy(tile.pos);
  group.rotation.y = rotY;
  group.add(model);

  const entry = {
    id: nextEntryId++,
    group,
    tile,
    slot: def.slot,
    infraId,
    colorObj,
    rotY,
    offsetX: 0,
    offsetZ: 0,
    animT: silent ? 1.0 : 0.0,
  };
  group.userData.entry = entry;
  placedGroup.add(group);
  pair[def.slot] = entry;
  layoutTileSlots(tile.key);

  if (!silent) {
    spawnPlacementRipple(
      new THREE.Vector3(tile.pos.x + entry.offsetX, tile.pos.y, tile.pos.z + entry.offsetZ),
      colorObj.hex
    );
    playSFX('place');
  }
  if (selectAfter) selectEntry(entry);
  updateCounts();
  if (recordHistory) pushHistory();
  return entry;
}

function removeEntry(entry, opts = {}) {
  const { recordHistory = true, silent = false } = opts;
  if (!entry) return;
  placedGroup.remove(entry.group);
  const pair = placedSlots.get(entry.tile.key);
  if (pair && pair[entry.slot] === entry) {
    pair[entry.slot] = null;
    if (!pair.infra && !pair.astronaut) placedSlots.delete(entry.tile.key);
    else layoutTileSlots(entry.tile.key);
  }
  if (selectedEntry === entry) selectEntry(null);
  if (!silent) playSFX('remove');
  updateCounts();
  if (recordHistory) pushHistory();
}

function selectEntry(entry) {
  selectedEntry = entry;
  const title = document.getElementById('sel-title');
  const sub = document.getElementById('sel-sub');
  const btnRot = document.getElementById('btn-rotate');
  const btnDel = document.getElementById('btn-delete');
  if (entry) {
    const def = INFRA_BY_ID.get(entry.infraId);
    title.textContent = def.name;
    sub.textContent = `${entry.colorObj.name} • ${entry.tile.type} (${entry.tile.num}) Hex`;
    btnRot.disabled = false;
    btnDel.disabled = false;
    selRing.position.set(entry.tile.pos.x + entry.offsetX, entry.tile.pos.y + 0.0018, entry.tile.pos.z + entry.offsetZ);
    selRing.material.color.set(entry.colorObj.hex);
    selRing.visible = true;
    syncFloatBarColors(entry.colorObj.id);
    pieceFloatBar.classList.add('visible');
  } else {
    title.textContent = 'No piece selected';
    sub.textContent = armedInfraId
      ? `Click any terrain hex to place ${INFRA_BY_ID.get(armedInfraId).name}`
      : 'Drag from palette or click a placed piece';
    btnRot.disabled = true;
    btnDel.disabled = true;
    selRing.visible = false;
    pieceFloatBar.classList.remove('visible');
  }
}

function recolorEntry(entry, colorObj, recordHistory = true) {
  entry.colorObj = colorObj;
  entry.group.traverse((c) => {
    if (c.isMesh && c.material) c.material.color.set(colorObj.hex);
  });
  playSFX('click');
  selectEntry(entry);
  if (recordHistory) pushHistory();
}

function duplicateSelectedEntry() {
  if (!selectedEntry) return;
  const slot = selectedEntry.slot;
  // Find nearest terrain tile with that slot open
  let best = null, bestD = Infinity;
  for (const t of TERRAIN_TILES) {
    const pair = placedSlots.get(t.key);
    if (!pair || !pair[slot]) {
      const d = t.pos.distanceTo(selectedEntry.tile.pos);
      if (d < bestD) { bestD = d; best = t; }
    }
  }
  if (!best) {
    showToast(`All 18 tiles already have a${slot === 'astronaut' ? 'n Astronaut' : 'n infrastructure'}!`);
    return;
  }
  placeInfrastructure(best, selectedEntry.infraId, selectedEntry.colorObj, selectedEntry.rotY);
  showToast(`Duplicated ${INFRA_BY_ID.get(selectedEntry.infraId).name} to ${best.type} (${best.num})`);
}

function updateCounts() {
  const entries = getAllPlacedEntries();
  const occupiedHexes = placedSlots.size;
  document.getElementById('placed-count').textContent = `${entries.length} Piece${entries.length === 1 ? '' : 's'} · ${occupiedHexes}/18`;
}

// --- Undo / Redo History & URL Hash Serialization ---
const historyStack = [];
let historyIdx = -1;
const MAX_HISTORY = 60;

function serializeState() {
  const pieces = getAllPlacedEntries().map(e => [
    e.tile.key,
    e.infraId,
    PASTEL_COLORS.findIndex(c => c.id === e.colorObj.id),
    Math.round(e.rotY * 100) / 100,
  ]);
  // Compact 30-char bitmask for attached perimeter magnetic tiles (omit when all 30 attached & visible)
  const wallMask = perimeterSlots.map(s => (s.attached ? '1' : '0')).join('');
  const st = { p: pieces, s: currentTilePerm ? [...currentTilePerm] : null };
  if (!perimeterVisible) st.pv = 0;
  if (wallMask.includes('0')) st.w = wallMask;
  return st;
}

function restoreState(st, silent = true) {
  for (const e of getAllPlacedEntries()) removeEntry(e, { recordHistory: false, silent: true });
  applyTilePermutation(st.s || null, false);
  if (perimeterSlots.length > 0) {
    setPerimeterVisible(st.pv !== 0, false);
    const mask = typeof st.w === 'string' && st.w.length === perimeterSlots.length ? st.w : null;
    for (let i = 0; i < perimeterSlots.length; i++) {
      const want = mask ? mask[i] === '1' : true;
      perimeterSlots[i].attached = want;
      perimeterSlots[i].snapT = want ? 1.0 : 0.0;
      perimeterSlots[i].tileGroup.visible = want;
      perimeterSlots[i].tileInner.position.set(0, 0.0414, 0.0057);
    }
    updateWallCount();
  }
  for (const [key, infraId, cIdx, rot] of (st.p || [])) {
    const tile = TERRAIN_BY_KEY.get(key);
    const col = PASTEL_COLORS[cIdx] || PASTEL_COLORS[5];
    if (tile && INFRA_BY_ID.has(infraId)) {
      placeInfrastructure(tile, infraId, col, rot || 0, { silent, recordHistory: false, selectAfter: false });
    }
  }
  selectEntry(null);
  updateCounts();
}

function pushHistory() {
  const snap = JSON.stringify(serializeState());
  if (historyIdx >= 0 && historyStack[historyIdx] === snap) return;
  historyStack.splice(historyIdx + 1);
  historyStack.push(snap);
  if (historyStack.length > MAX_HISTORY) historyStack.shift();
  historyIdx = historyStack.length - 1;
  syncUndoButtons();
}

function syncUndoButtons() {
  document.getElementById('btn-undo').disabled = historyIdx <= 0;
  document.getElementById('btn-redo').disabled = historyIdx >= historyStack.length - 1;
}

function undoAction() {
  if (historyIdx <= 0) return;
  historyIdx--;
  restoreState(JSON.parse(historyStack[historyIdx]), true);
  syncUndoButtons();
  playSFX('click');
  showToast('Undid last change');
}

function redoAction() {
  if (historyIdx >= historyStack.length - 1) return;
  historyIdx++;
  restoreState(JSON.parse(historyStack[historyIdx]), true);
  syncUndoButtons();
  playSFX('click');
  showToast('Redid change');
}

function encodeLayoutHash() {
  const json = JSON.stringify(serializeState());
  const b64 = btoa(unescape(encodeURIComponent(json))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `#layout=${b64}`;
}

function tryLoadFromURLHash() {
  if (!window.location.hash.startsWith('#layout=')) return false;
  try {
    let b64 = window.location.hash.slice(8).replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    const json = decodeURIComponent(escape(atob(b64)));
    const st = JSON.parse(json);
    restoreState(st, true);
    pushHistory();
    showToast('Loaded shared Mars board layout!');
    return true;
  } catch (e) {
    console.warn('Invalid layout hash:', e);
    return false;
  }
}

// --- Catan-Style Board Tile & Marker Shuffle ---
function applyTilePermutation(perm, recordHistory = true) {
  currentTilePerm = perm ? [...perm] : null;
  document.getElementById('btn-reset-board').disabled = !currentTilePerm;

  // perm[slotIdx] = canonicalIdx (which original tile+marker sits at slotIdx)
  for (let slotIdx = 0; slotIdx < TERRAIN_TILES.length; slotIdx++) {
    const canonIdx = currentTilePerm ? currentTilePerm[slotIdx] : slotIdx;
    const slotTile = TERRAIN_TILES[slotIdx];
    const orig = CANONICAL_TILES[canonIdx];
    slotTile.type = orig.type;
    slotTile.num = orig.num;
    slotTile.variant = orig.variant;

    const origKey = `${orig.q},${orig.r}`;
    const slotKey = slotTile.key;
    const tMesh = terrainMeshByKey.get(origKey);
    const mMesh = markerMeshByKey.get(origKey);
    const tTarget = canonicalTerrainPos.get(slotKey);
    const mTarget = canonicalMarkerPos.get(slotKey);
    if (tMesh && tMesh.userData.expPart && tTarget) {
      tMesh.userData.expPart.targetBasePos.set(tTarget.x, tMesh.userData.expPart.basePos.y, tTarget.z);
    }
    if (mMesh && mMesh.userData.expPart && mTarget) {
      mMesh.userData.expPart.targetBasePos.set(mTarget.x, mMesh.userData.expPart.basePos.y, mTarget.z);
    }
  }
  if (recordHistory) pushHistory();
}

function shuffleBoardTiles() {
  if (explodeProgress > 0.02) setExplodeState(false);
  const perm = TERRAIN_TILES.map((_, i) => i);
  for (let i = perm.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [perm[i], perm[j]] = [perm[j], perm[i]];
  }
  applyTilePermutation(perm, true);
  playSFX('chime');
  showToast('Shuffled 18 Martian terrains & resource markers!');
}

// ============================================================
// 7. DRAG-AND-DROP, PALETTE UI & FLOATING 3D ACTION BAR
// ============================================================
function setTileRings(activeTile, isDragging, dragSlot = null) {
  for (const tile of TERRAIN_TILES) {
    const ring = dishRingMap.get(tile.key);
    const pair = placedSlots.get(tile.key);
    const slotUsed = pair && dragSlot ? !!(pair[dragSlot] && (!dragging || !dragging.fromEntry || pair[dragSlot] !== dragging.fromEntry)) : !!pair;
    const coOccupy = pair && dragSlot && !slotUsed && !!(pair.infra || pair.astronaut);

    if (activeTile && tile.key === activeTile.key) {
      ring.material.color.set(slotUsed ? 0xffc864 : (coOccupy ? 0x89c4f4 : 0x6cf5a2));
      ring.material.opacity = 0.94;
    } else if (isDragging || armedInfraId) {
      ring.material.color.set(0xffffff);
      ring.material.opacity = slotUsed ? 0.12 : 0.28;
    } else {
      ring.material.opacity = 0.0;
    }
  }
}

function startDrag(mode, infraId, colorObj, fromEntry = null) {
  if (!infraTemplates.has(infraId)) return;
  if (autoPanActive) setAutoPan(false);
  if (explodeProgress > 0.01 || explodeTarget > 0.01) setExplodeState(false);
  if (dragging && dragging.ghost) scene.remove(dragging.ghost);
  const ghost = instantiateInfra(infraId, colorObj.hex, true);
  ghost.visible = false;
  if (fromEntry) ghost.rotation.y = fromEntry.rotY;
  scene.add(ghost);
  const def = INFRA_BY_ID.get(infraId);
  dragging = { mode, infraId, slot: def.slot, colorObj, ghost, fromEntry };
  controls.enabled = false;
  if (fromEntry) fromEntry.group.visible = false;
  pieceFloatBar.classList.remove('visible');
  setTileRings(null, true, def.slot);
}

function endDrag(ev, commit) {
  if (!dragging) return;
  const tile = commit ? pickTerrainTile(ev) : null;
  if (dragging.ghost) scene.remove(dragging.ghost);

  if (commit && tile) {
    const rot = dragging.fromEntry ? dragging.fromEntry.rotY : Math.PI / 6;
    if (dragging.fromEntry) {
      const oldEntry = dragging.fromEntry;
      oldEntry.group.visible = true;
      removeEntry(oldEntry, { recordHistory: false, silent: true });
    }
    placeInfrastructure(tile, dragging.infraId, dragging.colorObj, rot, { recordHistory: true });
  } else if (dragging.fromEntry) {
    dragging.fromEntry.group.visible = true;
    selectEntry(dragging.fromEntry);
  }

  dragging = null;
  hoveredTile = null;
  controls.enabled = true;
  tooltipEl.style.display = 'none';
  setTileRings(null, false);
}

function handleDragMove(ev) {
  if (!dragging) return;
  const tile = pickTerrainTile(ev);
  hoveredTile = tile;
  setTileRings(tile, true, dragging.slot);

  if (tile) {
    const pair = placedSlots.get(tile.key);
    const otherSlot = dragging.slot === 'astronaut' ? 'infra' : 'astronaut';
    const hasOther = pair && pair[otherSlot] && pair[otherSlot] !== dragging.fromEntry;
    const sameUsed = pair && pair[dragging.slot] && pair[dragging.slot] !== dragging.fromEntry;
    const ox = hasOther ? (dragging.slot === 'astronaut' ? 0.036 : -0.015) : 0;
    const oz = hasOther ? (dragging.slot === 'astronaut' ? 0.024 : -0.012) : 0;

    dragging.ghost.visible = true;
    dragging.ghost.position.set(tile.pos.x + ox, tile.pos.y + 0.014, tile.pos.z + oz);

    const def = INFRA_BY_ID.get(dragging.infraId);
    if (sameUsed) tooltipEl.textContent = `Replace ${def.name} on ${tile.type} (${tile.num})`;
    else if (hasOther) tooltipEl.textContent = `Place ${def.name} beside existing unit on ${tile.type} (${tile.num})`;
    else tooltipEl.textContent = `Drop ${def.name} → ${tile.type} (${tile.num})`;
    tooltipEl.style.left = `${ev.clientX}px`;
    tooltipEl.style.top = `${ev.clientY}px`;
    tooltipEl.style.display = 'block';
  } else {
    updatePointerNDC(ev);
    raycaster.setFromCamera(pointerNDC, camera);
    const pt = new THREE.Vector3();
    if (raycaster.ray.intersectPlane(boardPlane, pt)) {
      dragging.ghost.visible = true;
      dragging.ghost.position.set(pt.x, DISH_Y + 0.022, pt.z);
    }
    tooltipEl.style.display = 'none';
  }
}

// Build 6 Pastel Swatches (Sidebar + Floating 3D Bar)
const colorGrid = document.getElementById('color-grid');
const pfColors = document.getElementById('pf-colors');

function renderSwatches() {
  colorGrid.innerHTML = '';
  for (const col of PASTEL_COLORS) {
    const el = document.createElement('div');
    el.className = 'swatch' + (col.id === activeColor.id ? ' active' : '');
    el.innerHTML = `<div class="swatch-dot" style="background:${col.hex}"></div><span>${col.short}</span>`;
    el.title = col.name;
    el.addEventListener('click', () => {
      activeColor = col;
      document.getElementById('active-color-label').textContent = col.name;
      renderSwatches();
      updateInfraPills();
      if (selectedEntry) recolorEntry(selectedEntry, col);
      else playSFX('click');
    });
    colorGrid.appendChild(el);
  }
}

function buildFloatBarColors() {
  pfColors.innerHTML = '';
  for (const col of PASTEL_COLORS) {
    const d = document.createElement('div');
    d.className = 'pf-dot';
    d.dataset.colorId = col.id;
    d.style.background = col.hex;
    d.title = col.name;
    d.addEventListener('click', () => {
      if (selectedEntry) {
        activeColor = col;
        document.getElementById('active-color-label').textContent = col.name;
        renderSwatches();
        updateInfraPills();
        recolorEntry(selectedEntry, col);
      }
    });
    pfColors.appendChild(d);
  }
}
function syncFloatBarColors(colorId) {
  pfColors.querySelectorAll('.pf-dot').forEach(d => d.classList.toggle('active', d.dataset.colorId === colorId));
}

const infraGrid = document.getElementById('infra-grid');
function updateInfraPills() {
  document.querySelectorAll('.infra-color-pill').forEach(el => { el.style.background = activeColor.hex; });
}

function renderInfraPalette() {
  infraGrid.innerHTML = '';
  for (const def of INFRA_DEFS) {
    const card = document.createElement('div');
    card.className = 'infra-card' + (def.wide ? ' wide' : '') + (armedInfraId === def.id ? ' armed' : '');
    card.dataset.infraId = def.id;
    card.innerHTML = `
      <div class="infra-thumb-wrap">
        <img src="${def.icon}" alt="${def.name}" draggable="false" />
        <div class="infra-color-pill" style="background:${activeColor.hex}"></div>
      </div>
      <div class="infra-meta">
        <div class="infra-name">${def.name}</div>
        <div class="infra-hint">${def.hint}</div>
      </div>
    `;

    let downX = 0, downY = 0, didDrag = false;
    card.addEventListener('pointerdown', (ev) => {
      if (ev.button !== 0) return;
      ev.preventDefault();
      downX = ev.clientX; downY = ev.clientY; didDrag = false;

      const onMove = (mv) => {
        if (!didDrag && Math.hypot(mv.clientX - downX, mv.clientY - downY) > 6) {
          didDrag = true;
          armedInfraId = null;
          renderInfraPalette();
          closeMobileDrawer();
          startDrag('new', def.id, activeColor);
        }
        if (didDrag) handleDragMove(mv);
      };
      const onUp = (up) => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        if (didDrag) {
          endDrag(up, true);
        } else {
          armedInfraId = (armedInfraId === def.id) ? null : def.id;
          renderInfraPalette();
          selectEntry(null);
          setTileRings(null, false, armedInfraId ? INFRA_BY_ID.get(armedInfraId).slot : null);
          if (armedInfraId) closeMobileDrawer();
          playSFX('click');
        }
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    });

    infraGrid.appendChild(card);
  }
}

// ============================================================
// 8. PART INSPECTOR, ISOLATE PART (X-RAY) & BOM
// ============================================================
const partCardEl = document.getElementById('part-card');
const bomDrawerEl = document.getElementById('bom-drawer');
let inspectedObj = null;
let inspectBoxHelper = null;
let isolatePartActive = false;

function closeAllRightDrawers(except = null) {
  if (except !== partCardEl) clearPartInspection();
  if (except !== bomDrawerEl) {
    bomDrawerEl.classList.remove('visible');
    document.getElementById('btn-bom').classList.remove('active');
  }
}

function setIsolatePart(enabled) {
  isolatePartActive = enabled && !!inspectedObj;
  const btn = document.getElementById('btn-isolate-part');
  btn.classList.toggle('active', isolatePartActive);
  btn.innerHTML = isolatePartActive
    ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/></svg> Show All Parts`
    : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/></svg> Isolate Part`;

  if (boardRootRef) {
    boardRootRef.traverse((ch) => {
      if (!ch.isMesh || !ch.userData.bakedMat) return;
      if (ch === floorMeshRef) return;
      if (isolatePartActive && ch !== inspectedObj) {
        ch.material = ghostXrayMat;
      } else {
        ch.material = flatColorMode ? ch.userData.flatMat : ch.userData.bakedMat;
      }
    });
  }
  for (const entry of getAllPlacedEntries()) {
    const keep = !isolatePartActive || entry.group === inspectedObj;
    const mat = keep ? createPastelMaterial(entry.colorObj.hex, false) : ghostXrayMat;
    entry.group.traverse((c) => {
      if (c.isMesh) c.material = mat;
    });
  }
  perimeterRoot.traverse((c) => {
    if (!c.isMesh || !c.userData.bakedMat) return;
    let isSel = false;
    let p = c;
    while (p) { if (p === inspectedObj) { isSel = true; break; } p = p.parent; }
    c.material = (isolatePartActive && !isSel) ? ghostXrayMat : (flatColorMode ? c.userData.flatMat : c.userData.bakedMat);
  });
}

function clearPartInspection() {
  if (isolatePartActive) setIsolatePart(false);
  inspectedObj = null;
  if (inspectBoxHelper) {
    scene.remove(inspectBoxHelper);
    inspectBoxHelper.geometry.dispose();
    inspectBoxHelper = null;
  }
  partCardEl.classList.remove('visible');
}

function showPartInspection(targetObj, meta) {
  closeAllRightDrawers(partCardEl);
  if (isolatePartActive) setIsolatePart(false);
  inspectedObj = targetObj;
  if (inspectBoxHelper) {
    scene.remove(inspectBoxHelper);
    inspectBoxHelper.geometry.dispose();
  }
  inspectBoxHelper = new THREE.BoxHelper(targetObj, 0xf29d6b);
  scene.add(inspectBoxHelper);

  const badgeEl = document.getElementById('part-badge');
  badgeEl.textContent = meta.badge || '3D Printed Part';
  badgeEl.className = 'part-badge' + (meta.badgeClass ? ` ${meta.badgeClass}` : '');
  document.getElementById('part-title').textContent = meta.title;
  document.getElementById('part-file').textContent = meta.file;
  document.getElementById('part-dims').textContent = meta.dims;
  document.getElementById('part-color').textContent = meta.color;
  document.getElementById('part-swatch').style.background = meta.swatch || '#ccc';
  document.getElementById('part-note').textContent = meta.note || '';
  partCardEl.classList.add('visible');
  playSFX('click');
}

function focusCameraOnObject(obj) {
  if (!obj) return;
  if (autoPanActive) setAutoPan(false);
  const box = new THREE.Box3().setFromObject(obj);
  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  box.getCenter(center);
  box.getSize(size);
  const radius = Math.max(size.length() * 0.55, 0.14);
  const dir = camera.position.clone().sub(controls.target).normalize();
  if (dir.lengthSq() < 0.01) dir.set(-0.2, 0.6, 0.8).normalize();
  camAnim = {
    startPos: camera.position.clone(),
    endPos: center.clone().add(dir.multiplyScalar(radius * 2.6 + 0.18)),
    startTgt: controls.target.clone(),
    endTgt: center,
    t: 0,
  };
}

function pickExplodedPart(ev) {
  updatePointerNDC(ev);
  raycaster.setFromCamera(pointerNDC, camera);
  const candidates = [];
  for (const p of explodableParts) {
    if (!p.obj.visible) continue;
    if (p.obj.isMesh) candidates.push(p.obj);
    else p.obj.traverse(c => { if (c.isMesh && c.material && c.material.visible !== false) candidates.push(c); });
  }
  for (const entry of getAllPlacedEntries()) {
    entry.group.traverse((c) => { if (c.isMesh) candidates.push(c); });
  }
  const hits = raycaster.intersectObjects(candidates, false);
  if (hits.length === 0) return null;
  const hitMesh = hits[0].object;
  if (hitMesh.userData.partMeta) {
    // If part belongs to a perimeter group (bracket or magnetic tile), highlight the whole group!
    let rootObj = hitMesh;
    if (hitMesh.parent && hitMesh.parent.userData.partMeta === hitMesh.userData.partMeta) {
      rootObj = hitMesh.parent;
      if (rootObj.parent && rootObj.parent.userData.partMeta === hitMesh.userData.partMeta) rootObj = rootObj.parent;
    }
    return { obj: rootObj, meta: hitMesh.userData.partMeta };
  }
  let o = hitMesh;
  while (o && !o.userData.entry) o = o.parent;
  if (o && o.userData.entry) {
    const entry = o.userData.entry;
    const def = INFRA_BY_ID.get(entry.infraId);
    return {
      obj: entry.group,
      meta: {
        badge: def.badge || '3D Printed Infrastructure',
        badgeClass: '',
        title: def.name,
        file: def.printFile,
        dims: def.dims,
        color: `${entry.colorObj.name} PLA (${entry.colorObj.hex})`,
        swatch: entry.colorObj.hex,
        note: `Placed on ${entry.tile.type} (${entry.tile.num}) Hex (${entry.tile.key}) • ${def.hint}.`,
      },
    };
  }
  return null;
}

// Render Interactive BOM Drawer
function renderBOMList() {
  const host = document.getElementById('bom-list');
  host.innerHTML = '';
  for (const grp of BOM_GROUPS) {
    const title = document.createElement('div');
    title.className = 'bom-group-title';
    title.textContent = grp.group;
    host.appendChild(title);

    for (const item of grp.items) {
      const row = document.createElement('div');
      row.className = 'bom-row';
      row.innerHTML = `
        <div class="bom-swatch" style="background:${item.swatch}"></div>
        <div class="bom-info">
          <div class="bom-name">${item.name}</div>
          <div class="bom-meta">${item.dims}</div>
        </div>
        <div class="bom-qty">${item.qty}</div>
      `;
      row.addEventListener('click', () => {
        if (item.infraId) {
          const placed = getAllPlacedEntries().find(e => e.infraId === item.infraId);
          if (placed) {
            const def = INFRA_BY_ID.get(placed.infraId);
            showPartInspection(placed.group, {
              badge: def.badge, badgeClass: '', title: def.name, file: def.printFile, dims: def.dims,
              color: `${placed.colorObj.name} PLA (${placed.colorObj.hex})`, swatch: placed.colorObj.hex,
              note: `Placed on ${placed.tile.type} (${placed.tile.num}) Hex.`,
            });
            focusCameraOnObject(placed.group);
          } else {
            armedInfraId = item.infraId;
            renderInfraPalette();
            showToast(`Armed ${item.name} — click any terrain tile to place it!`);
          }
          return;
        }
        const part = explodableParts.find(p => item.match(p.obj.name));
        if (part && part.obj.userData.partMeta) {
          showPartInspection(part.obj, part.obj.userData.partMeta);
          focusCameraOnObject(part.obj);
        }
      });
      host.appendChild(row);
    }
  }
}

// ============================================================
// 9. CANVAS INTERACTION (ORBIT, CLICK-TO-PLACE, DRAG, INSPECT)
// ============================================================
let canvasDownPos = null;
let candidateMoveEntry = null;

renderer.domElement.addEventListener('pointerdown', (ev) => {
  if (ev.button !== 0 || dragging) return;
  closeDisplayMenu();
  canvasDownPos = { x: ev.clientX, y: ev.clientY };
  if (!armedInfraId && explodeProgress < 0.05 && !presentMode) {
    candidateMoveEntry = pickPlacedEntry(ev);
    if (candidateMoveEntry) controls.enabled = false;
  }
});

window.addEventListener('pointermove', (ev) => {
  if (dragging) {
    handleDragMove(ev);
    return;
  }
  if (candidateMoveEntry && canvasDownPos && Math.hypot(ev.clientX - canvasDownPos.x, ev.clientY - canvasDownPos.y) > 7) {
    const entry = candidateMoveEntry;
    candidateMoveEntry = null;
    startDrag('move', entry.infraId, entry.colorObj, entry);
    handleDragMove(ev);
    return;
  }
  if (explodeProgress > 0.05 && ev.target === renderer.domElement) {
    const picked = pickExplodedPart(ev);
    if (picked) {
      renderer.domElement.style.cursor = 'pointer';
      tooltipEl.textContent = `Inspect: ${picked.meta.title}`;
      tooltipEl.style.left = `${ev.clientX}px`;
      tooltipEl.style.top = `${ev.clientY}px`;
      tooltipEl.style.display = 'block';
    } else {
      renderer.domElement.style.cursor = '';
      tooltipEl.style.display = 'none';
    }
    return;
  } else if (!armedInfraId) {
    renderer.domElement.style.cursor = '';
  }
  if (armedInfraId) {
    perimHoverMesh.visible = false;
    const t = pickTerrainTile(ev);
    const def = INFRA_BY_ID.get(armedInfraId);
    setTileRings(t, false, def.slot);
    if (t) {
      tooltipEl.textContent = `Click to place ${def.name} on ${t.type} (${t.num})`;
      tooltipEl.style.left = `${ev.clientX}px`;
      tooltipEl.style.top = `${ev.clientY}px`;
      tooltipEl.style.display = 'block';
    } else {
      tooltipEl.style.display = 'none';
    }
  } else if (ev.target === renderer.domElement && !presentMode && explodeProgress <= 0.05) {
    // Hover feedback for interactive 30-edge perimeter brackets & 75x75mm magnetic tiles!
    const pSlot = pickPerimeterSlot(ev);
    if (pSlot) {
      renderer.domElement.style.cursor = 'pointer';
      perimHoverMesh.visible = true;
      perimHoverMesh.position.copy(pSlot.basePos);
      perimHoverMesh.rotation.y = pSlot.rotY;
      perimHoverMesh.translateY(0.0414);
      perimHoverMesh.translateZ(0.0057);
      tooltipEl.textContent = pSlot.attached
        ? 'Magnetic Tile (75×75 mm) · Click to detach'
        : 'Perimeter Bracket + Iron Plate · Click to snap 75×75 mm Tile';
      tooltipEl.style.left = `${ev.clientX}px`;
      tooltipEl.style.top = `${ev.clientY}px`;
      tooltipEl.style.display = 'block';
    } else {
      perimHoverMesh.visible = false;
      renderer.domElement.style.cursor = '';
      tooltipEl.style.display = 'none';
    }
  } else {
    perimHoverMesh.visible = false;
  }
});

window.addEventListener('pointerup', (ev) => {
  if (dragging && dragging.mode === 'move') {
    endDrag(ev, true);
    canvasDownPos = null;
    return;
  }
  if (candidateMoveEntry) {
    selectEntry(candidateMoveEntry);
    candidateMoveEntry = null;
    controls.enabled = true;
    canvasDownPos = null;
    return;
  }
  if (canvasDownPos && Math.hypot(ev.clientX - canvasDownPos.x, ev.clientY - canvasDownPos.y) < 6) {
    if (explodeProgress > 0.05) {
      const picked = pickExplodedPart(ev);
      if (picked) showPartInspection(picked.obj, picked.meta);
      else clearPartInspection();
    } else if (armedInfraId) {
      const t = pickTerrainTile(ev);
      if (t) placeInfrastructure(t, armedInfraId, activeColor, Math.PI / 6);
    } else if (!presentMode) {
      const hitEntry = pickPlacedEntry(ev);
      if (hitEntry) {
        selectEntry(hitEntry);
      } else {
        const pSlot = pickPerimeterSlot(ev);
        if (pSlot) {
          selectEntry(null);
          togglePerimeterTile(pSlot);
        } else {
          selectEntry(null);
        }
      }
    }
  }
  canvasDownPos = null;
});

renderer.domElement.addEventListener('contextmenu', (ev) => {
  if (presentMode) return;
  const hitEntry = pickPlacedEntry(ev);
  if (hitEntry) {
    ev.preventDefault();
    removeEntry(hitEntry);
  }
});

// ============================================================
// 10. EXPLODED VIEW & 6-STEP LAYER-BY-LAYER ASSEMBLY GUIDE
// ============================================================
let explodeProgress = 0.0;
let explodeTarget = 0.0;
let explodeScrubbing = false;
let activeAssemblyStep = 0;
const EXPLODE_DURATION = 1.65;

const explodeBtn = document.getElementById('btn-explode');
const explodeBar = document.getElementById('explode-bar');
const explodeSlider = document.getElementById('explode-slider');
const explodePct = document.getElementById('explode-pct');
const explodeStepTitle = document.getElementById('explode-step-title');
const explodeStageText = document.getElementById('explode-stage-text');

function smoothWindow(p, t0, t1) {
  const x = Math.max(0, Math.min(1, (p - t0) / Math.max(0.0001, t1 - t0)));
  return x * x * (3 - 2 * x);
}

function getAssemblyStepInfo(p) {
  if (p < 0.03) return { step: 0, title: 'Exploded Assembly', desc: 'Fully Assembled Board' };
  for (const s of ASSEMBLY_STEPS) {
    if (p <= s.p + 0.02) return s;
  }
  return ASSEMBLY_STEPS[ASSEMBLY_STEPS.length - 1];
}

function applyExplodeProgress(p) {
  for (const part of explodableParts) {
    const k = smoothWindow(p, part.t0, part.t1);
    part.obj.position.set(
      part.basePos.x * (1.0 + part.radial * k),
      part.basePos.y + part.dy * k,
      part.basePos.z * (1.0 + part.radial * k)
    );
  }
  const kInf = smoothWindow(p, 0.58, 1.0);
  for (const entry of getAllPlacedEntries()) {
    const bx = entry.tile.pos.x + entry.offsetX;
    const bz = entry.tile.pos.z + entry.offsetZ;
    entry.group.position.set(bx * (1.0 + 0.24 * kInf), entry.tile.pos.y + 0.355 * kInf, bz * (1.0 + 0.24 * kInf));
  }
  if (selectedEntry) {
    selRing.visible = (p < 0.02);
    if (p >= 0.02) pieceFloatBar.classList.remove('visible');
  }
  guideLineMat.opacity = Math.min(0.45, p * 0.65);
  if (guideLineMat.opacity > 0.01) {
    for (const seg of guideSegments) {
      const posAttr = seg.line.geometry.attributes.position;
      posAttr.setXYZ(0, seg.botObj.position.x, seg.botObj.position.y, seg.botObj.position.z);
      posAttr.setXYZ(1, seg.topObj.position.x, seg.topObj.position.y, seg.topObj.position.z);
      posAttr.needsUpdate = true;
    }
  }
  if (inspectBoxHelper && inspectedObj) inspectBoxHelper.update();
  if (p < 0.03 && inspectedObj && !bomDrawerEl.classList.contains('visible')) {
    clearPartInspection();
    tooltipEl.style.display = 'none';
  }

  explodeSlider.value = (p * 100).toFixed(1);
  explodePct.textContent = `${Math.round(p * 100)}%`;
  const info = getAssemblyStepInfo(p);
  activeAssemblyStep = info.step;
  explodeStepTitle.textContent = info.title;
  explodeStageText.textContent = p > 0.04 ? `${info.desc}` : info.desc;
  document.querySelectorAll('.step-chip').forEach(ch => {
    ch.classList.toggle('active', parseInt(ch.dataset.step, 10) === activeAssemblyStep);
  });
}

function setExplodeState(exploded, targetVal = null) {
  explodeScrubbing = false;
  explodeTarget = targetVal !== null ? targetVal : (exploded ? 1.0 : 0.0);
  const isExp = explodeTarget > 0.03;
  explodeBtn.classList.toggle('active', isExp);
  explodeBtn.querySelector('span').textContent = isExp ? 'Assemble' : 'Explode';
  explodeBar.classList.toggle('visible', isExp || explodeProgress > 0.02);

  if (isExp && !autoPanActive && camera.position.distanceTo(controls.target) < 1.72) {
    camAnim = {
      startPos: camera.position.clone(),
      endPos: new THREE.Vector3(-0.22, 0.86, 1.66),
      startTgt: controls.target.clone(),
      endTgt: new THREE.Vector3(0.0, 0.21, 0.0),
      t: 0,
    };
  }
  playSFX('chime');
}

function jumpToAssemblyStep(stepNum) {
  const clamped = Math.max(0, Math.min(6, stepNum));
  if (clamped === 0) {
    setExplodeState(false, 0.0);
  } else {
    const info = ASSEMBLY_STEPS[clamped - 1];
    setExplodeState(true, info.p);
  }
}

// ============================================================
// 11. DISPLAY CONTROLS, ENVIRONMENT PRESETS, PRESENTATION & SNAPSHOT
// ============================================================
const displayMenu = document.getElementById('display-menu');
const displayMenuBtn = document.getElementById('btn-display-menu');
function closeDisplayMenu() {
  displayMenu.classList.remove('open');
  displayMenuBtn.classList.remove('active');
}
displayMenuBtn.addEventListener('click', (ev) => {
  ev.stopPropagation();
  const open = displayMenu.classList.toggle('open');
  displayMenuBtn.classList.toggle('active', open);
});
document.addEventListener('click', (ev) => {
  if (!displayMenu.contains(ev.target) && ev.target !== displayMenuBtn) closeDisplayMenu();
});

function setEnvironmentPreset(env) {
  currentEnv = env;
  document.querySelectorAll('[data-env]').forEach(b => b.classList.toggle('active', b.dataset.env === env));
  if (env === 'space') {
    nebulaUniforms.uMode.value = 0.0;
    starField.visible = true;
    starDust.visible = true;
    setFloorVisible(false);
    applyLightingRig();
  } else if (env === 'studio') {
    nebulaUniforms.uMode.value = 1.0;
    starField.visible = false;
    starDust.visible = false;
    setFloorVisible(true);
    applyLightingRig();
  }
  playSFX('click');
}

function applyLightingRig() {
  if (flatColorMode) {
    hemiLight.color.set(0xeef4ff);
    hemiLight.groundColor.set(0x4a433d);
    hemiLight.intensity = 1.35;
    keyLight.color.set(0xffffff);
    keyLight.intensity = 1.05;
    fillLight.color.set(0xb8d4ff);
    fillLight.intensity = 0.85;
  } else if (currentEnv === 'studio') {
    hemiLight.color.set(0xfffaf2);
    hemiLight.groundColor.set(0x5a5047);
    hemiLight.intensity = 1.15;
    keyLight.color.set(0xfff7ec);
    keyLight.intensity = 1.65;
    fillLight.color.set(0xdbe8ff);
    fillLight.intensity = 0.80;
  } else {
    hemiLight.color.set(0xdce8ff);
    hemiLight.groundColor.set(0x3b2c26);
    hemiLight.intensity = 0.90;
    keyLight.color.set(0xfff6e8);
    keyLight.intensity = 1.85;
    fillLight.color.set(0x8bb8ff);
    fillLight.intensity = 0.72;
  }
}

function setFloorVisible(vis) {
  if (floorMeshRef) floorMeshRef.visible = vis;
  document.getElementById('tog-floor').classList.toggle('on', vis);
}

function applyFlatColorMode(enabled) {
  flatColorMode = enabled;
  document.getElementById('tog-flat').classList.toggle('on', enabled);
  applyLightingRig();
  if (boardRootRef) {
    boardRootRef.traverse((ch) => {
      if (ch.isMesh && ch.userData.bakedMat && ch.userData.flatMat) {
        if (isolatePartActive && ch !== inspectedObj && ch !== floorMeshRef) return;
        ch.material = enabled ? ch.userData.flatMat : ch.userData.bakedMat;
      }
    });
  }
  for (const entry of getAllPlacedEntries()) {
    if (isolatePartActive && entry.group !== inspectedObj) continue;
    const mat = createPastelMaterial(entry.colorObj.hex, false);
    entry.group.traverse((c) => {
      if (c.isMesh) {
        c.material = mat;
        c.castShadow = !enabled;
      }
    });
  }
  perimeterRoot.traverse((c) => {
    if (!c.isMesh || !c.userData.bakedMat) return;
    if (isolatePartActive) return;
    c.material = enabled ? c.userData.flatMat : c.userData.bakedMat;
    c.castShadow = !enabled;
  });
  playSFX('click');
  showToast(enabled ? 'Flat Colors: On (CAD Mode)' : 'Cycles-Baked Photorealistic Mode');
}

function setScaleRuler(enabled) {
  rulerEnabled = enabled;
  rulerGroup.visible = enabled;
  document.getElementById('ruler-labels').classList.toggle('visible', enabled);
  document.getElementById('tog-ruler').classList.toggle('on', enabled);
  playSFX('click');
}

// High-Res 2K PNG & Transparent Alpha PNG Snapshot Export
function captureSnapshot(transparent = false) {
  closeDisplayMenu();
  const prevSelVis = selRing.visible;
  const prevBoxVis = inspectBoxHelper ? inspectBoxHelper.visible : false;
  selRing.visible = false;
  if (inspectBoxHelper) inspectBoxHelper.visible = false;

  const origW = window.innerWidth, origH = window.innerHeight;
  const origPR = renderer.getPixelRatio();
  const scale = Math.min(2.0, 2200 / Math.max(origW, 1));
  const outW = Math.round(origW * scale), outH = Math.round(origH * scale);

  renderer.setPixelRatio(1);
  renderer.setSize(outW, outH, false);
  composer.setSize(outW, outH);
  bloomPass.setSize(outW, outH);

  let dataURL;
  if (transparent) {
    const prevNeb = nebulaSky.visible, prevStar = starField.visible, prevDust = starDust.visible;
    const prevFloor = floorMeshRef ? floorMeshRef.visible : false;
    const prevBg = scene.background;
    nebulaSky.visible = false; starField.visible = false; starDust.visible = false;
    if (floorMeshRef) floorMeshRef.visible = false;
    scene.background = null;
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scene, camera);
    dataURL = renderer.domElement.toDataURL('image/png');
    nebulaSky.visible = prevNeb; starField.visible = prevStar; starDust.visible = prevDust;
    if (floorMeshRef) floorMeshRef.visible = prevFloor;
    scene.background = prevBg;
    renderer.setClearColor(0x04060d, 1);
  } else {
    if (bloomEnabled && !flatColorMode) composer.render();
    else renderer.render(scene, camera);
    // Composite subtle crisp brand stamp onto offscreen 2D canvas
    const c2 = document.createElement('canvas');
    c2.width = outW; c2.height = outH;
    const ctx = c2.getContext('2d');
    ctx.drawImage(renderer.domElement, 0, 0);
    ctx.fillStyle = 'rgba(10,14,22,0.72)';
    const bw = Math.round(350 * (outW / 1400)), bh = Math.round(52 * (outW / 1400));
    const pad = Math.round(24 * (outW / 1400));
    ctx.beginPath();
    ctx.roundRect(outW - bw - pad, outH - bh - pad, bw, bh, 12);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${Math.round(16 * (outW / 1400))}px Segoe UI, sans-serif`;
    ctx.fillText('Sky Republic — Settlement on Mars', outW - bw - pad + 16, outH - bh - pad + Math.round(23 * (outW / 1400)));
    ctx.fillStyle = '#f2b895';
    ctx.font = `500 ${Math.round(11.5 * (outW / 1400))}px Segoe UI, sans-serif`;
    ctx.fillText('Interactive 3D Martian Colony Board', outW - bw - pad + 16, outH - bh - pad + Math.round(41 * (outW / 1400)));
    dataURL = c2.toDataURL('image/png');
  }

  // Restore viewport size
  renderer.setPixelRatio(origPR);
  renderer.setSize(origW, origH, false);
  composer.setSize(origW, origH);
  bloomPass.setSize(origW, origH);
  selRing.visible = prevSelVis;
  if (inspectBoxHelper) inspectBoxHelper.visible = prevBoxVis;

  const a = document.createElement('a');
  a.download = transparent ? 'Sky_Republic_Mars_Board_Transparent.png' : 'Sky_Republic_Mars_Board_2K.png';
  a.href = dataURL;
  a.click();
  playSFX('chime');
  showToast(transparent ? 'Downloaded transparent PNG!' : 'Downloaded 2K branded PNG!');
}

// Branded Presentation Mode
let presentMode = false;
function setPresentationMode(enabled) {
  presentMode = enabled;
  document.body.classList.toggle('present-mode', enabled);
  document.getElementById('btn-present').classList.toggle('active', enabled);
  if (enabled) {
    closeDisplayMenu();
    closeAllRightDrawers();
    selectEntry(null);
    armedInfraId = null;
    renderInfraPalette();
    setAutoPan(true);
  } else {
    setAutoPan(false);
  }
  playSFX('chime');
}

// Mobile Sidebar Drawer Helpers
const sidebarEl = document.getElementById('sidebar');
const mobileDrawerBtn = document.getElementById('btn-mobile-drawer');
function closeMobileDrawer() {
  sidebarEl.classList.remove('mobile-open');
  mobileDrawerBtn.querySelector('span').textContent = 'Pieces & Scenarios';
}
mobileDrawerBtn.addEventListener('click', () => {
  const open = sidebarEl.classList.toggle('mobile-open');
  mobileDrawerBtn.querySelector('span').textContent = open ? 'Close Palette' : 'Pieces & Scenarios';
  playSFX('click');
});

// Onboarding First-Visit Toast
function maybeShowOnboarding() {
  try {
    if (!localStorage.getItem('sky_mars_onboard_v2')) {
      document.getElementById('onboard-toast').classList.add('visible');
    }
  } catch {}
}
document.getElementById('btn-dismiss-onboard').addEventListener('click', () => {
  document.getElementById('onboard-toast').classList.remove('visible');
  try { localStorage.setItem('sky_mars_onboard_v2', '1'); } catch {}
});

// ============================================================
// 12. BUTTONS, DRAWERS, CAMERA PRESETS, AUTO PAN & SHORTCUTS
// ============================================================
document.querySelectorAll('[data-env]').forEach(btn => {
  btn.addEventListener('click', () => setEnvironmentPreset(btn.dataset.env));
});
document.getElementById('tog-perimeter').addEventListener('click', () => {
  setPerimeterVisible(!perimeterVisible, true);
  showToast(perimeterVisible ? 'Perimeter Magnetic Wall: On' : 'Perimeter Magnetic Wall: Off');
});
document.getElementById('btn-wall-all').addEventListener('click', () => setAllPerimeterTiles(true));
document.getElementById('btn-wall-none').addEventListener('click', () => setAllPerimeterTiles(false));
document.getElementById('tog-flat').addEventListener('click', () => applyFlatColorMode(!flatColorMode));
document.getElementById('tog-bloom').addEventListener('click', () => {
  bloomEnabled = !bloomEnabled;
  document.getElementById('tog-bloom').classList.toggle('on', bloomEnabled);
  playSFX('click');
});
document.getElementById('tog-ruler').addEventListener('click', () => setScaleRuler(!rulerEnabled));
document.getElementById('tog-floor').addEventListener('click', () => {
  if (!floorMeshRef) return;
  setFloorVisible(!floorMeshRef.visible);
  playSFX('click');
});
document.getElementById('tog-audio').addEventListener('click', () => {
  audioEnabled = !audioEnabled;
  document.getElementById('tog-audio').classList.toggle('on', audioEnabled);
  if (audioEnabled) playSFX('chime');
});

document.getElementById('btn-snap-scene').addEventListener('click', () => captureSnapshot(false));
document.getElementById('btn-snap-alpha').addEventListener('click', () => captureSnapshot(true));
document.getElementById('btn-share-url').addEventListener('click', async () => {
  const hash = encodeLayoutHash();
  window.history.replaceState(null, '', hash);
  const fullUrl = window.location.href;
  closeDisplayMenu();
  try {
    await navigator.clipboard.writeText(fullUrl);
    showToast('Shareable board URL copied to clipboard!');
  } catch {
    showToast('URL updated in address bar — copy to share!');
  }
  playSFX('chime');
});

// Floating 3D Bar + Sidebar Piece Buttons
function rotateSelected() {
  if (!selectedEntry) return;
  selectedEntry.rotY += Math.PI / 3;
  selectedEntry.group.rotation.y = selectedEntry.rotY;
  playSFX('click');
  pushHistory();
}
document.getElementById('btn-rotate').addEventListener('click', rotateSelected);
document.getElementById('pf-rotate').addEventListener('click', rotateSelected);
document.getElementById('pf-dup').addEventListener('click', duplicateSelectedEntry);
document.getElementById('btn-delete').addEventListener('click', () => { if (selectedEntry) removeEntry(selectedEntry); });
document.getElementById('pf-del').addEventListener('click', () => { if (selectedEntry) removeEntry(selectedEntry); });

document.getElementById('btn-undo').addEventListener('click', undoAction);
document.getElementById('btn-redo').addEventListener('click', redoAction);
document.getElementById('btn-clear').addEventListener('click', () => {
  if (getAllPlacedEntries().length === 0) return;
  for (const e of getAllPlacedEntries()) removeEntry(e, { recordHistory: false, silent: true });
  playSFX('remove');
  pushHistory();
  showToast('Cleared all pieces');
});

document.getElementById('btn-apply-scenario').addEventListener('click', () => {
  const key = document.getElementById('scenario-select').value;
  const specs = SCENARIOS[key] || [];
  for (const e of getAllPlacedEntries()) removeEntry(e, { recordHistory: false, silent: true });
  for (const sp of specs) {
    const tile = TERRAIN_BY_KEY.get(sp.key);
    if (tile) placeInfrastructure(tile, sp.infra, PASTEL_COLORS[sp.color], sp.rot, { silent: true, recordHistory: false, selectAfter: false });
  }
  selectEntry(null);
  pushHistory();
  playSFX('chime');
  const label = document.getElementById('scenario-select').selectedOptions[0].textContent;
  showToast(`Loaded scenario: ${label}`);
  closeMobileDrawer();
});

document.getElementById('btn-shuffle-board').addEventListener('click', shuffleBoardTiles);
document.getElementById('btn-reset-board').addEventListener('click', () => {
  applyTilePermutation(null, true);
  playSFX('chime');
  showToast('Restored canonical Mars board layout');
});

// Drawers & Modals
document.getElementById('part-close').addEventListener('click', clearPartInspection);
document.getElementById('btn-isolate-part').addEventListener('click', () => setIsolatePart(!isolatePartActive));
document.getElementById('btn-focus-part').addEventListener('click', () => focusCameraOnObject(inspectedObj));

document.getElementById('btn-bom').addEventListener('click', () => {
  const open = !bomDrawerEl.classList.contains('visible');
  closeAllRightDrawers(open ? bomDrawerEl : null);
  bomDrawerEl.classList.toggle('visible', open);
  document.getElementById('btn-bom').classList.toggle('active', open);
  playSFX('click');
});
document.getElementById('bom-close').addEventListener('click', () => {
  bomDrawerEl.classList.remove('visible');
  document.getElementById('btn-bom').classList.remove('active');
});

document.getElementById('btn-present').addEventListener('click', () => setPresentationMode(!presentMode));
document.getElementById('btn-exit-present').addEventListener('click', () => setPresentationMode(false));

const helpModal = document.getElementById('help-modal');
document.getElementById('btn-help').addEventListener('click', () => { helpModal.classList.toggle('visible'); playSFX('click'); });
document.getElementById('help-close').addEventListener('click', () => helpModal.classList.remove('visible'));
helpModal.addEventListener('click', (ev) => { if (ev.target === helpModal) helpModal.classList.remove('visible'); });

document.getElementById('btn-toggle-ui').addEventListener('click', () => {
  const hidden = sidebarEl.classList.toggle('hidden');
  document.getElementById('btn-toggle-ui').classList.toggle('active', hidden);
  playSFX('click');
});

// Explode Controls & Step-by-Step Guide
explodeBtn.addEventListener('click', () => setExplodeState(explodeTarget < 0.5));
document.getElementById('btn-collapse').addEventListener('click', () => setExplodeState(false, 0.0));
document.getElementById('btn-step-prev').addEventListener('click', () => jumpToAssemblyStep(Math.max(0, activeAssemblyStep - 1)));
document.getElementById('btn-step-next').addEventListener('click', () => jumpToAssemblyStep(Math.min(6, activeAssemblyStep + 1)));
document.querySelectorAll('.step-chip').forEach(ch => {
  ch.addEventListener('click', () => jumpToAssemblyStep(parseInt(ch.dataset.step, 10)));
});
document.getElementById('btn-replay-buildup').addEventListener('click', () => {
  explodeScrubbing = false;
  explodeProgress = 1.0;
  applyExplodeProgress(1.0);
  explodeTarget = 0.0;
  explodeBtn.classList.remove('active');
  explodeBtn.querySelector('span').textContent = 'Explode';
  explodeBar.classList.add('visible');
  playSFX('chime');
});
explodeSlider.addEventListener('input', () => {
  explodeScrubbing = true;
  explodeProgress = parseFloat(explodeSlider.value) / 100.0;
  explodeTarget = explodeProgress;
  applyExplodeProgress(explodeProgress);
  const isExp = explodeProgress > 0.03;
  explodeBtn.classList.toggle('active', isExp);
  explodeBtn.querySelector('span').textContent = isExp ? 'Assemble' : 'Explode';
});

// Camera Presets & Auto Pan
const CAM_PRESETS = {
  hero: { pos: new THREE.Vector3(-0.10, 0.62, 1.08), target: new THREE.Vector3(0.0, 0.10, 0.01) },
  top:  { pos: new THREE.Vector3(0.0,   1.48, 0.03), target: new THREE.Vector3(0.0, 0.10, 0.0)  },
  hub:  { pos: new THREE.Vector3(-0.16, 0.34, 0.45), target: new THREE.Vector3(0.0, 0.15, 0.0)  },
  side: { pos: new THREE.Vector3(0.82,  0.34, 0.72), target: new THREE.Vector3(0.0, 0.11, 0.0)  },
};
let camAnim = null;

const autoPanPosCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-0.12, 0.58,  1.08),
  new THREE.Vector3( 0.68, 0.28,  0.62),
  new THREE.Vector3( 0.36, 0.30, -0.26),
  new THREE.Vector3(-0.34, 0.86, -0.82),
  new THREE.Vector3(-0.82, 0.27, -0.18),
  new THREE.Vector3(-0.62, 0.48,  0.78),
], true, 'centripetal');

const autoPanTargetCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3( 0.00, 0.10,  0.00),
  new THREE.Vector3( 0.08, 0.11,  0.04),
  new THREE.Vector3( 0.00, 0.15,  0.00),
  new THREE.Vector3( 0.00, 0.10, -0.04),
  new THREE.Vector3(-0.08, 0.11,  0.02),
  new THREE.Vector3(-0.04, 0.11,  0.04),
], true, 'centripetal');

const AUTO_PAN_PERIOD = 42.0;
let autoPanActive = false;
let autoPanU = 0.0;
let autoPanBlend = 0.0;
const autoPanBtn = document.getElementById('btn-autopan');
const _tmpPos = new THREE.Vector3();
const _tmpTgt = new THREE.Vector3();
const _proj = new THREE.Vector3();

function setAutoPan(enabled) {
  autoPanActive = enabled;
  autoPanBtn.classList.toggle('active', enabled);
  if (enabled) {
    camAnim = null;
    document.querySelectorAll('[data-cam]').forEach(b => b.classList.remove('active'));
    let bestU = 0, bestD = Infinity;
    for (let i = 0; i < 60; i++) {
      const u = i / 60;
      const d = autoPanPosCurve.getPointAt(u, _tmpPos).distanceTo(camera.position);
      if (d < bestD) { bestD = d; bestU = u; }
    }
    autoPanU = bestU;
    autoPanBlend = 0.0;
  }
}

autoPanBtn.addEventListener('click', () => { setAutoPan(!autoPanActive); playSFX('click'); });
controls.addEventListener('start', () => { if (autoPanActive && !presentMode) setAutoPan(false); });

document.querySelectorAll('[data-cam]').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (autoPanActive) setAutoPan(false);
    document.querySelectorAll('[data-cam]').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const p = CAM_PRESETS[btn.dataset.cam];
    camAnim = {
      startPos: camera.position.clone(),
      endPos: p.pos.clone(),
      startTgt: controls.target.clone(),
      endTgt: p.target.clone(),
      t: 0,
    };
    playSFX('click');
  });
});

// Keyboard Shortcuts
window.addEventListener('keydown', (ev) => {
  if (ev.target && (ev.target.tagName === 'INPUT' || ev.target.tagName === 'SELECT')) return;
  const ctrl = ev.ctrlKey || ev.metaKey;
  if (ctrl && (ev.key === 'z' || ev.key === 'Z')) {
    ev.preventDefault();
    if (ev.shiftKey) redoAction(); else undoAction();
    return;
  }
  if (ctrl && (ev.key === 'y' || ev.key === 'Y')) {
    ev.preventDefault();
    redoAction();
    return;
  }
  if (ev.key === 'Escape') {
    if (presentMode) { setPresentationMode(false); return; }
    if (helpModal.classList.contains('visible')) { helpModal.classList.remove('visible'); return; }
    if (dragging) endDrag(ev, false);
    armedInfraId = null;
    renderInfraPalette();
    selectEntry(null);
    closeAllRightDrawers();
    closeDisplayMenu();
    setTileRings(null, false);
    tooltipEl.style.display = 'none';
  } else if ((ev.key === 'r' || ev.key === 'R') && selectedEntry) {
    rotateSelected();
  } else if ((ev.key === 'Delete' || ev.key === 'Backspace') && selectedEntry) {
    removeEntry(selectedEntry);
  } else if (ev.code === 'Space' && !ev.repeat) {
    ev.preventDefault();
    setAutoPan(!autoPanActive);
  } else if ((ev.key === 'e' || ev.key === 'E') && !ev.repeat) {
    setExplodeState(explodeTarget < 0.5);
  } else if ((ev.key === 'f' || ev.key === 'F') && !ev.repeat) {
    applyFlatColorMode(!flatColorMode);
  } else if ((ev.key === 'm' || ev.key === 'M') && !ev.repeat) {
    setPerimeterVisible(!perimeterVisible, true);
    showToast(perimeterVisible ? 'Perimeter Magnetic Wall: On' : 'Perimeter Magnetic Wall: Off');
  } else if ((ev.key === 'p' || ev.key === 'P') && !ev.repeat) {
    setPresentationMode(!presentMode);
  } else if (ev.key === '?' || (ev.shiftKey && ev.key === '/')) {
    helpModal.classList.toggle('visible');
  }
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
  bloomPass.setSize(window.innerWidth, window.innerHeight);
});

// ============================================================
// 13. MAIN RENDER & ANIMATION LOOP
// ============================================================
const clock = new THREE.Clock();

function projectToScreen(vec3) {
  _proj.copy(vec3).project(camera);
  return {
    x: (_proj.x * 0.5 + 0.5) * window.innerWidth,
    y: (-_proj.y * 0.5 + 0.5) * window.innerHeight,
    visible: _proj.z < 1.0,
  };
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  starUniforms.uTime.value = elapsed;
  nebulaUniforms.uTime.value = elapsed;
  dustUniforms.uTime.value = elapsed;
  starField.rotation.y = elapsed * 0.008;
  starDust.rotation.y = -elapsed * 0.025;

  // Smooth Catan tile shuffle transition
  let shuffleMoved = false;
  for (const part of explodableParts) {
    if (part.basePos.distanceToSquared(part.targetBasePos) > 1e-7) {
      part.basePos.lerp(part.targetBasePos, 1 - Math.exp(-dt * 9.5));
      shuffleMoved = true;
    }
  }
  if (shuffleMoved) applyExplodeProgress(explodeProgress);

  if (camAnim) {
    camAnim.t = Math.min(1, camAnim.t + dt * 2.4);
    const ease = 1 - Math.pow(1 - camAnim.t, 3);
    camera.position.lerpVectors(camAnim.startPos, camAnim.endPos, ease);
    controls.target.lerpVectors(camAnim.startTgt, camAnim.endTgt, ease);
    if (camAnim.t >= 1) camAnim = null;
  } else if (autoPanActive) {
    autoPanU = (autoPanU + dt / AUTO_PAN_PERIOD) % 1.0;
    autoPanBlend = Math.min(1.0, autoPanBlend + dt * 1.4);
    const smoothRate = 1 - Math.exp(-dt * (2.2 + 4.5 * autoPanBlend));
    autoPanPosCurve.getPointAt(autoPanU, _tmpPos);
    autoPanTargetCurve.getPointAt(autoPanU, _tmpTgt);
    camera.position.lerp(_tmpPos, smoothRate);
    controls.target.lerp(_tmpTgt, smoothRate);
  }

  if (!explodeScrubbing && Math.abs(explodeTarget - explodeProgress) > 0.0005) {
    const dir = explodeTarget > explodeProgress ? 1 : -1;
    explodeProgress += dir * (dt / EXPLODE_DURATION);
    if ((dir > 0 && explodeProgress >= explodeTarget) || (dir < 0 && explodeProgress <= explodeTarget)) {
      explodeProgress = explodeTarget;
      if (explodeProgress <= 0.001) explodeBar.classList.remove('visible');
    }
    applyExplodeProgress(explodeProgress);
  }

  // Spring-overshoot drop-in bounce for newly placed pieces
  for (const entry of getAllPlacedEntries()) {
    if (entry.animT < 1.0) {
      entry.animT = Math.min(1.0, entry.animT + dt * 3.8);
      const t = entry.animT;
      const bounce = Math.sin(t * Math.PI * 1.5) * Math.exp(-t * 3.4) * 0.14;
      const sx = 1.0 + bounce;
      const sy = 1.0 - bounce * 0.65;
      const lift = Math.pow(1 - t, 2.2) * 0.036;
      entry.group.scale.set(sx, sy, sx);
      if (explodeProgress < 0.02) entry.group.position.y = entry.tile.pos.y + lift;
      if (t >= 1.0) entry.group.scale.set(1, 1, 1);
    }
  }

  // Animate magnetic snap-on / pop-off for 75x75mm perimeter wall tiles
  for (const s of perimeterSlots) {
    if (s.attached && s.snapT < 1.0) {
      s.snapT = Math.min(1.0, s.snapT + dt * 5.2);
      const t = Math.max(0, s.snapT);
      const ease = 1 - Math.pow(1 - t, 3);
      s.tileInner.position.set(0, 0.0414 + (1 - ease) * 0.032, 0.0057 + (1 - ease) * 0.016);
      const sc = 0.88 + 0.12 * ease;
      s.tileInner.scale.set(sc, sc, 1);
    } else if (!s.attached && s.tileGroup.visible) {
      s.snapT = Math.max(0.0, s.snapT - dt * 6.5);
      const ease = s.snapT;
      s.tileInner.position.set(0, 0.0414 + (1 - ease) * 0.028, 0.0057 + (1 - ease) * 0.018);
      s.tileInner.scale.set(0.85 + 0.15 * ease, 0.85 + 0.15 * ease, 1);
      if (s.snapT <= 0.01) {
        s.tileGroup.visible = false;
        s.tileInner.position.set(0, 0.0414, 0.0057);
        s.tileInner.scale.set(1, 1, 1);
      }
    }
  }

  // Animate placement ripple rings
  for (let i = activeRipples.length - 1; i >= 0; i--) {
    const r = activeRipples[i];
    r.t += dt * 2.4;
    if (r.t >= 1.0) {
      scene.remove(r.mesh);
      r.mesh.material.dispose();
      activeRipples.splice(i, 1);
    } else {
      const s = 0.65 + r.t * 1.15;
      r.mesh.scale.set(s, s, s);
      r.mesh.material.opacity = (1 - r.t) * 0.85;
    }
  }

  controls.update();

  // Keep Floating 3D Piece Action Bar anchored above selected piece
  if (selectedEntry && explodeProgress < 0.02 && !dragging && !presentMode) {
    const topPos = new THREE.Vector3(
      selectedEntry.tile.pos.x + selectedEntry.offsetX,
      selectedEntry.tile.pos.y + 0.105,
      selectedEntry.tile.pos.z + selectedEntry.offsetZ
    );
    const sc = projectToScreen(topPos);
    if (sc.visible) {
      const cx = Math.max(120, Math.min(window.innerWidth - 120, sc.x));
      const cy = Math.max(88, Math.min(window.innerHeight - 54, sc.y - 12));
      pieceFloatBar.style.left = `${cx}px`;
      pieceFloatBar.style.top = `${cy}px`;
    }
  }

  // Keep 3D Scale Ruler Labels projected smoothly
  if (rulerEnabled) {
    for (const a of rulerAnchors) {
      const sc = projectToScreen(a.pos);
      a.el.style.display = sc.visible ? 'block' : 'none';
      if (sc.visible) {
        a.el.style.left = `${sc.x}px`;
        a.el.style.top = `${sc.y}px`;
      }
    }
  }

  if (bloomEnabled && !flatColorMode) {
    composer.render();
  } else {
    renderer.render(scene, camera);
  }
}

renderSwatches();
buildFloatBarColors();
renderInfraPalette();
loadAllAssets();
animate();
