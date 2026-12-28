import { ArrowLeft, Check, Lock, Play } from 'lucide-react';
import { BIKE_CATALOG, BikeSpec, SaveData } from '../game/types';

interface GarageModalProps {
  save: SaveData;
  previewBike: BikeSpec;
  onPreviewBike: (bike: BikeSpec) => void;
  onSelectOrBuyBike: (bike: BikeSpec) => void;
  onSelectPaint: (hex: string | null) => void;
  onClose: () => void;
  onRace: () => void;
}

const PAINT_SWATCHES: Array<{ label: string; hex: string | null }> = [
  { label: 'Factory', hex: null },
  { label: 'Crimson', hex: '#dc2626' },
  { label: 'Cobalt', hex: '#2563eb' },
  { label: 'Amber', hex: '#d97706' },
  { label: 'Emerald', hex: '#059669' },
  { label: 'Obsidian', hex: '#18181b' },
  { label: 'Pearl', hex: '#e2e8f0' },
];

export function GarageModal({
  save,
  previewBike,
  onPreviewBike,
  onSelectOrBuyBike,
  onSelectPaint,
  onClose,
  onRace,
}: GarageModalProps) {
  const isUnlocked = save.unlockedBikeIds.includes(previewBike.id);
  const isEquipped = save.selectedBikeId === previewBike.id;
  const canAfford = save.totalCoins >= previewBike.price;

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-6 pointer-events-none">
      {/* Top Bar leaving center 3D motorcycle showroom completely open */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onClose}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#090b10]/88 hover:bg-[#1a2234] border border-white/15 text-sm font-semibold text-white transition-colors pointer-events-auto cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#090b10]/88 border border-white/15">
          <span className="text-base leading-none" role="img" aria-label="potty">💩</span>
          <span className="font-mono-num font-bold text-amber-300">{save.totalCoins.toLocaleString()}</span>
          <span className="text-xs text-white/55">potty</span>
        </div>
      </div>

      {/* Bottom-Docked Garage Showroom Panel */}
      <div className="mx-auto w-full max-w-4xl bg-[#0b0e16]/94 border border-white/14 rounded-2xl p-4 sm:p-5 pointer-events-auto">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          {/* Left: Bike selector list & specs */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 overflow-x-auto pb-2">
              {BIKE_CATALOG.map((bike) => {
                const active = previewBike.id === bike.id;
                const unlocked = save.unlockedBikeIds.includes(bike.id);
                return (
                  <button
                    key={bike.id}
                    type="button"
                    onClick={() => onPreviewBike(bike)}
                    className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'bg-amber-500 text-slate-950 border-amber-400'
                        : 'bg-white/5 hover:bg-white/10 text-white border-white/12'
                    }`}
                  >
                    {!unlocked && <Lock className="w-3.5 h-3.5 opacity-80" />}
                    <span>{bike.name}</span>
                  </button>
                );
              })}
            </div>

            {/* Stat Bars */}
            <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'Top Speed', val: `${previewBike.stats.topSpeed} km/h`, pct: (previewBike.stats.topSpeed / 380) * 100 },
                { label: 'Accel', val: `${previewBike.stats.acceleration}`, pct: previewBike.stats.acceleration },
                { label: 'Handling', val: `${previewBike.stats.handling}`, pct: previewBike.stats.handling },
                { label: 'Nitro', val: `${previewBike.stats.nitroPower}`, pct: previewBike.stats.nitroPower },
              ].map((stat) => (
                <div key={stat.label}>
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span className="text-white/60">{stat.label}</span>
                    <span className="font-mono-num font-bold text-white">{stat.val}</span>
                  </div>
                  <div className="w-full h-1.5 bg-white/12 rounded-full overflow-hidden">
                    <div className="h-full bg-amber-400" style={{ width: `${Math.min(100, stat.pct)}%` }} />
                  </div>
                </div>
              ))}
            </div>

            {/* Paint Finish Selector */}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-xs text-white/55 mr-1">Paint:</span>
              {PAINT_SWATCHES.map((swatch) => {
                const selected = save.customPaintHex === swatch.hex;
                return (
                  <button
                    key={swatch.label}
                    type="button"
                    onClick={() => onSelectPaint(swatch.hex)}
                    title={swatch.label}
                    className={`w-6 h-6 rounded-full border-2 transition-transform cursor-pointer ${
                      selected ? 'border-white scale-110' : 'border-white/25 hover:scale-105'
                    }`}
                    style={{ backgroundColor: swatch.hex ?? previewBike.bodyColor }}
                  />
                );
              })}
            </div>
          </div>

          {/* Right: Equip / Unlock / Race Action */}
          <div className="flex sm:flex-row lg:flex-col items-stretch gap-2.5 lg:min-w-[190px] shrink-0">
            <button
              type="button"
              disabled={!isUnlocked && !canAfford}
              onClick={() => onSelectOrBuyBike(previewBike)}
              className={`flex-1 flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-display font-bold text-sm transition-colors whitespace-nowrap ${
                isEquipped
                  ? 'bg-emerald-600/25 border border-emerald-400/50 text-emerald-300 cursor-default'
                  : isUnlocked
                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                  : canAfford
                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                  : 'bg-white/10 text-white/40 border border-white/10 cursor-not-allowed'
              }`}
            >
              {isEquipped ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Equipped</span>
                </>
              ) : isUnlocked ? (
                <span>Equip Bike</span>
              ) : (
                <>
                  <span className="text-sm leading-none" role="img" aria-label="potty">💩</span>
                  <span>Unlock · {previewBike.price}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onRace}
              className="flex-1 flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-display font-bold text-sm transition-colors whitespace-nowrap cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Race Now</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
