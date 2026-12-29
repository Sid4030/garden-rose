import * as THREE from 'three';

const TAU = Math.PI * 2;

/**
 * Generates crisp high-resolution CanvasTextures containing authentic ASCII-art flowers
 * composed out of the exact words and palettes from the user's 5 Python reference files:
 *  - butterfly_blossoms.py ("blossom")
 *  - luminous_peonies.py   ("peonylightsilk")
 *  - silk_poppies.py       ("poppy")
 *  - watercolor_blooms.py  ("watercolor")
 *  - sunflower_bouquet.py  ("sunflower")
 */
function buildAsciiFlowerTexture(config) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  const cellW = 7.4;
  const cellH = 8.4;
  const cols = Math.floor(size / cellW);
  const rows = Math.floor(size / cellH);
  const cx = size * 0.5;
  const cy = size * 0.44;
  const flowerR = size * 0.34;

  ctx.font = 'bold 8.5px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const word = config.word;

  for (let r = 0; r < rows; r++) {
    const py = r * cellH + cellH * 0.5;
    for (let c = 0; c < cols; c++) {
      const px = c * cellW + cellW * 0.5;
      const dx = (px - cx) / flowerR;
      const dy = (py - cy) / flowerR;
      const rad = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);

      let drawChar = null;
      let fill = null;
      let alpha = 0;

      // Graceful curved ASCII stem
      const stemX = cx + Math.sin((py - cy) * 0.012) * 18;
      if (py > cy + flowerR * 0.38 && py < size * 0.96 && Math.abs(px - stemX) < 6.5) {
        drawChar = 'stem'[(r + c) % 4];
        fill = '#7da668';
        alpha = 0.72 * (1.0 - Math.max(0, (py - size * 0.78) / (size * 0.2)));
      }

      // Delicate leaf pair along stem
      if (!drawChar && py > cy + flowerR * 0.65 && py < cy + flowerR * 1.15) {
        const ldy = (py - (cy + flowerR * 0.92)) / 36;
        const lx1 = (px - (stemX - 42)) / 42;
        const lx2 = (px - (stemX + 42)) / 42;
        if (Math.hypot(lx1, ldy + lx1 * 0.35) < 0.78 || Math.hypot(lx2, ldy - lx2 * 0.35) < 0.78) {
          drawChar = 'leaf'[(r * 3 + c) % 4];
          fill = '#88b878';
          alpha = 0.64;
        }
      }

      // Flower head density field matching each Python script's real petal math!
      let lobe = 0;
      let inHeart = false;
      let shade = 0;

      if (config.kind === 'sunflower') {
        const ray = 0.66 + 0.32 * Math.pow(Math.abs(Math.cos(ang * 10.5)), 0.72);
        const ray2 = 0.6 + 0.28 * Math.pow(Math.abs(Math.cos(ang * 10.5 + 0.15)), 0.72);
        lobe = Math.max(ray, ray2);
        inHeart = rad < 0.37;
        shade = Math.max(0, 1.0 - Math.abs(rad - lobe * 0.75) * 1.4);
      } else if (config.kind === 'peony') {
        const ruffle =
          0.74 +
          0.16 * Math.sin(ang * 7.0 + rad * 5.0) +
          0.1 * Math.cos(ang * 13.0 - rad * 6.0);
        lobe = ruffle;
        inHeart = rad < 0.2;
        shade = 0.55 + 0.45 * Math.sin(rad * 18.0 + ang * 4.0);
      } else if (config.kind === 'poppy') {
        const cup = 0.76 + 0.2 * Math.cos(ang * 4.0 + 0.3) + 0.06 * Math.sin(ang * 24.0);
        lobe = cup;
        inHeart = rad < 0.18;
        shade = 0.55 + 0.45 * Math.sin(ang * 18.0);
      } else if (config.kind === 'watercolor') {
        const wave = 0.72 + 0.24 * Math.pow(Math.abs(Math.cos(ang * 3.0)), 0.85) + 0.05 * Math.sin(ang * 11.0);
        lobe = wave;
        inHeart = rad < 0.16;
        shade = 0.52 + 0.48 * Math.sin(rad * 12.0 + ang * 2.0);
      } else {
        // butterfly_blossoms.py rose/blossom
        const petals = 0.72 + 0.26 * Math.abs(Math.cos(ang * 2.5 + 0.4));
        lobe = petals;
        inHeart = rad < 0.18;
        shade = 0.5 + 0.5 * Math.cos(ang * 5.0 - rad * 8.0);
      }

      if (inHeart) {
        drawChar = '*+·'[(r * 5 + c * 3) % 3];
        fill = config.heart;
        alpha = 0.94;
      } else if (rad < lobe) {
        const normR = rad / lobe;
        // Edge emphasis gives crisp luminous ASCII silhouette!
        const edgeRim = Math.exp(-Math.pow((normR - 0.93) * 9.0, 2.0));
        const innerFade = 0.55 + 0.45 * shade + 0.55 * edgeRim;
        if (innerFade > 0.35) {
          drawChar = word[(c + 5 * r) % word.length];
          fill = edgeRim > 0.42 ? config.edge : normR < 0.52 ? config.mid : config.outer;
          alpha = Math.min(0.95, (0.48 + 0.5 * shade + 0.35 * edgeRim) * (1.0 - Math.pow(normR, 7.0) * 0.6));
        }
      }

      if (drawChar && alpha > 0.1) {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = fill;
        ctx.fillText(drawChar, px, py);
      }
    }
  }

  // Subtle ambient halo dust speckles matching Python scripts' SPARKLES
  ctx.globalAlpha = 0.8;
  ctx.fillStyle = config.edge;
  for (let s = 0; s < 14; s++) {
    const a = (s / 14) * TAU + 0.3;
    const rr = flowerR * (0.95 + (s % 3) * 0.16);
    ctx.fillText(s % 2 === 0 ? '✧' : '*', cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Places 5 luminous holographic ASCII-Art Spirit Flowers derived from the user's Python files
 * gently floating in a celestial semicircle behind the fountain sanctuary so they feel poetic
 * and unmistakably handcrafted from code without blocking the 3D bouquet!
 */
export function createAsciiSpiritFlowers(sharedUniforms) {
  const group = new THREE.Group();

  const configs = [
    {
      kind: 'peony',
      word: 'peonylightsilk',
      heart: '#ff9660',
      mid: '#fa6c96',
      outer: '#ff9ec0',
      edge: '#ffe2ee',
      pos: [-5.1, 3.05, -2.8],
      scale: 2.35,
    },
    {
      kind: 'poppy',
      word: 'poppy',
      heart: '#ffd288',
      mid: '#f6740e',
      outer: '#ffa84a',
      edge: '#fff0d2',
      pos: [5.15, 2.95, -2.7],
      scale: 2.25,
    },
    {
      kind: 'blossom',
      word: 'blossom',
      heart: '#ffce60',
      mid: '#f4a278',
      outer: '#ffd0b0',
      edge: '#fff8f2',
      pos: [-3.95, 4.15, -5.2],
      scale: 2.45,
    },
    {
      kind: 'sunflower',
      word: 'sunflower',
      heart: '#4a240c',
      mid: '#ffaa14',
      outer: '#ffd24a',
      edge: '#fff2a6',
      pos: [4.05, 4.2, -5.1],
      scale: 2.5,
    },
    {
      kind: 'watercolor',
      word: 'watercolor',
      heart: '#ffe082',
      mid: '#fa768c',
      outer: '#ffb4a2',
      edge: '#fff2eb',
      pos: [0.0, 5.45, -7.0],
      scale: 2.4,
    },
  ];

  const planeGeo = new THREE.PlaneGeometry(1, 1);
  const spirits = [];

  configs.forEach((cfg, idx) => {
    const tex = buildAsciiFlowerTexture(cfg);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        ...sharedUniforms,
        uMap: { value: tex },
        uPhase: { value: idx * 1.35 },
      },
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
        uniform sampler2D uMap;
        uniform float uTime;
        uniform float uNight;
        uniform float uPhase;
        varying vec2 vUv;
        void main() {
          vec4 tex = texture2D(uMap, vUv);
          if (tex.a < 0.03) discard;
          float radialMask = 1.0 - smoothstep(0.38, 0.5, length(vUv - 0.5));
          float breathe = 0.72 + 0.28 * sin(uTime * 1.35 + uPhase);
          float vis = mix(0.46, 0.76, smoothstep(0.15, 0.9, uNight)) * breathe * radialMask;
          gl_FragColor = vec4(clamp(tex.rgb * 1.08, 0.0, 1.15), tex.a * vis);
        }
      `,
    });

    const mesh = new THREE.Mesh(planeGeo, mat);
    mesh.position.set(...cfg.pos);
    mesh.scale.setScalar(cfg.scale);
    mesh.renderOrder = 4;
    group.add(mesh);
    spirits.push({ mesh, baseY: cfg.pos[1], phase: idx * 1.35 });
  });

  function update(time, camera) {
    for (const s of spirits) {
      s.mesh.position.y = s.baseY + Math.sin(time * 0.9 + s.phase) * 0.16;
      // Gently billboard toward camera on Y so ASCII typography is always crisp & readable
      s.mesh.lookAt(camera.position.x, s.mesh.position.y, camera.position.z);
    }
  }

  return { group, update };
}
