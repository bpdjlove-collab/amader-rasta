import { BIKE_CATALOG, SaveData } from './types';

const STORAGE_KEY = 'highway_bike_rush_3d_save_v1';

export const DEFAULT_SAVE: SaveData = {
  bestScore: 0,
  bestDistanceKm: 0,
  totalCoins: 120,
  unlockedBikeIds: [BIKE_CATALOG[0].id],
  selectedBikeId: BIKE_CATALOG[0].id,
  customPaintHex: null,
  totalRuns: 0,
  settings: {
    timeOfDay: 'sunset',
    cameraMode: 'chase',
    difficulty: 'pro',
    autoAccelerate: true,
    touchControls: 'always',
    sfxEnabled: true,
    sfxVolume: 0.75,
    musicEnabled: true,
    musicVolume: 0.42,
  },
};

export function loadSaveData(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const parsed = JSON.parse(raw) as Partial<SaveData> & { mobileDefaultsApplied?: boolean };
    const unlocked = Array.isArray(parsed.unlockedBikeIds) && parsed.unlockedBikeIds.length > 0
      ? parsed.unlockedBikeIds
      : [BIKE_CATALOG[0].id];
    if (!unlocked.includes(BIKE_CATALOG[0].id)) {
      unlocked.unshift(BIKE_CATALOG[0].id);
    }
    const selectedBikeId = typeof parsed.selectedBikeId === 'string' && unlocked.includes(parsed.selectedBikeId)
      ? parsed.selectedBikeId
      : BIKE_CATALOG[0].id;
    const mergedSettings = {
      ...DEFAULT_SAVE.settings,
      ...(parsed.settings ?? {}),
    };
    if (!parsed.mobileDefaultsApplied) {
      mergedSettings.touchControls = 'always';
      mergedSettings.autoAccelerate = true;
    }
    const nextSave: SaveData = {
      bestScore: typeof parsed.bestScore === 'number' && Number.isFinite(parsed.bestScore) ? Math.max(0, Math.floor(parsed.bestScore)) : 0,
      bestDistanceKm: typeof parsed.bestDistanceKm === 'number' && Number.isFinite(parsed.bestDistanceKm) ? Math.max(0, parsed.bestDistanceKm) : 0,
      totalCoins: typeof parsed.totalCoins === 'number' && Number.isFinite(parsed.totalCoins) ? Math.max(0, Math.floor(parsed.totalCoins)) : DEFAULT_SAVE.totalCoins,
      unlockedBikeIds: unlocked,
      selectedBikeId,
      customPaintHex: typeof parsed.customPaintHex === 'string' ? parsed.customPaintHex : null,
      totalRuns: typeof parsed.totalRuns === 'number' ? Math.max(0, Math.floor(parsed.totalRuns)) : 0,
      settings: mergedSettings,
    };
    if (!parsed.mobileDefaultsApplied) {
      try {
        window.localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ ...nextSave, mobileDefaultsApplied: true })
        );
      } catch {
        // Ignore storage restrictions
      }
    }
    return nextSave;
  } catch {
    return structuredClone(DEFAULT_SAVE);
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...data, mobileDefaultsApplied: true }));
  } catch {
    // Ignore storage quota or sandbox restrictions
  }
}

export function resetBestScoreData(data: SaveData): SaveData {
  const next: SaveData = {
    ...data,
    bestScore: 0,
    bestDistanceKm: 0,
  };
  persistSaveData(next);
  return next;
}
