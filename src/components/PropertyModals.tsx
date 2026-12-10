import { Building2, Gavel, ShoppingBag } from 'lucide-react';
import { PROPERTY_BY_TRACK, STATION_BY_TRACK } from '../game/boardGeometry';
import { PLAYER_THEME } from '../game/data';
import { randomPick } from '../game/rules';
import type { GameState } from '../game/types';

interface PropertyDecisionModalProps {
  state: GameState;
  onBuy: () => void;
  onStartAuction: () => void;
}

export function PropertyDecisionModal({
  state,
  onBuy,
  onStartAuction,
}: PropertyDecisionModalProps) {
  if (state.turnStep !== 'PROPERTY_DECISION' || state.pendingPropertyTrackIndex === null) {
    return null;
  }

  const trackIdx = state.pendingPropertyTrackIndex;
  const player = state.players[state.currentPlayerIndex];
  const prop = PROPERTY_BY_TRACK.get(trackIdx);
  const station = STATION_BY_TRACK.get(trackIdx);
  const ownership = state.tileOwnership[trackIdx];

  if (!prop && !station) return null;

  const isForeign = ownership?.isForeignBy !== undefined && ownership.isForeignBy !== player.id;
  const basePrice = prop ? prop.buyPrice : station!.buyPrice;
  const actualPrice = isForeign ? basePrice * 3 : basePrice;
  const canAfford = player.cash >= actualPrice;
  const title = prop ? prop.name : station!.name;
  const dialogue = prop ? randomPick(prop.dialogues) : randomPick(station!.dialogues);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-xl p-6 space-y-4 animate-modal-pop shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs text-slate-400">
              {prop ? prop.setName : 'Station (25% -> 100% Rent Scaling)'}
            </div>
            <h2 className="text-xl font-bold text-white mt-0.5">{title}</h2>
          </div>
          <div className="w-10 h-10 rounded-lg bg-amber-500/15 border border-amber-400/40 flex items-center justify-center text-amber-300 shrink-0">
            <Building2 className="w-5 h-5" />
          </div>
        </div>

        {prop && <p className="text-xs text-slate-300">{prop.campusContext}</p>}

        <div className="grid grid-cols-2 gap-3 bg-slate-950/75 border border-slate-800 rounded-lg p-3.5 text-xs">
          <div>
            <div className="text-slate-400">ক্রয়মূল্য</div>
            <div className="font-mono-num text-base font-bold text-amber-300">
              {actualPrice.toLocaleString('en-US')} টাকা
              {isForeign && <span className="text-[11px] text-rose-400 ml-1">(3x Foreign!)</span>}
            </div>
          </div>
          <div>
            <div className="text-slate-400">ভাড়া (Rent)</div>
            <div className="font-mono-num text-base font-bold text-slate-100">
              {prop ? `${prop.baseRent}৳ / ${prop.hotelRent}৳` : '৫০০৳ – ২,০০০৳'}
            </div>
          </div>
        </div>

        <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-3 text-xs text-amber-200/95">
          “{dialogue}”
        </div>

        <p className="text-xs text-slate-400">
          Property-টা কিনবে নাকি Auction-এ তুলবে? (তোমার ব্যালেন্স:{' '}
          <span className="font-mono-num text-white font-semibold">{player.cash}৳</span>)
        </p>

        <div className="flex items-center gap-3 pt-1">
          <button
            type="button"
            disabled={!canAfford}
            onClick={onBuy}
            className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-bold text-sm"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>কিনো ({actualPrice}৳)</span>
          </button>
          <button
            type="button"
            onClick={onStartAuction}
            className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-sm border border-slate-700"
          >
            <Gavel className="w-4 h-4 text-cyan-300" />
            <span>Auction করো</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface AuctionModalProps {
  state: GameState;
  onBid: (increment: number) => void;
  onPass: () => void;
}

export function AuctionModal({ state, onBid, onPass }: AuctionModalProps) {
  if (state.turnStep !== 'AUCTION' || !state.auction) return null;

  const auction = state.auction;
  const activeBidder = state.players[auction.activeBidderIndex];
  const highestPlayer =
    auction.highestBidderId !== null ? state.players[auction.highestBidderId] : null;
  const minNextBid = auction.highestBidderId === null ? Math.round(auction.basePrice * 0.5) : auction.currentBid + 100;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Live Property Auction"
    >
      <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-xl p-6 space-y-4 animate-modal-pop shadow-2xl">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center text-cyan-300">
            <Gavel className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-slate-400">Live Property Auction</div>
            <h2 className="text-lg font-bold text-white">{auction.tileName}</h2>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 bg-slate-950/75 border border-slate-800 rounded-lg p-3.5 text-xs">
          <div>
            <div className="text-slate-400">বর্তমান সর্বোচ্চ বিড</div>
            <div className="font-mono-num text-lg font-bold text-amber-300">
              {auction.currentBid}৳
            </div>
          </div>
          <div>
            <div className="text-slate-400">Highest Bidder</div>
            <div className="text-sm font-bold text-white truncate">
              {highestPlayer ? highestPlayer.name : 'এখনো কেউ বিড করেনি'}
            </div>
          </div>
        </div>

        <div className="bg-slate-800/60 border border-slate-700 rounded-lg p-3 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <span
              className="w-2.5 h-2.5 rounded-full"
              style={{ backgroundColor: PLAYER_THEME[activeBidder.color].hex }}
            />
            <span className="font-bold text-white">{activeBidder.name}-এর বিড টার্ন</span>
          </div>
          <span className="font-mono-num text-slate-300">Cash: {activeBidder.cash}৳</span>
        </div>

        {!activeBidder.isAI ? (
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              disabled={activeBidder.cash < minNextBid}
              onClick={() => onBid(minNextBid - auction.currentBid)}
              className="flex-1 py-2.5 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-bold text-xs font-mono-num"
            >
              Bid {minNextBid}৳
            </button>
            <button
              type="button"
              disabled={activeBidder.cash < minNextBid + 150}
              onClick={() => onBid(minNextBid + 150 - auction.currentBid)}
              className="flex-1 py-2.5 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-bold text-xs font-mono-num"
            >
              Bid {minNextBid + 150}৳
            </button>
            <button
              type="button"
              onClick={onPass}
              className="py-2.5 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs border border-slate-700"
            >
              Pass
            </button>
          </div>
        ) : (
          <p className="text-xs text-slate-400 text-center py-2">
            Bot বিড করার কথা ভাবছে...
          </p>
        )}
      </div>
    </div>
  );
}
