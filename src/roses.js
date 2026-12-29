import * as THREE from 'three';

const TAU = Math.PI * 2;
const GOLDEN_ANGLE = 2.399963229728653; // 137.50776 deg phyllotaxis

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
 * Five authentic botanical rose cultivars with distinct petal architecture,
 * color gradients, picotee rims, night bioluminescence, and romantic symbolism.
 */
export const ROSE_VARIETIES = [
  {
    id: 'crimson',
    name: "Rosa 'Rouge Éternel'",
    subtitle: 'Grandiflora Crimson Velvet',
    meaning: 'For unwavering devotion and the quiet warmth that turns moments into forever.',
    petals: 38,
    style: 'hybridTea',
    coreColor: '#2d020b',
    midColor: '#9e0b25',
    edgeColor: '#dc2946',
    rimTint: '#ff6680',
    rimPower: 0.22,
    glowColor: '#ff3b56',
    scale: 1.06,
    cupFactor: 0.28,
    reflexAngle: -38,
    ruffle: 0.025,
    pointiness: 0.26,
  },
  {
    id: 'juliette',
    name: "Rosa 'Juliette'",
    subtitle: 'David Austin English Cupped Rose',
    meaning: 'For your golden laughter, effortless warmth, and every ordinary day you brighten.',
    petals: 46,
    style: 'englishCup',
    coreColor: '#b8481c',
    midColor: '#ee9264',
    edgeColor: '#fbe2ce',
    rimTint: '#ffc6a3',
    rimPower: 0.2,
    glowColor: '#ff8b3d',
    scale: 1.08,
    cupFactor: 0.34,
    reflexAngle: -20,
    ruffle: 0.036,
    pointiness: 0.05,
  },
  {
    id: 'eden',
    name: "Rosa 'Eden Blush'",
    subtitle: 'Pierre de Ronsard Climbing Rose',
    meaning: 'For your tenderness, grace, and the gentle way you make the whole world softer.',
    petals: 44,
    style: 'antiqueCup',
    coreColor: '#c9436d',
    midColor: '#f5b8ca',
    edgeColor: '#fcf0ec',
    rimTint: '#d83668',
    rimPower: 0.88, // signature carmine picotee edge
    glowColor: '#ff5e95',
    scale: 1.05,
    cupFactor: 0.32,
    reflexAngle: -24,
    ruffle: 0.03,
    pointiness: 0.08,
  },
  {
    id: 'moonlight',
    name: "Rosa 'Lune Blanche'",
    subtitle: 'Alabaster Moonlight Spiral Rose',
    meaning: 'For sincerity, peace, and a promise that stays luminous even in the dark.',
    petals: 36,
    style: 'hybridTea',
    coreColor: '#bfa074',
    midColor: '#eee5d6',
    edgeColor: '#faf7f2',
    rimTint: '#dce6fa',
    rimPower: 0.25,
    glowColor: '#ffd280',
    scale: 1.02,
    cupFactor: 0.28,
    reflexAngle: -32,
    ruffle: 0.022,
    pointiness: 0.22,
  },
  {
    id: 'soleil',
    name: "Rosa 'Soleil d'Or'",
    subtitle: 'Golden Honey Floribunda',
    meaning: 'For the rare, radiant light you carry in your heart wherever you go.',
    petals: 38,
    style: 'ruffledSun',
    coreColor: '#b34306',
    midColor: '#eb9926',
    edgeColor: '#fce19c',
    rimTint: '#ff6f38',
    rimPower: 0.42,
    glowColor: '#ffaa2b',
    scale: 1.03,
    cupFactor: 0.27,
    reflexAngle: -28,
    ruffle: 0.042,
    pointiness: 0.12,
  },
].map((v) => ({
  ...v,
  core: new THREE.Color(v.coreHex || v.coreColor),
  mid: new THREE.Color(v.midHex || v.midColor),
  edge: new THREE.Color(v.edgeHex || v.edgeColor),
  rim: new THREE.Color(v.rimTint),
  glow: new THREE.Color(v.glowHex || v.glowColor),
}));

/**
 * Builds a single multi-petal procedural 3D rose head BufferGeometry.
 * Synthesizes phyllotaxis spiral bud cones, transverse petal cupping, midrib grooves,
 * reflexed hybrid-tea / English-cup outer lips, and ambient nook occlusion attributes.
 */
