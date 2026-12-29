import * as THREE from 'three';
import { ROSE_VARIETIES, buildRoseHeadGeometry, createRosePetalMaterial } from './roses.js';

const TAU = Math.PI * 2;
export const WATER_LEVEL = -0.08;

/**
 * Real-time Planar Mirror Reflection controller + Normal-Mapped Fresnel Water Surface
 * + Animated Dual-Layer Voronoi Caustics Pool Bed + Floating Water-Rose Lanterns.
 */
export function createCrystalReflectionPool(renderer, sharedUniforms, textures, options = {}) {
  const { reflectSize = 512 } = options;
  const group = new THREE.Group();

  // 1. Planar Reflection RenderTarget & Virtual Mirror Camera
  const reflectRT = new THREE.WebGLRenderTarget(reflectSize, reflectSize, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    type: THREE.HalfFloatType,
  });

  const mirrorCamera = new THREE.PerspectiveCamera();
  const reflectorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -WATER_LEVEL);
  const clipPlane = new THREE.Vector4();
  const q = new THREE.Vector4();
  const projMatrix = new THREE.Matrix4();
  const cameraWorldPos = new THREE.Vector3();
  const lookAtPos = new THREE.Vector3();
  const rotationMatrix = new THREE.Matrix4();
  const normal = new THREE.Vector3(0, 1, 0);
  const view = new THREE.Vector3();
  const target = new THREE.Vector3();
  const textureMatrix = new THREE.Matrix4();

  // 2. Submerged Shallow Marble & Teal-Stone Pool Bed with Animated Voronoi Caustics (zero z-fighting!)
  const bedGeo = new THREE.RingGeometry(1.94, 5.56, 96, 18);
  bedGeo.rotateX(-Math.PI * 0.5);
  const bPos = bedGeo.attributes.position;
  for (let i = 0; i < bPos.count; i++) {
    const x = bPos.getX(i);
    const z = bPos.getZ(i);
    const r = Math.hypot(x, z);
    const edgeIn = THREE.MathUtils.smoothstep(r, 1.94, 2.38);
    const edgeOut = 1.0 - THREE.MathUtils.smoothstep(r, 5.0, 5.56);
    const depth = -0.14 - 0.24 * edgeIn * edgeOut + 0.028 * Math.sin(x * 2.4) * Math.cos(z * 2.4);
    bPos.setY(i, depth);
  }
  bedGeo.computeVertexNormals();

  const causticsBedMat = new THREE.ShaderMaterial({
    uniforms: {
      ...sharedUniforms,
      uWaterLevel: { value: WATER_LEVEL },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uNight;
      uniform float uWaterLevel;
      uniform vec3 uSunColor;
      uniform vec3 uSkyAmbient;
      uniform vec3 uThemePrimary;
      uniform vec3 uThemeSecondary;

      varying vec3 vWorldPos;
      varying vec3 vNormal;

      // Fast procedural 2D Voronoi cellular distance for shimmering water caustics
      vec2 hash22(vec2 p) {
        p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
        return fract(sin(p) * 43758.5453);
      }

      float voronoiCaustic(vec2 uv, float timeShift) {
        vec2 n = floor(uv);
        vec2 f = fract(uv);
        float md = 8.0;
        for (int j = -1; j <= 1; j++) {
          for (int i = -1; i <= 1; i++) {
            vec2 g = vec2(float(i), float(j));
            vec2 o = hash22(n + g);
            o = 0.5 + 0.45 * sin(timeShift + 6.2831 * o);
            vec2 r = g + o - f;
            float d = dot(r, r);
            md = min(md, d);
          }
        }
        return pow(clamp(md, 0.0, 1.0), 0.72);
      }

      void main() {
        float submerge = clamp((uWaterLevel - vWorldPos.y) / 0.45, 0.0, 1.0);
        float r = length(vWorldPos.xz);

        // Submerged pearlescent jewel-teal pebble gradient + crisp shoreline ambient occlusion
        vec3 shallowSand = vec3(0.12, 0.26, 0.28);
        vec3 deepTeal = vec3(0.03, 0.13, 0.22);
        vec3 bedBase = mix(shallowSand, deepTeal, submerge);

        float shoreAO = smoothstep(1.94, 2.32, r) * (1.0 - 0.3 * smoothstep(4.9, 5.48, r));

        // Dual-octave counter-scrolling Voronoi water caustics
        vec2 cUv1 = vWorldPos.xz * 2.05 + vec2(uTime * 0.18, -uTime * 0.14);
        vec2 cUv2 = vWorldPos.xz * 2.75 + vec2(-uTime * 0.15, uTime * 0.21);
        float c1 = voronoiCaustic(cUv1, uTime * 1.35);
        float c2 = voronoiCaustic(cUv2, -uTime * 1.15);
        float causticNet = pow(clamp((c1 + c2) * 0.78, 0.0, 1.4), 2.35);

        float dayF = 1.0 - smoothstep(0.1, 0.9, uNight);
        vec3 causticTint = mix(
          mix(vec3(0.58, 0.94, 1.0), uSunColor * 1.3, 0.42),
          mix(uThemePrimary, uThemeSecondary, 0.52) * 1.45,
          0.35 + 0.52 * uNight
        );

        vec3 litBed = bedBase * (uSkyAmbient * 0.8 + uSunColor * (0.28 + 0.55 * dayF));
        litBed += causticTint * causticNet * (0.35 + 0.65 * submerge) * shoreAO * (0.95 + 0.35 * dayF);

        gl_FragColor = vec4(litBed, 1.0);
      }
    `,
  });

  const bedMesh = new THREE.Mesh(bedGeo, causticsBedMat);
  bedMesh.receiveShadow = true;
  group.add(bedMesh);

  // 3. Normal-Mapped Fresnel Planar Reflection Water Surface
  const waterGeo = new THREE.RingGeometry(1.92, 5.65, 96, 4);
  waterGeo.rotateX(-Math.PI * 0.5);

  const rippleCenters = [
    new THREE.Vector2(99, 99),
    new THREE.Vector2(99, 99),
    new THREE.Vector2(99, 99),
    new THREE.Vector2(99, 99),
  ];
  const rippleTimes = [-99, -99, -99, -99];
  let rippleCursor = 0;

  const waterMat = new THREE.ShaderMaterial({
    uniforms: {
      ...sharedUniforms,
      uReflectionMap: { value: reflectRT.texture },
      uTextureMatrix: { value: textureMatrix },
      uWaterNormalMap: { value: textures.waterNormalMap },
      uMoonDir: { value: new THREE.Vector3(0.14, 0.34, -0.93).normalize() },
      uRippleCenters: { value: rippleCenters },
      uRippleTimes: { value: rippleTimes },
    },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      uniform mat4 uTextureMatrix;
      varying vec4 vReflectUv;
      varying vec3 vWorldPos;
      varying vec2 vUv;

      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vReflectUv = uTextureMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uReflectionMap;
      uniform sampler2D uWaterNormalMap;
      uniform float uTime;
      uniform float uNight;
      uniform vec3 uSunDir;
      uniform vec3 uMoonDir;
      uniform vec3 uSunColor;
      uniform vec3 uThemePrimary;
      uniform vec3 uThemeSecondary;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec2 uRippleCenters[4];
      uniform float uRippleTimes[4];

      varying vec4 vReflectUv;
      varying vec3 vWorldPos;
      varying vec2 vUv;

      void main() {
        // Dual-scrolling procedural tangent-space water ripple normal mapping
        vec2 wUv1 = vWorldPos.xz * 0.42 + vec2(uTime * 0.032, uTime * 0.024);
        vec2 wUv2 = vWorldPos.xz * 0.68 - vec2(uTime * 0.026, -uTime * 0.035);
        vec3 n1 = texture2D(uWaterNormalMap, wUv1).xyz * 2.0 - 1.0;
        vec3 n2 = texture2D(uWaterNormalMap, wUv2).xyz * 2.0 - 1.0;
        vec3 rippleN = normalize(vec3((n1.xy + n2.xy) * 0.38, 1.0));

        // Perpetual waterfall splash rings from both left & right cascading fountain ledges
        float splashFoam = 0.0;
        vec2 wfL = vec2(-2.72, -1.08);
        vec2 wfR = vec2(2.72, -1.08);
        float dL = length(vWorldPos.xz - wfL);
        float dR = length(vWorldPos.xz - wfR);
        float waveL = sin(dL * 15.0 - uTime * 5.2) * exp(-dL * 1.1);
        float waveR = sin(dR * 15.0 - uTime * 5.2) * exp(-dR * 1.1);
        splashFoam += (exp(-dL * dL * 7.5) + exp(-dR * dR * 7.5)) * 0.72;
        splashFoam += max(0.0, waveL) * 0.25 + max(0.0, waveR) * 0.25;
        rippleN.xy += normalize(vWorldPos.xz - wfL + 1e-4) * waveL * 0.14;
        rippleN.xy += normalize(vWorldPos.xz - wfR + 1e-4) * waveR * 0.14;

        // Interactive click/tap expanding luminous ripples!
        float touchRingGlow = 0.0;
        for (int i = 0; i < 4; i++) {
          float age = uTime - uRippleTimes[i];
          if (age > 0.0 && age < 2.8) {
            vec2 dir = vWorldPos.xz - uRippleCenters[i];
            float dist = length(dir);
            float radius = age * 1.85;
            float env = exp(-pow((dist - radius) * 5.2, 2.0)) * (1.0 - age / 2.8);
            float ringWave = sin((dist - radius) * 26.0) * env;
            rippleN.xy += (dir / max(0.05, dist)) * ringWave * 0.26;
            touchRingGlow += env * 0.65;
          }
        }
        rippleN = normalize(rippleN);

        // World-space perturbed water normal (Y-up)
        vec3 N = normalize(vec3(rippleN.x, 1.0, rippleN.y));
        vec3 V = normalize(cameraPosition - vWorldPos);

        // Schlick Fresnel reflection coefficient
        float NdotV = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = 0.14 + 0.84 * pow(1.0 - NdotV, 3.6);

        // Sample real-time planar reflection with ripple UV distortion (safe w-guard & HDR clamp)
        vec4 projUv = vReflectUv;
        float safeW = max(projUv.w, 0.001);
        projUv.xy += rippleN.xy * 0.16 * safeW;
        vec2 rUv = clamp(projUv.xy / safeW, 0.002, 0.998);
        vec3 reflection = clamp(texture2D(uReflectionMap, rUv).rgb, 0.0, 1.35);

        // Specular sun & celestial moon glints sparkling across wave crests
        vec3 keyLightDir = normalize(mix(uSunDir, uMoonDir, smoothstep(0.25, 0.75, uNight)));
        vec3 H = normalize(keyLightDir + V);
        float spec = pow(clamp(dot(N, H), 0.0, 1.0), 140.0);
        vec3 glintTint = mix(uSunColor * 1.3, mix(vec3(0.92, 0.95, 1.0), uThemeSecondary, 0.35) * 1.4, uNight);

        // Soft shoreline foam & caustic shimmer edge
        float r = length(vWorldPos.xz);
        float innerEdge = 1.0 - smoothstep(1.98, 2.38, r);
        float outerEdge = smoothstep(5.12, 5.55, r);
        float shoreRipple = sin(r * 18.0 - uTime * 2.6) * 0.5 + 0.5;
        float foam = clamp((innerEdge + outerEdge) * (0.35 + 0.45 * shoreRipple) + splashFoam, 0.0, 1.0);

        vec3 waterTint = mix(vec3(0.08, 0.24, 0.28), mix(vec3(0.05, 0.09, 0.20), uThemePrimary * 0.25, 0.4), uNight);
        vec3 col = mix(waterTint, reflection * 1.04, clamp(fresnel + 0.18, 0.0, 0.95));
        col += glintTint * spec * 1.15;
        col += mix(vec3(0.92, 0.97, 1.0), uThemeSecondary, 0.35) * foam * 0.38;
        col += mix(uThemeSecondary, uThemePrimary, 0.45) * touchRingGlow * 0.9;

        float dist = length(cameraPosition - vWorldPos);
        float fogAmt = 1.0 - exp(-pow(dist * uFogDensity, 1.65));
        col = mix(col, uFogColor, clamp(fogAmt, 0.0, 0.94));
        col = clamp(col, 0.0, 1.38);

        // Semi-transparent at steep viewing angles so animated Voronoi caustics shine right through!
        float alpha = clamp(0.42 + fresnel * 0.54 + foam * 0.25, 0.0, 0.95) * (1.0 - smoothstep(5.38, 5.64, r));
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = WATER_LEVEL;
  waterMesh.renderOrder = 2;
  group.add(waterMesh);

  // 4. Sculpted Alabaster River-Stone Rim & Stepping Stones (hides hard terrain seam gracefully!)
  const stoneMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#cfc6bd'),
    normalMap: textures.stoneNormalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.72,
    metalness: 0.04,
  });

  const pebbleGeo = new THREE.DodecahedronGeometry(0.18, 1);
  const innerStoneCount = 34;
  const outerStoneCount = 54;
  const rimStones = new THREE.InstancedMesh(pebbleGeo, stoneMat, innerStoneCount + outerStoneCount);
  rimStones.receiveShadow = true;
  rimStones.castShadow = true;
  const stDummy = new THREE.Object3D();
  let stIdx = 0;

  for (let i = 0; i < innerStoneCount; i++) {
    const a = (i / innerStoneCount) * TAU + Math.sin(i * 4.3) * 0.04;
    const rad = 1.98 + Math.sin(i * 7.1) * 0.08;
    const sx = 0.85 + (i % 3) * 0.25;
    const sy = 0.36 + (i % 2) * 0.14;
    const sz = 0.78 + ((i + 1) % 3) * 0.22;
    stDummy.position.set(Math.cos(a) * rad, WATER_LEVEL + 0.015, Math.sin(a) * rad);
    stDummy.rotation.set(0.1 * Math.sin(i), a, 0.08 * Math.cos(i));
    stDummy.scale.set(sx, sy, sz);
    stDummy.updateMatrix();
    rimStones.setMatrixAt(stIdx++, stDummy.matrix);
  }
  for (let i = 0; i < outerStoneCount; i++) {
    const a = (i / outerStoneCount) * TAU;
    // Leave stepping-stone gap facing +Z footpath
    if (Math.abs(Math.atan2(Math.cos(a), Math.sin(a))) < 0.17) continue;
    const rad = 5.42 + Math.cos(i * 5.3) * 0.12;
    const sx = 1.25 + (i % 3) * 0.35;
    const sy = 0.45 + (i % 2) * 0.18;
    const sz = 0.95 + ((i + 2) % 3) * 0.28;
    stDummy.position.set(Math.cos(a) * rad, WATER_LEVEL + 0.04, Math.sin(a) * rad);
    stDummy.rotation.set(0.08 * Math.cos(i), a, 0.08 * Math.sin(i));
    stDummy.scale.set(sx, sy, sz);
    stDummy.updateMatrix();
    rimStones.setMatrixAt(stIdx++, stDummy.matrix);
  }
  rimStones.count = stIdx;
  rimStones.instanceMatrix.needsUpdate = true;
  group.add(rimStones);

  const stoneCoords = [
    { x: 0.08, z: 4.95, rx: 0.56, rz: 0.38, rot: 0.12 },
    { x: -0.14, z: 4.05, rx: 0.52, rz: 0.36, rot: -0.18 },
    { x: 0.12, z: 3.18, rx: 0.54, rz: 0.37, rot: 0.09 },
    { x: -0.05, z: 2.35, rx: 0.58, rz: 0.4, rot: -0.06 },
  ];

  stoneCoords.forEach((sc) => {
    const sGeo = new THREE.CylinderGeometry(sc.rx, sc.rx * 1.08, 0.18, 18);
    sGeo.scale(1.0, 1.0, sc.rz / sc.rx);
    const stone = new THREE.Mesh(sGeo, stoneMat);
    stone.position.set(sc.x, WATER_LEVEL + 0.035, sc.z);
    stone.rotation.y = sc.rot;
    stone.castShadow = true;
    stone.receiveShadow = true;
    group.add(stone);
  });

  // 5. Floating Glowing Water-Lotus / Rose-Petal Tea Lanterns Drifting on the Mirror Pond!
  const lanternCount = 14;
  const lanterns = [];
  const petalCupGeo = new THREE.ConeGeometry(0.13, 0.07, 9, 1, true);
  petalCupGeo.rotateX(Math.PI);
  const flameGeo = new THREE.SphereGeometry(0.038, 10, 8);

  const cupMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ffdce6'),
    emissive: new THREE.Color('#ff85a8'),
    emissiveIntensity: 0.35,
    roughness: 0.35,
    side: THREE.DoubleSide,
  });
  const flameMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#ffe6a3'),
  });

  for (let i = 0; i < lanternCount; i++) {
    const angle = (i / lanternCount) * TAU + 0.25;
    // Keep narrow channel clear around stepping stones at angle ~ PI/2 (+Z)
    if (Math.abs(Math.atan2(Math.cos(angle), Math.sin(angle))) < 0.24) continue;
    const rad = 2.65 + (i % 3) * 0.72 + Math.sin(i * 3.1) * 0.25;
    const lGroup = new THREE.Group();
    const cup = new THREE.Mesh(petalCupGeo, cupMat);
    const outerCup = new THREE.Mesh(petalCupGeo, cupMat);
    outerCup.scale.set(1.32, 0.78, 1.32);
    outerCup.rotation.y = 0.35;
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.y = 0.02;
    lGroup.add(cup, outerCup, flame);
    group.add(lGroup);
    lanterns.push({ mesh: lGroup, baseAngle: angle, rad, phase: i * 1.7 });
  }

  let shadowWarm = false;

  /**
   * Renders the planar reflection camera into reflectRT before composer.render().
   */
  function updateReflection(scene, camera, time, themePrimary, extraHidden = []) {
    // Gently drift floating water lanterns
    cupMat.emissive.copy(themePrimary);
    cupMat.emissiveIntensity = 0.3 + sharedUniforms.uNight.value * 0.85;
    for (const l of lanterns) {
      const a = l.baseAngle + time * 0.035;
      l.mesh.position.set(
        Math.cos(a) * l.rad,
        WATER_LEVEL + 0.025 + Math.sin(time * 2.1 + l.phase) * 0.008,
        Math.sin(a) * l.rad
      );
      l.mesh.rotation.y = -a;
    }

    cameraWorldPos.setFromMatrixPosition(camera.matrixWorld);
    if (cameraWorldPos.y <= WATER_LEVEL + 0.02) return;

    // Reflect camera position & orientation across horizontal plane y = WATER_LEVEL
    view.set(0, WATER_LEVEL, 0).sub(cameraWorldPos);
    view.reflect(normal).negate();
    view.add(new THREE.Vector3(0, WATER_LEVEL, 0));

    rotationMatrix.extractRotation(camera.matrixWorld);
    lookAtPos.set(0, 0, -1).applyMatrix4(rotationMatrix).add(cameraWorldPos);
    target.set(0, WATER_LEVEL, 0).sub(lookAtPos);
    target.reflect(normal).negate();
    target.add(new THREE.Vector3(0, WATER_LEVEL, 0));

    mirrorCamera.position.copy(view);
    mirrorCamera.up.set(0, 1, 0).applyMatrix4(rotationMatrix).reflect(normal);
    mirrorCamera.lookAt(target);
    mirrorCamera.near = camera.near;
    mirrorCamera.far = camera.far;
    mirrorCamera.fov = camera.fov;
    mirrorCamera.aspect = camera.aspect;
    mirrorCamera.updateMatrixWorld();
    mirrorCamera.projectionMatrix.copy(camera.projectionMatrix);

    // Update projective UV matrix
    textureMatrix.set(
      0.5, 0.0, 0.0, 0.5,
      0.0, 0.5, 0.0, 0.5,
      0.0, 0.0, 0.5, 0.5,
      0.0, 0.0, 0.0, 1.0
    );
    textureMatrix.multiply(mirrorCamera.projectionMatrix);
    textureMatrix.multiply(mirrorCamera.matrixWorldInverse);
    textureMatrix.multiply(waterMesh.matrixWorld);

    // Oblique near-plane clipping so underwater geometry never leaks into above-water reflection
    reflectorPlane.set(new THREE.Vector3(0, 1, 0), -WATER_LEVEL);
    reflectorPlane.applyMatrix4(mirrorCamera.matrixWorldInverse);
    clipPlane.set(
      reflectorPlane.normal.x,
      reflectorPlane.normal.y,
      reflectorPlane.normal.z,
      reflectorPlane.constant
    );

    projMatrix.copy(mirrorCamera.projectionMatrix);
    q.x = (Math.sign(clipPlane.x) + projMatrix.elements[8]) / projMatrix.elements[0];
    q.y = (Math.sign(clipPlane.y) + projMatrix.elements[9]) / projMatrix.elements[5];
    q.z = -1.0;
    q.w = (1.0 + projMatrix.elements[10]) / projMatrix.elements[14];

    clipPlane.multiplyScalar(2.0 / clipPlane.dot(q));
    projMatrix.elements[2] = clipPlane.x;
    projMatrix.elements[6] = clipPlane.y;
    projMatrix.elements[10] = clipPlane.z + 1.0 - 0.03;
    projMatrix.elements[14] = clipPlane.w;

    waterMesh.visible = false;
    bedMesh.visible = false;
    for (const m of extraHidden) m.visible = false;

    const prevRT = renderer.getRenderTarget();
    const prevXr = renderer.xr.enabled;
    const prevShadowAuto = renderer.shadowMap.autoUpdate;
    renderer.xr.enabled = false;
    if (shadowWarm) {
      renderer.shadowMap.autoUpdate = false;
    } else {
      shadowWarm = true;
    }

    renderer.setRenderTarget(reflectRT);
    renderer.state.buffers.depth.setMask(true);
    if (renderer.autoClear === false) renderer.clear();
    renderer.render(scene, mirrorCamera);

    renderer.xr.enabled = prevXr;
    renderer.shadowMap.autoUpdate = prevShadowAuto;
    renderer.setRenderTarget(prevRT);

    waterMesh.visible = true;
    bedMesh.visible = true;
    for (const m of extraHidden) m.visible = true;
  }

  function triggerWaterRipple(x, z, time) {
    rippleCenters[rippleCursor].set(x, z);
    rippleTimes[rippleCursor] = time;
    rippleCursor = (rippleCursor + 1) % 4;
  }

  return { group, waterMesh, waterMat, causticsBedMat, reflectTexture: reflectRT.texture, updateReflection, triggerWaterRipple };
}

/**
 * Twin Sculpted Alabaster Tiered Fountain & Realistic Glassy Waterfalls + Parabolic Water Arcs
 * matching the mirror pond's normal-mapped Fresnel reflections, Voronoi caustics & aerated splash foam!
 */
export function createFountainWaterfall(sharedUniforms, textures, reflectTexture = null) {
  const group = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ebe2d8'),
    normalMap: textures.stoneNormalMap,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughness: 0.46,
    metalness: 0.05,
  });

  const wetStoneMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#a8a6a4'),
    normalMap: textures.stoneNormalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.16,
    metalness: 0.12,
  });

  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f0cba0'),
    emissive: new THREE.Color('#ffb978'),
    emissiveIntensity: 0.16,
    roughness: 0.28,
    metalness: 0.76,
  });

  // Realistic Glassy Fresnel Waterfall Shader (matches the Crystal Reflection Pool!)
  const waterfallMat = new THREE.ShaderMaterial({
    uniforms: {
      ...sharedUniforms,
      uWaterNormalMap: { value: textures.waterNormalMap },
      uReflectionMap: { value: reflectTexture },
      uHasReflect: { value: reflectTexture ? 1.0 : 0.0 },
      uMoonDir: { value: new THREE.Vector3(0.14, 0.34, -0.93).normalize() },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec3 p = position;
        float fallT = 1.0 - uv.y;
        p.z += sin(uTime * 7.2 - fallT * 11.0 + uv.x * 6.0) * 0.018 * fallT;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uNight;
      uniform vec3 uSunDir;
      uniform vec3 uMoonDir;
      uniform vec3 uSunColor;
      uniform vec3 uThemePrimary;
      uniform vec3 uThemeSecondary;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform sampler2D uWaterNormalMap;
      uniform sampler2D uReflectionMap;
      uniform float uHasReflect;

      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vWorldPos;

      float hash21(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      void main() {
        // Dual-scrolling tangent-space liquid normal map falling downward
        vec2 fUv1 = vec2(vUv.x * 2.1, vUv.y * 1.45 + uTime * 1.08);
        vec2 fUv2 = vec2(vUv.x * 3.8 + 0.37, vUv.y * 2.5 + uTime * 1.62);
        vec4 t1 = texture2D(uWaterNormalMap, fUv1);
        vec4 t2 = texture2D(uWaterNormalMap, fUv2);
        vec3 nPerturb = (t1.xyz + t2.xyz) - 1.0;

        vec3 baseN = normalize(vNormal);
        if (!gl_FrontFacing) baseN = -baseN;
        vec3 N = normalize(baseN + vec3(nPerturb.x * 0.45, nPerturb.y * 0.25, nPerturb.x * 0.35));
        vec3 V = normalize(cameraPosition - vWorldPos);

        // Real Schlick Fresnel reflection so waterfall sheets look glassy & wet just like the pond!
        float fresnel = 0.16 + 0.82 * pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 3.0);

        // Sample screen-derived / planar reflection tinted for liquid refraction
        vec2 reflUv = clamp(vec2(vUv.x * 0.5 + 0.25, 0.55 - vUv.y * 0.35) + nPerturb.xy * 0.08, 0.02, 0.98);
        vec3 envRefl = mix(
          mix(vec3(0.18, 0.38, 0.48), vec3(0.14, 0.18, 0.34), uNight),
          mix(uSunColor * 0.72, mix(uThemeSecondary, uThemePrimary, 0.45) * 0.85, uNight),
          fresnel
        );
        if (uHasReflect > 0.5) {
          vec3 sampled = clamp(texture2D(uReflectionMap, reflUv).rgb, 0.0, 1.25);
          envRefl = mix(envRefl, sampled, 0.58);
        }

        // Crisp streaming aerated filaments + subtle translucent caustics shimmer
        float ribbons = pow(clamp(t1.a * 0.58 + t2.a * 0.54, 0.0, 1.0), 1.75);
        float microSpark = smoothstep(0.76, 0.96, hash21(floor(vec2(vUv.x * 18.0, vUv.y * 28.0 + uTime * 9.0))));

        // Sun / Moon specular glints racing along liquid folds
        vec3 keyDir = normalize(mix(uSunDir, uMoonDir, smoothstep(0.25, 0.75, uNight)));
        vec3 H = normalize(keyDir + V);
        float spec = pow(clamp(dot(N, H), 0.0, 1.0), 96.0);

        float edgeFade = smoothstep(0.0, 0.12, vUv.x) * (1.0 - smoothstep(0.88, 1.0, vUv.x));
        float splashFoam = smoothstep(0.28, 0.0, vUv.y) * (0.48 + 0.32 * ribbons);
        float lipCrest = smoothstep(0.86, 1.0, vUv.y) * (0.35 + 0.25 * ribbons);

        // Deep transparent teal-glass body with delicate silver-white froth only at crests & splash base
        vec3 deepGlass = mix(vec3(0.09, 0.29, 0.36), mix(vec3(0.07, 0.14, 0.26), uThemePrimary * 0.3, 0.32), uNight);
        vec3 frothCol = mix(vec3(0.86, 0.94, 0.98), mix(vec3(0.95, 0.97, 1.0), uThemeSecondary, 0.28), uNight);

        vec3 col = mix(deepGlass, envRefl, clamp(fresnel * 0.85 + 0.22, 0.0, 0.92));
        col = mix(col, frothCol, clamp(ribbons * 0.34 + splashFoam * 0.72 + lipCrest * 0.5, 0.0, 0.85));
        col += mix(uSunColor, vec3(0.92, 0.96, 1.0), uNight) * (spec * 0.85 + microSpark * 0.18 * (0.3 + 0.7 * ribbons));

        float dist = length(cameraPosition - vWorldPos);
        float fogAmt = 1.0 - exp(-pow(dist * uFogDensity, 1.65));
        col = mix(col, uFogColor, clamp(fogAmt, 0.0, 0.9));
        col = clamp(col, 0.0, 1.28);

        float alpha = clamp((0.34 + fresnel * 0.42 + ribbons * 0.24 + splashFoam * 0.42 + lipCrest * 0.28) * edgeFade, 0.0, 0.88);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  // Sculpted Fluted Lathe Profile for realistic classical garden fountain bowls!
  const lowerBowlProfile = [
    new THREE.Vector2(0.05, 0.0),
    new THREE.Vector2(0.36, 0.0),
    new THREE.Vector2(0.46, 0.08),
    new THREE.Vector2(0.68, 0.18),
    new THREE.Vector2(0.79, 0.26),
    new THREE.Vector2(0.75, 0.29),
    new THREE.Vector2(0.64, 0.24),
    new THREE.Vector2(0.18, 0.16),
    new THREE.Vector2(0.05, 0.16),
  ];
  const lowerBowlGeo = new THREE.LatheGeometry(lowerBowlProfile, 32);

  const upperBowlProfile = [
    new THREE.Vector2(0.04, 0.0),
    new THREE.Vector2(0.2, 0.0),
    new THREE.Vector2(0.32, 0.07),
    new THREE.Vector2(0.48, 0.16),
    new THREE.Vector2(0.51, 0.2),
    new THREE.Vector2(0.47, 0.22),
    new THREE.Vector2(0.36, 0.17),
    new THREE.Vector2(0.1, 0.12),
    new THREE.Vector2(0.04, 0.12),
  ];
  const upperBowlGeo = new THREE.LatheGeometry(upperBowlProfile, 28);

  // Subtle dark moss/water discs inside each fountain bowl so they look genuinely filled with water!
  const basinWaterMat = new THREE.ShaderMaterial({
    uniforms: {
      ...sharedUniforms,
      uWaterNormalMap: { value: textures.waterNormalMap },
    },
    transparent: true,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uNight;
      uniform vec3 uThemePrimary;
      uniform vec3 uThemeSecondary;
      uniform sampler2D uWaterNormalMap;
      varying vec2 vUv;
      void main() {
        float r = length(vUv - 0.5) * 2.0;
        float ripple = sin(r * 22.0 - uTime * 5.2) * 0.5 + 0.5;
        float n = texture2D(uWaterNormalMap, vUv * 2.0 + vec2(uTime * 0.05, -uTime * 0.04)).a;
        vec3 base = mix(vec3(0.08, 0.28, 0.34), mix(vec3(0.07, 0.14, 0.28), uThemePrimary * 0.3, 0.35), uNight);
        vec3 col = mix(base, mix(vec3(0.75, 0.9, 0.96), uThemeSecondary, 0.3), ripple * 0.22 + n * 0.25);
        gl_FragColor = vec4(clamp(col, 0.0, 1.15), 0.92);
      }
    `,
  });

  // Tiny decorative rose accent blossoms resting right around each fountain's stone rim!
  const miniRoseGeo = buildRoseHeadGeometry(ROSE_VARIETIES[2], { detail: 'meadow', seed: 777, openness: 0.95, radius: 0.11 });
  const miniRoseMat = createRosePetalMaterial(sharedUniforms, {
    instanced: false,
    glowColor: ROSE_VARIETIES[2].glow,
    heroSeed: 0.33,
    petalNormalMap: textures.petalNormalMap || null,
  });

  const miniPearlMat = new THREE.MeshBasicMaterial({ color: '#ffecd0' });
  const miniPearlGeo = new THREE.SphereGeometry(0.022, 8, 6);
  const reflectConsumers = [];

  // Build Twin Larger Tiered Alabaster Cascading Waterfall Fountains flanking the Rose Archway!
  for (const side of [-1, 1]) {
    const fGroup = new THREE.Group();
    const baseX = side * 3.35;
    const baseZ = -1.65;
    fGroup.position.set(baseX, WATER_LEVEL, baseZ);
    fGroup.rotation.y = side * -0.58;
    fGroup.scale.setScalar(1.2);

    // Stepped wet-stone plinth rising smoothly out of the pool
    const baseStep = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.82, 0.14, 24), wetStoneMat);
    baseStep.position.y = 0.05;
    baseStep.receiveShadow = true;
    fGroup.add(baseStep);

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.54, 0.62, 20), stoneMat);
    plinth.position.y = 0.38;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    fGroup.add(plinth);

    const lowerBowl = new THREE.Mesh(lowerBowlGeo, stoneMat);
    lowerBowl.position.y = 0.66;
    lowerBowl.castShadow = true;
    lowerBowl.receiveShadow = true;
    fGroup.add(lowerBowl);

    const lowerWater = new THREE.Mesh(new THREE.CircleGeometry(0.71, 28), basinWaterMat);
    lowerWater.rotation.x = -Math.PI * 0.5;
    lowerWater.position.y = 0.91;
    fGroup.add(lowerWater);

    const lowerRim = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.024, 10, 32), goldTrimMat);
    lowerRim.rotation.x = Math.PI * 0.5;
    lowerRim.position.y = 0.94;
    fGroup.add(lowerRim);

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.6, 16), stoneMat);
    stem.position.y = 1.16;
    stem.castShadow = true;
    fGroup.add(stem);

    const upperBowl = new THREE.Mesh(upperBowlGeo, stoneMat);
    upperBowl.position.y = 1.38;
    upperBowl.castShadow = true;
    fGroup.add(upperBowl);

    const upperWater = new THREE.Mesh(new THREE.CircleGeometry(0.45, 24), basinWaterMat);
    upperWater.rotation.x = -Math.PI * 0.5;
    upperWater.position.y = 1.56;
    fGroup.add(upperWater);

    const upperRim = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.018, 10, 28), goldTrimMat);
    upperRim.rotation.x = Math.PI * 0.5;
    upperRim.position.y = 1.58;
    fGroup.add(upperRim);

    // Ornate carved lotus finial spout
    const crownNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.09, 0.16, 12), goldTrimMat);
    crownNeck.position.y = 1.62;
    fGroup.add(crownNeck);
    const crownFinial = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 10), goldTrimMat);
    crownFinial.position.y = 1.72;
    fGroup.add(crownFinial);

    // Aesthetic fairy-pearl lights & blush roses nestled around the fountain rim!
    for (let d = 0; d < 6; d++) {
      const ang = (d / 6) * TAU + 0.5;
      if (Math.abs(Math.atan2(Math.sin(ang), Math.cos(ang))) < 0.55) continue; // Keep spout front open
      const pBulb = new THREE.Mesh(miniPearlGeo, miniPearlMat);
      pBulb.position.set(Math.cos(ang) * 0.77, 0.96, Math.sin(ang) * 0.77);
      fGroup.add(pBulb);
    }
    for (const rAng of [-1.25, -2.0, 1.3, 2.05]) {
      const rMesh = new THREE.Mesh(miniRoseGeo, miniRoseMat);
      rMesh.position.set(Math.sin(rAng) * 0.72, 0.97, Math.cos(rAng) * 0.72);
      rMesh.rotation.set(0.35, rAng, 0);
      fGroup.add(rMesh);
    }

    // Tier 1 Cascading Glassy Water Sheet (Upper Bowl -> Lower Bowl)
    const upperCurtain = new THREE.PlaneGeometry(0.42, 0.68, 12, 14);
    const upPos = upperCurtain.attributes.position;
    for (let i = 0; i < upPos.count; i++) {
      const yNorm = (upPos.getY(i) + 0.34) / 0.68;
      const x = upPos.getX(i);
      const curveZ = Math.pow(Math.max(0, 1.0 - yNorm), 0.65) * 0.22 - x * x * 0.45;
      upPos.setZ(i, curveZ);
    }
    upperCurtain.computeVertexNormals();
    const upperSheet = new THREE.Mesh(upperCurtain, waterfallMat);
    upperSheet.position.set(0, 1.24, 0.43);
    upperSheet.renderOrder = 3;
    fGroup.add(upperSheet);
    reflectConsumers.push(upperSheet);

    // Tier 2 Main Cascading Glassy Waterfall Sheet (Lower Bowl -> Crystal Reflection Pool!)
    const lowerCurtain = new THREE.PlaneGeometry(0.68, 0.96, 16, 16);
    const lowPos = lowerCurtain.attributes.position;
    for (let i = 0; i < lowPos.count; i++) {
      const yNorm = (lowPos.getY(i) + 0.48) / 0.96;
      const x = lowPos.getX(i);
      const curveZ = Math.pow(Math.max(0, 1.0 - yNorm), 0.72) * 0.38 - x * x * 0.36;
      lowPos.setZ(i, curveZ);
    }
    lowerCurtain.computeVertexNormals();
    const lowerSheet = new THREE.Mesh(lowerCurtain, waterfallMat);
    lowerSheet.position.set(0, 0.46, 0.7);
    lowerSheet.renderOrder = 3;
    fGroup.add(lowerSheet);
    reflectConsumers.push(lowerSheet);

    // Twin delicate curved water-ribbon arcs pouring from lower bowl into the pond!
    for (const jSide of [-0.14, 0.14]) {
      const jetPts = [];
      for (let k = 0; k <= 16; k++) {
        const t = k / 16;
        jetPts.push(new THREE.Vector3(jSide * (1 + t * 0.8), 0.92 + Math.sin(t * Math.PI) * 0.48 - t * 0.9, 0.7 + t * 1.05));
      }
      const jetGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(jetPts), 20, 0.02, 8, false);
      const jetMesh = new THREE.Mesh(jetGeo, waterfallMat);
      jetMesh.renderOrder = 3;
      fGroup.add(jetMesh);
      reflectConsumers.push(jetMesh);
    }

    group.add(fGroup);
  }

  // Soft Translucent Waterfall Mist & Droplet Spray (NormalBlending — zero harsh bloom flash!)
  const mistCount = 120;
  const mPos = new Float32Array(mistCount * 3);
  const mSeed = new Float32Array(mistCount * 3);
  for (let i = 0; i < mistCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    mPos[i * 3] = side * 2.72 + (Math.random() - 0.5) * 0.88;
    mPos[i * 3 + 1] = WATER_LEVEL + Math.random() * 0.45;
    mPos[i * 3 + 2] = -1.08 + (Math.random() - 0.5) * 0.75;
    mSeed[i * 3] = Math.random() * TAU;
    mSeed[i * 3 + 1] = 0.5 + Math.random() * 1.1;
    mSeed[i * 3 + 2] = Math.random();
  }
  const mistGeo = new THREE.BufferGeometry();
  mistGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
  mistGeo.setAttribute('aSeed3', new THREE.BufferAttribute(mSeed, 3));

  const mistMat = new THREE.ShaderMaterial({
    uniforms: {
      ...sharedUniforms,
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    vertexShader: /* glsl */ `
      attribute vec3 aSeed3;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vAlpha;
      varying float vKind;
      void main() {
        vKind = aSeed3.z;
        float cycle = fract(uTime * 0.42 * aSeed3.y + aSeed3.x * 0.16);
        vec3 p = position;
        p.y += cycle * (aSeed3.z > 0.5 ? 0.76 : 0.48);
        p.x += sin(uTime * 1.6 + aSeed3.x) * 0.18 * cycle;
        p.z += cos(uTime * 1.4 + aSeed3.x) * 0.18 * cycle;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vAlpha = sin(cycle * 3.14159) * (aSeed3.z > 0.5 ? 0.52 : 0.16);
        gl_PointSize = clamp((aSeed3.z > 0.5 ? 7.0 : 30.0) * uPixelRatio / max(1.5, -mv.z), 1.5, 34.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uThemeSecondary;
      varying float vAlpha;
      varying float vKind;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c);
        if (d > 0.5) discard;
        float soft = exp(-d * d * (vKind > 0.5 ? 18.0 : 7.0));
        vec3 col = mix(vec3(0.88, 0.94, 0.99), uThemeSecondary, 0.18);
        gl_FragColor = vec4(col, soft * vAlpha);
      }
    `,
  });
  const mistPoints = new THREE.Points(mistGeo, mistMat);
  mistPoints.frustumCulled = false;
  group.add(mistPoints);

  // Floating GLOWING 3D Flower-Heart Sculptures hovering right above the twin side fountains AND center fountain!
  const heartGroup = new THREE.Group();
  const heartRoseGeo = buildRoseHeadGeometry(ROSE_VARIETIES[0], {
    detail: 'meadow',
    seed: 1205,
    openness: 0.96,
    radius: 0.15,
  });
  const heartPinkGeo = buildRoseHeadGeometry(ROSE_VARIETIES[2], {
    detail: 'meadow',
    seed: 1209,
    openness: 0.96,
    radius: 0.14,
  });

  const makeHeartGlowMat = (colorHex, glowHex) =>
    new THREE.ShaderMaterial({
      uniforms: {
        ...sharedUniforms,
        uBase: { value: new THREE.Color(colorHex) },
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
          float fresnel = pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 2.1);
          float pulse = 0.86 + 0.14 * sin(uTime * 2.2 + vWorldPos.x * 1.4);
          vec3 col = mix(uBase, mix(uGlow, uThemePrimary, 0.32), 0.35 + 0.45 * fresnel);
          col *= mix(0.95, 1.18, uNight) * pulse;
          col += uGlow * (0.38 * (1.0 - vUv.x * 0.5) + fresnel * 0.42) * mix(0.65, 1.0, uNight);
          gl_FragColor = vec4(clamp(col, 0.0, 1.32), 1.0);
        }
      `,
    });

  const heartMatA = makeHeartGlowMat('#f47ea8', '#ff9ec4');
  const heartMatB = makeHeartGlowMat('#ffe3f0', '#ffd09c');
  const heartBeadGeo = new THREE.SphereGeometry(0.028, 8, 6);
  const heartBeadMat = new THREE.MeshBasicMaterial({ color: '#ffeed6' });

  const buildFloatingFlowerHeart = (center, scaleX, scaleY, count, faceTilt = 0) => {
    const h = new THREE.Group();
    h.position.copy(center);
    h.rotation.y = faceTilt;
    for (let i = 0; i < count; i++) {
      const t = (i / count) * TAU;
      const hx = (16 * Math.pow(Math.sin(t), 3)) / 16 * scaleX;
      const hy =
        (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16 * scaleY;
      const hz = Math.sin(t * 2.0) * 0.06;

      const bloom = new THREE.Mesh(
        i % 2 === 0 ? heartRoseGeo : heartPinkGeo,
        i % 2 === 0 ? heartMatA : heartMatB
      );
      const s = scaleX > 0.9 ? 1.08 + (i % 3) * 0.14 : 0.72 + (i % 2) * 0.14;
      bloom.scale.setScalar(s);
      bloom.position.set(hx, hy, hz);
      bloom.rotation.set(Math.PI * 0.46, 0, Math.sin(t) * 0.25);
      h.add(bloom);

      // Tiny warm golden fairy-light pearl between petals
      if (i % 2 === 0) {
        const b = new THREE.Mesh(heartBeadGeo, heartBeadMat);
        b.position.set(hx * 0.94, hy * 0.94, hz + 0.09);
        h.add(b);
      }
    }
    return h;
  };

  // Crown Centerpiece Glowing Flower Heart right above the main fountain sanctuary (bigger & grander!)
  const centerHeart = buildFloatingFlowerHeart(new THREE.Vector3(0, 3.38, -1.62), 1.48, 1.38, 28, 0);
  // Twin delicate Glowing Flower Hearts hovering directly above the left & right waterfall fountains!
  const leftHeart = buildFloatingFlowerHeart(new THREE.Vector3(-3.35, 2.86, -1.65), 0.7, 0.65, 16, 0.45);
  const rightHeart = buildFloatingFlowerHeart(new THREE.Vector3(3.35, 2.86, -1.65), 0.7, 0.65, 16, -0.45);

  heartGroup.add(centerHeart, leftHeart, rightHeart);
  group.add(heartGroup);

  function updateHearts(time) {
    centerHeart.position.y = 3.38 + Math.sin(time * 1.1) * 0.09;
    centerHeart.rotation.y = Math.sin(time * 0.45) * 0.12;
    leftHeart.position.y = 2.86 + Math.sin(time * 1.35 + 1.0) * 0.08;
    leftHeart.rotation.y = 0.45 + Math.sin(time * 0.6) * 0.18;
    rightHeart.position.y = 2.86 + Math.sin(time * 1.35 + 2.4) * 0.08;
    rightHeart.rotation.y = -0.45 - Math.sin(time * 0.6) * 0.18;
  }

  // ===== Grand Flower Cascade: a wide 3-tier terraced waterfall draped in blossoms =====
  {
    const gf = new THREE.Group();
    gf.position.set(0, WATER_LEVEL, -6.4);
    const tiers = [
      { w: 6.2, top: 0.8, z: 0.0 },
      { w: 4.8, top: 1.65, z: -0.95 },
      { w: 3.4, top: 2.5, z: -1.9 },
    ];
    const rnd = (() => {
      let s = 4242;
      return () => ((s = (s * 16807) % 2147483647) / 2147483647);
    })();
    const blossoms = [];
    const leaves = [];

    tiers.forEach((t, i) => {
      const prevTop = i === 0 ? 0 : tiers[i - 1].top;
      const block = new THREE.Mesh(new THREE.BoxGeometry(t.w, t.top, 1.0), stoneMat);
      block.position.set(0, t.top / 2, t.z);
      block.castShadow = true;
      block.receiveShadow = true;
      gf.add(block);

      const lip = new THREE.Mesh(new THREE.BoxGeometry(t.w + 0.1, 0.07, 1.06), goldTrimMat);
      lip.position.set(0, t.top + 0.01, t.z);
      gf.add(lip);

      // Wide glassy water sheet spilling over the lip
      const sheetH = t.top - prevTop + 0.05;
      const sheetW = t.w - 0.9;
      const geo = new THREE.PlaneGeometry(sheetW, sheetH, 20, 14);
      const p = geo.attributes.position;
      for (let k = 0; k < p.count; k++) {
        const yn = (p.getY(k) + sheetH / 2) / sheetH; // 0 bottom .. 1 top
        const bulge = Math.pow(Math.max(0, 1 - yn), 0.7) * 0.26;
        p.setZ(k, bulge + Math.sin(p.getX(k) * 3.0 + i) * 0.012);
      }
      geo.computeVertexNormals();
      const sheet = new THREE.Mesh(geo, waterfallMat);
      sheet.position.set(0, prevTop + sheetH / 2 - 0.02, t.z + 0.52);
      sheet.renderOrder = 3;
      gf.add(sheet);
      reflectConsumers.push(sheet);

      // Water-filled terrace surface behind each lip
      const terrace = new THREE.Mesh(new THREE.PlaneGeometry(sheetW, 0.9), basinWaterMat);
      terrace.rotation.x = -Math.PI / 2;
      terrace.position.set(0, t.top + 0.045, t.z + 0.02);
      gf.add(terrace);

      // Flower garlands: along both ends of each lip and tumbling down the sides
      for (const side of [-1, 1]) {
        const n = 7 + i * 2;
        for (let k = 0; k < n; k++) {
          const u = k / (n - 1);
          blossoms.push({
            x: side * (t.w / 2 - 0.1 - u * 0.55 + (rnd() - 0.5) * 0.18),
            y: t.top + 0.06 + rnd() * 0.2 - u * 0.05,
            z: t.z + (rnd() - 0.5) * 0.9,
            s: 0.9 + rnd() * 0.8,
          });
        }
        // vines cascading down the front corners
        const drop = t.top - prevTop;
        for (let k = 0; k < 5; k++) {
          blossoms.push({
            x: side * (t.w / 2 + 0.02 + (rnd() - 0.5) * 0.1),
            y: t.top - (k / 4) * drop * 0.9,
            z: t.z + 0.55 + rnd() * 0.12,
            s: 0.7 + rnd() * 0.6,
          });
        }
      }
      // front-edge blossoms nestled at the foot of each sheet
      for (let k = 0; k < 9; k++) {
        blossoms.push({
          x: (k / 8 - 0.5) * (t.w - 0.3) + (rnd() - 0.5) * 0.2,
          y: prevTop + 0.07 + rnd() * 0.06,
          z: t.z + 0.82 + rnd() * 0.12,
          s: 0.8 + rnd() * 0.7,
        });
      }
    });

    // Crown: a bouquet burst atop the highest tier
    for (let k = 0; k < 16; k++) {
      const a = rnd() * TAU;
      const r = Math.sqrt(rnd()) * 1.1;
      blossoms.push({
        x: Math.cos(a) * r * 1.2,
        y: 2.58 + rnd() * 0.25,
        z: -1.9 - 0.2 + Math.sin(a) * r * 0.35,
        s: 1.0 + rnd() * 0.9,
      });
    }

    // Foliage puffs behind & beneath the blossoms
    for (const b of blossoms) {
      leaves.push({ x: b.x + (rnd() - 0.5) * 0.12, y: b.y - 0.07, z: b.z - 0.04, s: b.s });
    }

    const blossomGeo = new THREE.IcosahedronGeometry(0.1, 1);
    const palette = ['#ff8fb4', '#ffd0e0', '#fff2e8', '#e9b6ff', '#ffb27a', '#ff6f9c'].map(
      (c) => new THREE.Color(c)
    );
    const blossomMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.55,
      emissive: new THREE.Color('#ff9ac0'),
      emissiveIntensity: 0.12,
    });
    const blossomInst = new THREE.InstancedMesh(blossomGeo, blossomMat, blossoms.length);
    const leafInst = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(0.12, 1),
      new THREE.MeshStandardMaterial({ color: '#4f8a55', roughness: 0.85 }),
      leaves.length
    );
    const dm = new THREE.Object3D();
    blossoms.forEach((b, k) => {
      dm.position.set(b.x, b.y, b.z);
      dm.scale.set(b.s * 1.5, b.s * 1.1, b.s * 1.5);
      dm.rotation.set(rnd() * 3, rnd() * 3, 0);
      dm.updateMatrix();
      blossomInst.setMatrixAt(k, dm.matrix);
      blossomInst.setColorAt(k, palette[k % palette.length]);
    });
    leaves.forEach((l, k) => {
      dm.position.set(l.x, l.y, l.z);
      dm.scale.set(l.s * 1.9, l.s * 1.1, l.s * 1.9);
      dm.rotation.set(0, rnd() * 3, 0);
      dm.updateMatrix();
      leafInst.setMatrixAt(k, dm.matrix);
    });
    blossomInst.instanceMatrix.needsUpdate = true;
    if (blossomInst.instanceColor) blossomInst.instanceColor.needsUpdate = true;
    leafInst.instanceMatrix.needsUpdate = true;
    leafInst.castShadow = true;
    gf.add(leafInst, blossomInst);

    // Real rose heads as hero accents
    const heroSpots = [
      [-2.9, 0.95, 0.4], [2.9, 0.95, 0.4], [-2.3, 1.8, -0.55], [2.3, 1.8, -0.55],
      [-1.6, 2.65, -1.5], [1.6, 2.65, -1.5], [0, 2.75, -2.1], [-0.7, 2.7, -1.8], [0.7, 2.7, -1.8],
    ];
    heroSpots.forEach(([x, y, z], k) => {
      const r = new THREE.Mesh(miniRoseGeo, miniRoseMat);
      r.position.set(x, y + 0.05, z);
      r.scale.setScalar(1.7);
      r.rotation.set(0.3, k * 1.3, 0);
      gf.add(r);
    });

    group.add(gf);
  }

  return { group, mistMat, waterfallMat, reflectConsumers, updateHearts };
}

/**
 * Heavenly 3D Normal-Mapped Celestial Moon + Multi-Layered Fresnel Corona Halo
 * + Ethereal Aurora / Starlight Cloud Ribbons high in the sky!
 */
export function createHeavenlyCelestialSky(sharedUniforms, textures) {
  const group = new THREE.Group();

  // 1. Giant Luminous 3D Celestial Moon hanging over the horizon (reflected right in the pond!)
  const moonPos = new THREE.Vector3(4.8, 13.8, -42.0);
  const moonGeo = new THREE.SphereGeometry(4.35, 48, 48);

  const moonMat = new THREE.ShaderMaterial({
    uniforms: {
      ...sharedUniforms,
      uMoonAlbedo: { value: textures.moonAlbedoMap },
      uMoonNormal: { value: textures.moonNormalMap },
    },
    transparent: true,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMoonAlbedo;
      uniform sampler2D uMoonNormal;
      uniform float uNight;
      uniform vec3 uThemePrimary;
      uniform vec3 uThemeSecondary;

      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);

        // Perturb lunar normal with procedural maria/crater normal map
        vec3 mapN = texture2D(uMoonNormal, vUv).xyz * 2.0 - 1.0;
        N = normalize(N + vec3(mapN.x, mapN.y, 0.0) * 0.42);

        vec3 albedo = texture2D(uMoonAlbedo, vUv).rgb;

        // Soft romantic gibbous/crescent directional illumination + pearlescent Fresnel rim!
        vec3 moonLightDir = normalize(vec3(-0.42, 0.32, 0.85));
        float phaseLit = smoothstep(-0.22, 0.65, dot(N, moonLightDir));
        float earthShine = 0.16;
        float fresnel = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.4);

        vec3 warmPearl = mix(vec3(1.0, 0.96, 0.92), uThemeSecondary, 0.25);
        vec3 haloRim = mix(vec3(0.92, 0.88, 1.0), uThemePrimary, 0.45);

        // Visible as a soft dreamy pastel daytime moon at Golden Hour, blazing luminous at Night!
        float glowBoost = mix(0.75, 1.48, smoothstep(0.1, 0.85, uNight));
        vec3 col = albedo * warmPearl * (earthShine + phaseLit * 0.95) * glowBoost;
        col += haloRim * fresnel * (0.45 + 0.65 * uNight);

        float alpha = mix(0.52, 0.98, smoothstep(0.05, 0.6, uNight));
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const moonMesh = new THREE.Mesh(moonGeo, moonMat);
  moonMesh.position.copy(moonPos);
  moonMesh.rotation.y = -0.6;
  group.add(moonMesh);

  // Multi-layered Celestial Moon Halo & Moonbow Sprite Billboard
  const haloGeo = new THREE.PlaneGeometry(25, 25);
  const haloMat = new THREE.ShaderMaterial({
    uniforms: { ...sharedUniforms },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        // Billboard toward camera around moon center
        vec4 mvCenter = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        mvCenter.xy += position.xy;
        gl_Position = projectionMatrix * mvCenter;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uNight;
      uniform float uTime;
      uniform vec3 uThemePrimary;
      uniform vec3 uThemeSecondary;
      varying vec2 vUv;

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;

        float innerCorona = exp(-r * r * 7.5) * 0.55;
        // Subtle iridescent moonbow ring
        float moonbow = exp(-pow((r - 0.58) * 9.5, 2.0)) * 0.16;
        // Soft star-ray cross shimmer
        float angle = atan(p.y, p.x);
        float rays = pow(abs(cos(angle * 2.0 + 0.25)), 16.0) * exp(-r * 3.6) * 0.22;

        vec3 tint = mix(vec3(1.0, 0.90, 0.86), mix(uThemePrimary, uThemeSecondary, r), 0.58);
        float vis = mix(0.24, 0.92, smoothstep(0.08, 0.85, uNight));

        gl_FragColor = vec4(tint * (innerCorona + moonbow + rays) * vis, 1.0);
      }
    `,
  });
  const haloMesh = new THREE.Mesh(haloGeo, haloMat);
  haloMesh.position.copy(moonPos);
  group.add(haloMesh);

  // 2. Heavenly Aurora & Dreamy Silk Cloud Veils floating high across the twilight sky
  const auroraGeo = new THREE.CylinderGeometry(52, 58, 18, 64, 1, true, Math.PI * 0.62, Math.PI * 0.76);
  const auroraMat = new THREE.ShaderMaterial({
    uniforms: { ...sharedUniforms },
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uNight;
      uniform vec3 uThemePrimary;
      uniform vec3 uThemeSecondary;
      uniform vec3 uThemeAccent;
      varying vec2 vUv;

      void main() {
        float x = vUv.x * 6.2831;
        float y = vUv.y;

        // Flowing heavenly curtain waves
        float wave1 = sin(x * 3.0 + uTime * 0.22) * 0.5 + 0.5;
        float wave2 = sin(x * 7.0 - uTime * 0.31 + y * 2.5) * 0.5 + 0.5;
        float striations = 0.65 + 0.35 * sin(x * 26.0 + uTime * 0.5);

        float verticalEnvelope = smoothstep(0.0, 0.28, y) * Math.E * exp(-y * 2.4) * (1.0 - smoothstep(0.75, 1.0, y));
        float horizontalFade = smoothstep(0.0, 0.18, vUv.x) * (1.0 - smoothstep(0.82, 1.0, vUv.x));

        vec3 auroraCol = mix(uThemePrimary, uThemeAccent, wave1);
        auroraCol = mix(auroraCol, uThemeSecondary, y * 0.55);

        float intensity = verticalEnvelope * horizontalFade * (0.35 + 0.65 * wave1 * wave2) * striations;
        float nightShow = mix(0.08, 0.36, smoothstep(0.18, 0.9, uNight));

        gl_FragColor = vec4(auroraCol * intensity * nightShow, 1.0);
      }
    `.replace('Math.E', '2.718'),
  });
  const auroraMesh = new THREE.Mesh(auroraGeo, auroraMat);
  auroraMesh.position.set(0, 18.5, 0);
  group.add(auroraMesh);

  // 3. WebGL Dreamy Pastel Sky Rainbow / Moonbow Arch sweeping across the heavenly horizon!
  const rainbowGeo = new THREE.RingGeometry(24.0, 32.5, 112, 6, 0, Math.PI);
  const rainbowMat = new THREE.ShaderMaterial({
    uniforms: { ...sharedUniforms },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vLocalPos;
      void main() {
        vUv = uv;
        vLocalPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uNight;
      uniform vec3 uThemePrimary;
      uniform vec3 uThemeSecondary;
      varying vec2 vUv;
      varying vec3 vLocalPos;

      // Smooth cosine spectral rainbow palette (pastel dreamy HSV-like arc!)
      vec3 spectrumColor(float t) {
        vec3 c = 0.5 + 0.5 * cos(6.28318 * (t * 0.78 + vec3(0.0, 0.33, 0.67)));
        return mix(c, vec3(1.0, 0.96, 0.98), 0.24);
      }

      void main() {
        float r = length(vLocalPos.xy);
        float bandT = clamp((r - 24.0) / 8.5, 0.0, 1.0);
        // Smooth bell curve so rainbow edges dissolve seamlessly into the sky
        float bandEnv = sin(bandT * 3.14159);
        bandEnv = pow(max(0.0, bandEnv), 1.65);

        // Fade near the horizon ends so it arches softly into mist
        float endFade = smoothstep(-1.0, 4.5, vLocalPos.y);
        float shimmer = 0.88 + 0.12 * sin(uTime * 0.9 + bandT * 10.0 + vLocalPos.x * 0.08);

        vec3 rainbow = spectrumColor(1.0 - bandT);
        // Slight pearlescent theme harmonization at night (celestial moonbow!)
        rainbow = mix(rainbow, mix(rainbow, uThemePrimary, 0.28), uNight * 0.45);

        float visibility = mix(0.28, 0.22, uNight) * bandEnv * endFade * shimmer;
        gl_FragColor = vec4(clamp(rainbow * visibility, 0.0, 0.55), 1.0);
      }
    `,
  });
  const rainbowMesh = new THREE.Mesh(rainbowGeo, rainbowMat);
  rainbowMesh.position.set(0, -1.5, -45.0);
  group.add(rainbowMesh);

  // 4. Subtle Heavenly Diagonal Crepuscular God-Rays streaming from the moon/sky onto the fountain!
  const raysGroup = new THREE.Group();
  const rayMat = new THREE.ShaderMaterial({
    uniforms: { ...sharedUniforms },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uNight;
      uniform vec3 uThemeSecondary;
      varying vec2 vUv;
      void main() {
        float hFade = sin(vUv.x * 3.14159);
        hFade = pow(max(0.0, hFade), 2.4);
        float vFade = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.35, vUv.y);
        float shimmer = 0.72 + 0.28 * sin(uTime * 0.65 + vUv.x * 8.0);
        float alpha = hFade * vFade * shimmer * mix(0.065, 0.09, uNight);
        gl_FragColor = vec4(clamp(mix(vec3(1.0, 0.94, 0.88), uThemeSecondary, 0.45) * alpha, 0.0, 0.22), 1.0);
      }
    `,
  });
  const rayConfigs = [
    { x: -3.2, y: 8.5, z: -20.0, w: 4.5, h: 24.0, rz: 0.28 },
    { x: 1.5, y: 9.2, z: -22.0, w: 6.0, h: 26.0, rz: 0.22 },
    { x: 5.5, y: 8.8, z: -21.0, w: 4.2, h: 23.0, rz: 0.31 },
  ];
  rayConfigs.forEach((rc) => {
    const rMesh = new THREE.Mesh(new THREE.PlaneGeometry(rc.w, rc.h), rayMat);
    rMesh.position.set(rc.x, rc.y, rc.z);
    rMesh.rotation.z = rc.rz;
    raysGroup.add(rMesh);
  });
  group.add(raysGroup);

  return { group, moonPos };
}

/**
 * Heavenly Alabaster Celestial Moon-Gate Archway behind the central rose bouquet island,
 * climbed by 3D Blush & Moonlight roses and draped with warm fairy-pearl lights!
 */
export function createCelestialRoseArchway(sharedUniforms, textures) {
  const group = new THREE.Group();
  // Frame behind the centerpiece bouquet (-Z) so it crowns the view & reflects in the pond!
  group.position.set(0, -0.05, -1.92);

  const marbleMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f4ece4'),
    normalMap: textures.stoneNormalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.42,
    metalness: 0.08,
  });

  const goldFiligreeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f3cfa0'),
    emissive: new THREE.Color('#ffbe78'),
    emissiveIntensity: 0.25,
    roughness: 0.28,
    metalness: 0.72,
  });

  // Two slender fluted alabaster columns + moulded capitals & plinths
  const archSpan = 2.05;
  const colHeight = 2.25;
  for (const side of [-1, 1]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.105, colHeight, 16), marbleMat);
    col.position.set(side * archSpan, colHeight * 0.5, 0);
    col.castShadow = true;
    col.receiveShadow = true;
    group.add(col);

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.18, 16), marbleMat);
    plinth.position.set(side * archSpan, 0.09, 0);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    group.add(plinth);

    const capital = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.09, 0.15, 16), marbleMat);
    capital.position.set(side * archSpan, colHeight + 0.05, 0);
    capital.castShadow = true;
    group.add(capital);
  }

  // Graceful semicircular celestial marble arch + inner golden filigree crescent ring
  const archGeo = new THREE.TorusGeometry(archSpan, 0.082, 16, 48, Math.PI);
  const archMesh = new THREE.Mesh(archGeo, marbleMat);
  archMesh.position.set(0, colHeight, 0);
  archMesh.castShadow = true;
  archMesh.receiveShadow = true;
  group.add(archMesh);

  const innerGoldGeo = new THREE.TorusGeometry(archSpan - 0.11, 0.022, 10, 48, Math.PI);
  const innerGold = new THREE.Mesh(innerGoldGeo, goldFiligreeMat);
  innerGold.position.set(0, colHeight, 0);
  group.add(innerGold);

  // Crown celestial crescent-star finial at the apex of the arch!
  const apexY = colHeight + archSpan + 0.22;
  const crescentOuter = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.024, 12, 32, Math.PI * 1.45), goldFiligreeMat);
  crescentOuter.position.set(0, apexY, 0);
  crescentOuter.rotation.z = Math.PI * 0.78;
  group.add(crescentOuter);

  // Climbing 3D Roses (Eden Blush, Juliette & Lune Blanche) blooming up the columns & arch!
  const climbingVarieties = [ROSE_VARIETIES[2], ROSE_VARIETIES[1], ROSE_VARIETIES[3], ROSE_VARIETIES[0]];
  const archRoses = [];
  for (let i = 0; i < 24; i++) {
    const t = (i / 23) * Math.PI; // along the arch arc from right to left
    const jitter = Math.sin(i * 4.1) * 0.11;
    const x = Math.cos(t) * (archSpan + jitter * 0.5);
    const y = colHeight + Math.sin(t) * (archSpan + jitter * 0.4);
    const z = 0.08 + Math.cos(i * 2.7) * 0.06;
    archRoses.push({ x, y, z, v: climbingVarieties[i % climbingVarieties.length], s: 0.19 + (i % 3) * 0.04 });
  }
  // Column vine roses
  for (const side of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      const h = 0.55 + k * 0.36;
      const wrap = k * 1.15 * side;
      archRoses.push({
        x: side * archSpan + Math.cos(wrap) * 0.12,
        y: h,
        z: Math.sin(wrap) * 0.12 + 0.04,
        v: climbingVarieties[(k + (side > 0 ? 1 : 0)) % climbingVarieties.length],
        s: 0.18 + (k % 2) * 0.04,
      });
    }
  }

  archRoses.forEach((spec, idx) => {
    const rGeo = buildRoseHeadGeometry(spec.v, {
      detail: 'meadow',
      seed: 1400 + idx * 29,
      openness: 0.95,
      radius: spec.s,
    });
    const rMat = createRosePetalMaterial(sharedUniforms, {
      instanced: false,
      glowColor: spec.v.glow,
      heroSeed: (idx * 0.19) % 1.0,
      petalNormalMap: textures.petalNormalMap,
    });
    const mesh = new THREE.Mesh(rGeo, rMat);
    mesh.position.set(spec.x, spec.y, spec.z);
    // Face outward & slightly forward toward viewer and pond reflection
    mesh.lookAt(spec.x * 1.15, spec.y - 0.2, spec.z + 2.5);
    mesh.rotateX(Math.PI * 0.5);
    mesh.castShadow = true;
    group.add(mesh);
  });

  // Draped Hanging Starlight Fairy-Pearl Garlands across the arch!
  const pearlPoints = [];
  const strands = [
    { a0: 0.18 * Math.PI, a1: 0.5 * Math.PI, sag: 0.42 },
    { a0: 0.5 * Math.PI, a1: 0.82 * Math.PI, sag: 0.42 },
    { a0: 0.06 * Math.PI, a1: 0.32 * Math.PI, sag: 0.35 },
    { a0: 0.68 * Math.PI, a1: 0.94 * Math.PI, sag: 0.35 },
  ];

  strands.forEach((st) => {
    const p0 = new THREE.Vector3(
      Math.cos(st.a0) * (archSpan - 0.08),
      colHeight + Math.sin(st.a0) * (archSpan - 0.08),
      0.04
    );
    const p1 = new THREE.Vector3(
      Math.cos(st.a1) * (archSpan - 0.08),
      colHeight + Math.sin(st.a1) * (archSpan - 0.08),
      0.04
    );
    const mid = p0.clone().lerp(p1, 0.5);
    mid.y -= st.sag;
    mid.z += 0.08;

    const curve = new THREE.QuadraticBezierCurve3(p0, mid, p1);
    const wireGeo = new THREE.TubeGeometry(curve, 18, 0.004, 4, false);
    group.add(new THREE.Mesh(wireGeo, goldFiligreeMat));

    for (let b = 1; b < 11; b++) {
      pearlPoints.push(curve.getPoint(b / 11));
    }
  });

  const pearlGeo = new THREE.SphereGeometry(0.024, 8, 8);
  const pearlMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff0c8') });
  const pearlInst = new THREE.InstancedMesh(pearlGeo, pearlMat, pearlPoints.length);
  const dummy = new THREE.Object3D();
  pearlPoints.forEach((pt, idx) => {
    dummy.position.copy(pt);
    dummy.scale.setScalar(idx % 2 === 0 ? 1.15 : 0.8);
    dummy.updateMatrix();
    pearlInst.setMatrixAt(idx, dummy.matrix);
  });
  pearlInst.instanceMatrix.needsUpdate = true;
  group.add(pearlInst);

  return { group, pearlMat, goldFiligreeMat };
}
