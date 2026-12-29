import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { createProceduralTextures } from './textures.js';
import { AsciiWelcomeOverlay } from './asciiIntro.js';
import { ROSE_VARIETIES, buildHeroRoseSanctuary } from './roses.js';
import { COMPANION_FLOWERS, buildCompanionFlowerGarden } from './extraFlowers.js';
import {
  createGroundMesh,
  createGrassMeadow,
  createMeadowRoses,
  createSkyDome,
  pathCenterX,
  terrainHeight,
} from './meadow.js';
import {
  createCrystalReflectionPool,
  createFountainWaterfall,
  createHeavenlyCelestialSky,
  createCelestialRoseArchway,
} from './waterAndHeaven.js';
import { createButterflyFlock, createAtmosphereParticles } from './butterflies.js';
import { createAsciiSpiritFlowers } from './asciiFlowers.js';
import { createFountainCat } from './cat.js';
import { createStorybookLanternsAndGroundHeart } from './lanterns.js';
import { createStorybookCastle } from './castle.js';
import { GardenAudio } from './audio.js';

// --- Five Heavenly Aura & Butterfly Themes ---
const HEAVENLY_THEMES = [
  {
    id: 'rosequartz',
    name: 'Rose Quartz',
    primary: '#f49cbb',
    secondary: '#fae0b5',
    accent: '#cfa6ff',
  },
  {
    id: 'moonlit',
    name: 'Moonlit Sapphire',
    primary: '#7cc6ff',
    secondary: '#eff5ff',
    accent: '#b492ff',
  },
  {
    id: 'amethyst',
    name: 'Celestial Lilac',
    primary: '#c990ff',
    secondary: '#ffcae4',
    accent: '#86f0d8',
  },
  {
    id: 'sunset',
    name: 'Golden Honey',
    primary: '#f9a966',
    secondary: '#fce7a2',
    accent: '#f77fa0',
  },
  {
    id: 'ruby',
    name: 'Velvet Ruby',
    primary: '#f45175',
    secondary: '#ffd0b5',
    accent: '#d872ff',
  },
];

const VARIETY_TO_AURA = {
  crimson: { primary: '#f45175', secondary: '#ffcdb2', accent: '#d872ff' },
  juliette: { primary: '#f9a56e', secondary: '#ffebc0', accent: '#f58bb4' },
  eden: { primary: '#f49cbb', secondary: '#fff2dc', accent: '#d4a6ff' },
  moonlight: { primary: '#a2d7ff', secondary: '#fffaf0', accent: '#cbb8ff' },
  soleil: { primary: '#f8bd4f', secondary: '#fff2b6', accent: '#f7816a' },
  peony: { primary: '#fa7ca8', secondary: '#ffd8b0', accent: '#d8a6ff' },
  poppy: { primary: '#ff934f', secondary: '#ffe2aa', accent: '#ff7aa2' },
  watercolor: { primary: '#ff9494', secondary: '#ffe6bd', accent: '#c9a6ff' },
  sunflower: { primary: '#ffc03a', secondary: '#fff3a8', accent: '#ff8c66' },
};

// --- Sweet, Cute, Heartfelt Quotes (randomly rotated & tappable!) ---
const SWEET_QUOTES = [
  'Some people walk into a room and it quietly feels like golden hour.',
  'If flowers could pick their favorite person, I think they’d all lean toward you, Vrinda.',
  'Even on ordinary Tuesdays, your smile somehow feels like the good part of the story.',
  'A real bouquet forgets in a week — this little fountain garden remembers you forever.',
  'I couldn’t decide between roses, peonies, poppies, or sunflowers… so I planted them all.',
  'Kuch dosti waqt se nahi, dil se banti hai — aur Tahreem aur Roma hamesha tumhare saath hain, Vrinda.',
  {
    text: 'hieieiheiheihiehieiheihieiheiheihiehieihe',
    memeImg: './hee-hee-meme.jpg',
    memeAlt: 'Playful HEE-HEE cartoon pop-star sticker for Vrinda',
  },
  'You deserve quiet nights, warm laughter, and soft things that never fade.',
  'Every time the water ripples, think of it as a tiny reminder that you’re appreciated.',
  'Between the moonlight and the sunflowers, you’ve always had a little bit of both.',
  'Whenever today feels loud, come sit by the waterfall and breathe for a second.',
  'Even the butterflies here keep changing colors just trying to match your vibe.',
  'Pretty things are prettier when they’re made just to see someone smile.',
];

// --- URL Query Personalization (?to=...&gift=1) ---
const params = new URLSearchParams(window.location.search);
const recipientName = (params.get('to') || '').trim() || 'Vrinda';
const isGiftMode = params.get('gift') === '1';

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const isTouchDevice =
  /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) ||
  window.matchMedia('(pointer: coarse)').matches;

const introDedication = document.getElementById('intro-dedication');
const personalizeBtn = document.getElementById('personalize-btn');
const chapterMessage = document.getElementById('chapter-name');

introDedication.textContent = `For Dear ${recipientName}`;
document.title = 'rose-garden';
if (recipientName.toLowerCase() !== 'vrinda') {
  chapterMessage.textContent = `${recipientName.toLowerCase()} abhi etna bana ha but i think i can improve this`;
}
if (isGiftMode) {
  personalizeBtn.style.display = 'none';
}

const SHADER_SNIPPETS = [
  `// one-shot flower opening unfurl (never looping)\nfloat openT = clamp((uBloom - delay) / (1.0 - delay), 0.0, 1.0);\nvec3 pos = mix(budPose, fullBloomPose, smoothstep(0.0, 1.0, openT));`,
  `// twin tiered waterfall fountains + interactive water ripples\nfloat ring = sin((dist - radius) * 26.0) * exp(-pow((dist - radius) * 5.2, 2.0));\nrippleN.xy += dirNorm * ring * 0.26;`,
  `// roses + luminous peonies + silk poppies + sunflowers\nvec3 sss = transmittance * pow(max(dot(V, -L + N * 0.42), 0.0), 2.8);\nvec3 hdr = ACESFilmicToneMapping(litPetal + duskGlow + bloom);`,
];

