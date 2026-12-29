/**
 * Boutique Indie-Game Flying 3D ASCII Whispers & Celestial Rose-Heart Crest.
 * Framed deliberately around the periphery so the central moon, rose archway,
 * planar reflection pool, and serif game title breathe with cinema-grade clarity.
 */

const ROMANTIC_ASCII_WORDS = [
  'blossom',
  'forever',
  'moonlight',
  'cherish',
  'starlight',
  'velvet',
  'organza',
  'butterfly',
  'eden blush',
  'juliette',
  'never wilts',
  'serenade',
  'always',
  'for you',
  'petal',
  'heavenly',
  '· * ·',
  '✧',
  'je t’aime',
  'te amo',
  'ti amo',
];

const CONSTELLATION_GLYPHS = ['*', '+', '·', '✧', '·', 'r', 'o', 's', 'e'];

export class AsciiWelcomeOverlay {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.active = true;
    this.launching = false;
    this.launchProgress = 0;
    this.onFinishLaunch = null;

    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
    this.themeColors = {
      primary: '#f4a3bc',
      secondary: '#f9e3be',
      accent: '#cfc0ff',
    };

    this.streamWords = [];
    this.crestNodes = [];
    this.prefersReducedMotion = options.prefersReducedMotion || false;

    this._resize();
    this._initParticles();
    this._bindEvents();
  }

  setThemeColors(primary, secondary, accent) {
    this.themeColors.primary = primary;
    this.themeColors.secondary = secondary;
    this.themeColors.accent = accent;
  }

  _bindEvents() {
    this._onResize = () => {
      const wasPortrait = this.height > this.width;
      this._resize();
      if (wasPortrait !== this.height > this.width) {
        this._initParticles();
      }
    };
    this._onPointerMove = (e) => {
      this.pointer.targetX = (e.clientX / Math.max(1, this.width)) * 2 - 1;
      this.pointer.targetY = (e.clientY / Math.max(1, this.height)) * 2 - 1;
    };
    window.addEventListener('resize', this._onResize);
    window.addEventListener('pointermove', this._onPointerMove, { passive: true });
  }

  _resize() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
  }

  _initParticles() {
    const isPortrait = this.height > this.width;
    this.streamWords = [];
    const wordCount = isPortrait ? 64 : 112;
    for (let i = 0; i < wordCount; i++) {
      this.streamWords.push(this._makeWordParticle(true));
    }

    // Whisper-fine 3D ASCII Rose-Heart Constellation hovering inside the upper moon halo
    this.crestNodes = [];
    const crestCount = isPortrait ? 78 : 116;
    for (let i = 0; i < crestCount; i++) {
      const t = (i / crestCount) * Math.PI * 2;
      const layer = (i % 2) * 0.24;
      const scale = 0.78 + layer;
      const hx = 16 * Math.pow(Math.sin(t), 3) * scale;
      const hy =
        -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * scale;

      this.crestNodes.push({
        hx: hx / 17,
        hy: hy / 17,
        hz: (Math.random() - 0.5) * 0.28,
        glyph: CONSTELLATION_GLYPHS[i % CONSTELLATION_GLYPHS.length],
        phase: Math.random() * Math.PI * 2,
        colorSlot: i % 3,
      });
    }
  }

  _makeWordParticle(initial = false) {
    const isPortrait = this.height > this.width;
    const angle = Math.random() * Math.PI * 2;
    // Keep a generous clear corridor in the center for the archway + title lockup
    const radius = (isPortrait ? 0.42 : 0.52) + Math.pow(Math.random(), 0.75) * 1.15;
    return {
      x: Math.cos(angle) * radius * (isPortrait ? 0.92 : 1.38),
      y: Math.sin(angle) * radius * (isPortrait ? 1.18 : 0.88),
      z: initial ? 0.35 + Math.random() * 2.65 : 2.75 + Math.random() * 0.35,
      speed: 0.1 + Math.random() * 0.18,
      driftPhase: Math.random() * Math.PI * 2,
      text: ROMANTIC_ASCII_WORDS[Math.floor(Math.random() * ROMANTIC_ASCII_WORDS.length)],
      colorSlot: Math.floor(Math.random() * 3),
    };
  }

  triggerEnterWarp(onComplete) {
    if (this.launching) return;
    this.launching = true;
    this.launchProgress = 0;
    this.onFinishLaunch = onComplete;
  }

  updateAndDraw(dt, elapsed) {
    if (!this.active) return;

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    ctx.clearRect(0, 0, this.width, this.height);

    const fadeAlpha = this.launching ? Math.max(0, 1 - this.launchProgress * 1.2) : 1;

    // Gentle cinematic gradient anchoring only top & lower title area so center sanctuary stays vivid
    const lowerGrad = ctx.createLinearGradient(0, this.height * 0.45, 0, this.height);
    lowerGrad.addColorStop(0, `rgba(9, 6, 18, 0)`);
    lowerGrad.addColorStop(0.55, `rgba(9, 6, 18, ${0.32 * fadeAlpha})`);
    lowerGrad.addColorStop(1, `rgba(7, 5, 14, ${0.72 * fadeAlpha})`);
    ctx.fillStyle = lowerGrad;
    ctx.fillRect(0, this.height * 0.45, this.width, this.height * 0.55);

    this.pointer.x += (this.pointer.targetX - this.pointer.x) * Math.min(1, dt * 4.0);
    this.pointer.y += (this.pointer.targetY - this.pointer.y) * Math.min(1, dt * 4.0);

    if (this.launching) {
      this.launchProgress += dt * 0.85;
      if (this.launchProgress >= 1.0) {
        this.active = false;
        this.canvas.classList.add('is-hidden');
        ctx.restore();
        if (this.onFinishLaunch) this.onFinishLaunch();
        return;
      }
    }

    const isPortrait = this.height > this.width;
    const cx = this.width * 0.5;
    const cy = this.height * (isPortrait ? 0.44 : 0.48);
    const fov = Math.min(this.width, this.height) * (isPortrait ? 0.72 : 0.62);
    const palette = [
      this.themeColors.secondary,
      this.themeColors.primary,
      this.themeColors.accent,
    ];

    const warpBoost = this.launching ? 1 + Math.pow(this.launchProgress, 1.8) * 19.0 : 1.0;
    const motionScale = this.prefersReducedMotion ? 0.14 : 1.0;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // 1. Delicate peripheral flying ASCII word whispers
    for (let i = 0; i < this.streamWords.length; i++) {
      const p = this.streamWords[i];
      p.z -= dt * p.speed * warpBoost * motionScale;

      if (p.z <= 0.16) {
        if (this.launching) continue;
        Object.assign(p, this._makeWordParticle(false));
      }

      const swirlX =
        p.x +
        Math.sin(elapsed * 0.38 + p.driftPhase) * 0.05 * motionScale -
        this.pointer.x * 0.12 * (3.0 - p.z) * 0.35;
      const swirlY =
        p.y +
        Math.cos(elapsed * 0.32 + p.driftPhase) * 0.04 * motionScale -
        this.pointer.y * 0.1 * (3.0 - p.z) * 0.35;

      const invZ = 1.0 / p.z;
      const sx = cx + swirlX * fov * invZ;
      const sy = cy + swirlY * fov * invZ;

      if (sx < -100 || sx > this.width + 100 || sy < -40 || sy > this.height + 40) continue;

      // Clear central archway + generous bottom title zone so typography reads cleanly
      const dxCenter = (sx - cx) / (this.width * (isPortrait ? 0.36 : 0.3));
      const dyCenter = (sy - this.height * 0.42) / (this.height * 0.28);
      const centerMask = Math.min(1.0, Math.max(0.06, (Math.hypot(dxCenter, dyCenter) - 0.38) * 1.15));

      const dxTitle = (sx - cx) / (this.width * (isPortrait ? 0.54 : 0.38));
      const dyTitle = (sy - this.height * 0.78) / (this.height * 0.26);
      const titleMask = Math.min(1.0, Math.max(0.0, (Math.hypot(dxTitle, dyTitle) - 0.55) * 1.4));

      const depthAlpha =
        Math.min(1, (3.0 - p.z) / 1.0) *
        Math.min(1, (p.z - 0.16) / 0.36) *
        centerMask *
        titleMask;
      const alpha = depthAlpha * fadeAlpha * 0.66;
      if (alpha <= 0.025) continue;

      const baseSize = isPortrait ? 10.5 : 12.0;
      const fontSize = Math.max(9, Math.min(22, baseSize * invZ));
      ctx.font = `400 ${fontSize.toFixed(1)}px "JetBrains Mono", monospace`;
      ctx.fillStyle = palette[p.colorSlot];
      ctx.globalAlpha = alpha;
      ctx.shadowColor = palette[p.colorSlot];
      ctx.shadowBlur = fontSize > 14 ? 9 : 0;

      ctx.fillText(p.text, sx, sy);
    }

    // 2. Ethereal rotating ASCII rose-heart constellation suspended softly in the sky above the bouquet
    const crestCenterY = this.height * (isPortrait ? 0.22 : 0.18);
    const crestRadius = Math.min(this.width, this.height) * (isPortrait ? 0.085 : 0.072);
    const rotY = elapsed * 0.32 * motionScale + this.pointer.x * 0.35;
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    const expandCrest = this.launching ? 1 + Math.pow(this.launchProgress, 1.5) * 6.5 : 1.0;

    ctx.shadowBlur = 8;
    for (let i = 0; i < this.crestNodes.length; i++) {
      const n = this.crestNodes[i];
      const rx = (n.hx * cosR - n.hz * sinR) * expandCrest;
      const rz = n.hx * sinR + n.hz * cosR;
      const ry = (n.hy + Math.sin(elapsed * 1.5 + n.phase) * 0.025 * motionScale) * expandCrest;

      const sx = cx + rx * crestRadius;
      const sy = crestCenterY + ry * crestRadius;
      const pulse = 0.45 + 0.55 * Math.sin(elapsed * 2.1 + n.phase);
      const depthScale = 0.8 + 0.25 * (rz + 0.5);

      ctx.globalAlpha = Math.max(0, Math.min(1, pulse * fadeAlpha * 0.72));
      ctx.fillStyle = palette[n.colorSlot];
      ctx.shadowColor = palette[n.colorSlot];
      ctx.font = `400 ${((isPortrait ? 10 : 11) * depthScale).toFixed(1)}px "JetBrains Mono", monospace`;
      ctx.fillText(n.glyph, sx, sy);
    }

    ctx.restore();
  }

  dispose() {
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('pointermove', this._onPointerMove);
  }
}
