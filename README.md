# COASTAL RUSH — 3D Solarpunk Open-World Explorer

A single-player **360° free-roam 3D exploration & collectible-hunting game** built with **Three.js + Vite + TypeScript**, inspired by the sunny cel-shaded seaside solarpunk aesthetic of Shopify's BFCM Skate Park (`bfcm.shopify.com/skate`).

## Key Features

- **Relaxed Free-Roam Exploration (No Auto-Run)**:
  - Walk, jog, jump, and double-jump freely in any direction at a comfortable pace (`7.5 m/s` default jog, adjustable `4.5–13.5 m/s` in Settings, optional `SHIFT` sprint) with full mouse-drag / `Q` & `E` 360° orbit camera.
- **4 Interconnected Seaside Districts** (walk seamlessly between all 4 areas with dynamic sky, sun, fog, and ocean mood shifts—or fast-travel via the **Districts** panel):
  1. **Sunlit Plaza (Center)** — Elevated graffiti-stenciled spawn overlook, checkered skate bowls, climbable mint-awning terrace pavilion, and a bridge out to the giant rotating **Solar Horizon Globe** island.
  2. **Harbour Pier (East)** — Honey-cedar timber pier, multi-level climbable pastel shipping containers & catwalks, towering harbour cranes, and offshore wind turbines.
  3. **Botanical Canyon (West)** — Stepped stone cliff terraces, twin cascading turquoise waterfalls, vine-draped viaduct arches, and two walk-in glass greenhouses.
  4. **Golden Sunset Dome (North)** — Twilight coral-violet atmosphere, soaring luminous neon arches, glowing festival pylons, and a climbable 3-tier **Sunset Spire**.
- **Scattered Collectibles + Live Configurator & Mini-Map Radar**:
  - Dozens of collectibles tucked into rooftops, container tops, greenhouses, waterfall pools, behind palms, and around the Solar Globe—plus 4 hidden **R-U-S-H** letters (one secret spot per district).
  - Real-time top-left **Mini-Map Radar** showing all 4 districts, your facing direction, and toggleable dots for remaining items.
  - Customize active item types, world treasure density (`Cozy / Normal / Rich / Max`), visual theme (`Gold Coin / Crystal / Neon Cube / Solar Ring`), custom `.glb/.gltf` collectible upload, points, magnet radius, and base jog speed.
- **External 3D Character Import & Replacement (`.glb`, `.gltf`, `.fbx`, `.obj`)**:
  - Drag-and-drop or browse local 3D models, load via public URL, or test immediately with the bundled `public/models/sample-astro-bot.glb`.
  - Auto-scaling, ground alignment, facing rotation (`0° / 90° / 180° / 270°`), embedded animation clip matching, and procedural walk bounce for static models.
- **100% English UI & Pure Single-Player**.

## Controls

| Action | Desktop | Mobile |
| --- | --- | --- |
| Free Move (360°) | `W / A / S / D` or Arrow Keys | Left Virtual Stick |
| Sprint | Hold `SHIFT` | — |
| Jump / Double Jump | `SPACE` | Right `JUMP` Button |
| Orbit Camera | Drag Mouse or `Q` / `E` | Drag Screen |
| Zoom Camera | Mouse Wheel | — |

## Local Development & Build

```bash
npm install
npm run dev       # Start local dev server
npm run build     # Type-check and build production bundle to ./dist
npm run preview   # Preview production build locally
```