// --- WebGL Renderer ---
const canvas = document.getElementById('garden-canvas');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
});
const maxDpr = Math.min(window.devicePixelRatio || 1, 2);
renderer.setPixelRatio(maxDpr);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();

function computeCameraFov(width, height) {
  const aspect = width / Math.max(1, height);
  if (aspect >= 1.15) return 46;
  const portraitT = Math.min(1, (1.15 - aspect) / 0.68);
  return THREE.MathUtils.lerp(46, 62, portraitT);
}

const camera = new THREE.PerspectiveCamera(
  computeCameraFov(window.innerWidth, window.innerHeight),
  window.innerWidth / Math.max(1, window.innerHeight),
  0.1,
  165
);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.enablePan = false;
controls.minDistance = 1.95;
controls.maxDistance = 28.0;
controls.maxPolarAngle = Math.PI * 0.495;
controls.target.set(0, 1.32, 0);
controls.enabled = false;

const textures = createProceduralTextures();
const asciiCanvas = document.getElementById('ascii-canvas');
const asciiIntro = new AsciiWelcomeOverlay(asciiCanvas, { prefersReducedMotion });

const targetThemePrimary = new THREE.Color(HEAVENLY_THEMES[0].primary);
const targetThemeSecondary = new THREE.Color(HEAVENLY_THEMES[0].secondary);
const targetThemeAccent = new THREE.Color(HEAVENLY_THEMES[0].accent);

const sharedUniforms = {
  uTime: { value: 0 },
  uNight: { value: 0.66 },
  uBloom: { value: 0.92 }, // Poised & lush on title screen; unfurls smoothly from bud once entering!
  uWindStrength: { value: prefersReducedMotion ? 0.2 : 1.0 },
  uSunDir: { value: new THREE.Vector3(-0.52, 0.14, -0.84).normalize() },
  uSunColor: { value: new THREE.Color('#ffb87a') },
  uSkyAmbient: { value: new THREE.Color('#8e6e8f') },
  uFogColor: { value: new THREE.Color('#442646') },
  uFogDensity: { value: 0.0155 },
  uThemePrimary: { value: targetThemePrimary.clone() },
  uThemeSecondary: { value: targetThemeSecondary.clone() },
  uThemeAccent: { value: targetThemeAccent.clone() },
};

// Soft Directional Key Light (Sun -> Celestial Moon)
const keyLight = new THREE.DirectionalLight('#ffd2a6', 2.0);
keyLight.position.set(6.5, 11.5, -14.0);
keyLight.castShadow = true;
const shadowRes = isTouchDevice ? 1024 : 2048;
keyLight.shadow.mapSize.width = shadowRes;
keyLight.shadow.mapSize.height = shadowRes;
keyLight.shadow.camera.near = 1.0;
keyLight.shadow.camera.far = 34.0;
const shadowExtent = 6.8;
keyLight.shadow.camera.left = -shadowExtent;
keyLight.shadow.camera.right = shadowExtent;
keyLight.shadow.camera.top = shadowExtent;
keyLight.shadow.camera.bottom = -shadowExtent;
keyLight.shadow.bias = -0.0008;
keyLight.shadow.radius = 3.5;
scene.add(keyLight);

const hemiLight = new THREE.HemisphereLight('#ffd8d0', '#16291a', 1.05);
scene.add(hemiLight);

const bouquetLanternLight = new THREE.PointLight('#f49cbb', 1.5, 11.0, 1.5);
bouquetLanternLight.position.set(0, 1.65, 0.2);
scene.add(bouquetLanternLight);

// --- Build Heavenly 3D Fountain Sanctuary World ---
scene.add(createSkyDome(sharedUniforms));
scene.add(createHeavenlyCelestialSky(sharedUniforms, textures).group);
scene.add(createGroundMesh(sharedUniforms, textures));

const reflectionPool = createCrystalReflectionPool(renderer, sharedUniforms, textures, {
  reflectSize: isTouchDevice ? 384 : 512,
});
scene.add(reflectionPool.group);

const fountainWaterfall = createFountainWaterfall(
  sharedUniforms,
  textures,
  reflectionPool.reflectTexture
);
scene.add(fountainWaterfall.group);

scene.add(createCelestialRoseArchway(sharedUniforms, textures).group);

// Holographic ASCII-Art Spirit Flowers crafted from the 5 Python flower scripts
const asciiSpiritFlowers = createAsciiSpiritFlowers(sharedUniforms);
scene.add(asciiSpiritFlowers.group);

// Five Cute Voxel Cats: 1 calico strolling + 2 jumping toward waterfalls + 2 cozy cats sitting on the fountains!
const onCatSplash = (wx, wz, t) => reflectionPool.triggerWaterRipple(wx, wz, t);

function fountainRimPerch(side, localAng = side * -0.68) {
  const baseX = side * 3.35;
  const baseZ = -1.65;
  const fRotY = side * -0.58;
  const fScale = 1.2;
  const lx = Math.sin(localAng) * 0.72 * fScale;
  const lz = Math.cos(localAng) * 0.72 * fScale;
  return {
    x: baseX + lx * Math.cos(fRotY) + lz * Math.sin(fRotY),
    y: 0.02 + 0.96 * fScale,
    z: baseZ - lx * Math.sin(fRotY) + lz * Math.cos(fRotY),
  };
}

