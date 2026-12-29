import * as THREE from 'three';

const TAU = Math.PI * 2;

// Exact spline wing silhouettes ported from butterfly_blossoms.py (FORE_WING & HIND_WING)
const FORE_WING = [
  [0.04, 0.10],
  [0.30, 0.46],
  [0.62, 0.80],
  [0.86, 0.97],
  [0.98, 0.95],
  [1.00, 0.80],
  [0.92, 0.58],
  [0.83, 0.36],
  [0.72, 0.14],
  [0.40, 0.00],
  [0.05, -0.03],
];

const HIND_WING = [
  [0.06, 0.06],
  [0.38, 0.16],
  [0.66, 0.12],
  [0.82, -0.08],
  [0.83, -0.32],
  [0.70, -0.54],
  [0.50, -0.67],
  [0.31, -0.66],
  [0.15, -0.46],
  [0.05, -0.12],
];

function buildButterflyGeometry() {
  const positions = [];
  const uvs = [];
  // x: wing side (-1 left, +1 right), y: radial span r [0..1], z: fore(1) vs hind(0)
  const wingMeta = [];
  const indices = [];

  function addWing(points2D, side, isFore) {
    const curve = new THREE.SplineCurve(points2D.map(([x, y]) => new THREE.Vector2(x, y)));
    const rSteps = 10;
    const tSteps = 22;
    const root = new THREE.Vector2(0.02, 0.02);
    const baseIdx = positions.length / 3;

    for (let ir = 0; ir <= rSteps; ir++) {
      const r = 0.03 + (ir / rSteps) * 0.97;
      for (let it = 0; it <= tSteps; it++) {
        const t = it / tSteps;
        const outline = curve.getPoint(t).sub(root);
        // Delicate scalloped wing margin from butterfly_blossoms.py
        const scallop = 1.0 - 0.032 * Math.abs(Math.sin(Math.PI * 7.0 * t));
        const px = (root.x + r * outline.x * scallop) * side;
        const pz = root.y + r * outline.y * scallop;
        // Slight natural wing camber
        const py = 0.04 * Math.sin(r * Math.PI) + (isFore ? 0.008 : 0.0);

        positions.push(px, py, pz);
        uvs.push(t, r);
        wingMeta.push(side, r, isFore ? 1.0 : 0.0);
      }
    }

    const row = tSteps + 1;
    for (let ir = 0; ir < rSteps; ir++) {
      for (let it = 0; it < tSteps; it++) {
        const a = baseIdx + ir * row + it;
        const b = a + 1;
        const c = a + row;
        const d = c + 1;
        if (side > 0) {
          indices.push(a, b, c, b, d, c);
        } else {
          indices.push(a, c, b, b, c, d);
        }
      }
    }
  }

  addWing(HIND_WING, 1, false);
  addWing(FORE_WING, 1, true);
  addWing(HIND_WING, -1, false);
  addWing(FORE_WING, -1, true);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aWingMeta', new THREE.Float32BufferAttribute(wingMeta, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a flock of glowing translucent veined 3D butterflies that flutter around the
 * hero bouquet, dance down the meadow path, and leave golden fairy-dust trails.
 */
export function createButterflyFlock(sharedUniforms, count = 28) {
  const baseGeo = buildButterflyGeometry();
  const geo = new THREE.InstancedBufferGeometry();
  geo.setIndex(baseGeo.getIndex());
  for (const [name, attr] of Object.entries(baseGeo.attributes)) {
    geo.setAttribute(name, attr);
  }

  const seeds = new Float32Array(count * 4); // x: phase, y: speed, z: tintMix, w: scale
  const orbitParams = new Float32Array(count * 4); // x: radius, y: baseHeight, z: centerZ, w: radiusZ

  for (let i = 0; i < count; i++) {
    const nearBouquet = i < 12;
    seeds[i * 4] = Math.random() * TAU;
    seeds[i * 4 + 1] = 0.45 + Math.random() * 0.45;
    seeds[i * 4 + 2] = Math.random(); // warm peach-gold vs iridescent morpho-blue-lavender
    seeds[i * 4 + 3] = nearBouquet ? 0.22 + Math.random() * 0.14 : 0.28 + Math.random() * 0.18;

    orbitParams[i * 4] = nearBouquet ? 0.9 + Math.random() * 2.2 : 1.6 + Math.random() * 9.5;
    orbitParams[i * 4 + 1] = nearBouquet ? 1.15 + Math.random() * 1.45 : 0.95 + Math.random() * 2.3;
    orbitParams[i * 4 + 2] = nearBouquet ? (Math.random() - 0.5) * 1.2 : 3.0 + Math.random() * 18.0;
    orbitParams[i * 4 + 3] = nearBouquet ? 0.9 + Math.random() * 2.0 : 2.2 + Math.random() * 8.0;
  }

  geo.setAttribute('aSeed4', new THREE.InstancedBufferAttribute(seeds, 4));
  geo.setAttribute('aOrbit', new THREE.InstancedBufferAttribute(orbitParams, 4));
  geo.instanceCount = count;

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      ...sharedUniforms,
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    vertexShader: /* glsl */ `
      attribute vec3 aWingMeta;
      attribute vec4 aSeed4;
      attribute vec4 aOrbit;

      uniform float uTime;

      varying vec2 vUv;
      varying vec3 vWingMeta;
      varying float vTint;
      varying vec3 vWorldPos;
      varying vec3 vWingNormal;

      void main() {
        vUv = uv;
        vWingMeta = aWingMeta;
        vTint = aSeed4.z;

        float phase = aSeed4.x;
        float speed = aSeed4.y;
        float scale = aSeed4.w;

        // Organic wingbeat flutter (fast upstroke, gliding downstroke)
        float flapWave = sin(uTime * (8.5 + speed * 4.0) + phase * 3.0);
        float flapAngle = 0.22 + 0.88 * (flapWave * 0.5 + 0.5);

        vec3 p = position;
        float side = aWingMeta.x;
        float distX = abs(p.x);
        // Fold wing around body axis Z
        p.x = side * distX * sin(flapAngle);
        p.y += distX * cos(flapAngle);
        p *= scale;

        // Flight path trajectory around garden, reflection pond & path
        float t = uTime * speed * 0.55 + phase;
        float nextT = t + 0.05;

        vec3 flightPos = vec3(
          cos(t) * aOrbit.x + sin(t * 2.1) * 0.45,
          aOrbit.y + sin(t * 2.7 + phase) * 0.34 + flapWave * 0.025,
          aOrbit.z + sin(t * 0.85) * aOrbit.w
        );
        vec3 nextPos = vec3(
          cos(nextT) * aOrbit.x + sin(nextT * 2.1) * 0.45,
          aOrbit.y + sin(nextT * 2.7 + phase) * 0.34,
          aOrbit.z + sin(nextT * 0.85) * aOrbit.w
        );

        vec3 fwd = normalize(nextPos - flightPos);
        vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), fwd));
        vec3 up = cross(fwd, right);

        vec3 localWingN = normalize(vec3(-side * cos(flapAngle), sin(flapAngle), 0.1));
        vWingNormal = normalize(right * localWingN.x + up * localWingN.y + fwd * localWingN.z);

        vec3 worldP = flightPos + right * p.x + up * p.y + fwd * p.z;
        vWorldPos = worldP;
        gl_Position = projectionMatrix * viewMatrix * vec4(worldP, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uNight;
      uniform float uTime;
      uniform vec3 uThemePrimary;
      uniform vec3 uThemeSecondary;
      uniform vec3 uThemeAccent;

      varying vec2 vUv;
      varying vec3 vWingMeta;
      varying float vTint;
      varying vec3 vWorldPos;
      varying vec3 vWingNormal;

      void main() {
        float t = vUv.x;
        float r = vUv.y;

        // Translucent wing veins, scalloped rim & marginal starlight spots
        float veinFreq = vWingMeta.z > 0.5 ? 7.0 : 6.0;
        float veinPattern = exp(-pow(sin(t * 3.14159 * veinFreq) * r * 5.2, 2.0)) * smoothstep(0.05, 0.25, r);
        float cellArc = 0.52 + 0.05 * sin(t * 9.42);
        veinPattern = max(veinPattern, 0.78 * exp(-pow((r - cellArc) * 18.0, 2.0)));

        float rim = exp(-pow((1.0 - r) * 14.0, 2.0));
        float darkBand = smoothstep(0.70, 0.84, r) * (1.0 - smoothstep(0.90, 0.96, r));
        float marginalSpots = exp(-pow((r - 0.87) * 16.0, 2.0)) * pow(max(0.0, sin(t * 3.14159 * (veinFreq + 1.0))), 4.0);

        // Fresnel iridescence + reactive Theme / Selected Rose Color shifting!
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 N = normalize(vWingNormal);
        float fresnel = pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 1.8);

        vec3 heartCore = mix(uThemeSecondary, vec3(1.0, 0.94, 0.82), 0.38);
        vec3 outerWing = mix(uThemePrimary, uThemeAccent, clamp(vTint * 0.65 + fresnel * 0.55, 0.0, 1.0));
        vec3 baseCol = mix(heartCore, outerWing, smoothstep(0.06, 0.80, r));
        baseCol += uThemeSecondary * fresnel * 0.42;

        float bright = 0.56 + 0.88 * veinPattern + 0.82 * rim - 0.16 * darkBand + 0.72 * marginalSpots + 0.42 * exp(-pow(r / 0.28, 2.0));
        float nightBoost = 1.05 + uNight * 0.85;

        // Smoothly fade butterflies if they flutter too close to camera lens so they never flash the screen
        float camDist = length(cameraPosition - vWorldPos);
        float nearFade = smoothstep(0.95, 2.35, camDist);

        vec3 col = clamp(baseCol * bright * nightBoost, 0.0, 1.25);
        float alpha = clamp(0.48 + 0.38 * veinPattern + 0.44 * rim + 0.22 * exp(-pow(r / 0.34, 2.0)), 0.0, 0.94) * nearFade;

        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return mesh;
}

/**
 * Drifting loose rose petals & twinkling golden firefly / fairy-dust particles across the garden.
 */
export function createAtmosphereParticles(sharedUniforms) {
  const group = new THREE.Group();

  // 1. Twinkling golden fireflies / starlight dust
  const fireflyCount = 420;
  const fPos = new Float32Array(fireflyCount * 3);
  const fSeed = new Float32Array(fireflyCount * 3);

  for (let i = 0; i < fireflyCount; i++) {
    const nearCenter = i < 140;
    const angle = Math.random() * TAU;
    const rad = nearCenter ? Math.random() * 4.5 : 2.0 + Math.random() * 34.0;
    fPos[i * 3] = Math.cos(angle) * rad;
    fPos[i * 3 + 1] = 0.3 + Math.random() * (nearCenter ? 3.2 : 5.5);
    fPos[i * 3 + 2] = Math.sin(angle) * rad + (nearCenter ? 0 : 4.0);

    fSeed[i * 3] = Math.random() * TAU;
    fSeed[i * 3 + 1] = 0.5 + Math.random() * 1.4;
    fSeed[i * 3 + 2] = Math.random(); // warm gold vs rose-sparkle
  }

  const fireflyGeo = new THREE.BufferGeometry();
  fireflyGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
  fireflyGeo.setAttribute('aSeed3', new THREE.BufferAttribute(fSeed, 3));

  const fireflyMat = new THREE.ShaderMaterial({
    uniforms: {
      ...sharedUniforms,
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec3 aSeed3;
      uniform float uTime;
      uniform float uNight;
      uniform float uPixelRatio;
      varying float vAlpha;
      varying float vHue;

      void main() {
        vHue = aSeed3.z;
        vec3 p = position;
        float t = uTime * 0.45 * aSeed3.y + aSeed3.x;
        p.x += sin(t * 1.3) * 0.55;
        p.y += sin(t * 0.9 + aSeed3.x) * 0.42 + mod(uTime * 0.12 * aSeed3.y, 2.2) * 0.25;
        p.z += cos(t * 1.1) * 0.55;

        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float camDist = max(0.0, -mv.z);
        float nearFade = smoothstep(1.2, 3.2, camDist);
        float twinkle = pow(0.5 + 0.5 * sin(uTime * (1.8 + aSeed3.y * 1.4) + aSeed3.x * 5.0), 2.4);
        vAlpha = twinkle * nearFade * (0.24 + 0.62 * smoothstep(-0.1, 0.75, uNight));

        gl_PointSize = clamp((10.0 + 12.0 * aSeed3.z) * uPixelRatio / max(1.8, camDist), 2.0, 16.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uThemePrimary;
      uniform vec3 uThemeSecondary;
      varying float vAlpha;
      varying float vHue;

      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c);
        if (d > 0.5) discard;

        // Soft 4-point star sparkle + radial halo (from butterfly_blossoms.py SPARKLES!)
        float core = exp(-d * d * 26.0);
        float crossArm = exp(-abs(c.x) * 20.0) * exp(-abs(c.y) * 5.5) + exp(-abs(c.y) * 20.0) * exp(-abs(c.x) * 5.5);
        float glow = clamp(core + crossArm * 0.45, 0.0, 1.0);

        vec3 col = clamp(mix(uThemeSecondary, uThemePrimary, vHue * 0.72) * 1.22, 0.0, 1.32);

        gl_FragColor = vec4(col, glow * vAlpha);
      }
    `,
  });

  const fireflies = new THREE.Points(fireflyGeo, fireflyMat);
  fireflies.frustumCulled = false;
  group.add(fireflies);

  // 2. Drifting loose rose petals floating gently on the evening breeze (true teardrop petal silhouette!)
  const petalGeo = new THREE.PlaneGeometry(0.1, 0.12, 8, 8);
  const posAttr = petalGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const u = posAttr.getY(i) / 0.12 + 0.5; // 0..1 base to tip
    const v = posAttr.getX(i) / 0.05; // -1..1 across
    const profile = Math.sin(Math.pow(u, 0.72) * Math.PI);
    const px = v * 0.048 * profile;
    const py = (u - 0.5) * 0.11;
    const pz = 0.018 * (v * v) + 0.012 * Math.sin(u * Math.PI);
    posAttr.setXYZ(i, px, py, pz);
  }
  petalGeo.computeVertexNormals();

  const driftCount = 75;
  const driftMesh = new THREE.InstancedMesh(
    petalGeo,
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#fff2f4'),
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
    }),
    driftCount
  );

  const palette = [
    new THREE.Color('#e63956'),
    new THREE.Color('#ffb79c'),
    new THREE.Color('#ffd3e0'),
    new THREE.Color('#fff5eb'),
    new THREE.Color('#f7b548'),
  ];

  const driftSeeds = [];
  for (let i = 0; i < driftCount; i++) {
    driftMesh.setColorAt(i, palette[i % palette.length]);
    driftSeeds.push({
      x: (Math.random() - 0.5) * 18,
      y: 0.6 + Math.random() * 5.2,
      z: -3 + Math.random() * 22,
      phase: Math.random() * TAU,
      speed: 0.35 + Math.random() * 0.45,
      scale: 0.65 + Math.random() * 0.85,
    });
  }
  if (driftMesh.instanceColor) driftMesh.instanceColor.needsUpdate = true;
  group.add(driftMesh);

  const dummy = new THREE.Object3D();
  function updateDrifters(time) {
    for (let i = 0; i < driftCount; i++) {
      const d = driftSeeds[i];
      const t = time * d.speed + d.phase;
      const fallY = ((d.y - time * 0.22 * d.speed) % 5.4 + 5.4) % 5.4 + 0.25;
      dummy.position.set(
        d.x + Math.sin(t * 1.1) * 0.9,
        fallY,
        d.z + Math.cos(t * 0.85) * 0.9
      );
      dummy.rotation.set(t * 1.4, t * 0.9, Math.sin(t * 1.7) * 0.8);
      dummy.scale.setScalar(d.scale);
      dummy.updateMatrix();
      driftMesh.setMatrixAt(i, dummy.matrix);
    }
    driftMesh.instanceMatrix.needsUpdate = true;
  }

  return { group, fireflyMat, updateDrifters };
}
