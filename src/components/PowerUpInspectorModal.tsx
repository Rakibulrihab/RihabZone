import { X, Zap } from 'lucide-react';
import { POWER_UPS } from '../game/data';
import type { FriendPowerUpId } from '../game/types';
import { PowerUpIcon } from './PowerUpIcon';

interface PowerUpInspectorModalProps {
  powerUpId: FriendPowerUpId | null;
  remainingTurns?: number | null;
  canUseNow?: boolean;
  onUseStored?: (id: FriendPowerUpId) => void;
  onClose: () => void;
}

export function PowerUpInspectorModal({
  powerUpId,
  remainingTurns,
  canUseNow,
  onUseStored,
  onClose,
}: PowerUpInspectorModalProps) {
  if (!powerUpId) return null;
  const spec = POWER_UPS[powerUpId];

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="inspector-title"
    >
      <div
        className="w-full max-w-lg bg-slate-900 border border-slate-700 rounded-xl p-6 shadow-2xl animate-modal-pop space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0 text-slate-950 font-bold"
              style={{ backgroundColor: spec.accentHex }}
            >
              <PowerUpIcon iconKey={spec.iconKey} className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-slate-400 flex items-center gap-2">
                <span>{spec.type === 'ludo' ? 'Ludo Power-Up' : 'Monopoly Power-Up'}</span>
                <span aria-hidden="true">·</span>
                <span>{spec.trait}</span>
              </div>
              <h2 id="inspector-title" className="text-xl font-bold text-white">
                {spec.friend} — {spec.title}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close inspector"
            className="p-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 hover:bg-slate-700 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-300 border-y border-slate-800 py-2.5">
          <span>স্থায়িত্ব: {spec.duration}</span>
          <span aria-hidden="true">·</span>
          <span>Target: {spec.target}</span>
          {remainingTurns !== null && remainingTurns !== undefined && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num font-bold text-amber-300">
                বাকি আছে: {remainingTurns} দান
              </span>
            </>
          )}
        </div>

        <div className="space-y-1.5">
          <h3 className="text-xs font-semibold text-slate-400">কিভাবে কাজ করে (Bangla-English Rules)</h3>
          <p className="text-sm text-slate-200 bg-slate-950/70 border border-slate-800 rounded-lg p-3.5 leading-relaxed">
            {spec.rules}
          </p>
        </div>

        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-amber-400">Savage ডায়ালগ ও রোস্ট</h3>
          <div className="space-y-2 bg-slate-950/70 border border-slate-800 rounded-lg p-3.5 text-sm text-amber-200/95">
            <p>“{spec.dialogues[0]}”</p>
            <p>“{spec.extraTaunts[0]}”</p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-1">
          {canUseNow && onUseStored && (
            <button
              type="button"
              onClick={() => onUseStored(spec.id)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm"
            >
              <Zap className="w-4 h-4" />
              <span>এখনই Use করো</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium border border-slate-700"
          >
            বন্ধ করো
          </button>
        </div>
      </div>
    </div>
  );
}