const fountainCat = createFountainCat(sharedUniforms, onCatSplash, {
  baseColor: '#fffaf4',
  patchColor: '#ecad8c',
  patchColorB: '#caa08a',
  collarColor: '#eb6c94',
  orbitOffset: 0.68,
  behavior: 'stroll',
});
const catLavender = createFountainCat(sharedUniforms, onCatSplash, {
  baseColor: '#f6f0ff',
  patchColor: '#c3a2ec',
  patchColorB: '#a688d8',
  collarColor: '#7be0c8',
  orbitOffset: 0.15,
  behavior: 'jumpWaterfall',
  targetWaterfallSide: -1,
});
const catGinger = createFountainCat(sharedUniforms, onCatSplash, {
  baseColor: '#fff4df',
  patchColor: '#f29e52',
  patchColorB: '#d87a38',
  collarColor: '#72b8ff',
  orbitOffset: 1.85,
  behavior: 'jumpWaterfall',
  targetWaterfallSide: 1,
});
const catSitLeft = createFountainCat(sharedUniforms, onCatSplash, {
  baseColor: '#f6fffb',
  patchColor: '#98d6c4',
  patchColorB: '#7bbab0',
  collarColor: '#ff9ec0',
  orbitOffset: 0.9,
  behavior: 'sitFountain',
  seatPos: fountainRimPerch(-1),
  seatLookAt: { x: 0.35, z: 3.9 },
  catScale: 0.88,
});
const catSitRight = createFountainCat(sharedUniforms, onCatSplash, {
  baseColor: '#fff7f3',
  patchColor: '#f4a9ba',
  patchColorB: '#d9957d',
  collarColor: '#ffd478',
  orbitOffset: 2.3,
  behavior: 'sitFountain',
  seatPos: fountainRimPerch(1),
  seatLookAt: { x: -0.35, z: 3.9 },
  catScale: 0.88,
});

const allCats = [fountainCat, catLavender, catGinger, catSitLeft, catSitRight];
for (const c of allCats) {
  scene.add(c.group);
  scene.add(c.splashPoints);
}

// Grounded BIG Glowing Heart-Shaped Flower Bed + Mossy Stone Garden Lamps + Rising Sky Lanterns!
const storybookLanterns = createStorybookLanternsAndGroundHeart(sharedUniforms, textures);
scene.add(storybookLanterns.group);

// Fairytale Open-Storybook Tower Castle resting beside Vrinda's garden!
const storybookCastle = createStorybookCastle(sharedUniforms, textures);
scene.add(storybookCastle.group);

const grassMeadow = createGrassMeadow(sharedUniforms, isTouchDevice ? 96000 : 155000);
scene.add(grassMeadow);

scene.add(createMeadowRoses(sharedUniforms, textures).group);

const heroSanctuary = buildHeroRoseSanctuary(sharedUniforms, textures);
scene.add(heroSanctuary.group);

// Add Luminous Peonies, Silk Poppies, Watercolor Blooms & Golden Sunflowers!
const companionGarden = buildCompanionFlowerGarden(sharedUniforms, textures, terrainHeight);
scene.add(companionGarden.group);

const allInteractiveFlowers = [
  ...heroSanctuary.interactiveTargets,
  ...companionGarden.interactiveTargets,
];

scene.add(createButterflyFlock(sharedUniforms, isTouchDevice ? 24 : 34));

const atmosphere = createAtmosphereParticles(sharedUniforms);
scene.add(atmosphere.group);

// --- Interactive Click/Tap Sparkle Burst System ---
const BURST_MAX = 96;
const burstPos = new Float32Array(BURST_MAX * 3);
const burstVel = new Float32Array(BURST_MAX * 3);
const burstLife = new Float32Array(BURST_MAX);
const burstColor = new Float32Array(BURST_MAX * 3);
let burstIdx = 0;

for (let i = 0; i < BURST_MAX; i++) {
  burstPos[i * 3 + 1] = -999;
  burstLife[i] = 0;
}

const burstGeo = new THREE.BufferGeometry();
burstGeo.setAttribute('position', new THREE.BufferAttribute(burstPos, 3));
burstGeo.setAttribute('aLife', new THREE.BufferAttribute(burstLife, 1));
burstGeo.setAttribute('aColor', new THREE.BufferAttribute(burstColor, 3));

