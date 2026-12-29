import * as THREE from 'three';
import { WATER_LEVEL } from './waterAndHeaven.js';

const TAU = Math.PI * 2;

/**
 * Generates a crisp nearest-neighbor pixel-art face texture (16x16 blocky chibi style)
 * with big glossy dark eyes, white sparkle pixels, rosy blush cheeks, tiny pink nose & cute 'w' mouth.
 */
function createKawaiiCatFaceTexture() {
  const size = 16;
  const data = new Uint8Array(size * size * 4);

  const setPx = (x, y, hex, a = 255) => {
    // Flip Y so row 0 is top of face
    const row = size - 1 - y;
    const idx = (row * size + x) * 4;
    const c = parseInt(hex.slice(1), 16);
    data[idx] = (c >> 16) & 255;
    data[idx + 1] = (c >> 8) & 255;
    data[idx + 2] = c & 255;
    data[idx + 3] = a;
  };

  // Base creamy-white pixel fur
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const shade = (x + y) % 5 === 0 ? '#f6eee6' : '#fffaf4';
      setPx(x, y, shade);
    }
  }

  // Cute warm-peach forehead tabby/calico patch
  for (let x = 3; x <= 6; x++) setPx(x, 0, '#e8a888');
  for (let x = 3; x <= 5; x++) setPx(x, 1, '#e8a888');
  setPx(4, 2, '#f0ba9c');
  for (let x = 10; x <= 13; x++) setPx(x, 0, '#c89b84');
  for (let x = 11; x <= 13; x++) setPx(x, 1, '#c89b84');

  // Big glossy kawaii left eye (cols 3..5, rows 6..9)
  for (let y = 6; y <= 9; y++) {
    for (let x = 3; x <= 5; x++) setPx(x, y, '#241822');
  }
  setPx(3, 6, '#ffffff'); // primary sparkle catchlight
  setPx(4, 6, '#fff4fa');
  setPx(5, 9, '#d8f3ff'); // lower soft reflection

  // Big glossy kawaii right eye (cols 10..12, rows 6..9)
  for (let y = 6; y <= 9; y++) {
    for (let x = 10; x <= 12; x++) setPx(x, y, '#241822');
  }
  setPx(10, 6, '#ffffff');
  setPx(11, 6, '#fff4fa');
  setPx(12, 9, '#d8f3ff');

  // Rosy kawaii pixel blush cheeks
  for (const bx of [1, 2, 13, 14]) {
    setPx(bx, 10, '#f8a5bc');
    setPx(bx, 11, '#f8b9cb');
  }

  // Tiny pink heart nose + cute ':3' cat mouth
  setPx(7, 9, '#f2799b');
  setPx(8, 9, '#f2799b');
  setPx(7, 11, '#6b474d');
  setPx(8, 11, '#6b474d');
  setPx(6, 12, '#6b474d');
  setPx(9, 12, '#6b474d');

  // Soft forehead whiskers edge pixels
  setPx(0, 9, '#e6dcd4');
  setPx(15, 9, '#e6dcd4');

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a crisp pixel-art calico fur patch texture for the voxel cat body.
 */
