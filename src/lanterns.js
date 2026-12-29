import * as THREE from 'three';
import { ROSE_VARIETIES, buildRoseHeadGeometry } from './roses.js';
import { terrainHeight } from './meadow.js';

const TAU = Math.PI * 2;

/**
 * Inspired directly by the user's Tangled / Rapunzel reference video (ref2.mp4):
 * 1. Grounded Glowing Heart-Shaped Flower Bed seated directly on the mossy earth around the fountain pool!
 * 2. Mossy Stone Garden Terrace Lanterns firmly seated on the ground with warm flickering amber glass.
 * 3. Smoothly rising Animated Golden Paper Sky Lanterns launching from the garden perimeter into the sky
 *    (which also reflect warmly inside the planar mirror pond!).
 */
export function createStorybookLanternsAndGroundHeart(sharedUniforms, textures) {
  const group = new THREE.Group();

  // ---- 1. Grounded Glowing Heart-Shaped Flower Bed Seated Directly on Soil! ----
  const heartRoseGeoA = buildRoseHeadGeometry(ROSE_VARIETIES[0], {
    detail: 'meadow',
    seed: 2201,
    openness: 0.96,
    radius: 0.24,
  });
  const heartRoseGeoB = buildRoseHeadGeometry(ROSE_VARIETIES[2], {
    detail: 'meadow',
    seed: 2207,
    openness: 0.96,
    radius: 0.22,
  });
  const heartRoseGeoC = buildRoseHeadGeometry(ROSE_VARIETIES[4], {
    detail: 'meadow',
    seed: 2213,
    openness: 0.96,
    radius: 0.21,
  });

  const makeGroundHeartMat = (baseHex, glowHex) =>
    new THREE.ShaderMaterial({
      uniforms: {
        ...sharedUniforms,
        uBase: { value: new THREE.Color(baseHex) },
        uGlow: { value: new THREE.Color(glowHex) },
      },
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        varying vec3 vNormal;
        varying vec3 vWorldPos;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uBase;
        uniform vec3 uGlow;
        uniform float uTime;
        uniform float uNight;
        uniform vec3 uThemePrimary;
        varying vec3 vNormal;
        varying vec3 vWorldPos;
        varying vec2 vUv;
        void main() {
          vec3 N = normalize(vNormal);
          if (!gl_FrontFacing) N = -N;
          vec3 V = normalize(cameraPosition - vWorldPos);
          float fresnel = pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 2.3);
          float wave = 0.85 + 0.15 * sin(uTime * 1.9 + vWorldPos.x * 0.5 + vWorldPos.z * 0.5);
          vec3 col = mix(uBase, mix(uGlow, uThemePrimary, 0.24), 0.28 + 0.4 * fresnel);
          col *= mix(0.92, 1.15, uNight) * wave;
          col += uGlow * (0.28 + 0.36 * (1.0 - vUv.x)) * mix(0.45, 0.95, uNight);
          gl_FragColor = vec4(clamp(col, 0.0, 1.28), 1.0);
        }
      `,
    });

  const gMatA = makeGroundHeartMat('#e64d7c', '#ff8cb4');
  const gMatB = makeGroundHeartMat('#ffdbe8', '#ffc498');
  const gMatC = makeGroundHeartMat('#ffba48', '#ffe490');

  const mossBedMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#274720'),
    normalMap: textures.groundNormalMap || textures.stoneNormalMap || null,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughness: 0.92,
  });

  const bedDotGeo = new THREE.SphereGeometry(0.042, 8, 6);
  const bedDotMat = new THREE.MeshBasicMaterial({ color: '#ffdf9e' });

  // Place a GRAND unmistakable glowing heart-shaped flower border on the mossy ground (larger & elevated above grass so zero flowers hide it!)
  const outerHeartCount = 92;
  const stemMat = new THREE.MeshStandardMaterial({ color: '#2b4d22', roughness: 0.72 });
  const shortStemGeo = new THREE.CylinderGeometry(0.022, 0.032, 0.28, 6);
  const glowRibbonPts = [];

  for (let i = 0; i < outerHeartCount; i++) {
    const t = (i / outerHeartCount) * TAU;
    const rawX = (16 * Math.pow(Math.sin(t), 3)) / 16;
    const rawZ = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16;

    // Larger bold heart contour sweeping clearly around the fountain pool on solid soil!
    let px = rawX * 10.6;
    let pz = rawZ * 10.0 + 0.65;
    const distFromCenter = Math.hypot(px, pz);
    if (distFromCenter < 5.95) {
      const push = 6.0 / Math.max(0.1, distFromCenter);
      px *= push;
      pz *= push;
    }
    const gy = terrainHeight(px, pz);
    placeGroundedHeartBloom(px, gy, pz, i);
    glowRibbonPts.push(new THREE.Vector3(px, gy + 0.12, pz));
  }

  // Luminous soft golden fairy-light heart contour line resting along the mossy ground soil
  const ribbonCurve = new THREE.CatmullRomCurve3(glowRibbonPts, true);
  const ribbonGeo = new THREE.TubeGeometry(ribbonCurve, 140, 0.055, 6, true);
  const ribbonMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#ffbedb'),
    transparent: true,
    opacity: 0.72,
  });
  group.add(new THREE.Mesh(ribbonGeo, ribbonMat));

  function placeGroundedHeartBloom(x, gy, z, i) {
    // Elevated lush mossy bed tuft cushion so the glowing heart stands prominently ABOVE surrounding grass without disturbing existing flowers!
    const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.4, 0.18, 10), mossBedMat);
    cushion.position.set(x, gy + 0.06, z);
    cushion.receiveShadow = true;
    group.add(cushion);

    const stem = new THREE.Mesh(shortStemGeo, stemMat);
    stem.position.set(x, gy + 0.22, z);
    group.add(stem);

    const geo = i % 3 === 0 ? heartRoseGeoA : i % 3 === 1 ? heartRoseGeoB : heartRoseGeoC;
    const mat = i % 3 === 0 ? gMatA : i % 3 === 1 ? gMatB : gMatC;
    const bloom = new THREE.Mesh(geo, mat);
    const sc = 1.48 + (i % 3) * 0.18;
    bloom.scale.setScalar(sc);
    bloom.position.set(x, gy + 0.48, z);
    bloom.rotation.set(0.12 * Math.sin(i), i * 1.1, 0.12 * Math.cos(i));
    bloom.castShadow = true;
    group.add(bloom);

    // Warm fairy light bead nestled right beside every heart rose
    if (i % 2 === 0) {
      const lightDot = new THREE.Mesh(bedDotGeo, bedDotMat);
      lightDot.scale.setScalar(1.35);
      lightDot.position.set(x + Math.sin(i * 2.1) * 0.24, gy + 0.24, z + Math.cos(i * 2.1) * 0.24);
      group.add(lightDot);
    }
  }

  // ---- 2. Grounded Warm Mossy Stone Path/Poolside Garden Lanterns (echoing ref2.mp4!) ----
  const stoneMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#8e847b'),
    normalMap: textures.stoneNormalMap || null,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.78,
  });
  const lanternGlassMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ffda96'),
    emissive: new THREE.Color('#ff9d38'),
    emissiveIntensity: 1.35,
    roughness: 0.3,
  });

  const groundLanternCoords = [
    [-2.5, 5.75],
    [2.5, 5.75],
    [-5.6, 2.2],
    [5.6, 2.2],
    [-5.7, -2.5],
    [5.7, -2.5],
    [-2.8, -5.65],
    [2.8, -5.65],
  ];

  groundLanternCoords.forEach(([lx, lz]) => {
    const gy = terrainHeight(lx, lz);
    const lGroup = new THREE.Group();
    lGroup.position.set(lx, gy - 0.02, lz);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.18, 8), stoneMat);
    base.position.y = 0.09;
    base.castShadow = true;
    base.receiveShadow = true;
    lGroup.add(base);

    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.34, 8), stoneMat);
    post.position.y = 0.32;
    post.castShadow = true;
    lGroup.add(post);

    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.18, 6), lanternGlassMat);
    glass.position.y = 0.56;
    lGroup.add(glass);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.14, 6), stoneMat);
    roof.position.y = 0.71;
    roof.castShadow = true;
    lGroup.add(roof);

    // Subtle warm golden pool light illuminating surrounding soil & flowers
    const ptLight = new THREE.PointLight('#ffaa55', 0.9, 4.8, 2.0);
    ptLight.position.set(0, 0.58, 0);
    lGroup.add(ptLight);

    group.add(lGroup);
  });

  // ---- 3. Animated Tangled / Rapunzel Golden Paper Sky Lanterns Rising From the Garden Ground! ----
  const skyLanternCount = 26;
  const paperMat = new THREE.ShaderMaterial({
    uniforms: { ...sharedUniforms },
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uNight;
      varying vec2 vUv;
      void main() {
        // Warm glowing gradient hotter at candle bottom, softer golden amber at top rim
        float heat = pow(clamp(1.0 - vUv.y, 0.0, 1.0), 1.35);
        float flicker = 0.92 + 0.08 * sin(uTime * 5.2 + vUv.x * 12.0);
        vec3 baseCol = mix(vec3(0.95, 0.52, 0.16), vec3(1.0, 0.86, 0.42), heat);
        vec3 col = baseCol * mix(0.82, 1.18, uNight) * flicker;
        gl_FragColor = vec4(clamp(col, 0.0, 1.25), 1.0);
      }
    `,
  });

  const rimMat = new THREE.MeshBasicMaterial({ color: '#824618' });
  const lCylinderGeo = new THREE.CylinderGeometry(0.14, 0.105, 0.28, 12, 1, true);
  const lBottomGeo = new THREE.CircleGeometry(0.105, 12);
  const lRimGeo = new THREE.TorusGeometry(0.14, 0.008, 6, 16);

  const lanterns = [];
  for (let i = 0; i < skyLanternCount; i++) {
    const lMesh = new THREE.Group();
    const body = new THREE.Mesh(lCylinderGeo, paperMat);
    const bot = new THREE.Mesh(lBottomGeo, paperMat);
    bot.rotation.x = Math.PI * 0.5;
    bot.position.y = -0.14;
    const rim = new THREE.Mesh(lRimGeo, rimMat);
    rim.rotation.x = Math.PI * 0.5;
    rim.position.y = 0.14;
    lMesh.add(body, bot, rim);

    const ang = (i / skyLanternCount) * TAU + Math.sin(i * 3.1) * 0.18;
    const rad = 5.8 + (i % 5) * 2.1;
    const baseX = Math.cos(ang) * rad;
    const baseZ = Math.sin(ang) * rad - 1.2;

    const scale = 0.72 + (i % 4) * 0.22;
    lMesh.scale.setScalar(scale);
    group.add(lMesh);

    lanterns.push({
      mesh: lMesh,
      baseX,
      baseZ,
      startPhase: (i / skyLanternCount) * 1.0,
      speed: 0.045 + (i % 5) * 0.012,
      swayFreq: 0.65 + (i % 3) * 0.2,
      swayPhase: i * 1.7,
    });
  }

  function update(time) {
    // Animate golden lanterns gently launching straight up from the mossy garden ground
    for (const l of lanterns) {
      const cycle = (l.startPhase + time * l.speed) % 1.0;
      const groundY = terrainHeight(l.baseX, l.baseZ) + 0.35;
      const riseY = groundY + Math.pow(cycle, 0.92) * 13.5;
      const driftX = l.baseX + Math.sin(time * l.swayFreq + l.swayPhase) * (0.45 + cycle * 1.4);
      const driftZ = l.baseZ + Math.cos(time * l.swayFreq * 0.8 + l.swayPhase) * (0.35 + cycle * 0.9);
      l.mesh.position.set(driftX, riseY, driftZ);
      l.mesh.rotation.y = time * 0.25 + l.swayPhase;
      l.mesh.rotation.z = Math.sin(time * 0.9 + l.swayPhase) * 0.06;

      // Softly fade in when igniting at ground and gently shrink as they reach high sky
      const vis =
        THREE.MathUtils.smoothstep(cycle, 0.0, 0.08) *
        (1.0 - THREE.MathUtils.smoothstep(cycle, 0.84, 1.0));
      l.mesh.visible = vis > 0.02;
    }
  }

  return { group, update, lanternGlassMat };
}