const burstMat = new THREE.ShaderMaterial({
  uniforms: { uPixelRatio: { value: maxDpr } },
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
    attribute float aLife;
    attribute vec3 aColor;
    uniform float uPixelRatio;
    varying float vLife;
    varying vec3 vColor;
    void main() {
      vLife = aLife;
      vColor = aColor;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = clamp((18.0 * aLife) * uPixelRatio / max(1.5, -mv.z), 1.5, 22.0);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    varying float vLife;
    varying vec3 vColor;
    void main() {
      if (vLife <= 0.01) discard;
      vec2 c = gl_PointCoord - 0.5;
      float d = length(c);
      if (d > 0.5) discard;
      float star = exp(-d * d * 24.0) + (exp(-abs(c.x) * 20.0) * exp(-abs(c.y) * 5.0) + exp(-abs(c.y) * 20.0) * exp(-abs(c.x) * 5.0)) * 0.35;
      gl_FragColor = vec4(clamp(vColor * 1.2, 0.0, 1.2), clamp(star * vLife, 0.0, 1.0));
    }
  `,
});
const burstPoints = new THREE.Points(burstGeo, burstMat);
burstPoints.frustumCulled = false;
scene.add(burstPoints);

const tmpBurstColor = new THREE.Color();
function spawnSparkleBurst(worldPt, hexColor, count = 22) {
  tmpBurstColor.set(hexColor);
  for (let i = 0; i < count; i++) {
    const k = burstIdx;
    burstIdx = (burstIdx + 1) % BURST_MAX;
    burstPos[k * 3] = worldPt.x + (Math.random() - 0.5) * 0.14;
    burstPos[k * 3 + 1] = worldPt.y + 0.05;
    burstPos[k * 3 + 2] = worldPt.z + (Math.random() - 0.5) * 0.14;

    const a = Math.random() * Math.PI * 2;
    const sp = 0.55 + Math.random() * 1.25;
    burstVel[k * 3] = Math.cos(a) * sp;
    burstVel[k * 3 + 1] = 0.9 + Math.random() * 1.5;
    burstVel[k * 3 + 2] = Math.sin(a) * sp;

    burstLife[k] = 0.85 + Math.random() * 0.45;
    burstColor[k * 3] = tmpBurstColor.r;
    burstColor[k * 3 + 1] = tmpBurstColor.g;
    burstColor[k * 3 + 2] = tmpBurstColor.b;
  }
}

function updateBursts(dt) {
  for (let i = 0; i < BURST_MAX; i++) {
    if (burstLife[i] <= 0) continue;
    burstLife[i] = Math.max(0, burstLife[i] - dt * 0.92);
    burstVel[i * 3 + 1] -= dt * 1.15;
    burstPos[i * 3] += burstVel[i * 3] * dt;
    burstPos[i * 3 + 1] += burstVel[i * 3 + 1] * dt;
    burstPos[i * 3 + 2] += burstVel[i * 3 + 2] * dt;
  }
  burstGeo.attributes.position.needsUpdate = true;
  burstGeo.attributes.aLife.needsUpdate = true;
  burstGeo.attributes.aColor.needsUpdate = true;
}

// --- HDR Multisampled Post-Processing ---
const supportsMSAA = renderer.capabilities.isWebGL2 && !isTouchDevice;
const hdrRenderTarget = new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight, {
  type: THREE.HalfFloatType,
  samples: supportsMSAA ? 4 : 0,
});
const composer = new EffectComposer(renderer, hdrRenderTarget);
composer.addPass(new RenderPass(scene, camera));

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(Math.floor(window.innerWidth * 0.72), Math.floor(window.innerHeight * 0.72)),
  0.34,
  0.64,
  0.78
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

// --- Theme & Butterfly Aura Switching ---
const entryAuraNameEl = document.getElementById('entry-aura-name');

function applyAuraPalette(primaryHex, secondaryHex, accentHex, activeThemeId = null, label = null) {
  targetThemePrimary.set(primaryHex);
  targetThemeSecondary.set(secondaryHex);
  targetThemeAccent.set(accentHex);

  asciiIntro.setThemeColors(primaryHex, secondaryHex, accentHex);
  document.documentElement.style.setProperty('--accent-primary', primaryHex);
  document.documentElement.style.setProperty('--accent-secondary', secondaryHex);
  document.documentElement.style.setProperty('--theme-glow', `${primaryHex}66`);

  if (label && entryAuraNameEl) {
    entryAuraNameEl.textContent = label;
  }

  document.querySelectorAll('[data-theme-id]').forEach((el) => {
    el.classList.toggle('is-active', el.dataset.themeId === activeThemeId);
  });
}

const entryThemePills = document.getElementById('entry-theme-pills');
const hudThemeSwatches = document.getElementById('hud-theme-swatches');

HEAVENLY_THEMES.forEach((th, idx) => {
  const makeDot = (prefix) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `aura-dot-btn${idx === 0 ? ' is-active' : ''}`;
    btn.dataset.themeId = th.id;
    btn.title = th.name;
    btn.setAttribute('aria-label', `${prefix}: ${th.name}`);
    btn.style.background = `radial-gradient(circle at 32% 32%, ${th.secondary}, ${th.primary}, ${th.accent})`;
    btn.addEventListener('click', () => {
      applyAuraPalette(th.primary, th.secondary, th.accent, th.id, th.name);
    });
    return btn;
  };
  entryThemePills.appendChild(makeDot('Aura theme'));
  hudThemeSwatches.appendChild(makeDot('Butterfly color'));
});

// --- Audio & State Management ---
const audio = new GardenAudio();

let hasEntered = false;
let isEntering = false;
let isPaused = false;
let storyTime = 0;
let userTookCameraControl = false;
let moodMode = 'auto';
let currentNight = 0.66;
let targetNight = 0.66;
let bannerTimer = null;

// One-shot NON-LOOPING Flower Opening State (stays open permanently once unfurled!)
let bloomElapsed = 0;
let bloomTriggered = false;
let bloomComplete = false;
const BLOOM_DURATION = 4.6;

function triggerOneShotBloom() {
  bloomElapsed = 0;
  bloomTriggered = true;
  bloomComplete = false;
  sharedUniforms.uBloom.value = 0.04;
}

canvas.addEventListener('pointerdown', () => {
  if (hasEntered && storyTime > 1.2) {
    userTookCameraControl = true;
    controls.enabled = true;
  }
});

// --- Bottom Editorial Blooms Dock (All 5 Roses + Peony + Poppy + Watercolor + Sunflower!) ---
const varietyPillsEl = document.getElementById('variety-pills');
const roseCardEl = document.getElementById('rose-card');
const roseSwatchEl = document.getElementById('rose-swatch');
const roseSubtitleEl = document.getElementById('rose-subtitle');
const roseTitleEl = document.getElementById('rose-title');
const roseMeaningEl = document.getElementById('rose-meaning');

function showVarietyCard(variety, burstPosWorld = null) {
  const edge = variety.edgeColor || variety.edge;
  const mid = variety.midColor || variety.mid;
  const core = variety.coreColor || variety.core;
  roseSwatchEl.style.background = `radial-gradient(circle at 35% 35%, ${edge}, ${mid}, ${core})`;
  roseSubtitleEl.textContent = variety.subtitle;
  roseTitleEl.textContent = variety.name;
  roseMeaningEl.textContent = variety.meaning;
  roseCardEl.classList.remove('is-hidden');

  document.querySelectorAll('[data-variety-id]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.varietyId === variety.id);
  });

  const aura = VARIETY_TO_AURA[variety.id] || variety.aura;
  if (aura) {
    applyAuraPalette(aura.primary, aura.secondary, aura.accent, null);
    spawnSparkleBurst(burstPosWorld || new THREE.Vector3(0, 1.5, 0), aura.primary, 26);
  }
}

const ALL_DOCK_BLOOMS = [
  ...ROSE_VARIETIES.map((v) => ({ ...v, shortLabel: v.name.replace("Rosa '", '').replace("'", ''), swatch: v.midColor })),
  ...COMPANION_FLOWERS.map((v) => ({ ...v, shortLabel: v.name.replace('Luminous ', '').replace('Silk ', '').replace('Golden ', ''), swatch: v.mid })),
];

ALL_DOCK_BLOOMS.forEach((v) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'rose-link';
  btn.dataset.varietyId = v.id;

  const dot = document.createElement('span');
  dot.className = 'mini-dot';
  dot.style.background = v.swatch;

  const label = document.createElement('span');
  label.textContent = v.shortLabel;

  btn.append(dot, label);
  btn.addEventListener('click', () => {
    showVarietyCard(v);
    if (storyTime < 12.0 && !userTookCameraControl) {
      storyTime = 12.5;
    }
  });
  varietyPillsEl.appendChild(btn);
});

document.getElementById('rose-card-close').addEventListener('click', () => {
  roseCardEl.classList.add('is-hidden');
  document.querySelectorAll('[data-variety-id]').forEach((b) => b.classList.remove('is-active'));
});

// --- Raycasting: Tap ANY flower OR ANY spot on the Crystal Fountain Water! ---
const raycaster = new THREE.Raycaster();
const pointerDownPos = new THREE.Vector2();
const pointerNDC = new THREE.Vector2();

canvas.addEventListener('pointerdown', (e) => {
  pointerDownPos.set(e.clientX, e.clientY);
});

canvas.addEventListener('pointerup', (e) => {
  if (!hasEntered) return;
  const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
  if (moved > 8) return;

  pointerNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointerNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointerNDC, camera);

  // 1. Check flowers first (all 5 roses + peony + poppy + watercolor + sunflower)
  const flowerHits = raycaster.intersectObjects(allInteractiveFlowers, false);
  if (flowerHits.length > 0 && flowerHits[0].object.userData?.variety) {
    showVarietyCard(flowerHits[0].object.userData.variety, flowerHits[0].point);
    return;
  }

  // 2. Check water pool -> launching expanding ripple + sparkle mist splash!
  const waterHits = raycaster.intersectObject(reflectionPool.waterMesh, false);
  if (waterHits.length > 0) {
    const pt = waterHits[0].point;
    reflectionPool.triggerWaterRipple(pt.x, pt.z, sharedUniforms.uTime.value);
    spawnSparkleBurst(pt, `#${sharedUniforms.uThemeSecondary.value.getHexString()}`, 18);
  }
});

