# COASTAL RUSH — 3D Solarpunk Runner

A single-player 3D endless runner built with **Three.js + Vite + TypeScript**, inspired by the sunny cel-shaded seaside solarpunk aesthetic of Shopify's BFCM Skate Park (`bfcm.shopify.com/skate`).

## Key Features

- **4 Dynamic Seaside Map Zones** (auto-transitions smoothly every `400m`, or jump straight to any district in the **Map Zones** panel):
  1. **Sunlit Plaza** — Cream concrete terraces, checkered skate ramps, offshore spinning wind turbines, sailboats, elevated monorail sky-train, and the giant rotating Solar Horizon Globe.
  2. **Harbour Pier** — Honey-cedar timber boardwalk, pastel shipping containers, and towering coastal port cranes.
  3. **Botanical Viaduct** — Vine-draped solarpunk arches, cascading turquoise waterfalls, and sunlit glass greenhouses.
  4. **Golden Sunset Dome** — Twilight coral-violet skies, soaring luminous kinetic light arcs, and neon speed gates.
- **Live Collectibles Configurator**:
  - Toggle **Solar Coins**, **Prism Gems**, **R-U-S-H Bonus Letters**, **Magnet**, **Energy Shield**, and **Turbo Star** individually.
  - Customize **Spawn Density** (`Low / Normal / Rich / Fever`), **Primary Visual Theme** (`Gold Coin / Crystal / Neon Cube / Solar Ring`), **Score Values**, and **Magnet Pull Radius**.
  - Upload a custom **3D `.glb` / `.gltf`** model to replace the primary collectible mesh.
- **External 3D Character Import & Replacement (`.glb`, `.gltf`, `.fbx`, `.obj`)**:
  - Drag-and-drop a local 3D model, browse files, load from a public URL, or test immediately with the bundled `public/models/sample-astro-bot.glb`.
  - Automatic bounding-box scaling and ground alignment (`y = 0`).
  - Embedded skeletal animation auto-matching (`AnimationMixer`) with clip selector, plus procedural run-bounce/lean motion so even unrigged static models feel kinetic and alive.
  - Live tuning for **Facing Rotation (`0° / 90° / 180° / 270°`)**, **Scale**, and **Height Offset** with close-up showcase camera.
- **100% English UI & Single-Player Local High Scores**.

## Controls

| Action | Desktop | Mobile |
| --- | --- | --- |
| Steer Left / Right | `A` / `D` or `←` / `→` | Swipe Left / Right |
| Jump / Double Jump | `SPACE`, `W`, or `↑` | Tap or Swipe Up |
| Slide / Fast-Fall | `S`, `↓`, or `SHIFT` | Swipe Down |
| Pause / Resume | `P` or `ESC` | Pause button |

## Local Development & Build

```bash
npm install
npm run dev       # Start local dev server
npm run build     # Type-check and build production bundle to ./dist
npm run preview   # Preview production build locally
```

To regenerate the bundled sample `.glb` character:

```bash
node scripts/generate-sample-glb.mjs
```
