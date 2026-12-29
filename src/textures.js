import * as THREE from 'three';

/**
 * Deterministic 2D hash & Gradient / Value FBM + Worley cellular noise utilities
 * for generating crisp procedural tangent-space Normal Maps & Albedo maps on load.
 */
function hash2(x, y, seed = 0) {
  const h = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return h - Math.floor(h);
}

function valueNoise(x, y, periodX = 256, periodY = 256, seed = 0) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;

  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);

  const x0 = ((xi % periodX) + periodX) % periodX;
  const x1 = (x0 + 1) % periodX;
  const y0 = ((yi % periodY) + periodY) % periodY;
  const y1 = (y0 + 1) % periodY;

  const a = hash2(x0, y0, seed);
  const b = hash2(x1, y0, seed);
  const c = hash2(x0, y1, seed);
  const d = hash2(x1, y1, seed);

  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function tileableFBM(u, v, baseFreq = 8, octaves = 4, seed = 1) {
  let sum = 0;
  let amp = 0.5;
  let freq = baseFreq;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise(u * freq, v * freq, freq, freq, seed + i * 19);
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

function heightFieldToNormalTexture(size, heightFn, strength = 2.0, repeat = true) {
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      heights[y * size + x] = heightFn(x / size, y / size);
    }
  }

  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;

      const dX = (heights[y * size + xp] - heights[y * size + xm]) * strength;
      const dY = (heights[yp * size + x] - heights[ym * size + x]) * strength;

      let nx = -dX;
      let ny = -dY;
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1.0;
      nx /= len;
      ny /= len;
      nz /= len;

      const idx = (y * size + x) * 4;
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = Math.round(Math.max(0, Math.min(1, heights[y * size + x])) * 255);
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates all procedural tangent-space normal maps & surface textures once at startup.
 */
