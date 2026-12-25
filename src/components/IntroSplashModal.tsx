import React, { useState } from 'react';
import { Cloud, Crown, Flame, Gamepad2, Shield, Sparkles, Swords, Trophy, User, Users } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { sfx } from '../lib/audio';
import { loadPlayerProfile, savePlayerProfile } from '../lib/integrity';

interface IntroSplashModalProps {
  onStartGame: (game: 'crown-hex' | 'banner-clash' | 'relic-blitz', mode?: 'solo' | 'versus' | 'siege' | 'ladder') => void;
  onOpenLeaderboards: () => void;
  onOpenCodex: () => void;
}

export const IntroSplashModal: React.FC<IntroSplashModalProps> = ({
  onStartGame,
  onOpenLeaderboards,
  onOpenCodex,
}) => {
  const { user, signIn, progression } = usePlayer();
  const [profile] = useState(() => loadPlayerProfile());
  const [displayNameInput, setDisplayNameInput] = useState(profile.displayName || 'Grandmaster');
  const [nameSaved, setNameSaved] = useState(true);

  const handleSaveName = () => {
    const cleaned = displayNameInput.trim().slice(0, 20) || 'Grandmaster';
    savePlayerProfile({ displayName: cleaned });
    setNameSaved(true);
    sfx.buy();
  };

  return (
    <div className="fixed inset-0 z-[80] overlay-scrim flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-2xl modal-frame rounded-2xl p-6 sm:p-8 space-y-6 shadow-2xl anim-toast-in border border-[#F5B742]/40 relative overflow-hidden">
        {/* Background glow accent */}
        <div className="absolute -top-24 -right-24 w-64 h-64 bg-[#F5B742]/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-64 h-64 bg-[#36D399]/10 rounded-full blur-3xl pointer-events-none" />

        {/* Header */}
        <div className="text-center space-y-2 relative z-10">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#F5B742]/18 border border-[#F5B742]/40 flex items-center justify-center shadow-[0_0_30px_rgba(245,183,66,0.3)]">
            <Crown size={28} className="text-[#F5B742]" />
          </div>
          <div className="text-xs font-mono uppercase tracking-widest text-[#F5B742]">
            Twinforged Arena — Tactical Autobattler Suite
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#ECE8DF] tracking-tight">
            Choose Your Destiny
          </h1>
          <p className="text-xs sm:text-sm text-[#9BA8C7] max-w-md mx-auto leading-relaxed">
            Forge legendary weapons, command tactical armies, activate trait synergies, and conquer the global leaderboards.
          </p>
        </div>

        {/* Name Creation & Account Section */}
        <div className="panel-surface rounded-xl p-4 sm:p-5 space-y-4 relative z-10 border-white/10">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 w-full sm:w-auto">
              <div className="w-9 h-9 rounded-xl bg-[#5BA4F5]/15 border border-[#5BA4F5]/40 flex items-center justify-center text-[#5BA4F5]">
                <User size={18} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-bold text-[#ECE8DF]">Commander Display Name</div>
                <div className="text-[10px] text-[#9BA8C7]">Level {progression.level} · {progression.shards} Shards</div>
              </div>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <input
                value={displayNameInput}
                onChange={(e) => {
                  setDisplayNameInput(e.target.value);
                  setNameSaved(false);
                }}
                maxLength={20}
                placeholder="Commander name..."
                className="px-3 py-2 rounded-xl bg-[#0B0E1A] border border-white/15 text-xs text-[#ECE8DF] font-semibold w-full sm:w-44 focus:border-[#F5B742] outline-none"
              />
              {!nameSaved ? (
                <button
                  onClick={handleSaveName}
                  className="px-3 py-2 rounded-xl bg-[#36D399] hover:bg-[#2bc288] text-[#0B0E1A] text-xs font-bold shrink-0 cursor-pointer"
                >
                  Save
                </button>
              ) : (
                <span className="text-xs text-[#36D399] font-medium shrink-0 px-2">✓ Saved</span>
              )}
            </div>
          </div>

          {/* Sign In vs Guest */}
          <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[#9BA8C7]">
              {user ? (
                <span className="text-[#36D399] font-semibold inline-flex items-center gap-1.5">
                  <Cloud size={14} /> Signed in as {user.displayName || user.email}
                </span>
              ) : (
                <span>Playing as Guest (Progress saved locally)</span>
              )}
            </div>
            {!user ? (
              <button
                onClick={() => void signIn()}
                className="px-3.5 py-2 rounded-xl bg-[#1D2542] hover:bg-[#273259] border border-white/15 text-xs font-semibold text-[#ECE8DF] inline-flex items-center gap-1.5 cursor-pointer shadow"
              >
                <Cloud size={14} className="text-[#36D399]" />
                Sign In with Google
              </button>
            ) : null}
          </div>
        </div>

        {/* Game Mode Launch Buttons */}
        <div className="grid sm:grid-cols-3 gap-3 relative z-10">
          <button
            onClick={() => { sfx.buy(); onStartGame('crown-hex', 'solo'); }}
            className="p-4 rounded-xl panel-surface hover:border-[#F5B742] transition-all text-left space-y-2 group cursor-pointer border border-white/10"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#F5B742]">Crown Hex</span>
              <Shield size={16} className="text-[#F5B742] group-hover:scale-110 transition-transform" />
            </div>
            <div className="text-xs font-semibold text-[#ECE8DF]">6×6 Tactical Grid</div>
            <p className="text-[11px] text-[#9BA8C7] leading-relaxed">
              Position tanks, merge champions, forge weapons &amp; climb ladder.
            </p>
          </button>

          <button
            onClick={() => { sfx.buy(); onStartGame('banner-clash', 'solo'); }}
            className="p-4 rounded-xl panel-surface hover:border-[#36D399] transition-all text-left space-y-2 group cursor-pointer border border-white/10"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#36D399]">Banner Clash</span>
              <Swords size={16} className="text-[#36D399] group-hover:scale-110 transition-transform" />
            </div>
            <div className="text-xs font-semibold text-[#ECE8DF]">5-Slot Dusk Duel</div>
            <p className="text-[11px] text-[#9BA8C7] leading-relaxed">
              Feed provisions, stack lead beasts and clash across the bridge.
            </p>
          </button>

          <button
            onClick={() => { sfx.buy(); onStartGame('relic-blitz'); }}
            className="p-4 rounded-xl panel-surface hover:border-[#5BA4F5] transition-all text-left space-y-2 group cursor-pointer border border-white/10"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#5BA4F5]">Relic Blitz</span>
              <Sparkles size={16} className="text-[#5BA4F5] group-hover:scale-110 transition-transform" />
            </div>
            <div className="text-xs font-semibold text-[#ECE8DF]">5-Wave Draft</div>
            <p className="text-[11px] text-[#9BA8C7] leading-relaxed">
              Rapid forge trials, component fusion and vault relic rewards.
            </p>
          </button>
        </div>

        {/* Quick Links Footer */}
        <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 relative z-10 text-xs">
          <div className="flex items-center gap-2">
            <button
              onClick={() => { sfx.click(); onOpenLeaderboards(); }}
              className="px-3.5 py-2 rounded-xl bg-[#141A2E] hover:bg-[#1D2542] border border-white/12 font-semibold text-[#ECE8DF] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trophy size={14} className="text-[#F5B742]" />
              Leaderboards &amp; Records
            </button>
            <button
              onClick={() => { sfx.click(); onOpenCodex(); }}
              className="px-3.5 py-2 rounded-xl bg-[#141A2E] hover:bg-[#1D2542] border border-white/12 font-semibold text-[#ECE8DF] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Gamepad2 size={14} className="text-[#36D399]" />
              Codex &amp; Items
            </button>
          </div>

          <button
            onClick={() => { sfx.buy(); onStartGame('crown-hex', 'solo'); }}
            className="px-6 py-2.5 rounded-xl retro-cta font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer shadow-lg"
          >
            Enter Lobby <Flame size={14} />
          </button>
        </div>
      </div>
    </div>
  );
};
