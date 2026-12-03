export interface ZoneTheme {
  id: string;
  name: string;
  subtitle: string;
  accentHex: string;
  centerX: number;
  centerZ: number;
  spawnX: number;
  spawnY: number;
  spawnZ: number;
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
}

export const ZONES: ZoneTheme[] = [
  {
    id: 'plaza',
    name: 'SUNLIT PLAZA',
    subtitle: 'Seaside skate terraces, striped pavilions & Solar Globe bay',
    accentHex: '#2eb8a6',
    centerX: 0,
    centerZ: 0,
    spawnX: 0,
    spawnY: 2.0,
    spawnZ: 18,
    skyTop: 0x2cb7e3,
    skyBottom: 0xaef0fb,
    fogColor: 0x99e7f7,
    fogNear: 95,
    fogFar: 290,
    sunColor: 0xfff5dc,
    sunIntensity: 2.35,
    hemiSky: 0x8be4ff,
    hemiGround: 0x7b8ec7,
    hemiIntensity: 1.12,
    oceanColor: 0x1398cc,
    cloudTint: 0xffffff,
  },
  {
    id: 'harbour',
    name: 'HARBOUR PIER',
    subtitle: 'Cedar boardwalk, climbable shipping containers & port cranes',
    accentHex: '#f59e0b',
    centerX: 66,
    centerZ: -8,
    spawnX: 43,
    spawnY: 0.2,
    spawnZ: 0,
    skyTop: 0x2295d6,
    skyBottom: 0xdff5ff,
    fogColor: 0xcbeafa,
    fogNear: 95,
    fogFar: 290,
    sunColor: 0xffe8bd,
    sunIntensity: 2.4,
    hemiSky: 0x9ed9ff,
    hemiGround: 0x8c7f6c,
    hemiIntensity: 1.08,
    oceanColor: 0x0e7ab8,
    cloudTint: 0xfffaf0,
  },
  {
    id: 'botanical',
    name: 'BOTANICAL CANYON',
    subtitle: 'Vine-draped stone arches, waterfalls & sunlit greenhouses',
    accentHex: '#10b981',
    centerX: -76,
    centerZ: -12,
    spawnX: -45,
    spawnY: 0.2,
    spawnZ: -6,
    skyTop: 0x1ea8b8,
    skyBottom: 0xc2f8ec,
    fogColor: 0xb4f2e5,
    fogNear: 90,
    fogFar: 280,
    sunColor: 0xf4ffe8,
    sunIntensity: 2.28,
    hemiSky: 0x99f6e4,
    hemiGround: 0x4b7d6c,
    hemiIntensity: 1.18,
    oceanColor: 0x0f9f9c,
    cloudTint: 0xf5fffd,
  },
  {
    id: 'sunset',
    name: 'GOLDEN SUNSET DOME',
    subtitle: 'Twilight coral skies, glowing light arches & sky walkways',
    accentHex: '#fb7185',
    centerX: 0,
    centerZ: -74,
    spawnX: 0,
    spawnY: 0.2,
    spawnZ: -54,
    skyTop: 0x3b358c,
    skyBottom: 0xff9a76,
    fogColor: 0xf28d7f,
    fogNear: 90,
    fogFar: 285,
    sunColor: 0xffb36b,
    sunIntensity: 2.45,
    hemiSky: 0xffa690,
    hemiGround: 0x4c3a7e,
    hemiIntensity: 1.15,
    oceanColor: 0x484896,
    cloudTint: 0xffd5c2,
  },
];

/** Determine which district the player is currently exploring based on (x, z) coordinates */
export function getZoneIndexAt(x: number, z: number): number {
  if (z < -42 && Math.abs(x) < 48) return 3; // Golden Sunset Dome (North Plaza)
  if (x > 36) return 1; // Harbour Pier (East Waterfront)
  if (x < -36) return 2; // Botanical Canyon (West Cliffs)
  return 0; // Sunlit Plaza (Central Hub)
}
