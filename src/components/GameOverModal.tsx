import { Bike, Gift, Home, RotateCcw, Trophy } from 'lucide-react';
import { RunSummary } from '../game/types';

interface GameOverModalProps {
  summary: RunSummary;
  showRewardAdButton?: boolean;
  rewardClaimed?: boolean;
  rewardLoading?: boolean;
  onWatchRewardAd?: () => void;
  onRestart: () => void;
  onOpenGarage: () => void;
  onMainMenu: () => void;
}

export function GameOverModal({
  summary,
  showRewardAdButton = false,
  rewardClaimed = false,
  rewardLoading = false,
  onWatchRewardAd,
  onRestart,
  onOpenGarage,
  onMainMenu,
}: GameOverModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/62">
      <div className="w-full max-w-md bg-[#0c1018] border border-white/15 rounded-2xl p-6">
        <div className="text-center">
          <p className="text-xs font-semibold tracking-widest text-red-400 mb-1">
            {summary.crashReason || 'Race Finished'}
          </p>
          <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-white">
            Game Over
          </h2>
          {summary.isNewBest && (
            <div className="mt-2 inline-flex items-center gap-1.5 text-sm font-bold text-amber-300">
              <Trophy className="w-4 h-4" />
              <span>New High Score</span>
            </div>
          )}
        </div>

        {/* Score Highlight */}
        <div className="my-5 py-4 border-y border-white/12 text-center">
          <div className="text-xs font-semibold tracking-wider text-white/55">FINAL SCORE</div>
          <div className="font-mono-num font-extrabold text-4xl text-white mt-0.5">
            {summary.score.toLocaleString()}
          </div>
          <div className="text-xs text-white/60 mt-1">
            Best: <span className="font-mono-num font-bold text-amber-300">{summary.bestScore.toLocaleString()}</span>
          </div>
        </div>

        {/* Run Stats Grid */}
        <div className="grid grid-cols-2 gap-3 mb-6 text-sm">
          <div className="bg-white/5 rounded-xl p-3">
            <div className="text-[11px] text-white/55">Distance</div>
            <div className="font-mono-num font-bold text-lg text-white">{summary.distanceKm.toFixed(2)} km</div>
          </div>
          <div className="bg-white/5 rounded-xl p-3">
            <div className="text-[11px] text-white/55">Potty Collected</div>
            <div className="flex items-center gap-1.5 font-mono-num font-bold text-lg text-amber-300">
              <span className="text-base leading-none" role="img" aria-label="potty">💩</span>
              <span>+{summary.coinsEarned}</span>
            </div>
          </div>
          <div className="bg-white/5 rounded-xl p-3">
            <div className="text-[11px] text-white/55">Top Speed</div>
            <div className="font-mono-num font-bold text-lg text-white">{summary.maxSpeedKmh} km/h</div>
          </div>
          <div className="bg-white/5 rounded-xl p-3">
            <div className="text-[11px] text-white/55">Near Misses</div>
            <div className="font-mono-num font-bold text-lg text-cyan-300">{summary.nearMisses}</div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          {showRewardAdButton && onWatchRewardAd && (
            <button
              type="button"
              disabled={rewardClaimed || rewardLoading}
              onClick={onWatchRewardAd}
              className={`flex items-center justify-center gap-2 py-3 rounded-xl font-display font-bold text-sm transition-colors cursor-pointer ${
                rewardClaimed
                  ? 'bg-emerald-950/60 border border-emerald-400/30 text-emerald-300 cursor-default'
                  : 'bg-amber-500 hover:bg-amber-400 text-slate-950 disabled:opacity-60'
              }`}
            >
              <Gift className="w-4 h-4" />
              <span>
                {rewardClaimed
                  ? '+50 💩 Bonus Claimed'
                  : rewardLoading
                  ? 'Loading Ad...'
                  : 'Watch Ad for +50 💩'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onRestart}
            className="flex items-center justify-center gap-2 py-3.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-display font-bold text-base transition-colors cursor-pointer"
          >
            <RotateCcw className="w-5 h-5" />
            <span>Race Again</span>
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onOpenGarage}
              className="flex items-center justify-center gap-2 py-3 rounded-xl bg-white/8 hover:bg-white/14 text-white font-semibold text-sm transition-colors cursor-pointer"
            >
              <Bike className="w-4 h-4 text-amber-400" />
              <span>Garage</span>
            </button>
            <button
              type="button"
              onClick={onMainMenu}
              className="flex items-center justify-center gap-2 py-3 rounded-xl bg-white/8 hover:bg-white/14 text-white font-semibold text-sm transition-colors cursor-pointer"
            >
              <Home className="w-4 h-4" />
              <span>Menu</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
