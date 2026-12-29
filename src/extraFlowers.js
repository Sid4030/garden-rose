import * as THREE from 'three';

const TAU = Math.PI * 2;
const GOLDEN_ANGLE = 2.399963229728653;

function smoothstep(low, high, x) {
  const t = Math.max(0, Math.min(1, (x - low) / (high - low)));
  return t * t * (3 - 2 * t);
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Companion botanical cultivars synthesized directly from the 4 new Python studies:
 * - luminous_peonies.py
 * - silk_poppies.py
 * - watercolor_blooms.py
 * - sunflower_bouquet.py
 */
export const COMPANION_FLOWERS = [
  {
    id: 'peony',
    name: 'Luminous Peony',
    subtitle: 'Silk Ruffled Paeonia',
    meaning: 'Layered like silk and glowing softly from within — for the gentle magic you bring into every room.',
    core: '#ff9660',
    mid: '#fa6c96',
    edge: '#ffd4e2',
    aura: { primary: '#fa7ca8', secondary: '#ffd8b0', accent: '#d8a6ff' },
    glow: '#ff8fb8',
  },
  {
    id: 'poppy',
    name: 'Silk Poppy',
    subtitle: 'Pleated Satin Papaver',
    meaning: 'Delicate, sunlit, and effortlessly bold — soft pleated petals that catch every breeze and sparkle.',
    core: '#8c2808',
    mid: '#f6740e',
    edge: '#fcd8a4',
    aura: { primary: '#ff934f', secondary: '#ffe2aa', accent: '#ff7aa2' },
    glow: '#ffa648',
  },
  {
    id: 'watercolor',
    name: 'Watercolor Bloom',
    subtitle: 'Translucent Coral Blossom',
    meaning: 'Painted in warm sunset blush and honey rain — sweet, airy, and impossible to forget.',
    core: '#e26a58',
    mid: '#fa958c',
    edge: '#ffeedc',
    aura: { primary: '#ff9494', secondary: '#ffe6bd', accent: '#c9a6ff' },
    glow: '#ff9c88',
  },
  {
    id: 'sunflower',
    name: 'Golden Sunflower',
    subtitle: 'Radiant Helianthus',
    meaning: 'Always turning toward the brightest thing in sight — which honestly feels a lot like you, Vrinda.',
    core: '#2c1506',
    mid: '#ffb816',
    edge: '#ffdc6b',
    aura: { primary: '#ffc03a', secondary: '#fff3a8', accent: '#ff8c66' },
    glow: '#ffca42',
  },
];

/**
 * Shared shader for companion flowers with non-looping one-shot bloom unfurling (uBloom),
 * subsurface scattering, ambient occlusion, Fresnel rim sheen, and dusk lantern glow.
 */
export function createCompanionPetalMaterial(sharedUniforms, options = {}) {
  const {
    glowColor = new THREE.Color('#ffa0b8'),
    heroSeed = 0.25,
    petalNormalMap = null,
    instanced = false,
  } = options;

  return new THREE.ShaderMaterial({
    uniforms: {
      ...sharedUniforms,
      uDefaultGlow: { value: glowColor },
      uHeroSeed: { value: heroSeed },
      uPetalNormalMap: { value: petalNormalMap },
      uHasNormalMap: { value: petalNormalMap ? 1.0 : 0.0 },
    },
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec3 color;
      attribute vec3 aPetalMeta; // x: layer s [0..1], y: nook AO, z: thin margin [0..1]
      ${instanced ? 'attribute float aSeed;\nattribute vec3 aGlowTint;' : ''}

      uniform float uTime;
      uniform float uWindStrength;
      uniform float uBloom;
      uniform vec3 uDefaultGlow;
      uniform float uHeroSeed;

      varying vec3 vColor;
      varying vec3 vMeta;
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      varying float vSeed;
      varying vec3 vGlowTint;

      void main() {
        vColor = color;
        vMeta = aPetalMeta;
        vUv = uv;
        vSeed = ${instanced ? 'aSeed' : 'uHeroSeed'};
        vGlowTint = ${instanced ? 'aGlowTint' : 'uDefaultGlow'};

        vec3 pos = position;
        vec3 objNormal = normal;

        // Graceful ONE-SHOT flower opening animation (bud -> full bloom, never looping!)
        float delay = vSeed * 0.28 + (1.0 - aPetalMeta.x) * 0.22;
        float openT = clamp((uBloom - delay) / max(0.28, 1.0 - delay), 0.0, 1.0);
        float easeOpen = openT * openT * (3.0 - 2.0 * openT);
        // Fold radially inward toward the central axis + tilt gently upward when closed as a bud
        float radialPinch = mix(0.26, 1.0, easeOpen);
        float liftFactor = mix(1.24, 1.0, easeOpen);
        pos.xz *= radialPinch;
        pos.y *= liftFactor;

        // Living breeze margin flutter
        float flutter = sin(uTime * 2.1 + vSeed * 17.0 + pos.x * 5.0) * 0.013 * uWindStrength * easeOpen;
        pos.y += flutter * aPetalMeta.z;

        vec4 localPos = vec4(pos, 1.0);
        #ifdef USE_INSTANCING
          localPos = instanceMatrix * localPos;
          objNormal = mat3(instanceMatrix) * objNormal;
          float sway = sin(uTime * 1.4 + localPos.x * 0.25 + vSeed * 6.28) * 0.04 * uWindStrength;
          localPos.x += sway;
        #endif

        vec4 wp = modelMatrix * localPos;
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * objNormal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uNight;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyAmbient;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uThemePrimary;
      uniform vec3 uThemeSecondary;
      uniform sampler2D uPetalNormalMap;
      uniform float uHasNormalMap;

      varying vec3 vColor;
      varying vec3 vMeta;
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      varying float vSeed;
      varying vec3 vGlowTint;

      vec3 perturbNormal(vec3 N, vec2 uvC) {
        if (uHasNormalMap < 0.5) return N;
        vec3 dp1 = dFdx(vWorldPos);
        vec3 dp2 = dFdy(vWorldPos);
        vec2 duv1 = dFdx(uvC);
        vec2 duv2 = dFdy(uvC);
        vec3 dp2p = cross(dp2, N);
        vec3 dp1p = cross(N, dp1);
        vec3 T = dp2p * duv1.x + dp1p * duv2.x;
        vec3 B = dp2p * duv1.y + dp1p * duv2.y;
        float maxLenSq = max(dot(T, T), dot(B, B));
        if (maxLenSq < 1e-5 || maxLenSq > 1e6) return N;
        float camDist = length(cameraPosition - vWorldPos);
        float detailFade = 1.0 - smoothstep(6.0, 18.0, camDist);
        if (detailFade <= 0.01) return N;
        float invm = inversesqrt(maxLenSq);
        mat3 TBN = mat3(T * invm, B * invm, N);
        vec3 mN = texture2D(uPetalNormalMap, uvC).xyz * 2.0 - 1.0;
        mN.xy *= 0.48 * detailFade;
        vec3 p = TBN * mN;
        float pLen = length(p);
        return pLen > 1e-4 ? p / pLen : N;
      }

      void main() {
        vec3 geomN = normalize(vWorldNormal);
        if (!gl_FrontFacing) geomN = -geomN;
        vec3 N = perturbNormal(geomN, vUv);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        float ao = vMeta.y;
        float thin = vMeta.z;
        float NdotL = dot(N, L);
        float wrapDiff = clamp((NdotL + 0.42) / 1.42, 0.0, 1.0);
        float sss = pow(clamp(dot(V, -normalize(L + geomN * 0.4)), 0.0, 1.0), 2.6) * (0.3 + 0.7 * thin);
        float fresnel = pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 2.8);

        float dayF = 1.0 - smoothstep(0.15, 0.92, uNight);
        vec3 col = vColor * (uSunColor * wrapDiff * (0.32 + 0.68 * ao) * (0.28 + 0.8 * dayF) + uSkyAmbient * (0.26 + 0.74 * ao));
        col += vColor * uSunColor * sss * (0.25 + 0.55 * dayF);
        col += mix(vColor, uThemeSecondary, 0.5) * fresnel * (0.22 + 0.28 * uNight) * ao;

        // Luminous night heart glow echoing luminous_peonies.py & silk_poppies.py
        float awaken = smoothstep(0.0, 1.0, (uNight - 0.06 - vSeed * 0.4) / 0.36);
        float pulse = 0.88 + 0.12 * sin(uTime * 2.2 + vSeed * 25.0);
        float centerGlow = (1.0 - smoothstep(0.0, 0.72, vMeta.x)) * (1.0 - 0.45 * vUv.x) + thin * 0.18;
        col += mix(vGlowTint, uThemePrimary, 0.22) * awaken * pulse * centerGlow * 0.95;

        float dist = length(cameraPosition - vWorldPos);
        float fogAmt = 1.0 - exp(-pow(dist * uFogDensity, 1.65));
        col = mix(col, uFogColor, clamp(fogAmt, 0.0, 0.94));
        col = clamp(col, 0.0, 1.55);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * 1. Luminous Peony Geometry (inspired by luminous_peonies.py: 7 ruffled wide silk layers)
 */
export function buildPeonyGeometry(radius = 0.42, seed = 23) {
  const rng = mulberry32(seed);
  // (layerRadius, count, tiltStartDeg, tiltCurlDeg)
  const layers = [
    [0.24, 5, 16, 12],
    [0.4, 6, 26, 4],
    [0.56, 7, 36, -6],
    [0.72, 8, 48, -14],
    [0.86, 8, 60, -20],
    [1.0, 9, 72, -26],
  ];
  const uSteps = 9;
  const vSteps = 11;
  const positions = [];
  const uvs = [];
  const colors = [];
  const meta = [];
  const indices = [];

  const cCore = new THREE.Color('#ff9a6a');
  const cMid = new THREE.Color('#f76b98');
  const cEdge = new THREE.Color('#ffdce8');
  const cDeep = new THREE.Color('#8e1b4d');
  const tmp = new THREE.Color();

  layers.forEach(([lScale, count, baseDeg, curlDeg], lIdx) => {
    const s = lIdx / (layers.length - 1);
    const phase = rng() * TAU;
    for (let k = 0; k < count; k++) {
      const az = phase + (k / count) * TAU + (rng() - 0.5) * 0.22;
      const pLen = radius * (0.48 + 0.58 * lScale) * (0.94 + rng() * 0.12);
      const pWidth = radius * 0.48 * (0.62 + 0.44 * lScale);
      const ripple = rng() * TAU;
      const baseV = positions.length / 3;

      for (let iu = 0; iu < uSteps; iu++) {
        const u = iu / (uSteps - 1);
        const angle = THREE.MathUtils.degToRad(baseDeg - curlDeg * Math.pow(u, 1.4));
        const r = radius * 0.04 * s + pLen * u * Math.sin(angle);
        const y = 0.06 * radius * (1 - s) + pLen * u * Math.cos(angle);
        const profile = Math.pow(Math.sin(Math.min(1, u * 0.9 + 0.1) * Math.PI * 0.88), 0.65);

        for (let iv = 0; iv < vSteps; iv++) {
          const v = (iv / (vSteps - 1)) * 2 - 1;
          const notch = 1.0 - 0.08 * Math.exp(-v * v * 28.0) * Math.pow(u, 4.0);
          const ruffle =
            0.075 * radius * Math.sin(v * 5.2 + ripple) * Math.pow(u, 1.8) * Math.abs(v);
          const cup = 0.16 * pWidth * v * v;
          const arc = (pWidth * profile * notch * v) / Math.max(0.14 * radius, r + 0.06 * radius);
          const theta = az + arc;
          const rr = r + cup * 0.5;
          const yy = y + ruffle - 0.05 * radius * (v * v) * u;

          positions.push(rr * Math.cos(theta), yy, rr * Math.sin(theta));
          uvs.push(u, v * 0.5 + 0.5);

          const nook = (0.28 + 0.72 * smoothstep(0, 0.55, u)) * (0.55 + 0.45 * s);
          const thin = smoothstep(0.3, 0.95, u) * (0.5 + 0.5 * Math.abs(v));
          meta.push(s, nook, thin);

          tmp.copy(cCore).lerp(cDeep, smoothstep(0.0, 0.3, u) * (1 - s * 0.45));
          tmp.lerp(cMid, smoothstep(0.18, 0.68, 0.4 * s + 0.6 * u));
          tmp.lerp(cEdge, smoothstep(0.55, 0.98, u));
          colors.push(tmp.r, tmp.g, tmp.b);
        }
      }
      for (let iu = 0; iu < uSteps - 1; iu++) {
        for (let iv = 0; iv < vSteps - 1; iv++) {
          const a = baseV + iu * vSteps + iv;
          const b = a + 1;
          const c = a + vSteps;
          const d = c + 1;
          indices.push(a, c, b, b, c, d);
        }
      }
    }
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('aPetalMeta', new THREE.Float32BufferAttribute(meta, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * 2. Silk Pleated Poppy Geometry (inspired by silk_poppies.py: pleated crinkled satin cups)
 */
export function buildSilkPoppyGeometry(radius = 0.38, seed = 47) {
  const rng = mulberry32(seed);
  const positions = [];
  const uvs = [];
  const colors = [];
  const meta = [];
  const indices = [];

  const cBase = new THREE.Color('#6b1f06');
  const cMid = new THREE.Color('#f6740e');
  const cTip = new THREE.Color('#fdd8a6');
  const cBlush = new THREE.Color('#f07e78');
  const tmp = new THREE.Color();

  const uSteps = 10;
  const vSteps = 15;
  const layers = [
    [5, 42, 0.86],
    [5, 62, 1.0],
  ];

  layers.forEach(([count, tiltDeg, lScale], lIdx) => {
    const s = lIdx * 0.7 + 0.3;
    for (let k = 0; k < count; k++) {
      const az = lIdx * 0.62 + (k / count) * TAU + (rng() - 0.5) * 0.14;
      const pLen = radius * lScale * (0.94 + rng() * 0.1);
      const baseV = positions.length / 3;

      for (let iu = 0; iu < uSteps; iu++) {
        const u = iu / (uSteps - 1);
        const angle = THREE.MathUtils.degToRad(tiltDeg + 18 * u * u);
        const r = 0.06 * radius + pLen * u * Math.sin(angle);
        const y = pLen * u * Math.cos(angle);
        const fanWidth = 0.72 * radius * Math.pow(u, 0.58) * (1.0 - 0.12 * Math.pow(u, 5));

        for (let iv = 0; iv < vSteps; iv++) {
          const v = (iv / (vSteps - 1)) * 2 - 1;
          // Iconic silk poppy radial pleats & scalloped ruffled rim!
          const pleat = 0.042 * radius * Math.sin(v * 20.0) * smoothstep(0.15, 0.9, u);
          const frill = 0.05 * radius * Math.sin(v * 7.0 + k) * Math.pow(u, 2.5);
          const cup = 0.14 * radius * v * v;
          const arc = (fanWidth * v) / Math.max(0.14 * radius, r + 0.06 * radius);
          const theta = az + arc;

          positions.push(
            (r + pleat * 0.6) * Math.cos(theta),
            y + frill + cup * 0.25 + pleat * 0.5,
            (r + pleat * 0.6) * Math.sin(theta)
          );
          uvs.push(u, v * 0.5 + 0.5);
          meta.push(s, 0.35 + 0.65 * smoothstep(0, 0.48, u), smoothstep(0.2, 0.95, u));

          tmp.copy(cBase).lerp(cMid, smoothstep(0.0, 0.32, u));
          tmp.lerp(cBlush, 0.22 * (Math.sin(v * 20.0) * 0.5 + 0.5));
          tmp.lerp(cTip, smoothstep(0.55, 1.0, u));
          colors.push(tmp.r, tmp.g, tmp.b);
        }
      }
      for (let iu = 0; iu < uSteps - 1; iu++) {
        for (let iv = 0; iv < vSteps - 1; iv++) {
          const a = baseV + iu * vSteps + iv;
          const b = a + 1;
          const c = a + vSteps;
          const d = c + 1;
          indices.push(a, c, b, b, c, d);
        }
      }
    }
  });

  // Dark velvety poppy center seed pod
  const pod = new THREE.SphereGeometry(radius * 0.14, 12, 8);
  pod.translate(0, radius * 0.1, 0);
  const pPos = pod.attributes.position;
  const pBase = positions.length / 3;
  for (let i = 0; i < pPos.count; i++) {
    positions.push(pPos.getX(i), pPos.getY(i), pPos.getZ(i));
    uvs.push(0.5, 0.5);
    meta.push(0.0, 0.4, 0.1);
    colors.push(0.18, 0.08, 0.06);
  }
  const pIdx = pod.index;
  for (let i = 0; i < pIdx.count; i++) indices.push(pBase + pIdx.getX(i));

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('aPetalMeta', new THREE.Float32BufferAttribute(meta, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * 3. Golden Sunflower Geometry (inspired by sunflower_bouquet.py: 21+21 golden rays + Fibonacci seed disc!)
 */
export function buildSunflowerGeometry(radius = 0.42) {
  const positions = [];
  const uvs = [];
  const colors = [];
  const meta = [];
  const indices = [];

  const cBase = new THREE.Color('#d66a08');
  const cMid = new THREE.Color('#ffb816');
  const cTip = new THREE.Color('#ffe06e');
  const tmp = new THREE.Color();

  const discR = radius * 0.36;
  const rows = [
    [19, 1.0, 74],
    [19, 0.9, 64],
  ];
  const uSteps = 7;
  const vSteps = 5;

  rows.forEach(([count, scale, deg], rIdx) => {
    const s = 0.55 + rIdx * 0.45;
    for (let k = 0; k < count; k++) {
      const az = rIdx * 0.165 + (k / count) * TAU;
      const len = radius * 0.68 * scale;
      const halfW = radius * 0.105;
      const baseV = positions.length / 3;

      for (let iu = 0; iu < uSteps; iu++) {
        const u = iu / (uSteps - 1);
        const angle = THREE.MathUtils.degToRad(deg + 16 * u * u);
        const rad = discR * 0.92 + len * u * Math.sin(angle);
        const y = len * u * Math.cos(angle) - rIdx * 0.015;
        const wProfile = Math.sin(Math.pow(u, 0.7) * Math.PI);

        for (let iv = 0; iv < vSteps; iv++) {
          const v = (iv / (vSteps - 1)) * 2 - 1;
          const cup = 0.032 * radius * v * v;
          const arc = (halfW * wProfile * v) / Math.max(0.1, rad);
          const theta = az + arc;

          positions.push(rad * Math.cos(theta), y + cup, rad * Math.sin(theta));
          uvs.push(u, v * 0.5 + 0.5);
          meta.push(s, 0.35 + 0.65 * smoothstep(0, 0.45, u), smoothstep(0.25, 1.0, u));

          tmp.copy(cBase).lerp(cMid, smoothstep(0, 0.35, u)).lerp(cTip, smoothstep(0.6, 1.0, u));
          colors.push(tmp.r, tmp.g, tmp.b);
        }
      }
      for (let iu = 0; iu < uSteps - 1; iu++) {
        for (let iv = 0; iv < vSteps - 1; iv++) {
          const a = baseV + iu * vSteps + iv;
          const b = a + 1;
          const c = a + vSteps;
          const d = c + 1;
          indices.push(a, c, b, b, c, d);
        }
      }
    }
  });

  // Domed Chocolate-Amber Seed Disc with Fibonacci phyllotaxis color texture
  const disc = new THREE.SphereGeometry(discR, 20, 10, 0, TAU, 0, Math.PI * 0.48);
  disc.scale(1.0, 0.28, 1.0);
  disc.translate(0, -0.01, 0);
  const dPos = disc.attributes.position;
  const dBase = positions.length / 3;
  const dHeart = new THREE.Color('#1d0e05');
  const dMid = new THREE.Color('#48240c');
  const dRim = new THREE.Color('#c47418');
  for (let i = 0; i < dPos.count; i++) {
    const x = dPos.getX(i);
    const y = dPos.getY(i);
    const z = dPos.getZ(i);
    const rr = Math.hypot(x, z) / discR;
    positions.push(x, y, z);
    uvs.push(x / discR * 0.5 + 0.5, z / discR * 0.5 + 0.5);
    meta.push(0.0, 0.45 + 0.4 * rr, 0.05);
    tmp.copy(dHeart).lerp(dMid, smoothstep(0.2, 0.72, rr)).lerp(dRim, smoothstep(0.75, 1.0, rr));
    colors.push(tmp.r, tmp.g, tmp.b);
  }
  const dIdx = disc.index;
  for (let i = 0; i < dIdx.count; i++) indices.push(dBase + dIdx.getX(i));

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('aPetalMeta', new THREE.Float32BufferAttribute(meta, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * 4. Watercolor Translucent Open Bloom (inspired by watercolor_blooms.py: soft salmon/coral open cup)
 */
export function buildWatercolorBloomGeometry(radius = 0.36, seed = 31) {
  const rng = mulberry32(seed);
  const positions = [];
  const uvs = [];
  const colors = [];
  const meta = [];
  const indices = [];

  const cCore = new THREE.Color('#d9483b');
  const cMid = new THREE.Color('#fa948c');
  const cTip = new THREE.Color('#ffeedb');
  const tmp = new THREE.Color();

  const uSteps = 8;
  const vSteps = 9;
  const layers = [
    [6, 48, 0.85],
    [7, 68, 1.0],
  ];

  layers.forEach(([count, tiltDeg, scale], lIdx) => {
    const s = lIdx * 0.55 + 0.45;
    for (let k = 0; k < count; k++) {
      const az = lIdx * 0.45 + (k / count) * TAU + (rng() - 0.5) * 0.16;
      const len = radius * scale;
      const baseV = positions.length / 3;
      for (let iu = 0; iu < uSteps; iu++) {
        const u = iu / (uSteps - 1);
        const angle = THREE.MathUtils.degToRad(tiltDeg + 20 * u);
        const r = 0.04 * radius + len * u * Math.sin(angle);
        const y = len * u * Math.cos(angle);
        const w = 0.38 * radius * Math.sin(Math.pow(u, 0.72) * Math.PI * 0.9);
        for (let iv = 0; iv < vSteps; iv++) {
          const v = (iv / (vSteps - 1)) * 2 - 1;
          const notch = 1.0 - 0.14 * Math.exp(-v * v * 22.0) * Math.pow(u, 5);
          const arc = (w * notch * v) / Math.max(0.12 * radius, r + 0.05 * radius);
          const theta = az + arc;
          const ruffle = 0.04 * radius * Math.sin(v * 5 + k) * u * u;
          positions.push(r * Math.cos(theta), y + ruffle, r * Math.sin(theta));
          uvs.push(u, v * 0.5 + 0.5);
          meta.push(s, 0.3 + 0.7 * smoothstep(0, 0.5, u), smoothstep(0.2, 0.95, u));
          tmp.copy(cCore).lerp(cMid, smoothstep(0, 0.45, u)).lerp(cTip, smoothstep(0.65, 1.0, u));
          colors.push(tmp.r, tmp.g, tmp.b);
        }
      }
      for (let iu = 0; iu < uSteps - 1; iu++) {
        for (let iv = 0; iv < vSteps - 1; iv++) {
          const a = baseV + iu * vSteps + iv;
          const b = a + 1;
          const c = a + vSteps;
          const d = c + 1;
          indices.push(a, c, b, b, c, d);
        }
      }
    }
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('aPetalMeta', new THREE.Float32BufferAttribute(meta, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Places hero Peonies, Silk Poppies, Watercolor Blooms & Golden Sunflowers gracefully around
 * the central sanctuary island & cascading fountain spillway so ALL flower families shine together!
 */
export function buildCompanionFlowerGarden(sharedUniforms, textures, terrainHeightFn) {
  const group = new THREE.Group();
  const interactiveTargets = [];
  const stemMat = new THREE.MeshStandardMaterial({ color: '#335828', roughness: 0.65 });

  const peonyGeo = buildPeonyGeometry(0.36, 23);
  const poppyGeo = buildSilkPoppyGeometry(0.33, 47);
  const sunflowerGeo = buildSunflowerGeometry(0.38);
  const watercolorGeo = buildWatercolorBloomGeometry(0.32, 31);

  const heroSpecs = [
    // Flanking the rose bouquet on the sanctuary island so every variety greets Vrinda!
    { type: 0, geo: peonyGeo, pos: [-1.42, 0.96, 0.62], rot: [0.32, 0.4, 0.2], s: 1.08 },
    { type: 0, geo: peonyGeo, pos: [1.38, 0.94, 0.7], rot: [0.3, -0.5, -0.18], s: 1.04 },
    { type: 0, geo: peonyGeo, pos: [-0.95, 1.38, -0.68], rot: [0.22, 0.2, 0.14], s: 0.96 },

    { type: 1, geo: poppyGeo, pos: [1.02, 1.18, 1.14], rot: [0.42, -0.35, -0.2], s: 0.98 },
    { type: 1, geo: poppyGeo, pos: [-1.18, 1.24, 0.12], rot: [0.36, 0.55, 0.22], s: 0.95 },

    { type: 2, geo: watercolorGeo, pos: [-0.58, 1.05, 1.46], rot: [0.46, 0.18, 0.08], s: 0.96 },
    { type: 2, geo: watercolorGeo, pos: [0.78, 1.42, -0.58], rot: [0.25, -0.32, -0.12], s: 0.92 },

    { type: 3, geo: sunflowerGeo, pos: [1.55, 1.26, -0.18], rot: [0.55, -0.85, -0.12], s: 1.05 },
    { type: 3, geo: sunflowerGeo, pos: [-1.62, 1.18, -0.35], rot: [0.52, 0.88, 0.1], s: 1.0 },
  ];

  heroSpecs.forEach((sp, idx) => {
    const info = COMPANION_FLOWERS[sp.type];
    const mat = createCompanionPetalMaterial(sharedUniforms, {
      glowColor: new THREE.Color(info.glow),
      heroSeed: (idx * 0.19) % 1.0,
      petalNormalMap: textures.petalNormalMap || null,
    });
    const mesh = new THREE.Mesh(sp.geo, mat);
    mesh.position.set(...sp.pos);
    mesh.rotation.set(...sp.rot);
    mesh.scale.setScalar(sp.s);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData = { isHeroRose: true, variety: info };
    group.add(mesh);
    interactiveTargets.push(mesh);

    // Stem curving smoothly back into the sanctuary island
    const base = new THREE.Vector3(sp.pos[0] * 0.52, 0.02, sp.pos[2] * 0.52);
    const mid = new THREE.Vector3(sp.pos[0] * 0.86, sp.pos[1] * 0.52, sp.pos[2] * 0.86);
    const tip = new THREE.Vector3(...sp.pos);
    const stemCurve = new THREE.CatmullRomCurve3([base, mid, tip]);
    const sMesh = new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 12, 0.018, 6, false), stemMat);
    sMesh.castShadow = true;
    group.add(sMesh);
  });

  // Scatter 440 instanced companion Peonies, Poppies, Watercolor Blooms & Sunflowers around the pool shore!
  const rng = mulberry32(99103);
  const specs = [
    { type: 0, geo: peonyGeo, count: 120, scaleRange: [0.55, 0.85] },
    { type: 1, geo: poppyGeo, count: 110, scaleRange: [0.52, 0.8] },
    { type: 2, geo: watercolorGeo, count: 120, scaleRange: [0.52, 0.8] },
    { type: 3, geo: sunflowerGeo, count: 90, scaleRange: [0.6, 0.92] },
  ];

  const dummy = new THREE.Object3D();
  specs.forEach((sp) => {
    const info = COMPANION_FLOWERS[sp.type];
    const geo = sp.geo.clone();
    const seeds = new Float32Array(sp.count);
    const glowTints = new Float32Array(sp.count * 3);
    const gCol = new THREE.Color(info.glow);

    const mat = createCompanionPetalMaterial(sharedUniforms, {
      glowColor: gCol,
      instanced: true,
      petalNormalMap: textures.petalNormalMap || null,
    });
    const inst = new THREE.InstancedMesh(geo, mat, sp.count);

    for (let i = 0; i < sp.count; i++) {
      // Cluster attractively around the outer fountain bank & meadow drifts
      const angle = rng() * TAU;
      const rad = 5.65 + Math.pow(rng(), 0.72) * 14.5;
      let x = Math.cos(angle) * rad;
      let z = Math.sin(angle) * rad + 0.8;
      // Keep stepping stone entrance gap tidy
      if (z > 4.5 && z < 16.0 && Math.abs(x) < 1.1) x += x >= 0 ? 1.4 : -1.4;

      const y = terrainHeightFn(x, z) + 0.36 + rng() * 0.36;
      const sc = sp.scaleRange[0] + rng() * (sp.scaleRange[1] - sp.scaleRange[0]);

      dummy.position.set(x, y, z);
      dummy.rotation.set(
        (rng() - 0.5) * 0.45 + (sp.type === 3 ? 0.38 : 0.1),
        rng() * TAU,
        (rng() - 0.5) * 0.35
      );
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);

      seeds[i] = rng();
      glowTints[i * 3] = gCol.r;
      glowTints[i * 3 + 1] = gCol.g;
      glowTints[i * 3 + 2] = gCol.b;
    }
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
    geo.setAttribute('aGlowTint', new THREE.InstancedBufferAttribute(glowTints, 3));
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
  });

  return { group, interactiveTargets };
}
