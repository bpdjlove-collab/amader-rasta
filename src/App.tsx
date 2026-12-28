import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HighwayBikeEngine } from './game/engine';
import { GameAudio } from './game/audio';
import { loadSaveData, persistSaveData, resetBestScoreData } from './game/storage';
import {
  BIKE_CATALOG,
  BikeSpec,
  CameraMode,
  GamePhase,
  GameSettings,
  HudSnapshot,
  InputState,
  RunSummary,
  SaveData,
  TimeOfDay,
} from './game/types';
import { SpeedLinesOverlay } from './components/SpeedLinesOverlay';
import { MainMenuOverlay } from './components/MainMenuOverlay';
import { RacingHUD } from './components/RacingHUD';
import { GarageModal } from './components/GarageModal';
import { SettingsModal } from './components/SettingsModal';
import { PauseModal } from './components/PauseModal';
import { GameOverModal } from './components/GameOverModal';
import {
  hideMenuBanner,
  initAdMob,
  isNativeAdMobAvailable,
  maybeShowInterstitialOnGameOver,
  showMenuBanner,
  showRewardedBonusAd,
} from './game/admob';

const INITIAL_HUD: HudSnapshot = {
  speedKmh: 0,
  maxSpeedKmh: 360,
  gear: 1,
  rpmRatio: 0.25,
  nitro: 100,
  nitroActive: false,
  distanceKm: 0,
  score: 0,
  bestScore: 0,
  runCoins: 0,
  nearMisses: 0,
  combo: 0,
  difficultyLevel: 1,
  isBraking: false,
  hornActive: false,
  toast: null,
};

