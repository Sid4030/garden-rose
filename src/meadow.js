import * as THREE from 'three';
import { ROSE_VARIETIES, buildRoseHeadGeometry, createRosePetalMaterial } from './roses.js';

const TAU = Math.PI * 2;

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
 * Rolling romantic valley heightfield with a mossy central sanctuary island (r < 2.05m)
 * surrounded by a crystal reflection pool moat (2.05m < r < 5.38m).
 */
export function terrainHeight(x, z) {
  const r = Math.hypot(x, z);
  if (r < 2.15) {
    // Gently domed mossy sanctuary island rising out of the mirror pond
    return (
      0.07 * (1.0 - THREE.MathUtils.smoothstep(r, 1.35, 2.05)) -
      0.5 * THREE.MathUtils.smoothstep(r, 1.86, 2.15)
    );
  }
  if (r < 5.38) {
    // Shallow submerged pool basin
    return -0.48 + 0.48 * THREE.MathUtils.smoothstep(r, 4.95, 5.38);
  }

  const centerFlat = Math.min(1.0, Math.max(0.0, (r - 5.4) / 6.5));
  const hills =
    (Math.sin(x * 0.095 + 0.4) * Math.cos(z * 0.085 - 0.3) * 1.15 +
      Math.sin(x * 0.22 - z * 0.17) * 0.32 +
      Math.sin(x * 0.65 + z * 0.58) * 0.07) *
    centerFlat;
  const bowl = Math.pow(Math.max(0, r - 13.0) * 0.032, 1.55);
  return hills + bowl;
}

/**
 * Winding garden footpath leading from z = +28 gently toward the reflection-pool stepping stones.
 */
export function pathCenterX(z) {
  return Math.sin(z * 0.19) * 1.35 * Math.min(1.0, Math.max(0.0, (z - 5.2) / 5.0));
}

export function distanceToPath(x, z) {
  if (z < 1.8 || z > 32.0) return 999.0;
  return Math.abs(x - pathCenterX(z));
}

/**
 * Parametric heart contour value around the central sanctuary & mirror pond (visible from the sky!).
 */
export function heartRingMetric(x, z) {
  const nx = x / 7.4;
  const nz = -(z - 1.0) / 7.0 + 0.18;
  const a = nx * nx + nz * nz - 1.0;
  return a * a * a - nx * nx * nz * nz * nz;
}

/**
 * Builds the velvety mossy meadow & sanctuary island ground mesh with normal mapping,
 * shoreline ambient occlusion, and real PCFSoftShadowMap reception.
 */
export function createGroundMesh(sharedUniforms, textures = {}) {
  const size = 130;
  const segs = 168;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI * 0.5);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cBase = new THREE.Color('#c9d0bd');
  const cRich = new THREE.Color('#95ab82');
  const cPath = new THREE.Color('#8f7f6c');
  const cContactAO = new THREE.Color('#2a3126');
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = terrainHeight(x, z);
    pos.setY(i, y);

    const r = Math.hypot(x, z);
    const pDist = distanceToPath(x, z);
    const pathBlend = 1.0 - THREE.MathUtils.smoothstep(pDist, 0.45, 1.35);
    const noise = Math.sin(x * 0.42) * Math.cos(z * 0.38) * 0.5 + 0.5;
    // Contact ambient occlusion under the central rose urn & around wet fountain banks
    const centerAO = 0.55 * (1.0 - THREE.MathUtils.smoothstep(r, 0.35, 1.48));
    const bankWet =
      r > 5.0 && r < 6.1 ? 0.32 * (1.0 - Math.abs(r - 5.5) / 0.6) : 0.0;

    tmp
      .copy(cBase)
      .lerp(cRich, noise * 0.55)
      .lerp(cPath, pathBlend * 0.65)
      .lerp(cContactAO, Math.min(0.75, centerAO + bankWet));

    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    map: textures.groundAlbedoMap || null,
    vertexColors: true,
    normalMap: textures.groundNormalMap || textures.stoneNormalMap || null,
    normalScale: new THREE.Vector2(0.92, 0.92),
    roughnessMap: textures.groundRoughnessMap || null,
    roughness: 0.92,
    metalness: 0.03,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * 155,000+ GPU-instanced grass blades grown in natural tufts across the sanctuary island
 * and valley hills, framing the crystal reflection pool and winding footpath.
 */