export function createProceduralTextures() {
  // 1. Rose Petal Silk Vein & Velvet Epidermal Micro-Cell Normal Map
  const petalNormalMap = heightFieldToNormalTexture(
    128,
    (u, v) => {
      // u: base-to-tip [0..1], v: across petal [0..1]
      const centeredV = (v - 0.5) * 2.0;
      // Branching longitudinal silk veins fanning from claw to margin
      const fan = centeredV * (1.0 + u * 1.45);
      const primaryVeins = Math.pow(Math.abs(Math.sin(fan * Math.PI * 11.0)), 1.6) * 0.55;
      const fineStriations = Math.sin(fan * Math.PI * 34.0 + u * 6.0) * 0.16;
      const cellularVelvet = tileableFBM(u, v, 16, 3, 11) * 0.28;
      return (primaryVeins + fineStriations) * (1.0 - 0.35 * u) + cellularVelvet;
    },
    2.6,
    false
  );

  // 2. Rose Leaf Pinnate Venation Normal Map
  const leafNormalMap = heightFieldToNormalTexture(
    128,
    (u, v) => {
      const cv = Math.abs(v - 0.5) * 2.0;
      const midrib = Math.exp(-cv * cv * 90.0) * 0.8;
      const lateralRibs = Math.pow(Math.abs(Math.sin((u - cv * 0.42) * Math.PI * 8.0)), 2.2) * 0.45;
      const microNoise = tileableFBM(u, v, 12, 3, 37) * 0.25;
      return midrib + lateralRibs * (1.0 - cv * 0.3) + microNoise;
    },
    3.2,
    false
  );

  // 3. Seamless Tileable Water Ripple Normal Map (for planar mirror pond + refraction)
  const waterNormalMap = heightFieldToNormalTexture(
    256,
    (u, v) => {
      const w1 = tileableFBM(u, v, 6, 4, 101);
      const w2 = Math.sin((u * 6.0 + v * 4.0) * Math.PI * 2.0) * 0.12;
      const w3 = Math.cos((u * 4.0 - v * 7.0) * Math.PI * 2.0) * 0.1;
      return w1 * 0.78 + w2 + w3;
    },
    3.4,
    true
  );

  // 4. Mossy Alabaster Stone Normal Map (for celestial moon-gate archway & stepping stones)
  const stoneNormalMap = heightFieldToNormalTexture(
    128,
    (u, v) => tileableFBM(u, v, 10, 4, 211),
    3.0,
    true
  );

  // 5. Celestial Moon Lunar Maria Albedo & Crater Normal Map
  const moonSize = 256;
  const moonColorData = new Uint8Array(moonSize * moonSize * 4);
  const moonNormalMap = heightFieldToNormalTexture(
    moonSize,
    (u, v) => {
      const maria = tileableFBM(u, v, 4, 5, 307);
      const detail = tileableFBM(u, v, 16, 3, 409);
      // Soft lunar craters
      let craters = 0;
      const craterSeeds = [
        [0.32, 0.44, 0.09],
        [0.61, 0.36, 0.12],
        [0.48, 0.66, 0.07],
        [0.72, 0.58, 0.06],
        [0.24, 0.62, 0.05],
      ];
      for (const [cx, cy, cr] of craterSeeds) {
        const d = Math.hypot(u - cx, v - cy) / cr;
        if (d < 1.25) {
          const bowl =
            d < 0.9 ? -0.32 * (1.0 - Math.pow(d / 0.9, 2)) : 0.16 * Math.exp(-Math.pow((d - 0.98) * 9.0, 2));
          craters += bowl;
        }
      }
      return maria * 0.65 + detail * 0.25 + craters;
    },
    2.4,
    true
  );

  for (let y = 0; y < moonSize; y++) {
    for (let x = 0; x < moonSize; x++) {
      const u = x / moonSize;
      const v = y / moonSize;
      const maria = tileableFBM(u, v, 4, 5, 307);
      const highlands = Math.min(1.0, Math.max(0.0, 0.56 + (maria - 0.45) * 1.15));
      const idx = (y * moonSize + x) * 4;
      // Pearlescent warm ivory highlands + soft silver-blue lunar maria
      moonColorData[idx] = Math.round((0.74 + 0.25 * highlands) * 255);
      moonColorData[idx + 1] = Math.round((0.76 + 0.22 * highlands) * 255);
      moonColorData[idx + 2] = Math.round((0.83 + 0.16 * highlands) * 255);
      moonColorData[idx + 3] = 255;
    }
  }
  const moonAlbedoMap = new THREE.DataTexture(moonColorData, moonSize, moonSize, THREE.RGBAFormat);
  moonAlbedoMap.colorSpace = THREE.SRGBColorSpace;
  moonAlbedoMap.wrapS = THREE.RepeatWrapping;
  moonAlbedoMap.wrapT = THREE.RepeatWrapping;
  moonAlbedoMap.needsUpdate = true;

  // 6. Seamless Rich Realistic Garden Soil, Moss Cushions, Pebbles & Clover Albedo + Normal + Roughness
  const gSize = 512;
  const gColorData = new Uint8Array(gSize * gSize * 4);
  const gRoughData = new Uint8Array(gSize * gSize * 4);

  const groundHeightAt = (u, v) => {
    const macroMoss = tileableFBM(u, v, 6, 4, 521);
    const fineSoil = tileableFBM(u, v, 24, 3, 613);
    const grit = tileableFBM(u, v, 48, 2, 709);
    // Scattered subtle rounded river pebbles embedded in damp loam
    const px = ((u * 8) % 1) - 0.5;
    const py = ((v * 8) % 1) - 0.5;
    const cellSeed = hash2(Math.floor(u * 8), Math.floor(v * 8), 811);
    const pebbleD = Math.hypot(px, py);
    const pebble = cellSeed > 0.72 && pebbleD < 0.19 ? (1.0 - pebbleD / 0.19) * 0.42 : 0.0;
    return macroMoss * 0.5 + fineSoil * 0.3 + grit * 0.12 + pebble;
  };

  const groundNormalMap = heightFieldToNormalTexture(gSize, groundHeightAt, 5.2, true);
  groundNormalMap.repeat.set(16, 16);

  for (let y = 0; y < gSize; y++) {
    for (let x = 0; x < gSize; x++) {
      const u = x / gSize;
      const v = y / gSize;
      const mossPatch = tileableFBM(u, v, 6, 4, 521);
      const soilGrain = tileableFBM(u, v, 24, 3, 613);
      const microFleck = hash2(x, y, 919);

      const cellSeed = hash2(Math.floor(u * 8), Math.floor(v * 8), 811);
      const px = ((u * 8) % 1) - 0.5;
      const py = ((v * 8) % 1) - 0.5;
      const isPebble = cellSeed > 0.72 && Math.hypot(px, py) < 0.17;

      // Rich dark forest loam blended with velvety emerald moss & warm olive clover
      const mMix = Math.min(1.0, Math.max(0.0, (mossPatch - 0.28) * 1.9));
      let r = 38 * (1 - mMix) + (42 + soilGrain * 28) * mMix;
      let g = 31 * (1 - mMix) + (78 + soilGrain * 34) * mMix;
      let b = 22 * (1 - mMix) + (32 + soilGrain * 18) * mMix;

      if (isPebble) {
        const shade = 0.72 + microFleck * 0.22;
        r = 112 * shade;
        g = 104 * shade;
        b = 98 * shade;
      } else if (microFleck > 0.9965) {
        // Rare fallen blush rose petal fleck resting naturally on the soil
        r = 212;
        g = 128;
        b = 148;
      }

      const idx = (y * gSize + x) * 4;
      gColorData[idx] = Math.min(255, Math.max(0, Math.round(r)));
      gColorData[idx + 1] = Math.min(255, Math.max(0, Math.round(g)));
      gColorData[idx + 2] = Math.min(255, Math.max(0, Math.round(b)));
      gColorData[idx + 3] = 255;

      // Damp soil/pebbles reflect moonlight subtly; mossy patches stay soft & matte
      const rough = isPebble ? 115 : Math.round(188 + mMix * 48 - soilGrain * 28);
      gRoughData[idx] = rough;
      gRoughData[idx + 1] = rough;
      gRoughData[idx + 2] = rough;
      gRoughData[idx + 3] = 255;
    }
  }

  const groundAlbedoMap = new THREE.DataTexture(gColorData, gSize, gSize, THREE.RGBAFormat);
  groundAlbedoMap.colorSpace = THREE.SRGBColorSpace;
  groundAlbedoMap.wrapS = THREE.RepeatWrapping;
  groundAlbedoMap.wrapT = THREE.RepeatWrapping;
  groundAlbedoMap.repeat.set(16, 16);
  groundAlbedoMap.minFilter = THREE.LinearMipmapLinearFilter;
  groundAlbedoMap.magFilter = THREE.LinearFilter;
  groundAlbedoMap.generateMipmaps = true;
  groundAlbedoMap.needsUpdate = true;

  const groundRoughnessMap = new THREE.DataTexture(gRoughData, gSize, gSize, THREE.RGBAFormat);
  groundRoughnessMap.wrapS = THREE.RepeatWrapping;
  groundRoughnessMap.wrapT = THREE.RepeatWrapping;
  groundRoughnessMap.repeat.set(16, 16);
  groundRoughnessMap.needsUpdate = true;

  return {
    petalNormalMap,
    leafNormalMap,
    waterNormalMap,
    stoneNormalMap,
    moonNormalMap,
    moonAlbedoMap,
    groundAlbedoMap,
    groundNormalMap,
    groundRoughnessMap,
  };
}