export function buildRoseHeadGeometry(variety, options = {}) {
  const {
    detail = 'high', // 'high' for hero bouquet, 'meadow' for instanced thousands
    seed = 17,
    openness = 1.0,
    radius = 1.0,
  } = options;

  const rng = mulberry32(seed);
  const uSteps = detail === 'high' ? 16 : 8;
  const vSteps = detail === 'high' ? 19 : 9;
  const petalCount = detail === 'high' ? variety.petals : Math.round(variety.petals * 0.65);

  const vertsPerPetal = uSteps * vSteps;
  const trisPerPetal = (uSteps - 1) * (vSteps - 1) * 2;

  const totalVerts = petalCount * vertsPerPetal;
  const totalIndices = petalCount * trisPerPetal * 3;

  const positions = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  // x: whorl progress s [0..1], y: nook AO [0..1], z: thin margin translucency [0..1]
  const petalMeta = new Float32Array(totalVerts * 3);
  const colors = new Float32Array(totalVerts * 3);
  const indices = totalVerts > 65535 ? new Uint32Array(totalIndices) : new Uint16Array(totalIndices);

  const phaseOffset = rng() * TAU;
  const quartered = variety.style === 'englishCup';

  let vCursor = 0;
  let iCursor = 0;

  const tmpColor = new THREE.Color();
  const cCore = variety.core;
  const cMid = variety.mid;
  const cEdge = variety.edge;
  const cRim = variety.rim;

  for (let p = 0; p < petalCount; p++) {
    const s = p / Math.max(1, petalCount - 1); // 0 = innermost bud center, 1 = outermost guard petal
    const jitter = (rng() - 0.5) * 0.06;

    // English quartered rosette subtle 4-cluster pull vs classic Fibonacci spiral
    let azimuth = phaseOffset + p * GOLDEN_ANGLE + jitter;
    if (quartered && s < 0.42) {
      azimuth += Math.sin(azimuth * 4.0) * 0.14 * (1.0 - s * 2.2);
    }

    // Strictly monotonic whorl tilt so concentric rose shells cradle cleanly without slicing neighbors
    const baseTiltDeg =
      5.0 +
      15.0 * smoothstep(0.0, 0.25, s) +
      35.0 * smoothstep(0.2, 0.72, s) * openness +
      25.0 * smoothstep(0.66, 1.0, s) * openness +
      (rng() - 0.5) * 1.8;

    // Inner petals curl INWARD (+deg) to form the tight rosebud swirl;
    // outer petals reflex BACKWARD (-deg) cleanly at their upper velvet margin
    const curlDeg =
      THREE.MathUtils.lerp(32.0, variety.reflexAngle * openness, smoothstep(0.16, 0.82, s)) +
      (rng() - 0.5) * 2.8;

    const petalLen =
      radius *
      (0.38 + 0.66 * Math.pow(s, 0.65)) *
      (0.96 + rng() * 0.07) *
      variety.scale;

    const widthFactor =
      (0.38 + 0.56 * smoothstep(0.06, 0.88, s)) *
      (0.96 + rng() * 0.08) *
      (variety.style === 'englishCup' ? 1.06 : 1.0);

    // Strictly increasing radial spacing per petal prevents adjacent whorls from intersecting
    const baseR = radius * (0.02 + 0.34 * Math.pow(s, 1.08));
    const baseY = radius * (0.1 - 0.24 * Math.pow(s, 1.25));

    // Smooth cylindrical wrap around the central bud axis
    const wrapStrength = THREE.MathUtils.lerp(1.55, 0.52, smoothstep(0.0, 0.72, s));
    const ripplePhase = rng() * TAU;
    const shadeJitter = 0.94 + rng() * 0.1;

    // Pre-integrate spine curve along u in [0..1] (inspired by butterfly_blossoms.py)
    const spineR = new Float32Array(uSteps);
    const spineY = new Float32Array(uSteps);
    let curR = baseR;
    let curY = baseY;
    const du = 1 / (uSteps - 1);

    for (let iu = 0; iu < uSteps; iu++) {
      const u = iu * du;
      if (iu > 0) {
        // Reflex accelerates toward the upper lip of outer petals
        const reflexCurve = Math.pow(u, s > 0.45 ? 1.75 : 1.15);
        const angleFromVertical = THREE.MathUtils.degToRad(baseTiltDeg - curlDeg * reflexCurve);
        // angleFromVertical = 0 means straight UP (+Y), 90 deg means straight OUT (+R)
        const step = petalLen * du;
        curR += Math.sin(angleFromVertical) * step;
        curY += Math.cos(angleFromVertical) * step;
      }
      spineR[iu] = curR;
      spineY[iu] = curY;
    }

    const baseVertexIndex = vCursor;

    for (let iu = 0; iu < uSteps; iu++) {
      const u = iu * du;

      // Silky rounded botanical rose petal silhouette from narrow claw to lush rounded margin
      const belly = Math.pow(Math.sin(Math.min(1.0, u * 0.88 + 0.12) * Math.PI * 0.82), 0.72);
      const tipT = Math.max(0, Math.min(1, (u - 0.56) / 0.44));
      const roundTip = Math.pow(Math.max(0, 1.0 - tipT * tipT), 0.58);
      const halfWidth = radius * widthFactor * (0.18 + 0.88 * belly) * roundTip;

      // Local tangent normal for cupping displacement
      const iuPrev = Math.max(0, iu - 1);
      const iuNext = Math.min(uSteps - 1, iu + 1);
      const tR = spineR[iuNext] - spineR[iuPrev];
      const tY = spineY[iuNext] - spineY[iuPrev];
      const tLen = Math.hypot(tR, tY) || 1;
      // Inward normal (-tY, tR) points toward the flower's central axis
      const nR = -tY / tLen;
      const nY = tR / tLen;

      for (let iv = 0; iv < vSteps; iv++) {
        const v = (iv / (vSteps - 1)) * 2 - 1; // [-1..1]
        const absV = Math.abs(v);

        // Classic Hybrid Tea outer petals roll their two upper shoulders backward leaving a delicate central point!
        const hybridPointRoll =
          s > 0.38
            ? variety.pointiness *
              radius *
              smoothstep(0.52, 1.0, u) *
              (1.0 - Math.exp(-absV * absV * 5.0))
            : 0.0;

        // Transverse cupping + central midrib groove + organic margin ruffle (from butterfly_blossoms.py)
        const cup =
          variety.cupFactor * halfWidth * (v * v) * (1.0 - 0.35 * smoothstep(0.65, 1.0, u));
        const groove = 0.035 * halfWidth * Math.cos(Math.PI * 2.2 * v);
        const marginWave =
          variety.ruffle *
          radius *
          Math.sin(3.4 * v + ripplePhase) *
          Math.pow(u, 2.1) *
          smoothstep(0.2, 1.0, absV);

        const relief = cup + groove + marginWave - hybridPointRoll;

        // Wrap petal transversely around a cylinder of radius ~ wrapRadius so inner bud spirals seamlessly
        const localR = Math.max(0.012 * radius, spineR[iu] + nR * relief);
        const localY =
          spineY[iu] +
          nY * relief +
          variety.pointiness * 0.14 * radius * smoothstep(0.7, 1.0, u) * (1.0 - absV);

        const arcSpan = (halfWidth / Math.max(0.18 * radius, localR)) * wrapStrength;
        const theta = azimuth + v * Math.min(1.38, arcSpan);
        const radialOut =
          localR + (1.0 - Math.min(1.0, wrapStrength)) * halfWidth * 0.16 * (1.0 - v * v);

        const px = radialOut * Math.cos(theta);
        const pz = radialOut * Math.sin(theta);
        const py = localY;

        const idx3 = vCursor * 3;
        positions[idx3] = px;
        positions[idx3 + 1] = py;
        positions[idx3 + 2] = pz;

        uvs[vCursor * 2] = u;
        uvs[vCursor * 2 + 1] = v * 0.5 + 0.5;

        // Deep sculptural nook ambient occlusion so every single petal layer stands out in 3D relief
        const nook =
          (0.15 + 0.85 * smoothstep(0.0, 0.68, u)) *
          THREE.MathUtils.lerp(0.38, 1.0, smoothstep(0.0, 0.82, s));
        const thinness = smoothstep(0.32, 0.98, u) * (0.4 + 0.6 * smoothstep(0.35, 1.0, absV));

        petalMeta[idx3] = s;
        petalMeta[idx3 + 1] = nook;
        petalMeta[idx3 + 2] = thinness;

        // Rich multi-stop botanical color gradient + picotee rim
        const heartMix = smoothstep(0.0, 0.55, 0.45 * s + 0.65 * u);
        const outerMix = smoothstep(0.42, 0.98, 0.5 * s + 0.6 * u);
        tmpColor.copy(cCore).lerp(cMid, heartMix).lerp(cEdge, outerMix);

        // Picotee rim blush (strong on Eden Blush, delicate on others)
        const rimMask =
          variety.rimPower *
          smoothstep(0.58, 0.98, Math.max(u, absV * 0.92)) *
          smoothstep(0.15, 0.85, s);
        tmpColor.lerp(cRim, Math.min(0.88, rimMask));
        tmpColor.multiplyScalar(shadeJitter);

        colors[idx3] = tmpColor.r;
        colors[idx3 + 1] = tmpColor.g;
        colors[idx3 + 2] = tmpColor.b;

        vCursor++;
      }
    }

    for (let iu = 0; iu < uSteps - 1; iu++) {
      for (let iv = 0; iv < vSteps - 1; iv++) {
        const a = baseVertexIndex + iu * vSteps + iv;
        const b = a + 1;
        const c = a + vSteps;
        const d = c + 1;

        indices[iCursor++] = a;
        indices[iCursor++] = c;
        indices[iCursor++] = b;

        indices[iCursor++] = b;
        indices[iCursor++] = c;
        indices[iCursor++] = d;
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('aPetalMeta', new THREE.BufferAttribute(petalMeta, 3));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Custom shader material for rose petals:
 * - Velvet epidermal rim sheen + subsurface thin-light sun scattering
 * - Subtle procedural silk veins
 * - Ambient nook occlusion inside deep petal whorls
 * - Per-flower staggered night bioluminescence ("every flower awakens at its own moment")
 * - Gentle organic breathing sway in the breeze
 */
export function createRosePetalMaterial(sharedUniforms, options = {}) {
  const {
    instanced = false,
    glowColor = new THREE.Color('#ff7b6b'),
    heroSeed = 0.24,
    petalNormalMap = null,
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
      attribute vec3 aPetalMeta;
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

        // One-shot graceful botanical flower-opening unfurl (tight bud -> full lush rose, never looping!)
        float delay = vSeed * 0.25 + (1.0 - aPetalMeta.x) * 0.28;
        float openT = clamp((uBloom - delay) / max(0.24, 1.0 - delay), 0.0, 1.0);
        float easeOpen = openT * openT * (3.0 - 2.0 * openT);
        // Inner petals stay softly cupped while outer guard petals bloom open radially
        float radialOpen = mix(0.28 + 0.14 * (1.0 - aPetalMeta.x), 1.0, easeOpen);
        float budLift = mix(1.22, 1.0, easeOpen);
        pos.xz *= radialOpen;
        pos.y *= budLift;

        // Subtle living petal breathing & flutter at outer margins
        float flutter = sin(uTime * 1.9 + vSeed * 19.0 + pos.x * 4.0) * 0.014 * uWindStrength * easeOpen;
        pos.y += flutter * aPetalMeta.z;
        pos.x += cos(uTime * 1.4 + vSeed * 13.0) * 0.009 * aPetalMeta.z * uWindStrength * easeOpen;

        vec4 localPos = vec4(pos, 1.0);
        vec3 objNormal = normal;

        #ifdef USE_INSTANCING
          localPos = instanceMatrix * localPos;
          objNormal = mat3(instanceMatrix) * objNormal;
          // Gentle meadow stem sway for instanced roses
          float swayPhase = uTime * 1.35 + localPos.x * 0.22 + localPos.z * 0.18 + vSeed * 6.28;
          float swayAmt = (0.045 + 0.03 * sin(uTime * 0.6 + vSeed * 5.0)) * uWindStrength;
          localPos.x += sin(swayPhase) * swayAmt;
          localPos.z += cos(swayPhase * 0.85) * swayAmt * 0.7;
        #endif

        vec4 worldPosition = modelMatrix * localPos;
        vWorldPos = worldPosition.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * objNormal);

        gl_Position = projectionMatrix * viewMatrix * worldPosition;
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
      uniform vec3 uDefaultGlow;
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

      // Safe cotangent frame tangent-space normal mapping (zero NaN/Inf spikes on sub-pixel triangles!)
      vec3 perturbPetalNormal(vec3 N, vec3 V, vec2 uvCoord) {
        if (uHasNormalMap < 0.5) return N;
        vec3 dp1 = dFdx(vWorldPos);
        vec3 dp2 = dFdy(vWorldPos);
        vec2 duv1 = dFdx(uvCoord);
        vec2 duv2 = dFdy(uvCoord);

        vec3 dp2perp = cross(dp2, N);
        vec3 dp1perp = cross(N, dp1);
        vec3 T = dp2perp * duv1.x + dp1perp * duv2.x;
        vec3 B = dp2perp * duv1.y + dp1perp * duv2.y;
        float maxLenSq = max(dot(T, T), dot(B, B));
        if (maxLenSq < 1e-5 || maxLenSq > 1e6) return N;

        // Fade normal perturbation gracefully in the far distance to kill shimmer & specular flashing
        float camDist = length(cameraPosition - vWorldPos);
        float detailFade = 1.0 - smoothstep(6.0, 18.0, camDist);
        if (detailFade <= 0.01) return N;

        float invmax = inversesqrt(maxLenSq);
        mat3 TBN = mat3(T * invmax, B * invmax, N);

        vec3 mapN = texture2D(uPetalNormalMap, uvCoord).xyz * 2.0 - 1.0;
        mapN.xy *= 0.52 * detailFade;
        vec3 perturbed = TBN * mapN;
        float pLen = length(perturbed);
        return pLen > 1e-4 ? perturbed / pLen : N;
      }

      void main() {
        vec3 geomN = normalize(vWorldNormal);
        if (!gl_FrontFacing) geomN = -geomN;

        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 N = perturbPetalNormal(geomN, V, vUv);
        vec3 L = normalize(uSunDir);

        float s = vMeta.x;        // 0 = inner heart, 1 = outer petal
        float nook = vMeta.y;     // analytical multi-whorl ambient occlusion
        float thin = vMeta.z;     // petal margin thinness for SSS

        // Procedural cellular micro-silk shimmer + vein modulation
        float veinCoord = (vUv.y - 0.5) * 2.0;
        float veins = sin(veinCoord * 28.0 + vUv.x * 5.0) * 0.5 + 0.5;
        float veinShade = 1.0 - 0.05 * veins * (1.0 - 0.35 * vUv.x);

        // Canopy vertical self-occlusion AO
        float canopyAO = mix(0.76, 1.05, smoothstep(0.7, 1.75, vWorldPos.y));
        float ao = nook * canopyAO;

        vec3 albedo = vColor * veinShade;

        // Physically-inspired wrapped diffuse + True Subsurface Scattering (SSS) transmission
        float NdotL = dot(N, L);
        float wrapDiff = clamp((NdotL + 0.40) / 1.40, 0.0, 1.0);
        vec3 sssLightDir = normalize(L + geomN * 0.42);
        float sssPhase = pow(clamp(dot(V, -sssLightDir), 0.0, 1.0), 2.8);
        vec3 sssColor = mix(albedo * albedo * 1.45, uThemePrimary, 0.22);
        vec3 subsurface = sssColor * (sssPhase * 0.65 + clamp(0.45 - NdotL, 0.0, 1.0) * 0.42) * (0.28 + 0.72 * thin);

        // Soft velvety micro-specular highlight from normal-mapped silk ridges
        vec3 H = normalize(L + V);
        float silkSpec = pow(clamp(dot(N, H), 0.0, 1.0), 26.0) * 0.16 * ao;

        // Heavenly Fresnel Rim Light (grazing sun + moonlit theme rim!)
        float fresnel = pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 2.9);

        float dayFactor = 1.0 - smoothstep(0.15, 0.92, uNight);
        vec3 sunLit = uSunColor * (wrapDiff * (0.28 + 0.72 * ao) + silkSpec) + subsurface * uSunColor;
        vec3 skyLit = uSkyAmbient * (0.24 + 0.76 * ao);

        vec3 rimHue = mix(mix(albedo, uSunColor, 0.42), mix(uThemeSecondary, uThemePrimary, 0.45), uNight * 0.8);
        vec3 velvetRim = rimHue * fresnel * (0.24 + 0.26 * uNight) * (0.4 + 0.6 * ao);

        vec3 litColor = albedo * (sunLit * (0.28 + 0.76 * dayFactor) + skyLit * 0.9) + velvetRim + subsurface * 0.18 * uNight;

        // Every rose awakens its warm fairy-light lantern heart at its own moment as dusk falls
        float awaken = smoothstep(0.0, 1.0, (uNight - 0.08 - vSeed * 0.46) / 0.36);
        float flicker = 0.86 + 0.14 * sin(uTime * 2.3 + vSeed * 31.4) * cos(uTime * 1.3 + vSeed * 17.0);
        float innerHeart = (1.0 - smoothstep(0.0, 0.66, s)) * (1.0 - 0.58 * vUv.x);
        float heartGlowMask = pow(max(0.0, innerHeart), 1.35) * 1.45 + thin * 0.12 * (1.0 - s * 0.5);
        vec3 lanternHue = mix(vGlowTint, mix(albedo * vGlowTint * 1.6, uThemePrimary, 0.25), 0.45);
        vec3 nightLantern = lanternHue * awaken * flicker * heartGlowMask * 1.32;

        vec3 finalColor = litColor + nightLantern;

        // Atmospheric horizon mist blend + hard HDR anti-flash clamp
        float dist = length(cameraPosition - vWorldPos);
        float fogAmt = 1.0 - exp(-pow(dist * uFogDensity, 1.65));
        finalColor = mix(finalColor, uFogColor, clamp(fogAmt, 0.0, 0.94));
        finalColor = clamp(finalColor, 0.0, 1.55);

        gl_FragColor = vec4(finalColor, 1.0);
      }
    `,
  });
}

/**
 * Builds the 5 pointed green calyx sepals & receptacle hip cradling the underside of a rose bloom.
 */
export function buildCalyxGeometry(radius = 1.0) {
  const sepalCount = 5;
  const uSteps = 6;
  const vSteps = 5;
  const positions = [];
  const normals = [];
  const indices = [];

  for (let s = 0; s < sepalCount; s++) {
    const az = (s / sepalCount) * TAU + 0.3;
    const baseIdx = positions.length / 3;

    for (let iu = 0; iu < uSteps; iu++) {
      const u = iu / (uSteps - 1);
      const r = radius * (0.14 + 0.72 * u);
      const y = radius * (-0.06 - 0.16 * Math.sin(u * Math.PI * 1.15) - 0.12 * u * u);
      const halfW = radius * 0.17 * (1.0 - Math.pow(u, 1.45)) * (0.4 + 0.6 * smoothstep(0, 0.25, u));

      for (let iv = 0; iv < vSteps; iv++) {
        const v = (iv / (vSteps - 1)) * 2 - 1;
        const theta = az + (halfW * v) / Math.max(0.12, r);
        const cupY = y + 0.03 * radius * v * v;
        positions.push(r * Math.cos(theta), cupY, r * Math.sin(theta));
        normals.push(Math.cos(theta) * 0.35, -0.85, Math.sin(theta) * 0.35);
      }
    }

    for (let iu = 0; iu < uSteps - 1; iu++) {
      for (let iv = 0; iv < vSteps - 1; iv++) {
        const a = baseIdx + iu * vSteps + iv;
        const b = a + 1;
        const c = a + vSteps;
        const d = c + 1;
        indices.push(a, b, c, b, d, c);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a serratedrose leaflet geometry with arched midrib and marginal teeth.
 */
export function buildRoseLeafGeometry(length = 0.55, width = 0.3) {
  const uSteps = 9;
  const vSteps = 7;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iu = 0; iu < uSteps; iu++) {
    const u = iu / (uSteps - 1);
    const profile = Math.sin(Math.pow(u, 0.78) * Math.PI);
    const serration = 1.0 + 0.07 * Math.sin(u * Math.PI * 12.0) * smoothstep(0.15, 0.9, u);
    const halfW = width * 0.5 * profile * serration;
    const archY = Math.sin(u * Math.PI) * length * 0.14 - Math.pow(u, 2.2) * length * 0.16;

    for (let iv = 0; iv < vSteps; iv++) {
      const v = (iv / (vSteps - 1)) * 2 - 1;
      const foldY = Math.abs(v) * halfW * 0.24;
      positions.push(v * halfW, archY + foldY, u * length);
      uvs.push(u, v * 0.5 + 0.5);
    }
  }

  for (let iu = 0; iu < uSteps - 1; iu++) {
    for (let iv = 0; iv < vSteps - 1; iv++) {
      const a = iu * vSteps + iv;
      const b = a + 1;
      const c = a + vSteps;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the hero centerpiece rose bouquet — 27 hand-arranged sculptural roses across all 5
 * varieties, nestled with curved thorny stems, compound rose foliage, delicate baby's breath
 * clouds, fern fronds, and a translucent shimmering organza ribbon bow (honoring butterfly_blossoms.py).
 */
export function buildHeroRoseSanctuary(sharedUniforms, textures = {}) {
  const group = new THREE.Group();
  const bouquetInteractiveTargets = [];

  const petalMaterial = createRosePetalMaterial(sharedUniforms, {
    instanced: false,
    petalNormalMap: textures.petalNormalMap || null,
  });

  const foliageMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#284c23'),
    normalMap: textures.leafNormalMap || null,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.46,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });

  const stemMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#325429'),
    roughness: 0.62,
    metalness: 0.03,
  });

  // Sculpted Alabaster & Mossy Pedestal Base on the Sanctuary Island (receives soft shadows!)
  const pedestalMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#e9dfd5'),
    normalMap: textures.stoneNormalMap || null,
    normalScale: new THREE.Vector2(0.5, 0.5),
    roughness: 0.55,
    metalness: 0.05,
  });
  const urnBase = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.68, 0.28, 24), pedestalMat);
  urnBase.position.y = 0.12;
  urnBase.castShadow = true;
  urnBase.receiveShadow = true;
  group.add(urnBase);

  const thornGeo = new THREE.ConeGeometry(0.014, 0.055, 5);
  thornGeo.rotateX(Math.PI * 0.5);
  const leafGeo = buildRoseLeafGeometry(0.36, 0.21);
  const calyxGeo = buildCalyxGeometry(0.38);

  // Arrange 27 hero roses in a lush domed architectural bouquet around (0, 1.35, 0)
  const knotPos = new THREE.Vector3(0, 0.72, 0);
  const rng = mulberry32(20261229);

  const heroSpecs = [
    // Crown center blooms (all 5 varieties represented prominently at the top/front!)
    { varietyIdx: 0, r: 0.0, angle: 0.0, y: 1.72, size: 0.44, tilt: 0.1 },
    { varietyIdx: 1, r: 0.52, angle: 0.35, y: 1.63, size: 0.43, tilt: 0.32 },
    { varietyIdx: 2, r: 0.54, angle: 1.62, y: 1.62, size: 0.42, tilt: 0.33 },
    { varietyIdx: 3, r: 0.53, angle: 2.88, y: 1.61, size: 0.4, tilt: 0.32 },
    { varietyIdx: 4, r: 0.54, angle: 4.15, y: 1.63, size: 0.41, tilt: 0.34 },
    { varietyIdx: 0, r: 0.52, angle: 5.38, y: 1.64, size: 0.42, tilt: 0.31 },
  ];

  // Middle & lower dome rings (21 more lush roses across all 5 cultivars)
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * TAU + 0.22 + (rng() - 0.5) * 0.14;
    heroSpecs.push({
      varietyIdx: i % ROSE_VARIETIES.length,
      r: 0.96 + (rng() - 0.5) * 0.12,
      angle,
      y: 1.42 + (rng() - 0.5) * 0.09,
      size: 0.38 + rng() * 0.06,
      tilt: 0.56 + rng() * 0.1,
    });
  }
  for (let i = 0; i < 11; i++) {
    const angle = (i / 11) * TAU + 0.5 + (rng() - 0.5) * 0.15;
    heroSpecs.push({
      varietyIdx: (i + 2) % ROSE_VARIETIES.length,
      r: 1.34 + (rng() - 0.5) * 0.14,
      angle,
      y: 1.15 + (rng() - 0.5) * 0.1,
      size: 0.34 + rng() * 0.07,
      tilt: 0.82 + rng() * 0.12,
    });
  }

  heroSpecs.forEach((spec, idx) => {
    const variety = ROSE_VARIETIES[spec.varietyIdx];
    const headPos = new THREE.Vector3(
      Math.cos(spec.angle) * spec.r,
      spec.y,
      Math.sin(spec.angle) * spec.r
    );

    // Outward normal axis of the dome
    const axis = new THREE.Vector3(
      Math.cos(spec.angle) * Math.sin(spec.tilt),
      Math.cos(spec.tilt),
      Math.sin(spec.angle) * Math.sin(spec.tilt)
    ).normalize();

    const roseGeo = buildRoseHeadGeometry(variety, {
      detail: 'high',
      seed: 500 + idx * 37,
      openness: 0.86 + rng() * 0.24,
      radius: spec.size,
    });

    // Unique staggered awakening seed per hero rose so they light up one by one at dusk
    const mat = createRosePetalMaterial(sharedUniforms, {
      instanced: false,
      glowColor: variety.glow,
      heroSeed: (idx * 0.137) % 1.0,
      petalNormalMap: textures.petalNormalMap || null,
    });
    const roseMesh = new THREE.Mesh(roseGeo, mat);
    roseMesh.position.copy(headPos);
    roseMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis);
    roseMesh.castShadow = true;
    roseMesh.receiveShadow = true;
    roseMesh.userData = {
      isHeroRose: true,
      variety,
    };
    group.add(roseMesh);
    bouquetInteractiveTargets.push(roseMesh);

    // Green calyx sepals & hip underneath each rose head
    const calyx = new THREE.Mesh(calyxGeo, foliageMat);
    calyx.scale.setScalar(spec.size / 0.38);
    calyx.position.copy(headPos);
    calyx.quaternion.copy(roseMesh.quaternion);
    calyx.castShadow = true;
    group.add(calyx);

    // Graceful curved stem passing through the ribbon knot down to the mossy pedestal/earth
    const neck = headPos.clone().addScaledVector(axis, -0.26);
    const tie = knotPos
      .clone()
      .add(new THREE.Vector3(Math.cos(spec.angle) * 0.08, 0, Math.sin(spec.angle) * 0.08));
    const foot = new THREE.Vector3(
      -Math.cos(spec.angle) * (0.18 + rng() * 0.22),
      0.02,
      -Math.sin(spec.angle) * (0.18 + rng() * 0.22)
    );

    const stemCurve = new THREE.CatmullRomCurve3([
      foot,
      foot.clone().lerp(tie, 0.5),
      tie,
      tie.clone().lerp(neck, 0.55),
      neck,
      headPos.clone().addScaledVector(axis, -0.05),
    ]);

    const stemGeo = new THREE.TubeGeometry(stemCurve, 22, 0.022, 7, false);
    const stemMesh = new THREE.Mesh(stemGeo, stemMat);
    stemMesh.castShadow = true;
    stemMesh.receiveShadow = true;
    group.add(stemMesh);

    // Thorns along stem
    for (let t = 0.22; t < 0.85; t += 0.21) {
      const pt = stemCurve.getPoint(t);
      const tan = stemCurve.getTangent(t);
      const thorn = new THREE.Mesh(thornGeo, stemMat);
      thorn.position.copy(pt);
      const outDir = new THREE.Vector3(Math.cos(t * 25 + idx), 0.15, Math.sin(t * 25 + idx))
        .cross(tan)
        .normalize();
      thorn.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), outDir);
      group.add(thorn);
    }

    // Compound rose leaves framing outer blooms
    if (spec.r > 0.45) {
      for (let l = 0; l < 2; l++) {
        const lt = 0.68 + l * 0.14;
        const lPos = stemCurve.getPoint(lt);
        const leafGroup = new THREE.Group();
        leafGroup.position.copy(lPos);

        const outYaw = spec.angle + (l === 0 ? -0.42 : 0.42);
        leafGroup.rotation.set(0.35 + l * 0.15, -outYaw + Math.PI * 0.5, (rng() - 0.5) * 0.3);

        // Terminal leaflet + 2 lateral leaflets (classic pinnate rose leaf!)
        const terminal = new THREE.Mesh(leafGeo, foliageMat);
        terminal.castShadow = true;
        terminal.receiveShadow = true;
        leafGroup.add(terminal);

        for (const side of [-1, 1]) {
          const lateral = new THREE.Mesh(leafGeo, foliageMat);
          lateral.scale.setScalar(0.74);
          lateral.position.set(side * 0.05, 0.01, 0.06);
          lateral.rotation.y = side * 0.72;
          lateral.rotation.z = -side * 0.18;
          lateral.castShadow = true;
          lateral.receiveShadow = true;
          leafGroup.add(lateral);
        }
        group.add(leafGroup);
      }
    }
  });

  // Delicate Baby's Breath (Gypsophila) tiny starry white blossoms around the outer collar
  const gypsoPositions = [];
  for (let g = 0; g < 150; g++) {
    const theta = rng() * TAU;
    const rad = 0.85 + Math.pow(rng(), 0.7) * 0.78;
    const domeY =
      1.02 +
      Math.sqrt(Math.max(0.02, 1.0 - Math.pow(rad / 1.7, 2))) * 0.62 +
      (rng() - 0.5) * 0.12;
    gypsoPositions.push(Math.cos(theta) * rad, domeY, Math.sin(theta) * rad);
  }
  const gypsoBaseGeo = new THREE.SphereGeometry(0.014, 6, 5);
  const gypsoMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#fffaf2'),
    emissive: new THREE.Color('#ffdca8'),
    emissiveIntensity: 0.22,
    roughness: 0.45,
  });
  const gypsoInst = new THREE.InstancedMesh(gypsoBaseGeo, gypsoMat, gypsoPositions.length / 3);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < gypsoPositions.length / 3; i++) {
    dummy.position.set(
      gypsoPositions[i * 3],
      gypsoPositions[i * 3 + 1],
      gypsoPositions[i * 3 + 2]
    );
    dummy.scale.setScalar(0.65 + rng() * 0.75);
    dummy.rotation.set(rng() * TAU, rng() * TAU, rng() * TAU);
    dummy.updateMatrix();
    gypsoInst.setMatrixAt(i, dummy.matrix);
  }
  gypsoInst.instanceMatrix.needsUpdate = true;
  group.add(gypsoInst);

  // Sheer shimmering Organza Ribbon Bow around the bouquet waist (directly inspired by butterfly_blossoms.py!)
  const organzaGroup = buildOrganzaRibbonBow(knotPos, sharedUniforms);
  group.add(organzaGroup);

  return {
    group,
    petalMaterial,
    gypsoMat,
    interactiveTargets: bouquetInteractiveTargets,
  };
}

/**
 * 3D translucent silk-organza bow & flowing ribbon tails with golden specular sheen.
 */
function buildOrganzaRibbonBow(knotPos, sharedUniforms) {
  const bowGroup = new THREE.Group();
  bowGroup.position.copy(knotPos);

  const organzaMat = new THREE.ShaderMaterial({
    uniforms: {
      ...sharedUniforms,
      uRibbonColor: { value: new THREE.Color('#f7e2ce') },
      uGoldTint: { value: new THREE.Color('#ffe6c2') },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uWindStrength;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vWorldPos;

      void main() {
        vUv = uv;
        vec3 pos = position;
        // Flowing silk wave along ribbon tails
        float tailFree = smoothstep(0.12, 1.0, uv.x);
        pos.z += sin(uTime * 2.1 + uv.x * 6.5 + uv.y * 2.0) * 0.045 * tailFree * uWindStrength;
        pos.x += cos(uTime * 1.6 + uv.x * 4.5) * 0.025 * tailFree * uWindStrength;

        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uRibbonColor;
      uniform vec3 uGoldTint;
      uniform vec3 uSunDir;
      uniform float uNight;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vWorldPos;

      void main() {
        vec3 N = normalize(vNormal);
        if (!gl_FrontFacing) N = -N;
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);
        vec3 H = normalize(L + V);

        float fresnel = pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 2.0);
        float hem = smoothstep(0.84, 1.0, abs(vUv.y - 0.5) * 2.0);
        float sheenBand = exp(-pow((vUv.x - 0.62) / 0.14, 2.0));
        float spec = pow(clamp(dot(N, H), 0.0, 1.0), 28.0);

        float alpha = clamp(0.28 + 0.42 * fresnel + 0.48 * hem + 0.15 * sheenBand, 0.0, 0.9);
        vec3 col = uRibbonColor * (0.65 + 0.45 * clamp(dot(N, L) * 0.5 + 0.5, 0.0, 1.0));
        col += uGoldTint * (spec * 0.95 + sheenBand * 0.35 + fresnel * 0.35);
        col *= mix(1.0, 0.78, uNight * 0.55);
        col += uGoldTint * uNight * 0.22 * (hem + fresnel);

        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  // Knot wrap
  const knotGeo = new THREE.TorusGeometry(0.15, 0.065, 14, 28);
  knotGeo.rotateX(Math.PI * 0.5);
  knotGeo.scale(1.1, 0.85, 1.1);
  const knotMesh = new THREE.Mesh(knotGeo, organzaMat);
  bowGroup.add(knotMesh);

  // Two airy organza bow loops + two cascading ribbon tails facing forward (+Z)
  for (const side of [-1, 1]) {
    // Bow loop (sculpted prominently at bouquet waist so it catches golden light cleanly)
    const loopGeo = buildRibbonPatchGeometry((u, v) => {
      const loopAngle = u * Math.PI;
      const reach = Math.sin(loopAngle) * 0.92;
      const width = (0.14 + 0.24 * Math.sin(loopAngle)) * v;
      const fold = 0.04 * Math.sin(v * 6.0 + u * 3.0) * Math.sin(loopAngle);
      return new THREE.Vector3(
        side * (0.12 + reach * 0.96),
        0.06 + Math.sin(loopAngle * 2.0) * 0.12 + width * 0.85,
        0.55 + Math.sin(loopAngle) * 0.32 + fold
      );
    });
    bowGroup.add(new THREE.Mesh(loopGeo, organzaMat));

    // Flowing ribbon tail
    const tailGeo = buildRibbonPatchGeometry((u, v) => {
      const width = (0.11 + 0.15 * smoothstep(0.0, 0.5, u)) * v;
      const ripple = 0.055 * Math.sin(u * 8.5 + side) * smoothstep(0.08, 0.5, u);
      return new THREE.Vector3(
        side * (0.12 + u * 0.52 + 0.07 * Math.sin(u * 4.2)) + width * 0.76,
        -u * 0.72 + 0.04 * Math.cos(u * 5.0),
        0.56 + u * 0.46 + ripple + width * 0.3
      );
    });
    bowGroup.add(new THREE.Mesh(tailGeo, organzaMat));
  }

  return bowGroup;
}

function buildRibbonPatchGeometry(evalFn, uSegs = 28, vSegs = 12) {
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iu = 0; iu <= uSegs; iu++) {
    const u = iu / uSegs;
    for (let iv = 0; iv <= vSegs; iv++) {
      const v = (iv / vSegs) * 2 - 1;
      const p = evalFn(u, v);
      positions.push(p.x, p.y, p.z);
      uvs.push(u, iv / vSegs);
    }
  }

  const row = vSegs + 1;
  for (let iu = 0; iu < uSegs; iu++) {
    for (let iv = 0; iv < vSegs; iv++) {
      const a = iu * row + iv;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
