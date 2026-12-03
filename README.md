# COASTAL RUSH — 3D Solarpunk Revival Park

A single-player **360° free-roam 3D open-world exploration game** built with **Three.js + Vite + TypeScript**, inspired by the sunny cel-shaded seaside solarpunk aesthetic of Shopify's BFCM Skate Park (`bfcm.shopify.com/skate`).

## Core Drama & Creative Mechanics

### 1. Dormant-to-Vivid World Revival Shockwaves
Every district begins powered down in cool overcast monochrome—wind turbines frozen, waterfalls muted, Solar Globe dim, neon arches dark. Completing each district's interactive set-piece unleashes a **giant expanding 3D color shockwave + cinematic camera pull-back**, flooding that entire district with vivid sunlit Solarpunk color and bringing its monuments roaring back to life!

### 2. Four Interactive District Set-Pieces
1. **Sunlit Plaza — Runaway Duck Chaos**: Four oversized squeaky yellow ducks roam the monochrome plaza and flee quacking when you approach. Herd all 4 into the central Plaza Fountain Pool to erupt the fountain geyser, awaken the district, spin up the giant **Solar Horizon Globe**, and launch the **Monorail Sky-Train**!
2. **Harbour Pier — Port Crane Mystery Crate Smash**: Climb the stacked pastel shipping containers and hit the pulsing red **Crane Switch** on the highest container roof. The towering harbour crane swings its boom across the pier and drops a glowing **Golden Mystery Crate**, smashing it into flying shards and showering bonus gems across the boardwalk while firing up all 6 offshore **Wind Turbines**!
3. **Botanical Canyon — Secret Waterfall Cave & Giant Blooms**: Climb the cliff terrace and walk **straight through the North Waterfall curtain** to uncover a hidden crystal grotto. Touch the floating **Ancient Bloom Core** to flood the canyon with emerald color, surge the twin waterfalls, and sprout **10 giant stylized Solarpunk lotus blooms** across the valley and glass greenhouses!
4. **Golden Sunset Dome — Spire Party Ignition & Live 3D Fireworks**: Climb all 3 tiers of the checkered **Sunset Spire** and step onto the neon **Party Ignition Pad** to ignite the pulsing overhead neon light arches and launch a continuous **3D Sky Fireworks Show**!

### 3. Open-World Collectibles, Mini-Map Radar & External 3D Character Import
- **Relaxed Free-Roam Controls (No Auto-Run)**: `7.5 m/s` comfortable jog speed (adjustable `4.5–13.5 m/s`), optional `SHIFT` sprint, `SPACE` jump/double-jump, mouse-drag or `Q/E` 360° orbit camera.
- **Configurable Collectibles**: Toggle Solar Coins, Prism Gems, Secret `R-U-S-H` Letters, Magnets, and Speed Boots; adjust treasure density (`Cozy / Normal / Rich / Max`); switch mesh themes or upload a custom `.glb/.gltf` collectible.
- **Live External 3D Character Import (`.glb`, `.gltf`, `.fbx`, `.obj`)**: Drag-and-drop or upload any local 3D model, paste a public URL, or one-click test with the bundled `public/models/sample-astro-bot.glb`. Includes auto-scaling, ground alignment, rotation presets, animation clip auto-matching, and procedural walk bounce for static models.

## Local Development & Build

```bash
npm install
npm run dev       # Start local dev server
npm run build     # Type-check and build production bundle to ./dist
npm run preview   # Preview production build locally
```
