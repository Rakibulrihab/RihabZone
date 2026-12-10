import { useState } from 'react';
import { X } from 'lucide-react';
import { POWER_UP_LIST, PROPERTIES, STATIONS } from '../game/data';
import type { FriendPowerUpId } from '../game/types';
import { PowerUpIcon } from './PowerUpIcon';

interface EncyclopediaModalProps {
  isOpen: boolean;
  onClose: () => void;
  onInspectPowerUp: (id: FriendPowerUpId) => void;
}

export function EncyclopediaModal({
  isOpen,
  onClose,
  onInspectPowerUp,
}: EncyclopediaModalProps) {
  const [tab, setTab] = useState<'powerups' | 'properties' | 'doctors'>('powerups');
  const [filter, setFilter] = useState<'all' | 'ludo' | 'mono'>('all');

  if (!isOpen) return null;

  const filteredPowerUps = POWER_UP_LIST.filter((p) =>
    filter === 'all' ? true : p.type === filter
  );

  return (
    <div
      className="fixed inset-0 z-40 bg-slate-950/85 flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="১৯টি Power-Up ও গেম গাইড"
    >
      <div
        className="w-full max-w-4xl max-h-[88vh] bg-slate-900 border border-slate-700 rounded-xl flex flex-col overflow-hidden animate-modal-pop"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 gap-4">
          <div>
            <h2 className="text-lg font-bold text-white">
              কনস্টিলেট বয়েজ গাইড ও ১৯টি Power-Up
            </h2>
            <p className="text-xs text-slate-400">
              যেকোনো কার্ডে Tap করলে বিস্তারিত Rules ও Savage ডায়ালগ দেখাবে
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guide"
            className="p-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Section Tabs */}
        <div className="flex items-center justify-between flex-wrap gap-3 px-6 py-3 border-b border-slate-800 bg-slate-950/40">
          <div className="flex items-center gap-1 p-1 bg-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setTab('powerups')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                tab === 'powerups' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              ১৯টি Power-Ups
            </button>
            <button
              type="button"
              onClick={() => setTab('properties')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                tab === 'properties' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              ১২ Properties ও ৪ Stations
            </button>
            <button
              type="button"
              onClick={() => setTab('doctors')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                tab === 'doctors' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              ৩ Doctors & Rules
            </button>
          </div>

          {tab === 'powerups' && (
            <div className="flex items-center gap-1 p-1 bg-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => setFilter('all')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap ${
                  filter === 'all' ? 'bg-slate-100 text-slate-950' : 'text-slate-300'
                }`}
              >
                All (১৯)
              </button>
              <button
                type="button"
                onClick={() => setFilter('ludo')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap ${
                  filter === 'ludo' ? 'bg-slate-100 text-slate-950' : 'text-slate-300'
                }`}
              >
                Ludo (৯)
              </button>
              <button
                type="button"
                onClick={() => setFilter('mono')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap ${
                  filter === 'mono' ? 'bg-slate-100 text-slate-950' : 'text-slate-300'
                }`}
              >
                Monopoly (১০)
              </button>
            </div>
          )}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {tab === 'powerups' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {filteredPowerUps.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onInspectPowerUp(p.id)}
                  className="text-left bg-slate-800/60 hover:bg-slate-800 border border-slate-700/80 hover:border-amber-400/70 rounded-xl p-4 transition-colors space-y-2 flex flex-col justify-between"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-400">
                        {p.type === 'ludo' ? 'Ludo' : 'Monopoly'} · {p.duration}
                      </span>
                      <span
                        className="w-7 h-7 rounded-md flex items-center justify-center text-slate-950 shrink-0"
                        style={{ backgroundColor: p.accentHex }}
                      >
                        <PowerUpIcon iconKey={p.iconKey} className="w-4 h-4" />
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-white">
                      {p.friend} — {p.title}
                    </h3>
                    <p className="text-xs text-slate-400">{p.trait}</p>
                    <p className="text-xs text-slate-200 line-clamp-3 leading-relaxed">
                      {p.rules}
                    </p>
                  </div>
                  <div className="pt-2 text-[11px] font-semibold text-amber-300">
                    Tap করে ডায়ালগ ও বিস্তারিত দেখো →
                  </div>
                </button>
              ))}
            </div>
          )}

          {tab === 'properties' && (
            <div className="space-y-6">
              <div className="overflow-x-auto border border-slate-800 rounded-lg">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-950 text-slate-300">
                    <tr>
                      <th className="p-3">Property নাম</th>
                      <th className="p-3">সেট</th>
                      <th className="p-3">দাম</th>
                      <th className="p-3">ভাড়া (Base / Hotel)</th>
                      <th className="p-3">ক্যাম্পাস Context</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {PROPERTIES.map((prop) => (
                      <tr key={prop.id} className="hover:bg-slate-800/40">
                        <td className="p-3 font-semibold text-white">{prop.name}</td>
                        <td className="p-3 text-slate-400">{prop.setName}</td>
                        <td className="p-3 font-mono-num text-amber-300">{prop.buyPrice}৳</td>
                        <td className="p-3 font-mono-num text-slate-200">
                          {prop.baseRent}৳ / {prop.hotelRent}৳
                        </td>
                        <td className="p-3 text-slate-300">{prop.campusContext}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {STATIONS.map((s) => (
                  <div
                    key={s.id}
                    className="bg-slate-800/50 border border-slate-700/80 rounded-lg p-3.5"
                  >
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-white text-sm">{s.name}</h4>
                      <span className="font-mono-num text-xs text-amber-300">{s.buyPrice}৳</span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1">
                      ১টি: ৫০০৳ · ২টি: ১,০০০৳ · ৩টি: ১,৫০০৳ · ৪টি: ২,০০০৳
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'doctors' && (
            <div className="space-y-4 text-sm text-slate-300">
              <div className="bg-slate-800/50 border border-slate-700/80 rounded-lg p-4 space-y-2">
                <h3 className="font-bold text-white">Bankruptcy & ৩ Doctors Assessment (Once Per Game)</h3>
                <p className="text-xs leading-relaxed">
                  প্রথমবার দেউলিয়া হলে একবারের জন্য ৩ জন স্পেশালিস্ট ডাক্তারের সামনে Assessment Test দেওয়ার সুযোগ পাবে:
                </p>
                <ul className="text-xs space-y-1 text-slate-300 list-disc pl-5">
                  <li><strong>ডা. ক্লডম্যান (Medicine):</strong> ১টি ক্লিনিক্যাল প্রশ্ন।</li>
                  <li><strong>ডা. ইসোফ্যাগাস (General Surgery):</strong> ১টি সার্জারি প্রশ্ন।</li>
                  <li><strong>ডা. টিমপ্যানিক (ENT):</strong> ১টি ENT প্রশ্ন।</li>
                </ul>
                <p className="text-xs text-amber-300 pt-1">
                  স্কোর ০/৩ → Eliminated · ১/৩ → ১,৫০০৳ · ২/৩ → ৩,০০০৳ · ৩/৩ → ৫,০০০৳ Recovery!
                </p>
              </div>
              <div className="bg-slate-800/50 border border-slate-700/80 rounded-lg p-4 space-y-1.5 text-xs">
                <h3 className="font-bold text-white text-sm">Ludo + Monopoly Core Rules</h3>
                <p>• ছক্কায় ৬ উঠলে বা প্রতিপক্ষের গুটি কাটলে Bonus Roll পাবে।</p>
                <p>• প্রতিটি ⭐ Star ঘরের গুটি একদম Safe — কেউ কাটতে পারবে না।</p>
                <p>• একই সেটের ৩টি Property কিনলে Hotel বানিয়ে বাড়তি ভাড়া আদায় করা যাবে।</p>
                <p>• বোর্ডে সর্বোচ্চ ৩টি Power-Up থাকবে; ব্যবহৃত হলে ১০টি Dice Roll পর নতুন Power-Up স্পন হবে।</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
