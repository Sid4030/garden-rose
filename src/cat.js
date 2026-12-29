import * as THREE from 'three';
import { WATER_LEVEL } from './waterAndHeaven.js';

const TAU = Math.PI * 2;

/**
 * Articulated, lifelike 3D Ragdoll / Cream-Pearl Cat that strolls, trots playfully,
 * pauses to gaze at glowing butterflies, and walks right inside the circular crystal fountain pool
 * — triggering REAL expanding water ripples AND upward crystal water splashes on EVERY paw step!
 */
export function createFountainCat(sharedUniforms, onPawSplash) {
  const root = new THREE.Group();

  // Soft snowy-cream Ragdoll fur + warm peach-caramel points (ears, muzzle tips, socks, tail tip)
  const creamFurMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#fff9f1'),
    emissive: new THREE.Color('#ffdccb'),
    emissiveIntensity: 0.14,
    roughness: 0.78,
    metalness: 0.02,
  });

  const caramelPointMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#d4a787'),
    emissive: new THREE.Color('#6b4d3b'),
    emissiveIntensity: 0.08,
    roughness: 0.82,
    metalness: 0.02,
  });

  const innerEarMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ebb1b8'),
    roughness: 0.65,
  });

  const noseMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#e48b99'),
    roughness: 0.38,
  });

  const eyeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#74b9d6'),
    emissive: new THREE.Color('#4ca8cc'),
    emissiveIntensity: 0.45,
    roughness: 0.12,
    metalness: 0.15,
  });

  const pupilMat = new THREE.MeshBasicMaterial({ color: '#0c0d12' });
  const catchlightMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });

  const collarMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#d97896'),
    roughness: 0.45,
    metalness: 0.18,
  });
  const bellMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f4cf8e'),
    emissive: new THREE.Color('#ffbe64'),
    emissiveIntensity: 0.2,
    roughness: 0.22,
    metalness: 0.85,
  });

  // ---- BodyRig (centered around shoulder/hip height ~0.27m above water surface) ----
  const bodyRig = new THREE.Group();
  root.add(bodyRig);

  // Sculpted supple torso (chest + tapered waist + rounded haunches)
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.28, 10, 16), creamFurMat);
  torso.rotation.x = Math.PI * 0.5;
  torso.position.set(0, 0.27, 0);
  torso.scale.set(0.92, 1.0, 0.86);
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyRig.add(torso);

  const chestRuff = new THREE.Mesh(new THREE.SphereGeometry(0.112, 14, 12), creamFurMat);
  chestRuff.position.set(0, 0.275, 0.145);
  chestRuff.scale.set(0.95, 1.02, 0.92);
  chestRuff.castShadow = true;
  bodyRig.add(chestRuff);

  const haunch = new THREE.Mesh(new THREE.SphereGeometry(0.118, 14, 12), creamFurMat);
  haunch.position.set(0, 0.265, -0.14);
  haunch.scale.set(0.96, 0.96, 1.05);
  haunch.castShadow = true;
  bodyRig.add(haunch);

  // Neck + dainty rose-gold bell collar
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.088, 0.13, 12), creamFurMat);
  neck.position.set(0, 0.365, 0.19);
  neck.rotation.x = 0.28;
  neck.castShadow = true;
  bodyRig.add(neck);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.012, 8, 20), collarMat);
  collar.position.set(0, 0.34, 0.19);
  collar.rotation.x = Math.PI * 0.5 + 0.32;
  bodyRig.add(collar);

  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), bellMat);
  bell.position.set(0, 0.302, 0.265);
  bodyRig.add(bell);

  // ---- Sculpted Head Group (rotates to look curiously at Vrinda / butterflies!) ----
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.435, 0.235);
  bodyRig.add(headGroup);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.102, 16, 14), creamFurMat);
  skull.scale.set(1.06, 0.92, 1.02);
  skull.castShadow = true;
  headGroup.add(skull);

  // Fluffy cheek ruffs
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), creamFurMat);
    cheek.position.set(side * 0.072, -0.018, 0.028);
    cheek.scale.set(1.1, 0.85, 0.85);
    headGroup.add(cheek);
  }

  // Soft Ragdoll muzzle mask + pink nose
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), caramelPointMat);
  muzzle.position.set(0, -0.024, 0.088);
  muzzle.scale.set(1.12, 0.78, 0.78);
  headGroup.add(muzzle);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), noseMat);
  nose.position.set(0, -0.008, 0.123);
  nose.scale.set(1.2, 0.85, 0.75);
  headGroup.add(nose);

  // Pointed Ragdoll ears (caramel outer + blush pink inner)
  for (const side of [-1, 1]) {
    const earOuter = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.095, 10), caramelPointMat);
    earOuter.position.set(side * 0.068, 0.088, 0.008);
    earOuter.rotation.z = side * -0.28;
    earOuter.rotation.x = 0.12;
    earOuter.castShadow = true;
    headGroup.add(earOuter);

    const earInner = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.062, 8), innerEarMat);
    earInner.position.set(side * 0.066, 0.082, 0.026);
    earInner.rotation.z = side * -0.28;
    earInner.rotation.x = 0.16;
    headGroup.add(earInner);
  }

  // Expressive glowing sky-blue Ragdoll eyes + slit pupils + catchlights
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.021, 12, 10), eyeMat);
    eye.position.set(side * 0.042, 0.014, 0.086);
    eye.scale.set(1.0, 0.96, 0.65);
    headGroup.add(eye);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 8), pupilMat);
    pupil.position.set(side * 0.042, 0.014, 0.098);
    pupil.scale.set(0.65, 1.0, 0.35);
    headGroup.add(pupil);

    const spark = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 6, 6), catchlightMat);
    spark.position.set(side * 0.048, 0.021, 0.104);
    headGroup.add(spark);
  }

  // Delicate whiskers
  const whiskerMat = new THREE.MeshBasicMaterial({ color: '#fff8f0', transparent: true, opacity: 0.72 });
  for (const side of [-1, 1]) {
    for (const tilt of [-0.14, 0, 0.14]) {
      const wGeo = new THREE.CylinderGeometry(0.0012, 0.0005, 0.1, 4);
      wGeo.rotateZ(Math.PI * 0.5);
      const w = new THREE.Mesh(wGeo, whiskerMat);
      w.position.set(side * 0.082, -0.022 + tilt * 0.04, 0.092);
      w.rotation.z = side * tilt;
      w.rotation.y = side * -0.18;
      headGroup.add(w);
    }
  }

  // ---- Articulated 4-Leg Quadruped Gait Rig ----
  const legs = [];
  const legSpecs = [
    { name: 'FL', x: 0.068, z: 0.155, phase: 0.0 },
    { name: 'FR', x: -0.068, z: 0.155, phase: Math.PI },
    { name: 'BL', x: 0.072, z: -0.145, phase: Math.PI + 0.35 },
    { name: 'BR', x: -0.072, z: -0.145, phase: 0.35 },
  ];

  legSpecs.forEach((spec) => {
    const hip = new THREE.Group();
    hip.position.set(spec.x, 0.24, spec.z);
    bodyRig.add(hip);

    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.095, 6, 10), creamFurMat);
    upper.position.y = -0.055;
    upper.castShadow = true;
    hip.add(upper);

    const knee = new THREE.Group();
    knee.position.set(0, -0.115, 0);
    hip.add(knee);

    const lower = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.09, 6, 10), caramelPointMat);
    lower.position.y = -0.052;
    lower.castShadow = true;
    knee.add(lower);

    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.031, 10, 8), creamFurMat);
    paw.scale.set(0.95, 0.58, 1.25);
    paw.position.set(0, -0.105, 0.015);
    knee.add(paw);

    legs.push({ hip, knee, paw, phase: spec.phase, wasDown: true });
  });

  // ---- Graceful 5-Segment Swishing Fluffy Tail ----
  const tailSegments = [];
  let parentTail = bodyRig;
  for (let s = 0; s < 5; s++) {
    const segGroup = new THREE.Group();
    if (s === 0) {
      segGroup.position.set(0, 0.31, -0.235);
      segGroup.rotation.x = -0.58;
    } else {
      segGroup.position.set(0, 0.092, 0);
    }
    const r0 = 0.036 - s * 0.004;
    const mat = s >= 3 ? caramelPointMat : creamFurMat;
    const segMesh = new THREE.Mesh(new THREE.CapsuleGeometry(r0, 0.072, 6, 10), mat);
    segMesh.position.y = 0.044;
    segMesh.castShadow = true;
    segGroup.add(segMesh);
    parentTail.add(segGroup);
    tailSegments.push(segGroup);
    parentTail = segGroup;
  }

  // ---- Realistic Water-Splash Droplet Burst System (attached in world space!) ----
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
        gl_PointSize = clamp((14.0 * aLife) * uPixelRatio / max(1.0, -mv.z), 1.5, 14.0);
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
        vec3 col = mix(vec3(0.92, 0.97, 1.0), uThemeSecondary, 0.25);
        gl_FragColor = vec4(col, drop * vLife * 0.85);
      }
    `,
  });

  const splashPoints = new THREE.Points(splashGeo, splashMat);
  splashPoints.frustumCulled = false;

  const tmpPawWorld = new THREE.Vector3();
  function emitSplashAt(worldPt, intensity = 1.0) {
    const count = Math.round(10 * intensity);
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

  // ---- Cat Circular Fountain Walk & Playful Trot Choreography ----
  let orbitAngle = 0.62; // Start prominently on front-right inside the fountain pool!
  let catTime = 0;
  let lastWakeTime = 0;

  function update(dt, elapsed) {
    catTime += dt;

    // Gentle speed rhythm: playful trot across shallow water -> slow stroll -> brief curious pause
    const speedCycle = Math.sin(catTime * 0.34);
    const isPausing = speedCycle < -0.68;
    const isTrotting = speedCycle > 0.38;
    const angularSpeed = isPausing ? 0.0 : isTrotting ? 0.25 : 0.145;

    orbitAngle += angularSpeed * dt;

    // Smooth figure-curve strictly INSIDE the crystal pool ring (r between 2.85 and 4.05m),
    // curving gracefully in front of the sanctuary island & around the stepping stones!
    const radius = 3.22 + Math.sin(orbitAngle * 2.0) * 0.42;
    const x = Math.cos(orbitAngle) * radius;
    const z = Math.sin(orbitAngle) * radius;

    const nextA = orbitAngle + 0.05;
    const nextR = 3.22 + Math.sin(nextA * 2.0) * 0.42;
    const nx = Math.cos(nextA) * nextR;
    const nz = Math.sin(nextA) * nextR;

    root.position.set(x, WATER_LEVEL + 0.015, z);
    root.lookAt(nx, WATER_LEVEL + 0.015, nz);

    // Subtle body bob & supple head gaze toward butterflies/sky during pauses
    const gaitFreq = isTrotting ? 9.5 : 5.8;
    const gaitAmp = isPausing ? 0.08 : isTrotting ? 0.56 : 0.36;

    bodyRig.position.y = isPausing
      ? -0.02 + Math.sin(catTime * 2.2) * 0.008
      : Math.abs(Math.sin(catTime * gaitFreq)) * 0.022;

    headGroup.rotation.y = isPausing
      ? Math.sin(catTime * 1.4) * 0.48
      : Math.sin(catTime * 0.9) * 0.16;
    headGroup.rotation.x = isPausing ? -0.18 + Math.sin(catTime * 2.1) * 0.06 : 0.06;

    // Update 4 articulated legs & trigger REAL water splashes on paw touchdown!
    for (const leg of legs) {
      const wave = Math.sin(catTime * gaitFreq + leg.phase);
      const lift = Math.max(0, wave);

      leg.hip.rotation.x = wave * gaitAmp * 0.95;
      leg.knee.rotation.x = isPausing ? 0.08 : -lift * gaitAmp * 0.72;

      const isDown = wave < -0.2;
      if (isDown && !leg.wasDown && !isPausing) {
        leg.paw.getWorldPosition(tmpPawWorld);
        emitSplashAt(tmpPawWorld, isTrotting ? 1.15 : 0.85);
        if (onPawSplash) {
          onPawSplash(tmpPawWorld.x, tmpPawWorld.z, elapsed);
        }
      }
      leg.wasDown = isDown;
    }

    // Subtle continuous wake ripple behind the cat as she trots through shallow water
    if (!isPausing && elapsed - lastWakeTime > (isTrotting ? 0.42 : 0.72)) {
      lastWakeTime = elapsed;
      if (onPawSplash) onPawSplash(x, z, elapsed);
    }

    // Graceful S-wave tail swish
    for (let s = 0; s < tailSegments.length; s++) {
      const swish = Math.sin(catTime * (isTrotting ? 4.4 : 2.6) - s * 0.55);
      tailSegments[s].rotation.z = swish * (0.14 + s * 0.04);
      tailSegments[s].rotation.x = s === 0 ? -0.58 + (isTrotting ? 0.16 : 0.0) : 0.12 + swish * 0.05;
    }

    // Update ballistic water-splash droplets (gravity arc back into the pond!)
    for (let i = 0; i < splashMax; i++) {
      if (sLife[i] <= 0) continue;
      sLife[i] = Math.max(0, sLife[i] - dt * 1.15);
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
