import { ArrowLeft, Music, RotateCcw, Volume2 } from 'lucide-react';
import { CameraMode, Difficulty, GameSettings, TimeOfDay, TouchControlsMode } from '../game/types';

interface SettingsModalProps {
  settings: GameSettings;
  onUpdate: (partial: Partial<GameSettings>) => void;
  onResetBestScore: () => void;
  onClose: () => void;
}

export function SettingsModal({ settings, onUpdate, onResetBestScore, onClose }: SettingsModalProps) {
  const segBtn = (active: boolean) =>
    `flex-1 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
      active ? 'bg-amber-500 text-slate-950' : 'text-white/75 hover:text-white hover:bg-white/10'
    }`;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/55">
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-[#0c1018] border border-white/15 rounded-2xl p-5 sm:p-6">
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-display font-bold text-2xl text-white">Settings</h2>
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/8 hover:bg-white/15 text-xs font-semibold text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Done</span>
          </button>
        </div>

        <div className="space-y-5">
          {/* Environment */}
          <div>
            <div className="text-xs font-semibold text-white/60 mb-2">Environment</div>
            <div className="flex items-center gap-1 p-1 bg-white/6 rounded-xl">
              {(['day', 'sunset', 'night'] as TimeOfDay[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onUpdate({ timeOfDay: mode })}
                  className={segBtn(settings.timeOfDay === mode)}
                >
                  {mode === 'day' ? 'Day' : mode === 'sunset' ? 'Sunset' : 'Night'}
                </button>
              ))}
            </div>
          </div>

          {/* Difficulty */}
          <div>
            <div className="text-xs font-semibold text-white/60 mb-2">Traffic Difficulty</div>
            <div className="flex items-center gap-1 p-1 bg-white/6 rounded-xl">
              {(['cruise', 'pro', 'insane'] as Difficulty[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => onUpdate({ difficulty: d })}
                  className={segBtn(settings.difficulty === d)}
                >
                  {d === 'cruise' ? 'Cruise' : d === 'pro' ? 'Pro' : 'Insane'}
                </button>
              ))}
            </div>
          </div>

          {/* Camera View */}
          <div>
            <div className="text-xs font-semibold text-white/60 mb-2">Camera View</div>
            <div className="flex items-center gap-1 p-1 bg-white/6 rounded-xl">
              {(['chase', 'close', 'cockpit'] as CameraMode[]).map((cam) => (
                <button
                  key={cam}
                  type="button"
                  onClick={() => onUpdate({ cameraMode: cam })}
                  className={segBtn(settings.cameraMode === cam)}
                >
                  {cam === 'chase' ? 'Chase' : cam === 'close' ? 'Close' : 'Cockpit'}
                </button>
              ))}
            </div>
          </div>

          {/* Touch Controls */}
          <div>
            <div className="text-xs font-semibold text-white/60 mb-2">Touch Controls</div>
            <div className="flex items-center gap-1 p-1 bg-white/6 rounded-xl">
              {(['auto', 'always', 'off'] as TouchControlsMode[]).map((tc) => (
                <button
                  key={tc}
                  type="button"
                  onClick={() => onUpdate({ touchControls: tc })}
                  className={segBtn(settings.touchControls === tc)}
                >
                  {tc === 'auto' ? 'Auto' : tc === 'always' ? 'Always On' : 'Hidden'}
                </button>
              ))}
            </div>
          </div>

          {/* Auto-Accelerate Toggle */}
          <div className="flex items-center justify-between py-2 border-t border-white/10">
            <div>
              <div className="text-sm font-semibold text-white">Auto-Accelerate</div>
              <div className="text-xs text-white/55">Automatically holds throttle for effortless mobile play</div>
            </div>
            <button
              type="button"
              onClick={() => onUpdate({ autoAccelerate: !settings.autoAccelerate })}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                settings.autoAccelerate ? 'bg-emerald-500 text-slate-950' : 'bg-white/10 text-white/75'
              }`}
            >
              {settings.autoAccelerate ? 'On' : 'Off'}
            </button>
          </div>

          {/* Sound Effects Volume */}
          <div className="space-y-2 border-t border-white/10 pt-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Volume2 className="w-4 h-4 text-amber-400" />
                <span>Engine & SFX</span>
              </div>
              <button
                type="button"
                onClick={() => onUpdate({ sfxEnabled: !settings.sfxEnabled })}
                className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                  settings.sfxEnabled ? 'bg-amber-500 text-slate-950' : 'bg-white/10 text-white/60'
                }`}
              >
                {settings.sfxEnabled ? `${Math.round(settings.sfxVolume * 100)}%` : 'Muted'}
              </button>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(settings.sfxVolume * 100)}
              onChange={(e) => onUpdate({ sfxVolume: Number(e.target.value) / 100, sfxEnabled: true })}
              className="racing-slider"
            />
          </div>

          {/* Background Music Volume */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Music className="w-4 h-4 text-cyan-400" />
                <span>Background Music</span>
              </div>
              <button
                type="button"
                onClick={() => onUpdate({ musicEnabled: !settings.musicEnabled })}
                className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                  settings.musicEnabled ? 'bg-cyan-500 text-slate-950' : 'bg-white/10 text-white/60'
                }`}
              >
                {settings.musicEnabled ? `${Math.round(settings.musicVolume * 100)}%` : 'Muted'}
              </button>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(settings.musicVolume * 100)}
              onChange={(e) => onUpdate({ musicVolume: Number(e.target.value) / 100, musicEnabled: true })}
              className="racing-slider"
            />
          </div>

          {/* Reset Best Score */}
          <div className="pt-4 border-t border-white/10 flex items-center justify-between">
            <span className="text-xs text-white/55">Saved locally in browser storage</span>
            <button
              type="button"
              onClick={onResetBestScore}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-950/70 hover:bg-red-800/70 border border-red-500/30 text-xs font-semibold text-red-200 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Best Score</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