function createPixelFurTexture(baseHex, patchHexA, patchHexB) {
  const size = 8;
  const data = new Uint8Array(size * size * 4);
  const paint = (x, y, hex) => {
    const idx = (y * size + x) * 4;
    const c = parseInt(hex.slice(1), 16);
    data[idx] = (c >> 16) & 255;
    data[idx + 1] = (c >> 8) & 255;
    data[idx + 2] = c & 255;
    data[idx + 3] = 255;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let col = (x * 3 + y * 5) % 7 === 0 ? '#f6eee6' : baseHex;
      if (x < 3 && y > 4) col = patchHexA;
      else if (x > 5 && y < 3) col = patchHexB;
      paint(x, y, col);
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Cute blocky chibi voxel 3D cat walking, hopping & splashing
 * playfully inside the circular crystal fountain pool with REAL expanding ripples & water splashes!
 */
export function createFountainCat(sharedUniforms, onPawSplash, options = {}) {
  const {
    baseColor = '#fffaf4',
    patchColor = '#ecad8c',
    patchColorB = '#caa08a',
    collarColor = '#eb6c94',
    orbitOffset = 0.68,
    orbitDir = 1,
    behavior = 'stroll', // 'stroll' | 'jumpWaterfall' | 'sitFountain'
    targetWaterfallSide = 1,
    seatPos = null,
    seatLookAt = null,
    catScale = 1.0,
  } = options;

  const root = new THREE.Group();
  root.scale.setScalar(catScale);
  const bodyRig = new THREE.Group();
  root.add(bodyRig);

  const faceTex = createKawaiiCatFaceTexture();
  const furTex = createPixelFurTexture(baseColor, patchColor, patchColorB);

  const furMat = new THREE.MeshStandardMaterial({
    map: furTex,
    emissive: new THREE.Color(baseColor),
    emissiveIntensity: 0.15,
    roughness: 0.85,
  });
  const whiteMat = new THREE.MeshStandardMaterial({
    color: baseColor,
    emissive: new THREE.Color(baseColor),
    emissiveIntensity: 0.14,
    roughness: 0.85,
  });
  const patchMat = new THREE.MeshStandardMaterial({
    color: patchColor,
    emissive: new THREE.Color(patchColor),
    emissiveIntensity: 0.1,
    roughness: 0.85,
  });
  const pinkMat = new THREE.MeshStandardMaterial({
    color: '#f8a5bc',
    emissive: new THREE.Color('#f48ca8'),
    emissiveIntensity: 0.18,
    roughness: 0.65,
  });
  const collarMat = new THREE.MeshStandardMaterial({
    color: collarColor,
    emissive: new THREE.Color(collarColor),
    emissiveIntensity: 0.24,
    roughness: 0.5,
  });
  const bellMat = new THREE.MeshStandardMaterial({
    color: '#ffe082',
    emissive: new THREE.Color('#ffca4a'),
    emissiveIntensity: 0.35,
    roughness: 0.25,
    metalness: 0.6,
  });
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    emissive: new THREE.Color('#ffe6dc'),
    emissiveIntensity: 0.18,
    roughness: 0.8,
  });

  // ---- Chunky Adorable Chibi Body ----
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.42), furMat);
  body.position.set(0, 0.25, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  bodyRig.add(body);

  // Cute chunky pixel collar + tiny golden bell cube
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.295, 0.045, 0.07), collarMat);
  collar.position.set(0, 0.27, 0.195);
  bodyRig.add(collar);

  const bell = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 0.048), bellMat);
  bell.position.set(0, 0.225, 0.235);
  bodyRig.add(bell);

  // ---- Oversized Chibi Square Head with Pixel Face ----
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.38, 0.24);
  bodyRig.add(headGroup);

  const headMaterials = [
    whiteMat, // +X
    whiteMat, // -X
    whiteMat, // +Y
    whiteMat, // -Y
    faceMat,  // +Z (front kawaii face!)
    patchMat, // -Z (back of head)
  ];
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.26), headMaterials);
  head.position.set(0, 0.04, 0.04);
  head.castShadow = true;
  headGroup.add(head);

  // Cute blocky ears with blush pink inner pixels!
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(
      new THREE.BoxGeometry(0.085, 0.095, 0.06),
      side > 0 ? patchMat : whiteMat
    );
    ear.position.set(side * 0.105, 0.205, 0.02);
    ear.castShadow = true;
    headGroup.add(ear);

    const inner = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.055, 0.014), pinkMat);
    inner.position.set(side * 0.105, 0.198, 0.049);
    headGroup.add(inner);
  }

  // ---- Stubby Bouncy Voxel Legs with Pink Toe Beans ----
  const legs = [];
  const legSpecs = [
    { x: 0.09, z: 0.14, phase: 0.0 },
    { x: -0.09, z: 0.14, phase: Math.PI },
    { x: 0.09, z: -0.14, phase: Math.PI },
    { x: -0.09, z: -0.14, phase: 0.0 },
  ];

  legSpecs.forEach((spec) => {
    const pivot = new THREE.Group();
    pivot.position.set(spec.x, 0.17, spec.z);
    bodyRig.add(pivot);

    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.17, 0.082), whiteMat);
    leg.position.set(0, -0.085, 0);
    leg.castShadow = true;
    pivot.add(leg);

    const sock = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.045, 0.086), patchMat);
    sock.position.set(0, -0.148, 0);
    pivot.add(sock);

    legs.push({ pivot, phase: spec.phase, wasDown: true });
  });

  // ---- Adorable Blocky Wagging 3-Segment Tail ----
  const tailSegments = [];
  let tailParent = bodyRig;
  for (let i = 0; i < 3; i++) {
    const tg = new THREE.Group();
    if (i === 0) {
      tg.position.set(0, 0.28, -0.21);
      tg.rotation.x = -0.68;
    } else {
      tg.position.set(0, 0.11, 0);
    }
    const seg = new THREE.Mesh(
      new THREE.BoxGeometry(0.068, 0.125, 0.068),
      i === 2 ? patchMat : whiteMat
    );
    seg.position.set(0, 0.055, 0);
    seg.castShadow = true;
    tg.add(seg);
    tailParent.add(tg);
    tailSegments.push(tg);
    tailParent = tg;
  }

  // ---- Realistic Water-Splash Droplet Burst System (world space) ----
  const splashMax = 140;
  const sPos = new Float32Array(splashMax * 3);
  const sVel = new Float32Array(splashMax * 3);
  const sLife = new Float32Array(splashMax);
  let splashCursor = 0;
  for (let i = 0; i < splashMax; i++) {
    sPos[i * 3 + 1] = -999;
    sLife[i] = 0;
  }

  const splashGeo = new THREE.BufferGeometry();
  splashGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  splashGeo.setAttribute('aLife', new THREE.BufferAttribute(sLife, 1));

  const splashMat = new THREE.ShaderMaterial({
    uniforms: {
      ...sharedUniforms,
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      attribute float aLife;
      uniform float uPixelRatio;
      varying float vLife;
      void main() {
        vLife = aLife;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp((13.0 * aLife) * uPixelRatio / max(1.2, -mv.z), 1.5, 13.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uThemeSecondary;
      varying float vLife;
      void main() {
        if (vLife <= 0.02) discard;
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c);
        if (d > 0.5) discard;
        float drop = exp(-d * d * 16.0);
        vec3 col = mix(vec3(0.92, 0.97, 1.0), uThemeSecondary, 0.22);
        gl_FragColor = vec4(col, drop * vLife * 0.85);
      }
    `,
  });

  const splashPoints = new THREE.Points(splashGeo, splashMat);
  splashPoints.frustumCulled = false;

  const tmpPawWorld = new THREE.Vector3();
  function emitSplashAt(worldPt, intensity = 1.0) {
    const count = Math.round(11 * intensity);
    for (let i = 0; i < count; i++) {
      const k = splashCursor;
      splashCursor = (splashCursor + 1) % splashMax;
      sPos[k * 3] = worldPt.x + (Math.random() - 0.5) * 0.08;
      sPos[k * 3 + 1] = WATER_LEVEL + 0.025;
      sPos[k * 3 + 2] = worldPt.z + (Math.random() - 0.5) * 0.08;

      const ang = Math.random() * TAU;
      const spd = (0.35 + Math.random() * 0.65) * intensity;
      sVel[k * 3] = Math.cos(ang) * spd;
      sVel[k * 3 + 1] = (0.95 + Math.random() * 1.15) * intensity;
      sVel[k * 3 + 2] = Math.sin(ang) * spd;
      sLife[k] = 0.65 + Math.random() * 0.35;
    }
  }

  // ---- Calm Stroll OR Playful Jump-Toward-Waterfall Choreography ----
  let orbitAngle = orbitOffset;
  let catTime = 0;
  let lastWakeTime = 0;
  let wasAirborne = false;

  function update(dt, elapsed) {
    catTime += dt;

    if (behavior === 'sitFountain' && seatPos) {
      // Cozy seated posture perched right on the alabaster fountain bowl rim!
      const breath = Math.sin(catTime * 1.9 + orbitOffset) * 0.008;
      root.position.set(seatPos.x, seatPos.y, seatPos.z);
      if (seatLookAt) {
        root.lookAt(seatLookAt.x, seatPos.y, seatLookAt.z);
      }

      bodyRig.position.y = -0.045 + breath;
      bodyRig.rotation.x = -0.34;
      bodyRig.rotation.z = Math.sin(catTime * 0.7 + orbitOffset) * 0.015;

      headGroup.rotation.x = 0.31;
      headGroup.rotation.y = Math.sin(catTime * 0.85 + orbitOffset * 1.7) * 0.28;
      headGroup.rotation.z = Math.sin(catTime * 0.6 + orbitOffset) * 0.06;

      // Front legs planted straight down on the rim; hind legs tucked warmly forward!
      legs.forEach((leg, idx) => {
        if (idx < 2) {
          leg.pivot.position.y = 0.17;
          leg.pivot.rotation.x = 0.34;
        } else {
          leg.pivot.position.y = 0.125;
          leg.pivot.rotation.x = -1.28;
        }
      });

      for (let s = 0; s < tailSegments.length; s++) {
        tailSegments[s].rotation.x = s === 0 ? -1.05 : 0.16;
        tailSegments[s].rotation.z = Math.sin(catTime * 1.9 - s * 0.55 + orbitOffset) * (0.14 + s * 0.05);
      }
    } else if (behavior === 'jumpWaterfall') {
      // Adorable repeating playful loop: crouch & aim -> leap gracefully toward the waterfall splash zone -> splash landing!
      const cycle = (catTime * 0.34 + orbitOffset * 0.25) % 1.0;
      const startX = targetWaterfallSide * 2.55;
      const startZ = 2.45;
      const endX = targetWaterfallSide * 2.85;
      const endZ = -0.35;

      let px = startX;
      let pz = startZ;
      let py = WATER_LEVEL - 0.015;
      let lookX = endX;
      let lookZ = endZ;
      let pitch = 0;
      let airborne = false;

      if (cycle < 0.22) {
        // Playful little wiggle crouch before pouncing toward the waterfall!
        const c = cycle / 0.22;
        bodyRig.position.y = -0.04 * Math.sin(c * Math.PI);
        pitch = -0.14 * Math.sin(c * Math.PI);
        px = startX;
        pz = startZ;
      } else if (cycle < 0.56) {
        // Smooth parabolic joyful arc leaping straight toward the waterfall splash!
        airborne = true;
        const t = (cycle - 0.22) / 0.34;
        px = THREE.MathUtils.lerp(startX, endX, t);
        pz = THREE.MathUtils.lerp(startZ, endZ, t);
        py = WATER_LEVEL + Math.sin(t * Math.PI) * 1.12;
        pitch = (0.5 - t) * -0.82;
        bodyRig.position.y = 0;
      } else if (cycle < 0.72) {
        // Soft water landing & happy splash!
        px = endX;
        pz = endZ;
        lookX = startX;
        lookZ = startZ;
        bodyRig.position.y = -0.03 * Math.sin(((cycle - 0.56) / 0.16) * Math.PI);
      } else {
        // Calm walk back around to launch spot
        const t = (cycle - 0.72) / 0.28;
        px = THREE.MathUtils.lerp(endX, startX, t);
        pz = THREE.MathUtils.lerp(endZ, startZ, t);
        lookX = startX;
        lookZ = startZ;
        bodyRig.position.y = Math.abs(Math.sin(catTime * 5.2)) * 0.01;
      }

      if (wasAirborne && !airborne) {
        const hitPt = new THREE.Vector3(px, WATER_LEVEL, pz);
        emitSplashAt(hitPt, 1.55);
        if (onPawSplash) onPawSplash(px, pz, elapsed);
      }
      wasAirborne = airborne;

      root.position.set(px, py, pz);
      root.lookAt(lookX, py, lookZ);
      bodyRig.rotation.x = pitch;

      for (const leg of legs) {
        if (airborne) {
          leg.pivot.rotation.x = leg.phase === 0 ? -0.65 : 0.65;
        } else if (cycle >= 0.72) {
          leg.pivot.rotation.x = Math.sin(catTime * 5.2 + leg.phase) * 0.26;
        } else {
          leg.pivot.rotation.x = 0.0;
        }
      }
      headGroup.rotation.y = Math.sin(catTime * 1.1) * 0.16;
      for (let s = 0; s < tailSegments.length; s++) {
        tailSegments[s].rotation.z = Math.sin(catTime * 4.5 - s * 0.5) * (0.14 + s * 0.04);
      }
    } else {
      // Gentle natural rhythm: calm steady stroll across shallow water -> brief curious pause
      const speedCycle = Math.sin(catTime * 0.28);
      const isPausing = speedCycle < -0.68;
      const angularSpeed = isPausing ? 0.0 : 0.115 * orbitDir;

      orbitAngle += angularSpeed * dt;

      const radius = 3.24 + Math.sin(orbitAngle * 2.0) * 0.34;
      const x = Math.cos(orbitAngle) * radius;
      const z = Math.sin(orbitAngle) * radius;

      const nextA = orbitAngle + 0.05 * orbitDir;
      const nextR = 3.24 + Math.sin(nextA * 2.0) * 0.34;
      const nx = Math.cos(nextA) * nextR;
      const nz = Math.sin(nextA) * nextR;

      root.position.set(x, WATER_LEVEL - 0.015, z);
      root.lookAt(nx, WATER_LEVEL - 0.015, nz);
      bodyRig.rotation.x = 0;

      const gaitFreq = 4.6;
      const swingAmp = isPausing ? 0.0 : 0.26;

      bodyRig.position.y = isPausing
        ? Math.sin(catTime * 1.9) * 0.004
        : Math.abs(Math.sin(catTime * gaitFreq)) * 0.009;
      bodyRig.rotation.z = isPausing ? 0.0 : Math.sin(catTime * gaitFreq) * 0.018;

      headGroup.rotation.y = isPausing
        ? Math.sin(catTime * 1.15) * 0.36
        : Math.sin(catTime * 0.65) * 0.1;
      headGroup.rotation.z = isPausing ? Math.sin(catTime * 0.9) * 0.06 : 0.0;

      for (const leg of legs) {
        const wave = Math.sin(catTime * gaitFreq + leg.phase);
        leg.pivot.rotation.x = wave * swingAmp;

        const isDown = wave < -0.22;
        if (isDown && !leg.wasDown && !isPausing) {
          leg.pivot.getWorldPosition(tmpPawWorld);
          emitSplashAt(tmpPawWorld, 0.72);
          if (onPawSplash) onPawSplash(tmpPawWorld.x, tmpPawWorld.z, elapsed);
        }
        leg.wasDown = isDown;
      }

      if (!isPausing && elapsed - lastWakeTime > 0.78) {
        lastWakeTime = elapsed;
        if (onPawSplash) onPawSplash(x, z, elapsed);
      }

      for (let s = 0; s < tailSegments.length; s++) {
        const wag = Math.sin(catTime * 2.2 - s * 0.5);
        tailSegments[s].rotation.z = wag * (0.1 + s * 0.03);
        tailSegments[s].rotation.x = s === 0 ? -0.58 : 0.12;
      }
    }

    // Update ballistic water-splash droplets falling cleanly back into the pond!
    for (let i = 0; i < splashMax; i++) {
      if (sLife[i] <= 0) continue;
      sLife[i] = Math.max(0, sLife[i] - dt * 1.18);
      sVel[i * 3 + 1] -= dt * 4.2;
      sPos[i * 3] += sVel[i * 3] * dt;
      sPos[i * 3 + 1] += sVel[i * 3 + 1] * dt;
      sPos[i * 3 + 2] += sVel[i * 3 + 2] * dt;
      if (sPos[i * 3 + 1] < WATER_LEVEL) {
        sPos[i * 3 + 1] = WATER_LEVEL;
        sLife[i] = 0;
      }
    }
    splashGeo.attributes.position.needsUpdate = true;
    splashGeo.attributes.aLife.needsUpdate = true;
  }

  return { group: root, splashPoints, splashMat, update, emitSplashAt };
}