// --- Cute Random Sweet Quotes ---
const poetryStage = document.getElementById('poetry-stage');
const verseOverline = document.getElementById('verse-overline');
const verseHeading = document.getElementById('verse-heading');
const verseMeme = document.getElementById('verse-meme');
const verseBody = document.getElementById('verse-body');
const codeContentEl = document.getElementById('code-content');
let lastQuoteIdx = -1;
let snippetIdx = 0;

function applyQuote(quoteItem) {
  const isObj = typeof quoteItem === 'object' && quoteItem !== null;
  const text = isObj ? quoteItem.text : quoteItem;
  verseOverline.textContent = `FOR ${recipientName.toUpperCase()}`;
  verseHeading.textContent = `“${text}”`;
  verseHeading.classList.toggle('is-meme', Boolean(isObj && quoteItem.memeImg));
  if (verseMeme) {
    if (isObj && quoteItem.memeImg) {
      verseMeme.src = quoteItem.memeImg;
      verseMeme.alt = quoteItem.memeAlt || 'Meme sticker';
      verseMeme.classList.remove('is-hidden');
    } else {
      verseMeme.classList.add('is-hidden');
    }
  }
  verseBody.textContent = 'Tap the water for ripples · tap any bloom for butterflies.';
}

function showRandomQuote(immediate = false) {
  let idx = Math.floor(Math.random() * SWEET_QUOTES.length);
  if (idx === lastQuoteIdx) idx = (idx + 1) % SWEET_QUOTES.length;
  lastQuoteIdx = idx;
  const quoteItem = SWEET_QUOTES[idx];
  codeContentEl.textContent = SHADER_SNIPPETS[snippetIdx % SHADER_SNIPPETS.length];
  snippetIdx++;

  if (immediate || prefersReducedMotion) {
    applyQuote(quoteItem);
    return;
  }

  poetryStage.classList.add('is-fading');
  window.setTimeout(() => {
    applyQuote(quoteItem);
    poetryStage.classList.remove('is-fading');
  }, 320);
}

document.getElementById('quote-btn').addEventListener('click', () => {
  showRandomQuote(false);
  spawnSparkleBurst(new THREE.Vector3(0, 1.85, 0), `#${sharedUniforms.uThemePrimary.value.getHexString()}`, 16);
});
poetryStage.addEventListener('click', () => {
  if (hasEntered) showRandomQuote(false);
});