function detectTouchCapable(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(pointer: coarse)').matches ||
    'ontouchstart' in window ||
    window.innerWidth <= 900
  );
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<HighwayBikeEngine | null>(null);
  const audioRef = useRef<GameAudio | null>(null);
  const motionRef = useRef<{ intensity: number; nitro: boolean }>({ intensity: 0, nitro: false });
  const phaseRef = useRef<GamePhase>('menu');
  const prevPhaseBeforeSettingsRef = useRef<GamePhase>('menu');

  const [save, setSave] = useState<SaveData>(() => loadSaveData());
  const [phase, setPhase] = useState<GamePhase>('menu');
  const [hud, setHud] = useState<HudSnapshot>(() => ({
    ...INITIAL_HUD,
    bestScore: loadSaveData().bestScore,
  }));
  const [summary, setSummary] = useState<RunSummary | null>(null);
  const [previewBikeId, setPreviewBikeId] = useState<string>(() => loadSaveData().selectedBikeId);
  const [isTouchDevice, setIsTouchDevice] = useState<boolean>(() => detectTouchCapable());
  const [contextLost, setContextLost] = useState(false);
  const [rewardClaimed, setRewardClaimed] = useState(false);
  const [rewardLoading, setRewardLoading] = useState(false);
  const nativeAdsAvailable = isNativeAdMobAvailable();

  const selectedBike = useMemo<BikeSpec>(
    () => BIKE_CATALOG.find((b) => b.id === save.selectedBikeId) ?? BIKE_CATALOG[0],
    [save.selectedBikeId]
  );

  const previewBike = useMemo<BikeSpec>(
    () => BIKE_CATALOG.find((b) => b.id === previewBikeId) ?? selectedBike,
    [previewBikeId, selectedBike]
  );

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  // Listen for viewport resize to toggle auto touch controls smoothly
  useEffect(() => {
    const onResize = () => setIsTouchDevice(detectTouchCapable());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const showTouchControls =
    save.settings.touchControls === 'always'
      ? true
      : save.settings.touchControls === 'off'
      ? false
      : isTouchDevice;

  // Keep localStorage synced cleanly whenever save changes
  const updateSave = useCallback((updater: (prev: SaveData) => SaveData) => {
    setSave((prev) => {
      const next = updater(prev);
      persistSaveData(next);
      return next;
    });
  }, []);

  // Initialize Three.js engine & Web Audio synthesizer once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const initialSave = loadSaveData();
    const initialBike = BIKE_CATALOG.find((b) => b.id === initialSave.selectedBikeId) ?? BIKE_CATALOG[0];

    const audio = new GameAudio();
    audio.configure(
      initialSave.settings.sfxEnabled,
      initialSave.settings.sfxVolume,
      initialSave.settings.musicEnabled,
      initialSave.settings.musicVolume
    );
    audioRef.current = audio;

    const engine = new HighwayBikeEngine(
      mount,
      {
        onHudUpdate: (snapshot) => setHud(snapshot),
        onCoinCollected: () => {
          // Coins are tallied into save upon game over so mid-run updates stay ultra light
        },
        onGameOver: (runSummary) => {
          setSummary(runSummary);
          setRewardClaimed(false);
          setPhase('gameover');
          updateSave((prev) => ({
            ...prev,
            bestScore: Math.max(prev.bestScore, runSummary.score),
            bestDistanceKm: Math.max(prev.bestDistanceKm, runSummary.distanceKm),
            totalCoins: prev.totalCoins + runSummary.coinsEarned,
            totalRuns: prev.totalRuns + 1,
          }));
          if (isNativeAdMobAvailable()) {
            void maybeShowInterstitialOnGameOver();
          }
        },
        onContextLost: () => setContextLost(true),
      },
      audio,
      {
        bikeSpec: initialBike,
        customPaintHex: initialSave.customPaintHex,
        timeOfDay: initialSave.settings.timeOfDay,
        cameraMode: initialSave.settings.cameraMode,
        difficulty: initialSave.settings.difficulty,
        autoAccelerate: initialSave.settings.autoAccelerate,
        bestScore: initialSave.bestScore,
      },
      (intensity, nitro) => {
        motionRef.current.intensity = intensity;
        motionRef.current.nitro = nitro;
      }
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
      audio.dispose();
      audioRef.current = null;
    };
  }, [updateSave]);

  // Sync bike preview / selection changes into live 3D scene
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const activeSpec = phase === 'garage' ? previewBike : selectedBike;
    engine.setBikeConfig(activeSpec, save.customPaintHex);
  }, [phase, previewBike, selectedBike, save.customPaintHex]);

  // Sync settings changes into live 3D engine & audio
  useEffect(() => {
    const engine = engineRef.current;
    const audio = audioRef.current;
    if (engine) {
      engine.applyEnvironment(save.settings.timeOfDay);
      engine.setCameraMode(save.settings.cameraMode);
      engine.setDifficulty(save.settings.difficulty);
      engine.setAutoAccelerate(save.settings.autoAccelerate);
      engine.setBestScore(save.bestScore);
    }
    if (audio) {
      audio.configure(
        save.settings.sfxEnabled,
        save.settings.sfxVolume,
        save.settings.musicEnabled,
        save.settings.musicVolume
      );
    }
  }, [save.settings, save.bestScore]);

  // Initialize AdMob on native mobile platforms and toggle banner by screen phase
  useEffect(() => {
    void initAdMob({
      onAdOpen: () => audioRef.current?.setPaused(true),
      onAdClose: () => audioRef.current?.setPaused(false),
    });
  }, []);

  useEffect(() => {
    if (phase === 'menu') {
      void showMenuBanner();
    } else {
      void hideMenuBanner();
    }
  }, [phase]);

  const handleWatchRewardAd = useCallback(async () => {
    if (!nativeAdsAvailable || rewardClaimed || rewardLoading) return;
    setRewardLoading(true);
    audioRef.current?.setPaused(true);
    const earned = await showRewardedBonusAd();
    audioRef.current?.setPaused(false);
    setRewardLoading(false);
    if (earned) {
      setRewardClaimed(true);
      updateSave((prev) => ({
        ...prev,
        totalCoins: prev.totalCoins + 50,
      }));
    }
  }, [nativeAdsAvailable, rewardClaimed, rewardLoading, updateSave]);

  const unlockAudioAndClick = useCallback(() => {
    audioRef.current?.unlock();
    audioRef.current?.playUiClick();
  }, []);

  const handleStartRace = useCallback(() => {
    unlockAudioAndClick();
    setSummary(null);
    setRewardClaimed(false);
    engineRef.current?.setBikeConfig(selectedBike, save.customPaintHex);
    engineRef.current?.startNewRace();
    setPhase('playing');
  }, [selectedBike, save.customPaintHex, unlockAudioAndClick]);

  const handlePause = useCallback(() => {
    if (phaseRef.current !== 'playing') return;
    unlockAudioAndClick();
    engineRef.current?.setPhase('paused');
    setPhase('paused');
  }, [unlockAudioAndClick]);

  const handleResume = useCallback(() => {
    if (phaseRef.current !== 'paused') return;
    unlockAudioAndClick();
    engineRef.current?.setPhase('playing');
    setPhase('playing');
  }, [unlockAudioAndClick]);

  const handleOpenGarage = useCallback(() => {
    unlockAudioAndClick();
    setPreviewBikeId(save.selectedBikeId);
    engineRef.current?.setPhase('garage');
    setPhase('garage');
  }, [save.selectedBikeId, unlockAudioAndClick]);

  const handleCloseGarage = useCallback(() => {
    unlockAudioAndClick();
    setPreviewBikeId(save.selectedBikeId);
    engineRef.current?.setPhase('menu');
    setPhase('menu');
  }, [save.selectedBikeId, unlockAudioAndClick]);

  const handleOpenSettings = useCallback(() => {
    unlockAudioAndClick();
    prevPhaseBeforeSettingsRef.current = phaseRef.current === 'settings' ? 'menu' : phaseRef.current;
    setPhase('settings');
  }, [unlockAudioAndClick]);

  const handleCloseSettings = useCallback(() => {
    unlockAudioAndClick();
    const back = prevPhaseBeforeSettingsRef.current;
    if (back === 'paused') {
      setPhase('paused');
    } else if (back === 'garage') {
      setPhase('garage');
    } else {
      setPhase('menu');
    }
  }, [unlockAudioAndClick]);

  const handleMainMenu = useCallback(() => {
    unlockAudioAndClick();
    setSummary(null);
    engineRef.current?.setPhase('menu');
    setPhase('menu');
  }, [unlockAudioAndClick]);

  const handleUpdateSettings = useCallback(
    (partial: Partial<GameSettings>) => {
      unlockAudioAndClick();
      updateSave((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...partial },
      }));
    },
    [updateSave, unlockAudioAndClick]
  );

  const handleChangeTime = useCallback(
    (mode: TimeOfDay) => {
      handleUpdateSettings({ timeOfDay: mode });
    },
    [handleUpdateSettings]
  );

  const handleCycleCamera = useCallback(() => {
    const order: CameraMode[] = ['chase', 'close', 'cockpit'];
    const idx = order.indexOf(save.settings.cameraMode);
    const next = order[(idx + 1) % order.length];
    handleUpdateSettings({ cameraMode: next });
  }, [save.settings.cameraMode, handleUpdateSettings]);

  const handleToggleMute = useCallback(() => {
    const muted = !save.settings.sfxEnabled && !save.settings.musicEnabled;
    handleUpdateSettings({ sfxEnabled: muted, musicEnabled: muted });
  }, [save.settings.sfxEnabled, save.settings.musicEnabled, handleUpdateSettings]);

  const handleSelectOrBuyBike = useCallback(
    (bike: BikeSpec) => {
      unlockAudioAndClick();
      if (save.unlockedBikeIds.includes(bike.id)) {
        updateSave((prev) => ({ ...prev, selectedBikeId: bike.id }));
      } else if (save.totalCoins >= bike.price) {
        updateSave((prev) => ({
          ...prev,
          totalCoins: prev.totalCoins - bike.price,
          unlockedBikeIds: [...prev.unlockedBikeIds, bike.id],
          selectedBikeId: bike.id,
        }));
      }
    },
    [save.unlockedBikeIds, save.totalCoins, updateSave, unlockAudioAndClick]
  );

  const handleSelectPaint = useCallback(
    (hex: string | null) => {
      unlockAudioAndClick();
      updateSave((prev) => ({ ...prev, customPaintHex: hex }));
    },
    [updateSave, unlockAudioAndClick]
  );

  const handleResetBestScore = useCallback(() => {
    unlockAudioAndClick();
    setSave((prev) => resetBestScoreData(prev));
    engineRef.current?.setBestScore(0);
    setHud((prev) => ({ ...prev, bestScore: 0 }));
  }, [unlockAudioAndClick]);

  const handleInput = useCallback((partial: Partial<InputState>) => {
    engineRef.current?.setInputState(partial);
  }, []);

  const handleHornPulse = useCallback(() => {
    engineRef.current?.triggerHornPulse();
  }, []);

  // Desktop keyboard bindings
  useEffect(() => {
    const mapKey = (e: KeyboardEvent, down: boolean) => {
      const code = e.code;
      if (
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'Space'
      ) {
        e.preventDefault();
      }

      if (down && !e.repeat) {
        if (code === 'KeyP' || code === 'Escape') {
          if (phaseRef.current === 'playing') {
            handlePause();
          } else if (phaseRef.current === 'paused') {
            handleResume();
          } else if (phaseRef.current === 'settings') {
            handleCloseSettings();
          } else if (phaseRef.current === 'garage') {
            handleCloseGarage();
          }
          return;
        }
        if (code === 'KeyC' && phaseRef.current === 'playing') {
          handleCycleCamera();
          return;
        }
        if (code === 'KeyR' && phaseRef.current === 'gameover') {
          handleStartRace();
          return;
        }
      }

      if (phaseRef.current !== 'playing') return;

      switch (code) {
        case 'ArrowLeft':
        case 'KeyA':
          engineRef.current?.setInputState({ left: down });
          break;
        case 'ArrowRight':
        case 'KeyD':
          engineRef.current?.setInputState({ right: down });
          break;
        case 'ArrowUp':
        case 'KeyW':
          engineRef.current?.setInputState({ accelerate: down });
          break;
        case 'ArrowDown':
        case 'KeyS':
          engineRef.current?.setInputState({ brake: down });
          break;
        case 'Space':
        case 'ShiftLeft':
        case 'ShiftRight':
          engineRef.current?.setInputState({ nitro: down });
          break;
        case 'KeyH':
          engineRef.current?.setInputState({ horn: down });
          break;
      }
    };

    const onKeyDown = (e: KeyboardEvent) => mapKey(e, true);
    const onKeyUp = (e: KeyboardEvent) => mapKey(e, false);
    const onBlur = () => {
      engineRef.current?.setInputState({
        left: false,
        right: false,
        accelerate: false,
        brake: false,
        nitro: false,
        horn: false,
      });
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [handlePause, handleResume, handleCloseSettings, handleCloseGarage, handleCycleCamera, handleStartRace]);

  const soundMuted = !save.settings.sfxEnabled && !save.settings.musicEnabled;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#090b10]">
      {/* Isolated WebGL canvas container */}
      <div ref={canvasMountRef} className="fixed inset-0 z-0 w-full h-full" />

      {/* High-speed radial motion blur overlay */}
      <SpeedLinesOverlay intensityRef={motionRef} />

      {/* WebGL Context Lost fallback */}
      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#090b10] p-6 text-center">
          <div className="max-w-sm border border-white/15 rounded-2xl p-6 bg-[#111622]">
            <h2 className="font-display font-bold text-xl text-white mb-2">Graphics Context Lost</h2>
            <p className="text-sm text-white/70 mb-4">
              Your browser interrupted the 3D renderer. Reload the page to jump back on the highway.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-sm cursor-pointer"
            >
              Reload Game
            </button>
          </div>
        </div>
      )}

      {/* Active UI Layer */}
      {phase === 'menu' && (
        <MainMenuOverlay
          save={save}
          selectedBike={selectedBike}
          onStart={handleStartRace}
          onOpenGarage={handleOpenGarage}
          onOpenSettings={handleOpenSettings}
          onChangeTime={handleChangeTime}
        />
      )}

      {phase === 'playing' && (
        <RacingHUD
          hud={hud}
          cameraMode={save.settings.cameraMode}
          showTouchControls={showTouchControls}
          autoAccelerate={save.settings.autoAccelerate}
          soundMuted={soundMuted}
          onPause={handlePause}
          onCycleCamera={handleCycleCamera}
          onToggleMute={handleToggleMute}
          onInput={handleInput}
          onHornPulse={handleHornPulse}
        />
      )}

      {phase === 'garage' && (
        <GarageModal
          save={save}
          previewBike={previewBike}
          onPreviewBike={(bike) => {
            unlockAudioAndClick();
            setPreviewBikeId(bike.id);
          }}
          onSelectOrBuyBike={handleSelectOrBuyBike}
          onSelectPaint={handleSelectPaint}
          onClose={handleCloseGarage}
          onRace={handleStartRace}
        />
      )}

      {phase === 'paused' && (
        <PauseModal
          onResume={handleResume}
          onRestart={handleStartRace}
          onOpenSettings={handleOpenSettings}
          onMainMenu={handleMainMenu}
        />
      )}

      {phase === 'settings' && (
        <SettingsModal
          settings={save.settings}
          onUpdate={handleUpdateSettings}
          onResetBestScore={handleResetBestScore}
          onClose={handleCloseSettings}
        />
      )}

      {phase === 'gameover' && summary && (
        <GameOverModal
          summary={summary}
          showRewardAdButton={nativeAdsAvailable}
          rewardClaimed={rewardClaimed}
          rewardLoading={rewardLoading}
          onWatchRewardAd={handleWatchRewardAd}
          onRestart={handleStartRace}
          onOpenGarage={handleOpenGarage}
          onMainMenu={handleMainMenu}
        />
      )}
    </div>
  );
}
