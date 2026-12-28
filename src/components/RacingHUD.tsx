import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Flame,
  Megaphone,
  Pause,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CameraMode, HudSnapshot, InputState } from '../game/types';

function BrakeIcon({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M4.8 7.5a8.5 8.5 0 0 0 0 9" />
      <path d="M19.2 7.5a8.5 8.5 0 0 1 0 9" />
      <circle cx="12" cy="12" r="5.5" />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
      <path d="M12 8.1v1.2M12 14.7v1.2M8.1 12h1.2M14.7 12h1.2" strokeWidth="1.6" />
    </svg>
  );
}

interface RacingHUDProps {
  hud: HudSnapshot;
  cameraMode: CameraMode;
  showTouchControls: boolean;
  autoAccelerate: boolean;
  soundMuted: boolean;
  onPause: () => void;
  onCycleCamera: () => void;
  onToggleMute: () => void;
  onInput: (partial: Partial<InputState>) => void;
  onHornPulse: () => void;
}

export function RacingHUD({
  hud,
  cameraMode,
  showTouchControls,
  autoAccelerate,
  soundMuted,
  onPause,
  onCycleCamera,
  onToggleMute,
  onInput,
  onHornPulse,
}: RacingHUDProps) {
  const maxGauge = Math.max(360, hud.maxSpeedKmh);
  const ratio = Math.min(1, hud.speedKmh / maxGauge);
  const arcLen = 220;
  const dashOffset = arcLen * (1 - ratio);

  const cameraLabel = cameraMode === 'chase' ? 'Chase' : cameraMode === 'close' ? 'Close' : 'Cockpit';

  const bindHold = (key: keyof InputState) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      onInput({ [key]: true });
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      onInput({ [key]: false });
    },
    onPointerCancel: () => onInput({ [key]: false }),
    onPointerLeave: () => onInput({ [key]: false }),
  });

  const speedCluster = (
    <div className="flex items-center gap-3 sm:gap-4 bg-[#090b10]/82 border border-white/12 rounded-2xl px-3 py-1.5 sm:px-4 sm:py-2.5">
      {/* Arc Gauge */}
      <div className="relative w-20 h-13 sm:w-24 sm:h-16 flex items-end justify-center shrink-0">
        <svg viewBox="0 0 160 100" className="w-full h-full overflow-visible">
          <path
            d="M 18 86 A 66 66 0 1 1 142 86"
            fill="none"
            stroke="rgba(255,255,255,0.12)"
            strokeWidth="12"
            strokeLinecap="round"
          />
          <path
            d="M 18 86 A 66 66 0 1 1 142 86"
            fill="none"
            stroke={hud.nitroActive ? '#22d3ee' : ratio > 0.78 ? '#ef4444' : '#f59e0b'}
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={arcLen}
            strokeDashoffset={dashOffset}
          />
        </svg>
        <div className="absolute bottom-0 text-center leading-none">
          <div className="font-mono-num font-extrabold text-xl sm:text-2xl text-white">
            {hud.speedKmh}
          </div>
          <div className="text-[8px] sm:text-[9px] font-semibold tracking-widest text-white/55">
            KM/H
          </div>
        </div>
      </div>

      {/* Gear & Nitro Column */}
      <div className="flex flex-col gap-1.5 min-w-[78px] sm:min-w-[98px]">
        <div className="flex items-baseline justify-between">
          <span className="text-[9px] font-semibold tracking-wider text-white/55">GEAR</span>
          <span className="font-display font-bold text-base sm:text-lg text-amber-400 leading-none">
            {hud.gear}
            <span className="text-[11px] text-white/45 font-normal">/6</span>
          </span>
        </div>

        <div>
          <div className="flex items-center justify-between mb-0.5">
            <span className="flex items-center gap-0.5 text-[9px] font-semibold tracking-wider text-cyan-300">
              <Flame className="w-2.5 h-2.5" />
              NITRO
            </span>
            <span className="font-mono-num text-[10px] font-bold text-white/85">
              {hud.nitro}%
            </span>
          </div>
          <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
            <div
              className={`h-full transition-[width] duration-75 ${
                hud.nitroActive ? 'bg-cyan-300' : 'bg-cyan-500'
              }`}
              style={{ width: `${hud.nitro}%` }}
            />
          </div>
        </div>

        <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden">
          <div
            className={`h-full transition-[width] duration-75 ${
              hud.rpmRatio > 0.85 ? 'bg-red-500' : 'bg-amber-400'
            }`}
            style={{ width: `${Math.round(hud.rpmRatio * 100)}%` }}
          />
        </div>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between hud-safe">
      {/* Top HUD Telemetry Bar */}
      <div className="flex items-start justify-between gap-2">
        {/* Left: Score, Distance, Potty */}
        <div className="flex items-center gap-2.5 sm:gap-4 bg-[#090b10]/82 border border-white/12 rounded-xl px-3 py-1.5 sm:px-4 sm:py-2">
          <div>
            <div className="text-[9px] font-semibold tracking-wider text-white/55">SCORE</div>
            <div className="font-mono-num font-bold text-sm sm:text-lg text-white leading-tight">
              {hud.score.toLocaleString()}
            </div>
          </div>
          <div className="h-6 w-px bg-white/12" />
          <div className="hidden sm:block">
            <div className="text-[9px] font-semibold tracking-wider text-white/55">BEST</div>
            <div className="font-mono-num font-bold text-sm sm:text-base text-amber-300 leading-tight">
              {hud.bestScore.toLocaleString()}
            </div>
          </div>
          <div className="hidden sm:block h-6 w-px bg-white/12" />
          <div>
            <div className="text-[9px] font-semibold tracking-wider text-white/55">DIST</div>
            <div className="font-mono-num font-bold text-xs sm:text-base text-white leading-tight">
              {hud.distanceKm.toFixed(2)} <span className="text-[10px] font-normal text-white/60">km</span>
            </div>
          </div>
          <div className="h-6 w-px bg-white/12" />
          <div className="flex items-center gap-1">
            <span className="text-sm sm:text-base leading-none shrink-0" role="img" aria-label="potty">💩</span>
            <span className="font-mono-num font-bold text-xs sm:text-base text-amber-300 leading-tight">
              {hud.runCoins}
            </span>
          </div>
        </div>

        {/* Right: Quick action controls */}
        <div className="flex items-center gap-1.5 pointer-events-auto">
          <button
            type="button"
            onClick={onCycleCamera}
            title="Switch Camera"
            aria-label="Switch Camera"
            className="flex items-center gap-1.5 h-10 px-2.5 sm:px-3 rounded-xl bg-[#090b10]/82 active:bg-[#1a2234] border border-white/12 text-xs font-semibold text-white transition-colors cursor-pointer"
          >
            <Camera className="w-4 h-4 text-amber-400" />
            <span className="hidden md:inline">{cameraLabel}</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            title="Toggle Audio"
            aria-label="Toggle Audio"
            className="flex items-center justify-center w-10 h-10 rounded-xl bg-[#090b10]/82 active:bg-[#1a2234] border border-white/12 text-white transition-colors cursor-pointer"
          >
            {soundMuted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-white/85" />}
          </button>

          <button
            type="button"
            onClick={onPause}
            title="Pause"
            aria-label="Pause"
            className="flex items-center justify-center w-10 h-10 rounded-xl bg-[#090b10]/82 active:bg-amber-500 active:text-slate-950 border border-white/12 text-white transition-colors cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Ephemeral Center Callout Toast (Near Miss / Crash) */}
      {hud.toast && (
        <div className="absolute top-16 sm:top-20 left-1/2 -translate-x-1/2 text-center pointer-events-none px-3 w-full max-w-md">
          <div
            className={`font-display font-extrabold text-xl sm:text-3xl tracking-wider [text-shadow:0_4px_18px_rgba(0,0,0,0.85)] ${
              hud.toast.tone === 'cyan'
                ? 'text-cyan-300'
                : hud.toast.tone === 'red'
                ? 'text-red-400'
                : hud.toast.tone === 'gold'
                ? 'text-amber-300'
                : 'text-amber-400'
            }`}
          >
            {hud.toast.label}
          </div>
          {hud.toast.sublabel && (
            <div className="text-xs sm:text-sm font-semibold text-white/90 [text-shadow:0_2px_8px_rgba(0,0,0,0.9)]">
              {hud.toast.sublabel}
            </div>
          )}
        </div>
      )}

      {/* Bottom Area: Mobile-first thumb controls + Speedometer */}
      {showTouchControls ? (
        <div className="flex flex-col gap-2">
          {/* Portrait mobile: compact speedometer cleanly above thumb controls */}
          <div className="flex sm:hidden justify-center">
            {speedCluster}
          </div>

          <div className="flex items-end justify-between gap-2 pointer-events-auto">
            {/* Left Thumb: Steering Arrows */}
            <div className="flex items-center gap-2 sm:gap-3">
              <button
                type="button"
                aria-label="Steer Left"
                {...bindHold('left')}
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#090b10]/82 active:bg-amber-500 active:text-slate-950 active:scale-95 border border-white/18 flex items-center justify-center text-white shadow-lg transition-transform touch-none"
              >
                <ChevronLeft className="w-9 h-9 sm:w-10 sm:h-10" />
              </button>
              <button
                type="button"
                aria-label="Steer Right"
                {...bindHold('right')}
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#090b10]/82 active:bg-amber-500 active:text-slate-950 active:scale-95 border border-white/18 flex items-center justify-center text-white shadow-lg transition-transform touch-none"
              >
                <ChevronRight className="w-9 h-9 sm:w-10 sm:h-10" />
              </button>
            </div>

            {/* Landscape mobile / wider screens: speedometer sits cleanly between thumbs */}
            <div className="hidden sm:flex items-end justify-center pointer-events-none">
              {speedCluster}
            </div>

            {/* Right Thumb: Horn, Nitro, Brake, Gas */}
            <div className="flex items-end gap-1.5 sm:gap-2.5">
              <div className="flex flex-col gap-1.5 sm:gap-2">
                <button
                  type="button"
                  aria-label="Horn"
                  title="Horn"
                  {...bindHold('horn')}
                  className={`h-11 sm:h-12 min-w-[52px] sm:min-w-[60px] rounded-xl border flex items-center justify-center shadow-lg transition-all touch-none ${
                    hud.hornActive
                      ? 'bg-amber-400 text-slate-950 border-amber-200 scale-95'
                      : 'bg-[#090b10]/82 active:bg-amber-400 active:text-slate-950 border-white/18 text-amber-300'
                  }`}
                >
                  <Megaphone className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  aria-label="Nitro Boost"
                  title="Nitro Boost"
                  {...bindHold('nitro')}
                  className={`h-12 sm:h-14 min-w-[52px] sm:min-w-[60px] rounded-xl border flex items-center justify-center shadow-lg transition-all touch-none ${
                    hud.nitroActive
                      ? 'bg-cyan-400 text-slate-950 border-cyan-200 scale-95'
                      : 'bg-cyan-950/85 text-cyan-300 border-cyan-400/50 active:bg-cyan-400 active:text-slate-950'
                  }`}
                >
                  <Flame className="w-5 h-5 sm:w-6 sm:h-6" />
                </button>
              </div>

              <button
                type="button"
                aria-label="Brake"
                title="Brake"
                {...bindHold('brake')}
                className="w-15 h-16 sm:w-18 sm:h-20 rounded-2xl bg-red-950/85 active:bg-red-500 active:scale-95 border border-red-400/45 flex items-center justify-center text-red-200 active:text-white shadow-lg transition-transform touch-none"
              >
                <BrakeIcon className="w-8 h-8 sm:w-9 sm:h-9" />
              </button>

              <button
                type="button"
                aria-label="Accelerate"
                {...bindHold('accelerate')}
                className={`w-15 h-24 sm:w-20 sm:h-26 rounded-2xl border flex flex-col items-center justify-center gap-1 shadow-lg active:scale-95 transition-transform touch-none ${
                  autoAccelerate
                    ? 'bg-emerald-900/80 border-emerald-400/60 text-emerald-100 active:bg-emerald-400 active:text-slate-950'
                    : 'bg-emerald-950/85 border-emerald-400/50 text-emerald-200 active:bg-emerald-400 active:text-slate-950'
                }`}
              >
                <span className="text-xs sm:text-sm font-display font-bold leading-none">GAS</span>
                {autoAccelerate && (
                  <span className="text-[9px] font-semibold tracking-wider text-emerald-300/90 leading-none">
                    AUTO
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Optional layout when user manually hides touch controls in Settings */
        <div className="flex items-end justify-between gap-4">
          <div className="hidden md:flex items-center gap-3 text-xs text-white/75 bg-[#090b10]/82 border border-white/12 rounded-xl px-4 py-2.5 pointer-events-auto">
            <button
              type="button"
              onClick={onHornPulse}
              title="Horn (H)"
              aria-label="Horn (H)"
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-[11px] font-bold transition-colors cursor-pointer ${
                hud.hornActive
                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                  : 'bg-white/5 hover:bg-white/15 border-white/15 text-amber-300'
              }`}
            >
              <Megaphone className="w-4 h-4" />
              <span className="font-mono-num text-[10px]">H</span>
            </button>
            <span className="text-white/25" aria-hidden="true">·</span>
            <span className="flex items-center gap-2">
              <span>↑ Gas</span>
              <span className="text-white/25" aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                ↓ <BrakeIcon className="w-4 h-4 text-red-400" />
              </span>
              <span className="text-white/25" aria-hidden="true">·</span>
              <span>← → Steer</span>
              <span className="text-white/25" aria-hidden="true">·</span>
              <span>Space Nitro</span>
            </span>
          </div>
          <div className="ml-auto">{speedCluster}</div>
        </div>
      )}
    </div>
  );
}