// --- Game Title Entry & 5.5-Second Hinglish Aerial Banner ---
const introVeil = document.getElementById('intro-veil');
const cinemaBars = document.getElementById('cinema-bars');
const hud = document.getElementById('hud');
const chapterBanner = document.getElementById('chapter-banner');

function flashVrindaMessage(durationMs = 5500) {
  if (!chapterBanner) return;
  window.clearTimeout(bannerTimer);
  chapterBanner.classList.remove('is-hidden');
  poetryStage.classList.add('is-fading');
  bannerTimer = window.setTimeout(() => {
    chapterBanner.classList.add('is-hidden');
    poetryStage.classList.remove('is-fading');
  }, durationMs);
}

function startGardenExperience() {
  if (hasEntered || isEntering) return;
  isEntering = true;
  audio.start();

  introVeil.classList.add('is-launching');
  cinemaBars.classList.add('is-open');

  window.setTimeout(() => {
    introVeil.classList.add('is-hidden');
  }, 750);

  hasEntered = true;
  storyTime = prefersReducedMotion ? 14.5 : 0.0;
  // Tuck flowers softly into poised buds so they gracefully bloom wide open as we arrive at the fountain!
  sharedUniforms.uBloom.value = prefersReducedMotion ? 1.0 : 0.05;
  bloomTriggered = prefersReducedMotion;
  bloomComplete = prefersReducedMotion;
  bloomElapsed = 0;

  hud.classList.remove('is-hidden');
  showRandomQuote(true);
  // Display the centered Hinglish intro note for 5.5 seconds then smoothly fade out!
  flashVrindaMessage(5500);

  asciiIntro.triggerEnterWarp(() => {
    isEntering = false;
  });
}

document.getElementById('enter-garden-btn').addEventListener('click', startGardenExperience);
window.addEventListener('keydown', (e) => {
  if (!hasEntered && !isEntering && e.key === 'Enter' && document.activeElement === document.body) {
    startGardenExperience();
  }
});

// Sound toggle
const audioLabel = document.getElementById('audio-label');
document.getElementById('audio-btn').addEventListener('click', () => {
  const muted = audio.toggleMute();
  audioLabel.textContent = muted ? 'Muted' : 'Sound';
});

// Pause / Play toggle
const pauseLabel = document.getElementById('pause-label');
document.getElementById('pause-btn').addEventListener('click', () => {
  isPaused = !isPaused;
  pauseLabel.textContent = isPaused ? 'Play' : 'Pause';
  sharedUniforms.uWindStrength.value = isPaused ? 0.0 : prefersReducedMotion ? 0.2 : 1.0;
});

// Shader note toggle
const codeToggleBtn = document.getElementById('code-toggle-btn');
const codeWhisperEl = document.getElementById('code-whisper');
let showCodeWhisper = false;
function setCodeOpen(open) {
  showCodeWhisper = open;
  codeToggleBtn.setAttribute('aria-pressed', String(showCodeWhisper));
  codeWhisperEl.classList.toggle('is-hidden', !showCodeWhisper);
}
codeToggleBtn.addEventListener('click', () => setCodeOpen(!showCodeWhisper));
document.getElementById('close-code-btn').addEventListener('click', () => setCodeOpen(false));

// Sky Mood buttons
document.querySelectorAll('[data-mood]').forEach((btn) => {
  btn.addEventListener('click', () => {
    moodMode = btn.dataset.mood;
    document.querySelectorAll('[data-mood]').forEach((b) => {
      b.classList.toggle('is-active', b === btn);
    });
  });
});

// Manual One-Shot Re-Bloom button
document.getElementById('bloom-btn').addEventListener('click', () => {
  triggerOneShotBloom();
  spawnSparkleBurst(new THREE.Vector3(0, 1.5, 0), `#${sharedUniforms.uThemeSecondary.value.getHexString()}`, 26);
});

// Mobile bottom-dock swipe cue (hides gently once the user scrolls to reveal more options)
const dockScrollEl = document.getElementById('dock-scroll');
const dockSwipeHint = document.getElementById('dock-swipe-hint');
if (dockScrollEl && dockSwipeHint) {
  const updateDockSwipeState = () => {
    const canScroll = dockScrollEl.scrollWidth - dockScrollEl.clientWidth > 12;
    const atEnd = dockScrollEl.scrollLeft + dockScrollEl.clientWidth >= dockScrollEl.scrollWidth - 10;
    const hasSwiped = dockScrollEl.scrollLeft > 14;
    dockScrollEl.classList.toggle('has-more-right', canScroll && !atEnd);
    dockSwipeHint.classList.toggle('is-hidden', !canScroll || hasSwiped || atEnd);
  };
  dockScrollEl.addEventListener('scroll', updateDockSwipeState, { passive: true });
  window.addEventListener('resize', updateDockSwipeState, { passive: true });
  window.setTimeout(updateDockSwipeState, 300);
}

// Replay Cinematic Flight + Opening Bloom
document.getElementById('replay-btn').addEventListener('click', () => {
  storyTime = 0.0;
  userTookCameraControl = false;
  controls.enabled = false;
  moodMode = 'auto';
  isPaused = false;
  pauseLabel.textContent = 'Pause';
  sharedUniforms.uWindStrength.value = prefersReducedMotion ? 0.2 : 1.0;
  sharedUniforms.uBloom.value = 0.05;
  bloomTriggered = false;
  bloomComplete = false;
  bloomElapsed = 0;
  document.querySelectorAll('[data-mood]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.mood === 'auto');
  });
  flashVrindaMessage(5500);
});

// Gift Link Personalizer Dialog
const personalizeDialog = document.getElementById('personalize-dialog');
const inputTo = document.getElementById('input-to');
const copyFeedback = document.getElementById('copy-feedback');
inputTo.value = recipientName;

