export type GamePhase = 'menu' | 'playing' | 'paused' | 'garage' | 'settings' | 'gameover';

export type TimeOfDay = 'day' | 'sunset' | 'night';

export type CameraMode = 'chase' | 'close' | 'cockpit';

export type Difficulty = 'cruise' | 'pro' | 'insane';

export type TouchControlsMode = 'auto' | 'always' | 'off';

export interface BikeSpec {
  id: string;
  name: string;
  category: string;
  price: number;
  bodyColor: string;
  secondaryColor: string;
  accentColor: string;
  rimColor: string;
  frameColor: string;
  suitColor: string;
  helmetColor: string;
  visorColor: string;
  stats: {
    topSpeed: number; // km/h display max (without nitro)
    acceleration: number; // 1..100 rating
    handling: number; // 1..100 rating
    nitroPower: number; // 1..100 rating
  };
  physics: {
    maxSpeedMs: number; // m/s normal max
    nitroBonusMs: number; // m/s added during nitro
    accelRate: number; // m/s^2
    brakeRate: number; // m/s^2
    steerSpeed: number; // m/s lateral responsiveness
    nitroDrain: number; // per second
    nitroRegen: number; // per second
  };
}

export const BIKE_CATALOG: BikeSpec[] = [
  {
    id: 'apex-rr1',
    name: 'Apex RR-1',
    category: 'Superbike',
    price: 0,
    bodyColor: '#dc2626',
    secondaryColor: '#f4f4f5',
    accentColor: '#f59e0b',
    rimColor: '#e4e4e7',
    frameColor: '#1f242d',
    suitColor: '#18181b',
    helmetColor: '#dc2626',
    visorColor: '#0f172a',
    stats: {
      topSpeed: 285,
      acceleration: 74,
      handling: 78,
      nitroPower: 72,
    },
    physics: {
      maxSpeedMs: 79,
      nitroBonusMs: 26,
      accelRate: 24,
      brakeRate: 44,
      steerSpeed: 11.2,
      nitroDrain: 27,
      nitroRegen: 6.5,
    },
  },
  {
    id: 'vortex-zx',
    name: 'Vortex ZX-10',
    category: 'Track Spec',
    price: 180,
    bodyColor: '#16a34a',
    secondaryColor: '#111827',
    accentColor: '#a3e635',
    rimColor: '#a3e635',
    frameColor: '#18181b',
    suitColor: '#111827',
    helmetColor: '#15803d',
    visorColor: '#090d16',
    stats: {
      topSpeed: 312,
      acceleration: 83,
      handling: 84,
      nitroPower: 80,
    },
    physics: {
      maxSpeedMs: 86.5,
      nitroBonusMs: 29,
      accelRate: 28,
      brakeRate: 48,
      steerSpeed: 12.2,
      nitroDrain: 25,
      nitroRegen: 7.5,
    },
  },
  {
    id: 'phantom-s1000',
    name: 'Phantom S1K',
    category: 'Endurance',
    price: 380,
    bodyColor: '#2563eb',
    secondaryColor: '#e2e8f0',
    accentColor: '#38bdf8',
    rimColor: '#38bdf8',
    frameColor: '#cbd5e1',
    suitColor: '#0f172a',
    helmetColor: '#e2e8f0',
    visorColor: '#0ea5e9',
    stats: {
      topSpeed: 334,
      acceleration: 90,
      handling: 89,
      nitroPower: 88,
    },
    physics: {
      maxSpeedMs: 92.8,
      nitroBonusMs: 32,
      accelRate: 32,
      brakeRate: 52,
      steerSpeed: 13.0,
      nitroDrain: 23,
      nitroRegen: 8.5,
    },
  },
  {
    id: 'hyperion-v4',
    name: 'Hyperion V4',
    category: 'Hyperbike',
    price: 650,
    bodyColor: '#18181b',
    secondaryColor: '#f59e0b',
    accentColor: '#fbbf24',
    rimColor: '#d97706',
    frameColor: '#27272a',
    suitColor: '#09090b',
    helmetColor: '#f59e0b',
    visorColor: '#111827',
    stats: {
      topSpeed: 365,
      acceleration: 97,
      handling: 94,
      nitroPower: 96,
    },
    physics: {
      maxSpeedMs: 101.4,
      nitroBonusMs: 35,
      accelRate: 36,
      brakeRate: 56,
      steerSpeed: 13.8,
      nitroDrain: 21,
      nitroRegen: 10.0,
    },
  },
];

export interface GameSettings {
  timeOfDay: TimeOfDay;
  cameraMode: CameraMode;
  difficulty: Difficulty;
  autoAccelerate: boolean;
  touchControls: TouchControlsMode;
  sfxEnabled: boolean;
  sfxVolume: number; // 0..1
  musicEnabled: boolean;
  musicVolume: number; // 0..1
}

export interface SaveData {
  bestScore: number;
  bestDistanceKm: number;
  totalCoins: number;
  unlockedBikeIds: string[];
  selectedBikeId: string;
  customPaintHex: string | null;
  totalRuns: number;
  settings: GameSettings;
}

export interface HudSnapshot {
  speedKmh: number;
  maxSpeedKmh: number;
  gear: number;
  rpmRatio: number;
  nitro: number; // 0..100
  nitroActive: boolean;
  distanceKm: number;
  score: number;
  bestScore: number;
  runCoins: number;
  nearMisses: number;
  combo: number;
  difficultyLevel: number;
  isBraking: boolean;
  hornActive: boolean;
  toast: { id: number; label: string; sublabel?: string; tone: 'gold' | 'amber' | 'cyan' | 'red' } | null;
}

export interface RunSummary {
  score: number;
  bestScore: number;
  isNewBest: boolean;
  distanceKm: number;
  coinsEarned: number;
  nearMisses: number;
  maxSpeedKmh: number;
  crashReason: string;
}

export interface InputState {
  left: boolean;
  right: boolean;
  accelerate: boolean;
  brake: boolean;
  nitro: boolean;
  horn: boolean;
}
