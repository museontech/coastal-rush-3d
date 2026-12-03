export type GameState = 'menu' | 'playing' | 'paused' | 'gameover';

export type BuiltInCharacterId = 'visor' | 'mintbot' | 'coral';

export type CollectibleDensity = 'low' | 'normal' | 'rich' | 'fever';
export type CollectibleStyle = 'coin' | 'star' | 'cube' | 'ring' | 'custom';
export type CollectibleKind = 'coin' | 'gem' | 'letter' | 'magnet' | 'shield' | 'turbo';

export interface CollectibleConfig {
  enableCoins: boolean;
  enableGems: boolean;
  enableLetters: boolean;
  enableMagnet: boolean;
  enableShield: boolean;
  enableTurbo: boolean;
  density: CollectibleDensity;
  style: CollectibleStyle;
  coinPoints: number;
  magnetRadius: number;
}

export const DEFAULT_COLLECTIBLE_CONFIG: CollectibleConfig = {
  enableCoins: true,
  enableGems: true,
  enableLetters: true,
  enableMagnet: true,
  enableShield: true,
  enableTurbo: true,
  density: 'normal',
  style: 'coin',
  coinPoints: 25,
  magnetRadius: 7.5,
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

export interface HudSnapshot {
  state: GameState;
  score: number;
  distance: number;
  coins: number;
  bestScore: number;
  bestDistance: number;
  zoneIndex: number;
  zoneName: string;
  zoneAccent: string;
  collectedLetters: string[];
  magnetRemaining: number;
  shieldActive: boolean;
  turboRemaining: number;
  speedMultiplier: number;
}