personalizeBtn.addEventListener('click', () => {
  copyFeedback.textContent = '';
  personalizeDialog.showModal();
});
document.getElementById('close-personalize-btn').addEventListener('click', () => {
  personalizeDialog.close();
});
personalizeDialog.addEventListener('click', (e) => {
  if (e.target === personalizeDialog) personalizeDialog.close();
});

document.getElementById('copy-link-btn').addEventListener('click', async () => {
  const url = new URL(window.location.origin + window.location.pathname);
  if (inputTo.value.trim()) url.searchParams.set('to', inputTo.value.trim());
  url.searchParams.set('gift', '1');

  try {
    await navigator.clipboard.writeText(url.toString());
    copyFeedback.textContent = 'Copied clean gift link — editor hides for your recipient.';
  } catch {
    copyFeedback.textContent = url.toString();
  }
});

// --- Sky Clock & Atmosphere ---
const clockTimeEl = document.getElementById('clock-time');
const clockIconEl = document.getElementById('clock-icon');
const clockPhaseEl = document.getElementById('clock-phase');

const cGoldenSun = new THREE.Color('#ffb978');
const cDuskSun = new THREE.Color('#e87292');
const cMoonLight = new THREE.Color('#7a94d8');
const ambDay = new THREE.Color('#a6878e');
const ambDusk = new THREE.Color('#6a4875');
const ambNight = new THREE.Color('#272e54');
const fogDay = new THREE.Color('#e69874');
const fogDusk = new THREE.Color('#663458');
const fogNight = new THREE.Color('#0f1024');

function updateSkyLighting(nightVal) {
  sharedUniforms.uNight.value = nightVal;

  const sunElev = THREE.MathUtils.lerp(0.16, -0.14, nightVal);
  sharedUniforms.uSunDir.value.set(-0.52, sunElev, -0.84).normalize();

  if (nightVal < 0.5) {
    sharedUniforms.uSunColor.value.copy(cGoldenSun).lerp(cDuskSun, nightVal * 2.0);
    sharedUniforms.uSkyAmbient.value.copy(ambDay).lerp(ambDusk, nightVal * 2.0);
    sharedUniforms.uFogColor.value.copy(fogDay).lerp(fogDusk, nightVal * 2.0);
  } else {
    const k = (nightVal - 0.5) * 2.0;
    sharedUniforms.uSunColor.value.copy(cDuskSun).lerp(cMoonLight, k);
    sharedUniforms.uSkyAmbient.value.copy(ambDusk).lerp(ambNight, k);
    sharedUniforms.uFogColor.value.copy(fogDusk).lerp(fogNight, k);
  }

  keyLight.color.copy(sharedUniforms.uSunColor.value);
  keyLight.intensity = THREE.MathUtils.lerp(2.05, 0.9, nightVal);
  keyLight.position.set(
    THREE.MathUtils.lerp(-9.0, 4.8, nightVal),
    THREE.MathUtils.lerp(8.5, 11.5, nightVal),
    -15.0
  );

  hemiLight.intensity = THREE.MathUtils.lerp(1.05, 0.48, nightVal);
  bouquetLanternLight.color.copy(sharedUniforms.uThemePrimary.value);
  bouquetLanternLight.intensity = THREE.MathUtils.lerp(0.25, 2.35, nightVal);
  heroSanctuary.gypsoMat.emissiveIntensity = THREE.MathUtils.lerp(0.16, 0.85, nightVal);

  bloomPass.strength = THREE.MathUtils.lerp(0.14, 0.28, nightVal);
  bloomPass.threshold = THREE.MathUtils.lerp(0.96, 0.84, nightVal);

  const totalMinutes = Math.round(18 * 60 + 50 + nightVal * 85);
  const hh = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
  const mm = String(totalMinutes % 60).padStart(2, '0');
  clockTimeEl.textContent = `${hh}:${mm}`;
  clockIconEl.textContent = nightVal > 0.4 ? '☾' : '☀';
  clockPhaseEl.textContent =
    nightVal < 0.25 ? 'Golden Hour' : nightVal < 0.68 ? 'Rosé Moonrise' : 'Heavenly Moon';
}

