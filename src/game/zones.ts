export interface ZoneTheme {
  id: string;
  name: string;
  subtitle: string;
  accentHex: string;
  shockwaveColor: number;
  questPrompt: string;
  questDoneText: string;
  centerX: number;
  centerZ: number;
  spawnX: number;
  spawnY: number;
  spawnZ: number;
  // Vivid Awakened Palette
  skyTop: number;
  skyBottom: number;
  fogColor: number;
  fogNear: number;
  fogFar: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  oceanColor: number;
  cloudTint: number;
  // Dormant Overcast Palette (before awakening!)
  dormantSkyTop: number;
  dormantSkyBottom: number;
  dormantFogColor: number;
  dormantOceanColor: number;
  dormantSunIntensity: number;
}

export const ZONES: ZoneTheme[] = [
  {
    id: 'plaza',
    name: 'SUNLIT PLAZA',
    subtitle: 'Seaside skate terraces, runaway ducks & Solar Globe bay',
    accentHex: '#2eb8a6',
    shockwaveColor: 0x2eb8a6,
    questPrompt: 'Chase 4 Runaway Ducks into the Plaza Pool',
    questDoneText: 'Plaza Awakened — Solar Globe & Monorail Online!',
    centerX: 0,
    centerZ: 0,
    spawnX: 0,
    spawnY: 2.0,
    spawnZ: 18,
    skyTop: 0x2cb7e3,
    skyBottom: 0xaef0fb,
    fogColor: 0x99e7f7,
    fogNear: 95,
    fogFar: 295,
    sunColor: 0xfff5dc,
    sunIntensity: 2.4,
    hemiSky: 0x8be4ff,
    hemiGround: 0x7b8ec7,
    hemiIntensity: 1.14,
    oceanColor: 0x1398cc,
    cloudTint: 0xffffff,
    dormantSkyTop: 0x7c93a8,
    dormantSkyBottom: 0xcbd5e1,
    dormantFogColor: 0xbfc9d6,
    dormantOceanColor: 0x5c768d,
    dormantSunIntensity: 1.5,
  },
  {
    id: 'harbour',
    name: 'HARBOUR PIER',
    subtitle: 'Cedar boardwalk, climbable crates & smashing port crane',
    accentHex: '#f59e0b',
    shockwaveColor: 0xf59e0b,
    questPrompt: 'Climb Stacked Crates & Hit the Red Crane Switch',
    questDoneText: 'Harbour Awakened — Crate Smashed & Turbines Spinning!',
    centerX: 66,
    centerZ: -8,
    spawnX: 43,
    spawnY: 0.2,
    spawnZ: 0,
    skyTop: 0x2295d6,
    skyBottom: 0xdff5ff,
    fogColor: 0xcbeafa,
    fogNear: 95,
    fogFar: 295,
    sunColor: 0xffe8bd,
    sunIntensity: 2.45,
    hemiSky: 0x9ed9ff,
    hemiGround: 0x8c7f6c,
    hemiIntensity: 1.1,
    oceanColor: 0x0e7ab8,
    cloudTint: 0xfffaf0,
    dormantSkyTop: 0x708397,
    dormantSkyBottom: 0xc8d2dc,
    dormantFogColor: 0xbbc6d1,
    dormantOceanColor: 0x4f687e,
    dormantSunIntensity: 1.48,
  },
  {
    id: 'botanical',
    name: 'BOTANICAL CANYON',
    subtitle: 'Secret waterfall cave, giant lotus blooms & glass domes',
    accentHex: '#10b981',
    shockwaveColor: 0x10b981,
    questPrompt: 'Walk Through the North Waterfall to Find the Secret Cave',
    questDoneText: 'Botanical Awakened — Waterfalls & Giant Blooms Active!',
    centerX: -76,
    centerZ: -12,
    spawnX: -45,
    spawnY: 0.2,
    spawnZ: -6,
    skyTop: 0x1ea8b8,
    skyBottom: 0xc2f8ec,
    fogColor: 0xb4f2e5,
    fogNear: 90,
    fogFar: 285,
    sunColor: 0xf4ffe8,
    sunIntensity: 2.35,
    hemiSky: 0x99f6e4,
    hemiGround: 0x4b7d6c,
    hemiIntensity: 1.2,
    oceanColor: 0x0f9f9c,
    cloudTint: 0xf5fffd,
    dormantSkyTop: 0x6f8989,
    dormantSkyBottom: 0xc5d5d4,
    dormantFogColor: 0xb9c9c8,
    dormantOceanColor: 0x526e73,
    dormantSunIntensity: 1.45,
  },
  {
    id: 'sunset',
    name: 'GOLDEN SUNSET DOME',
    subtitle: 'Twilight coral skies, neon arches & Spire Fireworks Party',
    accentHex: '#fb7185',
    shockwaveColor: 0xec4899,
    questPrompt: 'Climb the 3-Tier Sunset Spire & Ignite the Party Pad',
    questDoneText: 'Sunset Awakened — Neon Arches & Sky Fireworks Live!',
    centerX: 0,
    centerZ: -74,
    spawnX: 0,
    spawnY: 0.2,
    spawnZ: -54,
    skyTop: 0x3b358c,
    skyBottom: 0xff9a76,
    fogColor: 0xf28d7f,
    fogNear: 90,
    fogFar: 290,
    sunColor: 0xffb36b,
    sunIntensity: 2.5,
    hemiSky: 0xffa690,
    hemiGround: 0x4c3a7e,
    hemiIntensity: 1.18,
    oceanColor: 0x484896,
    cloudTint: 0xffd5c2,
    dormantSkyTop: 0x5c5c75,
    dormantSkyBottom: 0xa6a3b5,
    dormantFogColor: 0x9b98ab,
    dormantOceanColor: 0x4a4d66,
    dormantSunIntensity: 1.4,
  },
];

/** Determine which district the player is currently exploring based on (x, z) coordinates */
export function getZoneIndexAt(x: number, z: number): number {
  if (z < -42 && Math.abs(x) < 48) return 3; // Golden Sunset Dome (North)
  if (x > 36) return 1; // Harbour Pier (East)
  if (x < -36) return 2; // Botanical Canyon (West)
  return 0; // Sunlit Plaza (Center)
}
