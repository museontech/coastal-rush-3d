export interface ZoneTheme {
  id: string;
  name: string;
  subtitle: string;
  accentHex: string;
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
  oceanDeep: number;
  roadTint: number;
  curbPrimary: number;
  curbSecondary: number;
  accentPrimary: number;
  accentSecondary: number;
  cloudTint: number;
}

export const ZONES: ZoneTheme[] = [
  {
    id: 'plaza',
    name: 'SUNLIT PLAZA',
    subtitle: 'Seaside concrete terraces, skate bowls & offshore turbines',
    accentHex: '#2eb8a6',
    skyTop: 0x2cb7e3,
    skyBottom: 0xaef0fb,
    fogColor: 0x99e7f7,
    fogNear: 75,
    fogFar: 240,
    sunColor: 0xfff5dc,
    sunIntensity: 2.35,
    hemiSky: 0x8be4ff,
    hemiGround: 0x7b8ec7,
    hemiIntensity: 1.1,
    oceanColor: 0x1398cc,
    oceanDeep: 0x0b6fa6,
    roadTint: 0xf4efe6,
    curbPrimary: 0x2eb8a6,
    curbSecondary: 0xf7f3ea,
    accentPrimary: 0xef6a5b,
    accentSecondary: 0x4338ca,
    cloudTint: 0xffffff,
  },
  {
    id: 'harbour',
    name: 'HARBOUR PIER',
    subtitle: 'Honey-cedar boardwalk, port cranes & pastel containers',
    accentHex: '#f59e0b',
    skyTop: 0x2196d6,
    skyBottom: 0xdcf4ff,
    fogColor: 0xc9ebfa,
    fogNear: 75,
    fogFar: 235,
    sunColor: 0xffe9be,
    sunIntensity: 2.4,
    hemiSky: 0x9bd7ff,
    hemiGround: 0x8b7e6b,
    hemiIntensity: 1.05,
    oceanColor: 0x0e7ab8,
    oceanDeep: 0x08558c,
    roadTint: 0xdeb07d,
    curbPrimary: 0xf59e0b,
    curbSecondary: 0x1e293b,
    accentPrimary: 0x0ea5e9,
    accentSecondary: 0xf97316,
    cloudTint: 0xfffaf0,
  },
  {
    id: 'botanical',
    name: 'BOTANICAL VIADUCT',
    subtitle: 'Vine-draped arches, cascading waterfalls & glass domes',
    accentHex: '#10b981',
    skyTop: 0x1ea8b8,
    skyBottom: 0xbff7eb,
    fogColor: 0xb2f2e4,
    fogNear: 70,
    fogFar: 230,
    sunColor: 0xf4ffe8,
    sunIntensity: 2.25,
    hemiSky: 0x99f6e4,
    hemiGround: 0x4b7d6c,
    hemiIntensity: 1.15,
    oceanColor: 0x0f9f9c,
    oceanDeep: 0x086f73,
    roadTint: 0xecf3ed,
    curbPrimary: 0x10b981,
    curbSecondary: 0xd1fae5,
    accentPrimary: 0x14b8a6,
    accentSecondary: 0x84cc16,
    cloudTint: 0xf5fffd,
  },
  {
    id: 'sunset',
    name: 'GOLDEN SUNSET DOME',
    subtitle: 'Twilight coral skies, soaring light arcs & neon gates',
    accentHex: '#fb7185',
    skyTop: 0x3b358c,
    skyBottom: 0xff9a76,
    fogColor: 0xf48c7e,
    fogNear: 72,
    fogFar: 235,
    sunColor: 0xffb36b,
    sunIntensity: 2.5,
    hemiSky: 0xffa38c,
    hemiGround: 0x47387a,
    hemiIntensity: 1.15,
    oceanColor: 0x4d4c9c,
    oceanDeep: 0x2d2a69,
    roadTint: 0xe9dff2,
    curbPrimary: 0xfb7185,
    curbSecondary: 0x38bdf8,
    accentPrimary: 0xec4899,
    accentSecondary: 0x22d3ee,
    cloudTint: 0xffd5c2,
  },
];

export const ZONE_LENGTH_METERS = 240;