// --- Responsive Cinematic Camera ---
function easeInOutCubic(x) {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function smootherstep(low, high, x) {
  const t = Math.max(0, Math.min(1, (x - low) / (high - low)));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

const camPos = new THREE.Vector3();
const camLook = new THREE.Vector3();

function evaluateCinematicCamera(t) {
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  const portraitT = Math.max(0, Math.min(1, (1.05 - aspect) / 0.6));

  if (!hasEntered) {
    // Cover-art composition framing the twin waterfalls, glowing hearts, storybook tower castle & all 3 cats!
    const sway = Math.sin(t * 0.2) * (0.95 - portraitT * 0.4);
    const zDist = THREE.MathUtils.lerp(8.95, 9.35, portraitT);
    const camY = THREE.MathUtils.lerp(1.92, 2.28, portraitT) + Math.sin(t * 0.3) * 0.06;
    camPos.set(sway + THREE.MathUtils.lerp(0.85, 0.2, portraitT), camY, zDist);
    camLook.set(THREE.MathUtils.lerp(-1.15, -0.35, portraitT), THREE.MathUtils.lerp(1.62, 1.05, portraitT), -1.8);
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    return;
  }

  if (t < 6.0) {
    // Aerial descent showing the entire heart valley & twin waterfall fountains
    const u = easeInOutCubic(t / 6.0);
    const k = 1.0 - u;
    const spiralAngle = 1.2 * k * k;
    const startZ = 19.5;
    const pathX = pathCenterX(startZ);
    const pathY = terrainHeight(pathX, startZ) + 1.5;

    const skyX = Math.sin(spiralAngle) * 11.2 * k;
    const skyY = pathY + 18.0 * Math.pow(k, 1.35);
    const skyZ = THREE.MathUtils.lerp(startZ, 15.6, Math.pow(k, 1.1));

    camPos.set(THREE.MathUtils.lerp(pathX, skyX, k), skyY, skyZ);
    camLook.set(
      THREE.MathUtils.lerp(pathCenterX(9.5), 0.0, k * 0.8),
      THREE.MathUtils.lerp(1.48, 0.55, k),
      THREE.MathUtils.lerp(6.8, 0.2, k)
    );
  } else if (t < 11.8) {
    // Glide straight toward the twin cascading waterfall fountains & blooming flowers!
    const u = smootherstep(6.0, 11.8, t);
    const z = THREE.MathUtils.lerp(19.5, THREE.MathUtils.lerp(5.85, 7.15, portraitT), u);
    const px = pathCenterX(z);
    const groundH = Math.max(0.0, terrainHeight(px, z));
    const py = groundH + THREE.MathUtils.lerp(1.48, THREE.MathUtils.lerp(1.78, 2.04, portraitT), u);

    camPos.set(px + Math.sin(u * Math.PI) * 0.2, py, z);
    camLook.set(
      pathCenterX(Math.max(5.5, z - 6.0)) * (1.0 - u),
      THREE.MathUtils.lerp(1.45, 1.38, u),
      THREE.MathUtils.lerp(5.0, -0.6, easeInOutCubic(u))
    );
  } else {
    // Arrive gracefully facing the twin waterfall fountains & unlock full free drag immediately!
    const orbitElapsed = t - 11.8;
    const settle = smootherstep(0.0, 3.8, orbitElapsed);
    const orbitAngle = Math.sin(orbitElapsed * 0.14) * (0.48 - portraitT * 0.16);
    const radius = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(5.85, 7.15, portraitT),
      THREE.MathUtils.lerp(5.35, 6.75, portraitT),
      settle
    );
    const height =
      THREE.MathUtils.lerp(1.78, 2.04, portraitT) + Math.sin(orbitElapsed * 0.38) * 0.06;

    camPos.set(Math.sin(orbitAngle) * radius, height, Math.cos(orbitAngle) * radius);
    camLook.set(0, THREE.MathUtils.lerp(1.36, 1.48, portraitT), -0.65);

    if (!controls.enabled) {
      controls.target.copy(camLook);
      controls.enabled = true;
    }
  }

  camera.position.copy(camPos);
  camera.lookAt(camLook);
  controls.target.copy(camLook);
}

// --- Main Render Loop ---
const timer = new THREE.Timer();
let ambientClock = 0;

function animate(timestamp) {
  requestAnimationFrame(animate);
  timer.update(timestamp);
  const dt = Math.min(timer.getDelta(), 0.05);

  if (!isPaused) {
    ambientClock += dt;
    sharedUniforms.uTime.value = ambientClock;
    atmosphere.updateDrifters(ambientClock);
    updateBursts(dt);
    for (const c of allCats) c.update(dt, ambientClock);
    fountainWaterfall.updateHearts(ambientClock);
    storybookLanterns.update(ambientClock);
    storybookCastle.update(ambientClock);

    if (hasEntered) {
      storyTime += dt;

      // Trigger one-shot flower-opening unfurl as camera glides toward the waterfall fountain!
      if (!bloomTriggered && storyTime >= 5.2) {
        triggerOneShotBloom();
      }
      if (bloomTriggered && !bloomComplete) {
        bloomElapsed += dt;
        const p = Math.min(1.0, bloomElapsed / BLOOM_DURATION);
        sharedUniforms.uBloom.value = p;
        if (p >= 1.0) bloomComplete = true;
      }
    }
  }

  const colorLerp = Math.min(1.0, dt * 3.2);
  sharedUniforms.uThemePrimary.value.lerp(targetThemePrimary, colorLerp);
  sharedUniforms.uThemeSecondary.value.lerp(targetThemeSecondary, colorLerp);
  sharedUniforms.uThemeAccent.value.lerp(targetThemeAccent, colorLerp);

  if (!hasEntered) {
    targetNight = 0.66;
  } else if (moodMode === 'golden') {
    targetNight = 0.0;
  } else if (moodMode === 'dusk') {
    targetNight = 0.52;
  } else if (moodMode === 'night') {
    targetNight = 1.0;
  } else {
    targetNight = smootherstep(9.0, 19.5, storyTime);
  }

  currentNight += (targetNight - currentNight) * Math.min(1.0, dt * 2.2);
  updateSkyLighting(currentNight);

  if (userTookCameraControl) {
    controls.update();
  } else {
    evaluateCinematicCamera(hasEntered ? storyTime : ambientClock);
  }
  camera.updateMatrixWorld();
  asciiSpiritFlowers.update(ambientClock, camera);

  reflectionPool.updateReflection(
    scene,
    camera,
    ambientClock,
    sharedUniforms.uThemePrimary.value,
    fountainWaterfall.reflectConsumers
  );

  composer.render();
  asciiIntro.updateAndDraw(dt, ambientClock);
}

animate();

// --- Responsive Resize Handler ---
window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  camera.aspect = w / Math.max(1, h);
  camera.fov = computeCameraFov(w, h);
  camera.updateProjectionMatrix();

  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloomPass.resolution.set(Math.floor(w * 0.72), Math.floor(h * 0.72));
  atmosphere.fireflyMat.uniforms.uPixelRatio.value = dpr;
  fountainWaterfall.mistMat.uniforms.uPixelRatio.value = dpr;
  for (const c of allCats) c.splashMat.uniforms.uPixelRatio.value = dpr;
  burstMat.uniforms.uPixelRatio.value = dpr;
});
