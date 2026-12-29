# Rosarium — For Dear Vrinda

A real-time 3D moonlit fountain sanctuary built with Three.js & Vite, featuring:

- **9 Procedural 3D Flower Species**:
  - 5 Botanical Roses (*Rouge Éternel*, *Juliette*, *Eden Blush*, *Lune Blanche*, *Soleil d'Or*)
  - **Luminous Peony** (*Paeonia*)
  - **Silk Pleated Poppy** (*Papaver*)
  - **Watercolor Open Bloom**
  - **Golden Sunflower** (*Helianthus*)
- **5 Holographic ASCII-Art Spirit Flowers** floating softly behind the moon-gate archway (`peonylightsilk`, `poppy`, `blossom`, `sunflower`, `watercolor`).
- **Real-Time Planar Reflection Pool & Twin Cascading Waterfalls**: Fluted alabaster tiered lotus fountains with glassy Fresnel waterfalls, arcing water jets, animated dual-octave Voronoi water caustics, rising mist, rim roses, fairy-pearl lights, and interactive click/tap expanding ripples.
- **Articulated 3D Ragdoll Cat**: Strolls, trots, pauses curiously, and splashes inside the circular fountain pool—triggering live water ripples and ballistic splash droplets on every paw step.
- **Physically-Inspired Rendering Pipeline**: Procedural FBM/cellular tangent-space normal maps, subsurface scattering (SSS), ambient occlusion, soft `PCFShadowMap` directional shadows, Fresnel rim lighting, selective bloom, and `ACESFilmicToneMapping`.
- **Boutique Game Title Screen & Mobile-First UI**: Transparent flying 3D ASCII whispers, cinema letterbox opening, centered Hinglish fly-in message, one-shot non-looping bloom-opening animation, cute rotating sweet quotes, 5 butterfly/moonlight aura palettes (also synced when tapping any bloom), and responsive portrait mobile framing.

## Run Locally

```bash
npm install
npm run dev
```

## Build & Deploy

```bash
npm run build
```

Pre-configured for zero-config static deployment on **Vercel** (`vercel.json`), **Netlify** (`netlify.toml`), or drag-and-drop `dist/` on `app.netlify.com/drop`.
