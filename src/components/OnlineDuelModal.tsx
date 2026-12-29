import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  Flame,
  Globe,
  Hammer,
  Loader2,
  Shield,
  Swords,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { sfx } from '../lib/audio';
import { sanitizeDisplayName } from '../lib/integrity';
import { ASSETS } from '../lib/assets';

export type PvpGameMode = 'crown-hex' | 'banner-clash' | 'relic-blitz';

interface OnlineDuelModalProps {
  onLaunchPvpDuel: (game: PvpGameMode, roomCode: string, opponentName: string) => void;
  onClose: () => void;
}

export const OnlineDuelModal: React.FC<OnlineDuelModalProps> = ({ onLaunchPvpDuel, onClose }) => {
  const { progression } = usePlayer();
  const [selectedGame, setSelectedGame] = useState<PvpGameMode>('crown-hex');
  const [playerName, setPlayerName] = useState(() => progression.displayName || 'Commander');
  const [searching, setSearching] = useState(false);
  const [searchTime, setSearchTime] = useState(0);
  const [matchFound, setMatchFound] = useState<{ opponentName: string; roomCode: string } | null>(null);

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [onClose]);

  useEffect(() => {
    let timer: number;
    if (searching) {
      timer = window.setInterval(() => {
        setSearchTime((t) => t + 1);
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [searching]);

  // Matchmaking simulation & server queue poll
  useEffect(() => {
    if (!searching) return;
    let active = true;

    const doMatchmaking = async () => {
      try {
        const resp = await fetch('/api/pvp/queue', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            game: selectedGame,
            name: sanitizeDisplayName(playerName, 'Challenger'),
            sessionId: 'pvp_' + Math.random().toString(36).slice(2, 10),
          }),
        });
        if (!resp.ok) throw new Error('queue_failed');
        const data = (await resp.json()) as { matched: boolean; opponentName: string; roomCode: string };
        if (!active) return;

        if (data.matched) {
          setMatchFound({ opponentName: data.opponentName, roomCode: data.roomCode });
          sfx.buy();
          setSearching(false);
          window.setTimeout(() => {
            onLaunchPvpDuel(selectedGame, data.roomCode, data.opponentName);
            onClose();
          }, 1400);
        }
      } catch {
        // Fallback matched opponent if server offline
        if (!active) return;
        const fallbackOpponents = ['Shadow General Vex', 'Ironclad Baron', 'Gilded Archon', 'Dusk Vanguard'];
        const opp = fallbackOpponents[Math.floor(Math.random() * fallbackOpponents.length)];
        const code = `TF-PVP-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
        setMatchFound({ opponentName: opp, roomCode: code });
        sfx.buy();
        setSearching(false);
        window.setTimeout(() => {
          onLaunchPvpDuel(selectedGame, code, opp);
          onClose();
        }, 1400);
      }
    };

    // Instant match or match within 2-3 seconds against online shadow challengers
    const pollId = window.setTimeout(() => {
      void doMatchmaking();
    }, 2200);

    return () => {
      active = false;
      window.clearTimeout(pollId);
    };
  }, [searching, selectedGame, playerName, onLaunchPvpDuel, onClose]);

  const handleStartSearch = () => {
    sfx.click();
    setSearchTime(0);
    setMatchFound(null);
    setSearching(true);
  };

  const handleCancelSearch = () => {
    sfx.click();
    setSearching(false);
  };

  const gameOptions: { id: PvpGameMode; title: string; subtitle: string; icon: React.ReactNode; color: string }[] = [
    {
      id: 'crown-hex',
      title: 'Crown Hex',
      subtitle: '6×6 Tactical Grid Duel',
      icon: <Swords size={18} />,
      color: '#F5B742',
    },
    {
      id: 'banner-clash',
      title: 'Banner Clash',
      subtitle: '5-Slot Bridge Duel',
      icon: <Shield size={18} />,
      color: '#36D399',
    },
    {
      id: 'relic-blitz',
      title: 'Relic Blitz',
      subtitle: '5-Wave Forge Duel',
      icon: <Hammer size={18} />,
      color: '#7CE8FF',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 overlay-scrim flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Online PvP Matchmaking"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg modal-frame rounded-2xl overflow-hidden anim-toast-in"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#5BA4F5]/18 border border-[#5BA4F5]/40 flex items-center justify-center text-[#5BA4F5]">
              <Globe size={20} />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-[#F2EEE4] leading-none">
                Online PvP Matchmaking
              </h2>
              <p className="text-xs text-[#94A1BE] mt-1">
                Find online opponents and duel across all 3 game modes instantly.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-white/10 text-[#94A1BE] hover:text-[#F2EEE4] transition-colors cursor-pointer"
            aria-label="Close matchmaking"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {searching ? (
            <div className="py-10 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-[#5BA4F5]/15 border-2 border-[#5BA4F5] flex items-center justify-center mx-auto anim-rune-pulse text-[#5BA4F5]">
                <Loader2 size={28} className="animate-spin" />
              </div>
              <div className="space-y-1">
                <div className="font-display text-xl font-bold text-[#F2EEE4]">
                  Searching for Online Challenger...
                </div>
                <div className="text-xs font-mono text-[#7CE8FF]">
                  Elapsed: {searchTime}s · Matching in {selectedGame === 'crown-hex' ? 'Crown Hex' : selectedGame === 'banner-clash' ? 'Banner Clash' : 'Relic Blitz'}
                </div>
              </div>
              <button
                type="button"
                onClick={handleCancelSearch}
                className="px-5 py-2.5 rounded-xl bg-[#1D2542] hover:bg-[#273259] border border-white/15 text-xs font-semibold text-[#F2EEE4] cursor-pointer"
              >
                Cancel Search
              </button>
            </div>
          ) : matchFound ? (
            <div className="py-8 text-center space-y-4 anim-toast-in">
              <div className="w-16 h-16 rounded-full bg-[#36D399]/20 border-2 border-[#36D399] flex items-center justify-center mx-auto text-[#7CECC2]">
                <Check size={28} />
              </div>
              <div className="space-y-1">
                <div className="font-display text-2xl font-bold text-[#7CECC2]">
                  Opponent Found!
                </div>
                <div className="text-xs text-[#F2EEE4]">
                  Dueling <strong className="text-[#F5B742]">{matchFound.opponentName}</strong> ({matchFound.roomCode})
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Game Mode Selector */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#F2EEE4]">Select Duel Arena</div>
                <div className="grid grid-cols-3 gap-2">
                  {gameOptions.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        sfx.click();
                        setSelectedGame(opt.id);
                      }}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                        selectedGame === opt.id
                          ? 'border-[#F5B742] bg-[#F5B742]/12'
                          : 'border-white/10 bg-[#141A2E] hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2" style={{ color: opt.color }}>
                        {opt.icon}
                      </div>
                      <div>
                        <div className="text-xs font-bold text-[#F2EEE4]">{opt.title}</div>
                        <div className="text-[10px] text-[#94A1BE] mt-0.5 leading-tight">{opt.subtitle}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Commander Name */}
              <div className="panel-surface rounded-xl p-3.5 space-y-2">
                <div className="text-[11px] font-medium text-[#94A1BE]">Your Challenger Name</div>
                <input
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value.slice(0, 20))}
                  maxLength={20}
                  placeholder="Commander name..."
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0E1A] border border-white/12 text-xs text-[#F2EEE4] placeholder:text-[#5F6E8E]"
                />
              </div>

              <button
                type="button"
                onClick={handleStartSearch}
                className="w-full py-3.5 rounded-xl retro-cta font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer shadow-lg"
              >
                <Swords size={16} />
                Find Online Opponent
              </button>

              <p className="text-[11px] text-center text-[#7D8BA8]">
                Instant online matchmaking pairs you with global challengers or shadow squads instantly. No software required!
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
