export type BuiltInCharacterId = 'visor' | 'mintbot' | 'coral';

export type CollectibleDensity = 'cozy' | 'normal' | 'rich' | 'treasure';
export type CollectibleStyle = 'coin' | 'star' | 'cube' | 'ring' | 'custom';
export type CollectibleKind = 'coin' | 'gem' | 'letter' | 'magnet' | 'boots';

export interface CollectibleConfig {
  enableCoins: boolean;
  enableGems: boolean;
  enableLetters: boolean;
  enableMagnet: boolean;
  enableBoots: boolean;
  density: CollectibleDensity;
  style: CollectibleStyle;
  coinPoints: number;
  magnetRadius: number;
  showRadarDots: boolean;
}

export const DEFAULT_COLLECTIBLE_CONFIG: CollectibleConfig = {
  enableCoins: true,
  enableGems: true,
  enableLetters: true,
  enableMagnet: true,
  enableBoots: true,
  density: 'normal',
  style: 'coin',
  coinPoints: 25,
  magnetRadius: 7.5,
  showRadarDots: true,
};

export interface CharacterTuning {
  rotationDeg: number;
  scale: number;
  yOffset: number;
  selectedClip: string;
  proceduralMotion: boolean;
}

export const DEFAULT_CHARACTER_TUNING: CharacterTuning = {
  rotationDeg: 180,
  scale: 1.0,
  yOffset: 0,
  selectedClip: 'auto',
  proceduralMotion: true,
};

export interface RadarDot {
  x: number;
  z: number;
  kind: CollectibleKind | 'quest';
}

export interface HudSnapshot {
  isExploring: boolean;
  score: number;
  collectedCount: number;
  totalCollectibles: number;
  zoneIndex: number;
  zoneName: string;
  zoneAccent: string;
  discoveredZones: number[];
  awakenedZones: number[];
  currentQuestTitle: string;
  currentQuestDone: boolean;
  ducksRescued: number;
  collectedLetters: string[];
  magnetRemaining: number;
  bootsRemaining: number;
  moveSpeed: number;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  cameraYaw: number;
  radarDots: RadarDot[];
  allCollected: boolean;
}
