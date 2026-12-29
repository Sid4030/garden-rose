import * as THREE from 'three';
import { terrainHeight } from './meadow.js';
import { ROSE_VARIETIES, buildRoseHeadGeometry } from './roses.js';

const TAU = Math.PI * 2;

/**
 * Generates an embossed leather-and-gold Sun-Dial Storybook cover texture
 * inspired directly by the opening book in the user's Tangled reference video (ref2.mp4).
 */
function createStorybookCoverTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Deep royal midnight-indigo calfskin leather
  ctx.fillStyle = '#1b1d36';
  ctx.fillRect(0, 0, size, size);

  // Delicate double gold border tooling
  ctx.strokeStyle = '#e5bd6c';
  ctx.lineWidth = 5;
  ctx.strokeRect(14, 14, size - 28, size - 28);
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, size - 48, size - 48);

  // Embossed golden solar compass / sun-dial crest at center
  const cx = size * 0.5;
  const cy = size * 0.5;
  ctx.strokeStyle = '#f2ce82';
  ctx.fillStyle = '#f6d88e';

  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    const rIn = 34;
    const rOut = i % 2 === 0 ? 78 : 56;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a - 0.08) * rIn, cy + Math.sin(a - 0.08) * rIn);
    ctx.lineTo(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
    ctx.lineTo(cx + Math.cos(a + 0.08) * rIn, cy + Math.sin(a + 0.08) * rIn);
    ctx.closePath();
    ctx.fill();
  }

  ctx.beginPath();
  ctx.arc(cx, cy, 34, 0, TAU);
  ctx.fillStyle = '#1b1d36';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 18, 0, TAU);
  ctx.fillStyle = '#ffe29c';
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a delicate illuminated parchment page texture for the open storybook resting under the tower.
 */
function createParchmentPageTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#ead9bc';
  ctx.fillRect(0, 0, size, size);

  // Subtle gold filigree frame & tiny script lines
  ctx.strokeStyle = '#a87d44';
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, size - 36, size - 36);

  ctx.fillStyle = 'rgba(92, 66, 40, 0.55)';
  for (let y = 44; y < size - 36; y += 14) {
    const w = size - 78 - ((y * 17) % 36);
    ctx.fillRect(36, y, w, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Fairytale Tangled / Rapunzel Stone Tower Castle blooming directly out of an open gilded
 * storybook perched on a mossy stone bluff right beside Vrinda's garden!
 */
export function createStorybookCastle(sharedUniforms, textures) {
  const root = new THREE.Group();
  // Nestled majestically beside the garden on the left-back hillside so the full tower,
  // conical slate roof, golden spire & open gilded book frame cleanly inside the sky!
  const cx = -9.8;
  const cz = -13.2;
  const baseY = terrainHeight(cx, cz);
  root.position.set(cx, baseY - 0.12, cz);
  root.rotation.y = 0.62; // Face warmly toward Vrinda's fountain sanctuary
  root.scale.setScalar(0.52);

  const coverTex = createStorybookCoverTexture();
  const pageTex = createParchmentPageTexture();

  const coverMat = new THREE.MeshStandardMaterial({
    map: coverTex,
    roughness: 0.55,
    metalness: 0.28,
  });
  const spineMat = new THREE.MeshStandardMaterial({
    color: '#22213d',
    roughness: 0.65,
    metalness: 0.2,
  });
  const pageMat = new THREE.MeshStandardMaterial({
    map: pageTex,
    roughness: 0.85,
  });

  const stoneMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#c8bdb2'),
    normalMap: textures.stoneNormalMap || null,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.72,
    metalness: 0.04,
  });

  const bluffStoneMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#8a8278'),
    normalMap: textures.groundNormalMap || textures.stoneNormalMap || null,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughness: 0.86,
  });

  const mossMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#427234'),
    normalMap: textures.groundNormalMap || null,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughness: 0.88,
  });

  const roofSlateMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#3c4a7d'),
    normalMap: textures.stoneNormalMap || null,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.48,
    metalness: 0.16,
  });

  const goldMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f4cf84'),
    emissive: new THREE.Color('#ffb954'),
    emissiveIntensity: 0.28,
    roughness: 0.26,
    metalness: 0.78,
  });

  const warmWindowMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ffe8b2'),
    emissive: new THREE.Color('#ffaa40'),
    emissiveIntensity: 1.55,
    roughness: 0.25,
  });

  // ---- 1. Giant Open Gilded Storybook Base (animated gentle page-open unfold!) ----
  const bookGroup = new THREE.Group();
  root.add(bookGroup);

  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.36, 7.6), spineMat);
  spine.position.y = 0.18;
  spine.receiveShadow = true;
  bookGroup.add(spine);

  const leftCoverPivot = new THREE.Group();
  leftCoverPivot.position.set(-0.4, 0.18, 0);
  const leftCover = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.26, 7.6), coverMat);
  leftCover.position.set(-2.8, 0, 0);
  leftCover.receiveShadow = true;
  const leftPages = new THREE.Mesh(new THREE.BoxGeometry(5.35, 0.52, 7.2), pageMat);
  leftPages.position.set(-2.7, 0.36, 0);
  leftPages.receiveShadow = true;
  leftCoverPivot.add(leftCover, leftPages);
  leftCoverPivot.rotation.z = -0.04;
  bookGroup.add(leftCoverPivot);

  const rightCoverPivot = new THREE.Group();
  rightCoverPivot.position.set(0.4, 0.18, 0);
  const rightCover = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.26, 7.6), coverMat);
  rightCover.position.set(2.8, 0, 0);
  rightCover.receiveShadow = true;
  const rightPages = new THREE.Mesh(new THREE.BoxGeometry(5.35, 0.52, 7.2), pageMat);
  rightPages.position.set(2.7, 0.36, 0);
  rightPages.receiveShadow = true;
  rightCoverPivot.add(rightCover, rightPages);
  rightCoverPivot.rotation.z = 0.04;
  bookGroup.add(rightCoverPivot);

  // ---- 2. Mossy Stone Cliff Bluff Rising Seamlessly out of the Open Book Pages! ----
  const bluffGroup = new THREE.Group();
  bluffGroup.position.set(0, 0.58, -0.3);
  root.add(bluffGroup);

  const mainRock = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 3.65, 2.2, 12), bluffStoneMat);
  mainRock.position.y = 1.05;
  mainRock.castShadow = true;
  mainRock.receiveShadow = true;
  bluffGroup.add(mainRock);

  const mossCap = new THREE.Mesh(new THREE.CylinderGeometry(2.48, 2.65, 0.34, 14), mossMat);
  mossCap.position.y = 2.1;
  mossCap.receiveShadow = true;
  bluffGroup.add(mossCap);

  // ---- 3. Tall Graceful Fairytale Stone Tower & Timber-Framed Upper Chamber ----
  const towerGroup = new THREE.Group();
  towerGroup.position.set(0, 2.22, 0);
  bluffGroup.add(towerGroup);

  // Slender lower masonry shaft
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.48, 4.9, 18), stoneMat);
  shaft.position.y = 2.45;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  towerGroup.add(shaft);

  // Flared stone corbel collar & carved balcony terrace
  const corbel = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.18, 0.85, 18), stoneMat);
  corbel.position.y = 5.15;
  corbel.castShadow = true;
  towerGroup.add(corbel);

  const balconyRim = new THREE.Mesh(new THREE.TorusGeometry(1.78, 0.08, 8, 28), goldMat);
  balconyRim.rotation.x = Math.PI * 0.5;
  balconyRim.position.y = 5.56;
  towerGroup.add(balconyRim);

  // Upper cozy turret living room chamber
  const chamber = new THREE.Mesh(new THREE.CylinderGeometry(1.52, 1.56, 2.25, 18), stoneMat);
  chamber.position.y = 6.65;
  chamber.castShadow = true;
  towerGroup.add(chamber);

  // Iconic Tangled tall conical indigo-slate roof + gold spire!
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.05, 4.45, 22), roofSlateMat);
  roof.position.y = 9.92;
  roof.castShadow = true;
  towerGroup.add(roof);

  const roofTrim = new THREE.Mesh(new THREE.TorusGeometry(1.98, 0.075, 8, 28), goldMat);
  roofTrim.rotation.x = Math.PI * 0.5;
  roofTrim.position.y = 7.75;
  towerGroup.add(roofTrim);

  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.14, 1.5, 10), goldMat);
  spire.position.y = 12.65;
  towerGroup.add(spire);
  const spireOrb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), goldMat);
  spireOrb.position.y = 12.18;
  towerGroup.add(spireOrb);

  // Twin petite fairy side turrets flanking the main balcony
  for (const side of [-1, 1]) {
    const tSub = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.52, 1.85, 12), stoneMat);
    tSub.position.set(side * 1.58, 5.95, 0.65);
    tSub.castShadow = true;
    towerGroup.add(tSub);
    const rSub = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.55, 14), roofSlateMat);
    rSub.position.set(side * 1.58, 7.62, 0.65);
    towerGroup.add(rSub);
    const sSub = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), goldMat);
    sSub.position.set(side * 1.58, 8.42, 0.65);
    towerGroup.add(sSub);
  }

  // Glowing Arched Amber Windows all around the chamber & shaft
  const winGeo = new THREE.BoxGeometry(0.46, 0.92, 0.14);
  for (let w = 0; w < 5; w++) {
    const ang = (w / 5) * TAU - 0.35;
    const win = new THREE.Mesh(winGeo, warmWindowMat);
    win.position.set(Math.sin(ang) * 1.52, 6.68, Math.cos(ang) * 1.52);
    win.rotation.y = ang;
    towerGroup.add(win);
  }
  const lowerWin = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.72, 0.12), warmWindowMat);
  lowerWin.position.set(0.35, 3.2, 1.32);
  lowerWin.rotation.y = 0.25;
  towerGroup.add(lowerWin);

  // Cozy warm golden interior tower glow light
  const towerLight = new THREE.PointLight('#ffbb66', 2.8, 12.0, 1.8);
  towerLight.position.set(0.4, 6.8, 1.9);
  towerGroup.add(towerLight);

  // ---- 4. Cascading Climbing Roses & Golden Fairy String Lights Wrapping the Tower ----
  const vineRoseGeo = buildRoseHeadGeometry(ROSE_VARIETIES[2], {
    detail: 'meadow',
    seed: 3101,
    openness: 0.95,
    radius: 0.26,
  });
  const vineRoseMat = new THREE.MeshStandardMaterial({
    color: '#ff9ec0',
    emissive: '#e0588c',
    emissiveIntensity: 0.22,
    roughness: 0.65,
    side: THREE.DoubleSide,
  });

  const pearlGeo = new THREE.SphereGeometry(0.065, 8, 6);
  const pearlMat = new THREE.MeshBasicMaterial({ color: '#ffe5a3' });

  for (let v = 0; v < 26; v++) {
    const t = v / 25;
    const ang = t * Math.PI * 3.1 - 0.4;
    const rad = 1.52 - t * 0.28 + 0.12 * (1 - t);
    const vy = 0.4 + t * 5.05;
    const rMesh = new THREE.Mesh(vineRoseGeo, vineRoseMat);
    rMesh.position.set(Math.sin(ang) * rad, vy, Math.cos(ang) * rad);
    rMesh.rotation.set(0.5, ang, 0);
    towerGroup.add(rMesh);

    if (v % 2 === 0) {
      const pBulb = new THREE.Mesh(pearlGeo, pearlMat);
      pBulb.position.set(Math.sin(ang + 0.14) * (rad + 0.12), vy + 0.12, Math.cos(ang + 0.14) * (rad + 0.12));
      towerGroup.add(pBulb);
    }
  }

  // ---- 5. Gentle Animated Storybook Emergence (smooth rise when entering garden!) ----
  function update(time) {
    // Gentle warm candle pulse in tower windows
    warmWindowMat.emissiveIntensity = 1.38 + Math.sin(time * 2.1) * 0.18;
    // Gentle breathing page flex on open gilded book
    leftCoverPivot.rotation.z = -0.04 + Math.sin(time * 0.7) * 0.015;
    rightCoverPivot.rotation.z = 0.04 - Math.sin(time * 0.7) * 0.015;
  }

  return { group: root, update };
}
