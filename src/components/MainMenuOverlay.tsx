import { Bike, Moon, Play, Settings, Sun, Sunrise, Trophy } from 'lucide-react';
import { BikeSpec, SaveData, TimeOfDay } from '../game/types';

interface MainMenuOverlayProps {
  save: SaveData;
  selectedBike: BikeSpec;
  onStart: () => void;
  onOpenGarage: () => void;
  onOpenSettings: () => void;
  onChangeTime: (mode: TimeOfDay) => void;
}

export function MainMenuOverlay({
  save,
  selectedBike,
  onStart,
  onOpenGarage,
  onOpenSettings,
  onChangeTime,
}: MainMenuOverlayProps) {
  const timeOptions: Array<{ id: TimeOfDay; label: string; icon: typeof Sun }> = [
    { id: 'day', label: 'Day', icon: Sun },
    { id: 'sunset', label: 'Sunset', icon: Sunrise },
    { id: 'night', label: 'Night', icon: Moon },
  ];

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between menu-safe sm:p-8 lg:p-10 pointer-events-none">
      {/* Top Bar: Rider summary & Environment selector */}
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-center gap-2.5 sm:gap-3.5 text-xs sm:text-sm text-white/90 bg-[#090b10]/82 border border-white/12 pl-1.5 pr-3 sm:pr-4 py-1.5 rounded-xl pointer-events-auto">
          <img
            src="/assets/aistudio/Neon-lit_3D_Portrait_in_Pink_c9714dea.png"
            alt="Rider portrait"
            className="w-8 h-8 rounded-lg object-cover object-top border border-pink-400/50 shrink-0"
          />
          <div className="flex items-center gap-1.5">
            <Trophy className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="font-mono-num font-bold text-white">{save.bestScore.toLocaleString()}</span>
          </div>
          <span className="text-white/25" aria-hidden="true">·</span>
          <div className="flex items-center gap-1">
            <span className="text-sm sm:text-base leading-none shrink-0" role="img" aria-label="potty">💩</span>
            <span className="font-mono-num font-bold text-amber-300">{save.totalCoins.toLocaleString()}</span>
          </div>
          <span className="hidden sm:inline text-white/25" aria-hidden="true">·</span>
          <div className="hidden sm:flex items-center text-white/75">
            <span>{save.bestDistanceKm.toFixed(2)} km</span>
          </div>
        </div>

        {/* Time of day segmented control */}
        <div className="flex items-center gap-1 p-1 bg-[#090b10]/82 border border-white/12 rounded-xl pointer-events-auto">
          {timeOptions.map(({ id, label, icon: Icon }) => {
            const active = save.settings.timeOfDay === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onChangeTime(id)}
                aria-label={label}
                className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-white/75 hover:text-white hover:bg-white/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Hero Title & Thumb-friendly Action Stack */}
      <div className="max-w-lg pointer-events-auto flex flex-col gap-3 sm:gap-4 mt-auto pb-1 sm:pb-4">
        <div>
          <p className="text-[11px] sm:text-xs font-semibold tracking-widest text-amber-400 mb-1 [text-shadow:0_2px_10px_rgba(0,0,0,0.85)]">
            {selectedBike.name}
          </p>
          <h1 className="font-display font-extrabold text-white leading-[1.08] tracking-normal text-[clamp(2.6rem,9vw,4.8rem)] [text-shadow:0_6px_28px_rgba(0,0,0,0.8)]">
            আমাদের <span className="text-amber-400">রাস্তা</span>
          </h1>
        </div>

        {/* Big Mobile-First Play & Secondary Buttons */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={onStart}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2.5 px-8 py-4 rounded-2xl bg-red-600 hover:bg-red-500 active:scale-[0.97] text-white font-display font-bold text-lg tracking-wide shadow-lg shadow-red-900/45 transition-all whitespace-nowrap cursor-pointer min-h-[54px]"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>Start Game</span>
          </button>

          <button
            type="button"
            onClick={onOpenGarage}
            className="flex items-center justify-center gap-2 px-5 py-4 rounded-2xl bg-[#0d111a]/90 hover:bg-[#1a2234] active:scale-[0.97] border border-white/15 text-white font-semibold text-sm transition-all whitespace-nowrap cursor-pointer min-h-[54px]"
          >
            <Bike className="w-4 h-4 text-amber-400" />
            <span>Garage</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Settings"
            className="flex items-center justify-center gap-2 px-4 sm:px-5 py-4 rounded-2xl bg-[#0d111a]/90 hover:bg-[#1a2234] active:scale-[0.97] border border-white/15 text-white font-semibold text-sm transition-all whitespace-nowrap cursor-pointer min-h-[54px]"
          >
            <Settings className="w-4 h-4 text-white/80" />
            <span className="hidden sm:inline">Settings</span>
          </button>
        </div>
      </div>
    </div>
  );
}