export function createGrassMeadow(sharedUniforms, bladeCount = 155000) {
  const segs = 4;
  const positions = [];
  const uvs = [];
  const indices = [];
  const baseHalfW = 0.032;

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const w = baseHalfW * (1.0 - t * 0.88);
    if (i < segs) {
      positions.push(-w, t, 0, w, t, 0);
      uvs.push(0, t, 1, t);
    } else {
      positions.push(0, 1.0, 0);
      uvs.push(0.5, 1.0);
    }
  }

  for (let i = 0; i < segs - 1; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, b, c, b, d, c);
  }
  const lastBase = (segs - 1) * 2;
  indices.push(lastBase, lastBase + 1, lastBase + 2);

  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);

  const offsets = new Float32Array(bladeCount * 3);
  const bladeProps = new Float32Array(bladeCount * 4);
  const bladeTints = new Float32Array(bladeCount * 3);

  const palette = [
    new THREE.Color('#3e6b2c'),
    new THREE.Color('#5a8232'),
    new THREE.Color('#2d5424'),
    new THREE.Color('#78893c'),
  ];
  const tmpCol = new THREE.Color();
  const rng = mulberry32(88421);

  const bladesPerTuft = 22;
  const tuftCount = Math.ceil(bladeCount / bladesPerTuft);
  let placed = 0;

  for (let t = 0; t < tuftCount && placed < bladeCount; t++) {
    const rad = 0.72 + Math.pow(rng(), 0.76) * 29.5;
    const theta = rng() * TAU;
    const tx = Math.cos(theta) * rad;
    const tz = Math.sin(theta) * rad + 2.6;

    // Keep open crystal reflection pool ring (1.88 < rPond < 5.48) & footpath center clear!
    const rPond = Math.hypot(tx, tz);
    if (rPond > 1.88 && rPond < 5.48) continue;
    const pDist = distanceToPath(tx, tz);
    if (pDist < 0.58 && rng() < 0.86) continue;
    if (rPond < 0.92 && rng() < 0.72) continue;

    const tuftH = (rPond < 2.0 ? 0.26 : 0.36) + rng() * 0.34;
    const tuftColor = palette[Math.floor(rng() * palette.length)];

    for (let b = 0; b < bladesPerTuft && placed < bladeCount; b++) {
      const jitterR = rng() * 0.38;
      const jitterA = rng() * TAU;
      const bx = tx + Math.cos(jitterA) * jitterR;
      const bz = tz + Math.sin(jitterA) * jitterR;
      const br = Math.hypot(bx, bz);
      if (br > 1.9 && br < 5.46) continue;
      const by = terrainHeight(bx, bz);

      offsets[placed * 3] = bx;
      offsets[placed * 3 + 1] = by;
      offsets[placed * 3 + 2] = bz;

      const pathShorten = pDist < 1.1 ? 0.55 + 0.45 * (pDist / 1.1) : 1.0;
      bladeProps[placed * 4] = tuftH * (0.6 + rng() * 0.65) * pathShorten;
      bladeProps[placed * 4 + 1] = 0.16 + rng() * 0.52;
      bladeProps[placed * 4 + 2] = rng() * TAU;
      bladeProps[placed * 4 + 3] = rng() * TAU;

      tmpCol.copy(tuftColor).offsetHSL((rng() - 0.5) * 0.04, 0, (rng() - 0.5) * 0.07);
      bladeTints[placed * 3] = tmpCol.r;
      bladeTints[placed * 3 + 1] = tmpCol.g;
      bladeTints[placed * 3 + 2] = tmpCol.b;

      placed++;
    }
  }

  geo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offsets, 3));
  geo.setAttribute('aBlade', new THREE.InstancedBufferAttribute(bladeProps, 4));
  geo.setAttribute('aTint', new THREE.InstancedBufferAttribute(bladeTints, 3));
  geo.instanceCount = placed;

  const mat = new THREE.ShaderMaterial({
    uniforms: { ...sharedUniforms },
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec3 aOffset;
      attribute vec4 aBlade;
      attribute vec3 aTint;

      uniform float uTime;
      uniform float uWindStrength;

      varying vec3 vTint;
      varying float vH;
      varying vec3 vWorldPos;

      void main() {
        vTint = aTint;
        float h = uv.y;
        vH = h;

        float bladeHeight = aBlade.x;
        float lean = aBlade.y;
        float yaw = aBlade.z;
        float phase = aBlade.w;

        // Multi-octave procedural FBM wind gusts sweeping across the grass valley
        float gust = sin(aOffset.x * 0.24 + aOffset.z * 0.19 - uTime * 1.65) * 0.5 +
                     sin(aOffset.x * 0.6 - uTime * 2.4 + phase) * 0.25;
        float totalBend = (lean + gust * 0.36 * uWindStrength) * h * h;

        vec3 p = position;
        p.y *= bladeHeight;
        p.z += totalBend * bladeHeight;
        p.y -= totalBend * totalBend * 0.24 * bladeHeight;

        float cy = cos(yaw);
        float sy = sin(yaw);
        vec3 rotP = vec3(p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy);

        vec3 worldP = aOffset + rotP;
        vWorldPos = worldP;

        gl_Position = projectionMatrix * viewMatrix * vec4(worldP, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyAmbient;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform float uNight;
      uniform vec3 uThemePrimary;
      uniform vec3 uThemeSecondary;

      varying vec3 vTint;
      varying float vH;
      varying vec3 vWorldPos;

      void main() {
        vec3 L = normalize(uSunDir);
        vec3 V = normalize(cameraPosition - vWorldPos);

        // Root ambient occlusion + subsurface backlit grass tips + grazing Fresnel rim
        float ao = mix(0.24, 1.1, smoothstep(0.0, 0.85, vH));
        float sssGlow = pow(clamp(dot(V, -L) * 0.5 + 0.5, 0.0, 1.0), 2.5) * vH;
        float dayF = 1.0 - smoothstep(0.12, 0.92, uNight);

        vec3 base = mix(vTint * 0.68, vTint * vec3(1.18, 1.12, 0.88), vH * 0.65);
        vec3 lit = base * (uSunColor * (0.45 + 0.68 * sssGlow) * (0.22 + 0.95 * dayF) + uSkyAmbient * 0.95) * ao;

        // Subtle heavenly moonlit theme shimmer across grass tips at night
        float nightShimmer = uNight * vH * (0.14 + 0.14 * sin(vWorldPos.x * 1.7 + vWorldPos.z * 1.9));
        lit += mix(uThemeSecondary, uThemePrimary, 0.45) * max(0.0, nightShimmer) * 0.42;

        float dist = length(cameraPosition - vWorldPos);
        float fogAmt = 1.0 - exp(-pow(dist * uFogDensity, 1.65));
        lit = mix(lit, uFogColor, clamp(fogAmt, 0.0, 0.95));

        gl_FragColor = vec4(clamp(lit, 0.0, 1.45), 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return mesh;
}

/**
 * Plants 2,750 real 3D normal-mapped garden roses across all 5 varieties throughout the valley,
 * forming a luminous Heart Garland around the Crystal Reflection Pool & lush pathside borders.
 */
export function createMeadowRoses(sharedUniforms, textures = {}) {
  const group = new THREE.Group();
  const rng = mulberry32(77123);
  const placementsByVariety = ROSE_VARIETIES.map(() => []);

  // Zone 1: Living Heart Garland cradling the outer shore of the Crystal Reflection Pool!
  let heartPlaced = 0;
  let attempts = 0;
  while (heartPlaced < 540 && attempts < 28000) {
    attempts++;
    const x = (rng() - 0.5) * 18.5;
    const z = (rng() - 0.5) * 17.5 + 1.0;
    const rPond = Math.hypot(x, z);
    if (rPond > 1.82 && rPond < 5.52) continue;
    if (distanceToPath(x, z) < 0.75) continue;

    const hVal = Math.abs(heartRingMetric(x, z));
    if (hVal < 0.16 + rng() * 0.16) {
      const pick = rng();
      const vIdx = pick < 0.3 ? 3 : pick < 0.58 ? 2 : pick < 0.8 ? 1 : pick < 0.92 ? 0 : 4;
      placementsByVariety[vIdx].push({
        x,
        z,
        scale: 0.24 + rng() * 0.14,
        tilt: 0.25 + rng() * 0.18,
      });
      heartPlaced++;
    }
  }

  // Zone 2: Lush rose borders along the winding footpath leading to the stepping stones
  for (let i = 0; i < 620; i++) {
    const z = 5.58 + Math.pow(rng(), 0.85) * 21.0;
    const side = rng() < 0.5 ? -1 : 1;
    const offset = 0.72 + Math.pow(rng(), 1.4) * 3.4;
    const x = pathCenterX(z) + side * offset;
    if (Math.hypot(x, z) < 5.52) continue;
    const vIdx = Math.floor(rng() * ROSE_VARIETIES.length);
    placementsByVariety[vIdx].push({
      x,
      z,
      scale: 0.22 + rng() * 0.16,
      tilt: 0.32 + rng() * 0.2,
    });
  }

  // Zone 3: Endless blooming valley meadow
  for (let i = 0; i < 1620; i++) {
    const rad = 5.65 + Math.pow(rng(), 0.74) * 35.0;
    const theta = rng() * TAU;
    const x = Math.cos(theta) * rad;
    const z = Math.sin(theta) * rad + 2.8;
    const rPond = Math.hypot(x, z);
    if (rPond < 5.55) continue;
    if (distanceToPath(x, z) < 0.75) continue;

    const drift = Math.sin(x * 0.18) + Math.cos(z * 0.16);
    const baseIdx = Math.abs(Math.floor((drift + 2.5) * 1.7 + rng() * 1.8)) % ROSE_VARIETIES.length;
    placementsByVariety[baseIdx].push({
      x,
      z,
      scale: 0.2 + rng() * 0.17,
      tilt: 0.28 + rng() * 0.25,
    });
  }

  const totalMeadowRoses = placementsByVariety.reduce((acc, arr) => acc + arr.length, 0);
  const stemGeo = new THREE.CylinderGeometry(0.014, 0.02, 1.0, 5, 1);
  stemGeo.translate(0, -0.5, 0);
  const stemMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#345828'),
    roughness: 0.7,
  });
  const stemInst = new THREE.InstancedMesh(stemGeo, stemMat, totalMeadowRoses);
  let stemCursor = 0;

  const dummy = new THREE.Object3D();
  const stemDummy = new THREE.Object3D();

  ROSE_VARIETIES.forEach((variety, vIdx) => {
    const list = placementsByVariety[vIdx];
    if (!list.length) return;

    const geo = buildRoseHeadGeometry(variety, {
      detail: 'meadow',
      seed: 900 + vIdx * 131,
      openness: 0.96,
      radius: 1.0,
    });

    const seeds = new Float32Array(list.length);
    const glowTints = new Float32Array(list.length * 3);

    const mat = createRosePetalMaterial(sharedUniforms, {
      instanced: true,
      glowColor: variety.glow,
      petalNormalMap: textures.petalNormalMap || null,
    });

    const instMesh = new THREE.InstancedMesh(geo, mat, list.length);

    list.forEach((item, idx) => {
      const groundY = terrainHeight(item.x, item.z);
      const stemHeight = 0.42 + rng() * 0.36;
      const headY = groundY + stemHeight;

      dummy.position.set(item.x, headY, item.z);
      dummy.rotation.set(
        (rng() - 0.5) * item.tilt,
        rng() * TAU,
        (rng() - 0.5) * item.tilt
      );
      dummy.scale.setScalar(item.scale);
      dummy.updateMatrix();
      instMesh.setMatrixAt(idx, dummy.matrix);

      seeds[idx] = rng();
      glowTints[idx * 3] = variety.glow.r;
      glowTints[idx * 3 + 1] = variety.glow.g;
      glowTints[idx * 3 + 2] = variety.glow.b;

      stemDummy.position.set(item.x, headY, item.z);
      stemDummy.rotation.set(dummy.rotation.x * 0.4, 0, dummy.rotation.z * 0.4);
      stemDummy.scale.set(1, stemHeight + 0.05, 1);
      stemDummy.updateMatrix();
      stemInst.setMatrixAt(stemCursor++, stemDummy.matrix);
    });

    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
    geo.setAttribute('aGlowTint', new THREE.InstancedBufferAttribute(glowTints, 3));
    instMesh.instanceMatrix.needsUpdate = true;
    group.add(instMesh);
  });

  stemInst.instanceMatrix.needsUpdate = true;
  group.add(stemInst);

  return { group, totalMeadowRoses };
}

/**
 * Full atmospheric Sky Dome transitioning seamlessly from Dreamy Pastel Golden Hour -> Rosé Dusk -> Starlit Heaven.
 */
export function createSkyDome(sharedUniforms) {
  const geo = new THREE.SphereGeometry(95, 48, 32);
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...sharedUniforms },
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uNight;
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uThemePrimary;
      uniform vec3 uThemeAccent;
      varying vec3 vDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      // Soft FBM cloud mist near horizon
      float skyNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      void main() {
        vec3 dir = normalize(vDir);
        float h = clamp(dir.y, -0.15, 1.0);

        // Dreamy Romantic Golden Hour Palette (18:50)
        vec3 dayHorizon = vec3(0.99, 0.69, 0.52);
        vec3 dayMid = mix(vec3(0.89, 0.58, 0.56), uThemePrimary * 0.85, 0.22);
        vec3 dayZenith = vec3(0.42, 0.44, 0.62);

        // Heavenly Rosé-Lavender Twilight Palette (19:35)
        vec3 duskHorizon = mix(vec3(0.94, 0.44, 0.54), uThemePrimary, 0.28);
        vec3 duskMid = mix(vec3(0.46, 0.26, 0.52), uThemeAccent * 0.6, 0.25);
        vec3 duskZenith = vec3(0.13, 0.13, 0.30);

        // Celestial Starlit Midnight Palette (20:15)
        vec3 nightHorizon = mix(vec3(0.14, 0.11, 0.26), uThemePrimary * 0.22, 0.35);
        vec3 nightMid = vec3(0.06, 0.07, 0.18);
        vec3 nightZenith = vec3(0.02, 0.025, 0.08);

        float duskT = smoothstep(0.0, 0.52, uNight);
        float deepNightT = smoothstep(0.45, 1.0, uNight);

        vec3 horizon = mix(mix(dayHorizon, duskHorizon, duskT), nightHorizon, deepNightT);
        vec3 mid = mix(mix(dayMid, duskMid, duskT), nightMid, deepNightT);
        vec3 zenith = mix(mix(dayZenith, duskZenith, duskT), nightZenith, deepNightT);

        vec3 sky = mix(horizon, mid, smoothstep(-0.02, 0.28, h));
        sky = mix(sky, zenith, smoothstep(0.24, 0.86, h));

        // Procedural drifting heavenly cloud wisps
        if (dir.y > 0.01) {
          vec2 cloudUv = dir.xz / (dir.y + 0.22) * 1.4 + vec2(uTime * 0.012, uTime * 0.006);
          float c = skyNoise(cloudUv) * 0.6 + skyNoise(cloudUv * 2.3) * 0.4;
          float cloudMask = smoothstep(0.52, 0.86, c) * smoothstep(0.01, 0.2, dir.y) * (1.0 - smoothstep(0.35, 0.78, dir.y));
          vec3 cloudTint = mix(vec3(1.0, 0.86, 0.80), mix(uThemePrimary, vec3(0.5, 0.55, 0.8), 0.5) * 0.55, uNight);
          sky = mix(sky, cloudTint, cloudMask * 0.32);
        }

        // Setting golden sun disc & soft atmospheric glow
        vec3 sunD = normalize(uSunDir);
        float sunCos = max(0.0, dot(dir, sunD));
        float sunHalo = pow(sunCos, 7.0) * 0.42 + pow(sunCos, 64.0) * 0.75;
        float sunDisc = smoothstep(0.9985, 0.9996, sunCos) * 2.1;
        float sunVis = 1.0 - smoothstep(0.15, 0.75, uNight);
        sky += vec3(1.0, 0.80, 0.54) * (sunHalo + sunDisc) * sunVis;

        // Soft distant mountain range silhouette along the horizon
        float ridgeAngle = atan(dir.z, dir.x);
        float ridge = 0.032 + 0.022 * sin(ridgeAngle * 5.0 + 0.7) + 0.013 * cos(ridgeAngle * 11.0) + 0.006 * sin(ridgeAngle * 23.0);
        float mountainMask = 1.0 - smoothstep(ridge - 0.008, ridge + 0.012, dir.y);
        vec3 mountainCol = mix(mix(vec3(0.54, 0.36, 0.40), vec3(0.24, 0.14, 0.28), duskT), vec3(0.04, 0.04, 0.10), deepNightT);
        sky = mix(sky, mountainCol, mountainMask * smoothstep(-0.12, 0.02, dir.y));

        // Twinkling starry night canopy
        if (uNight > 0.14 && dir.y > ridge + 0.01) {
          vec2 starUv = vec2(atan(dir.z, dir.x) * 42.0, dir.y * 78.0);
          vec2 cell = floor(starUv);
          vec2 f = fract(starUv) - 0.5;
          float rnd = hash(cell);
          if (rnd > 0.928) {
            vec2 starOffset = (vec2(hash(cell + 1.3), hash(cell + 7.1)) - 0.5) * 0.55;
            float d = length(f - starOffset);
            float twinkle = 0.55 + 0.45 * sin(uTime * (1.8 + rnd * 3.0) + rnd * 40.0);
            float starBright = smoothstep(0.14, 0.01, d) * twinkle;
            vec3 starHue = mix(vec3(1.0, 0.92, 0.84), mix(vec3(0.80, 0.88, 1.0), uThemePrimary, 0.35), fract(rnd * 31.7));
            sky += starHue * starBright * smoothstep(0.14, 0.82, uNight) * smoothstep(ridge, ridge + 0.15, dir.y) * 1.5;
          }
        }

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });

  return new THREE.Mesh(geo, mat);
}
