import React from 'react';
import {
  Flame,
  FolderOpen,
  Hammer,
  Play,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { ASSETS } from '../lib/assets';
import { xpForNextLevel } from '../lib/progression';
import { PersistentStats, SaveSlotEntry } from '../lib/storage';

interface LobbyViewProps {
  stats: PersistentStats;
  hasAnySave: boolean;
  latestSave: SaveSlotEntry | null;
  onLaunchCrownHex: (mode?: 'solo' | 'versus' | 'siege' | 'ladder') => void;
  onLaunchBannerClash: (mode?: 'solo' | 'versus' | 'gauntlet') => void;
  onLaunchRelicBlitz: () => void;
  onOpenLoadModal: () => void;
  onOpenCoopHub: () => void;
  onResumeLatest: () => void;
}

export const LobbyView: React.FC<LobbyViewProps> = ({
  stats,
  hasAnySave,
  latestSave,
  onLaunchCrownHex,
  onLaunchBannerClash,
  onLaunchRelicBlitz,
  onOpenLoadModal,
  onOpenCoopHub,
  onResumeLatest,
}) => {
  const { user, progression, sync } = usePlayer();
  const nextXp = xpForNextLevel(progression.level);
  const xpPct = Math.min(100, Math.round((progression.xp / nextXp) * 100));

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-4 sm:py-5 space-y-4">
      {/* Compact Hero + Quick Controls Row */}
      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 panel-surface rounded-2xl px-5 py-4">
        <div className="flex items-center gap-4 min-w-0">
          <img
            src={ASSETS.crestTwinforge}
            alt="Twinforge Arena heraldic emblem"
            referrerPolicy="no-referrer"
            className="hidden sm:block w-16 h-16 rounded-2xl object-cover border border-[#E7B04B]/45 shrink-0 shadow-lg"
          />
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#E7B04B]">
              <span>Three Auto-Battle Modes</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#EAE4D7] font-mono tabular-nums">Account Lv {progression.level}</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#36D399] font-mono tabular-nums">{progression.shards} Shards</span>
              {user && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#7CECC2]">Cloud {sync.state}</span>
                </>
              )}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl lg:text-[32px] font-bold text-[#F5F1E8] leading-tight text-balance">
              Recruit heroes, craft gear, and command three distinct arenas.
            </h1>
            <div className="flex items-center gap-2.5 pt-1 max-w-sm">
              <div className="h-2 flex-1 rounded-full bg-[#0E1117] overflow-hidden border border-white/10">
                <div
                  className="h-full bg-gradient-to-r from-[#E7B04B] to-[#36D399] transition-all"
                  style={{ width: `${xpPct}%` }}
                />
              </div>
              <span className="font-mono text-[11px] text-[#A8B1C2] tabular-nums whitespace-nowrap">
                {progression.xp}/{nextXp} XP
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {latestSave ? (
            <button
              onClick={onResumeLatest}
              className="retro-cta py-2 px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Play size={14} />
              Continue {latestSave.game === 'crown-hex' ? 'Crown Hex' : 'Banner Clash'}
            </button>
          ) : (
            <button
              onClick={() => onLaunchCrownHex('solo')}
              className="retro-cta py-2 px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Play size={14} />
              Quick Play
            </button>
          )}
          {latestSave && (
            <button
              onClick={() => onLaunchCrownHex('solo')}
              className="py-2 px-3 rounded-xl bg-[#181D26] border border-[#E7B04B]/45 hover:border-[#E7B04B]/80 text-[#F4C86A] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Swords size={14} />
              Quick Play
            </button>
          )}
          <button
            onClick={onOpenCoopHub}
            className="py-2 px-3 rounded-xl bg-[#181D26] border border-[#36D399]/40 hover:border-[#36D399]/75 text-[#7CECC2] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Users size={14} />
            Co-op &amp; Duel Codes
          </button>
          <button
            onClick={onOpenLoadModal}
            className="py-2 px-3 rounded-xl bg-[#181D26] border border-white/12 hover:border-[#E7B04B]/55 text-[#F5F1E8] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <FolderOpen size={14} className="text-[#E7B04B]" />
            {hasAnySave ? 'Saved Matches' : 'Load Match'}
          </button>
        </div>
      </section>

      {/* Plain-English 3-Step New Player Strip */}
      <section className="panel-surface rounded-xl px-4 py-2.5 grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
        <div className="flex items-start gap-2.5">
          <span className="w-5 h-5 rounded-full bg-[#E7B04B]/20 border border-[#E7B04B]/50 text-[#F4C86A] font-mono font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
            1
          </span>
          <div>
            <div className="font-semibold text-[#F5F1E8]">Draft &amp; Upgrade Heroes</div>
            <div className="text-[11px] text-[#A8B1C2]">Buy heroes with gold. Collecting 3 identical copies automatically merges them into a stronger ★2 or ★3 star unit.</div>
          </div>
        </div>
        <div className="flex items-start gap-2.5">
          <span className="w-5 h-5 rounded-full bg-[#36D399]/20 border border-[#36D399]/50 text-[#7CECC2] font-mono font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
            2
          </span>
          <div>
            <div className="font-semibold text-[#F5F1E8]">Place Tanks Front, Ranged Back</div>
            <div className="text-[11px] text-[#A8B1C2]">Put armored melee Tanks on the frontline to absorb hits, and keep Archers &amp; Mages safely behind them.</div>
          </div>
        </div>
        <div className="flex items-start gap-2.5">
          <span className="w-5 h-5 rounded-full bg-[#5BA4F5]/20 border border-[#5BA4F5]/50 text-[#9CC9FF] font-mono font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
            3
          </span>
          <div>
            <div className="font-semibold text-[#F5F1E8]">Forge Gear &amp; Watch Combat</div>
            <div className="text-[11px] text-[#A8B1C2]">Equip up to 8 items per hero tempered to ★5 (2 base items auto-forge into a full artifact!), then press Start Combat.</div>
          </div>
        </div>
      </section>

      {/* Three Arena Cards Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
        {/* Arena 1: Crown Hex */}
        <article className="card-surface rounded-2xl overflow-hidden flex flex-col">
          <div className="relative h-44 overflow-hidden">
            <img
              src={ASSETS.crownHexCard}
              alt="Crown Hex tactical miniature champions on a carved stone board"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover transition-transform duration-500 hover:scale-[1.04]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#141820] via-[#141820]/30 to-transparent" />
            <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2">
              <h2 className="font-display text-2xl sm:text-[26px] font-bold text-[#F5F1E8] leading-none drop-shadow">
                Crown Hex
              </h2>
              <span className="font-mono text-xs text-[#E7B04B] tabular-nums whitespace-nowrap">
                {stats.crownHexWins} Wins · {stats.crownHexGames} Games
              </span>
            </div>
          </div>

          <div className="p-4 flex-1 flex flex-col justify-between gap-3">
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-[#E7B04B]">
                Tactical 6×6 Board · Up to Lv.18 · 8 Items/Hero · ★5
              </div>
              <p className="text-xs text-[#B3BCCB] leading-relaxed">
                Flagship strategy arena. Place melee heroes up front and ranged casters behind, activate trait bonuses, and forge gear directly onto your carries.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => onLaunchCrownHex()}
                className="flex-1 min-w-[110px] py-2.5 px-3 rounded-xl retro-cta text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Swords size={14} />
                Play Solo
              </button>
              <button
                onClick={() => onLaunchCrownHex('ladder')}
                className="py-2.5 px-2.5 rounded-xl bg-[#1C2433] hover:bg-[#253145] border border-[#7CE8FF]/45 text-[#B4F3FF] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                title="Challenge 6 distinct AI Archetype opponents in Competitive Ladder"
              >
                <Trophy size={13} className="text-[#7CE8FF]" />
                Ladder
              </button>
              <button
                onClick={() => onLaunchCrownHex('siege')}
                className="py-2.5 px-2.5 rounded-xl bg-[#341E22] hover:bg-[#47272D] border border-[#F2645D]/45 text-[#FFD2CE] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <Flame size={13} className="text-[#F58549]" />
                Siege
              </button>
              <button
                onClick={() => onLaunchCrownHex('versus')}
                className="py-2.5 px-2.5 rounded-xl bg-[#212834] hover:bg-[#2C3545] border border-[#3E495E] text-[#F5F1E8] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <Users size={13} />
                2P
              </button>
            </div>
          </div>
        </article>

        {/* Arena 2: Banner Clash */}
        <article className="card-surface rounded-2xl overflow-hidden flex flex-col">
          <div className="relative h-44 overflow-hidden">
            <img
              src={ASSETS.bannerClashCard}
              alt="Banner Clash woodland animal knights on a dusk stone bridge"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover transition-transform duration-500 hover:scale-[1.04]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#141820] via-[#141820]/30 to-transparent" />
            <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2">
              <h2 className="font-display text-2xl sm:text-[26px] font-bold text-[#F5F1E8] leading-none drop-shadow">
                Banner Clash
              </h2>
              <span className="font-mono text-xs text-[#E7B04B] tabular-nums whitespace-nowrap">
                {stats.bannerClashWins} Wins · {stats.bannerClashGames} Games
              </span>
            </div>
          </div>

          <div className="p-4 flex-1 flex flex-col justify-between gap-3">
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-[#36D399]">
                Simple 5-Slot Line · Easy to Pick Up
              </div>
              <p className="text-xs text-[#B3BCCB] leading-relaxed">
                Streamlined single-lane brawler. Put your strongest hero in the Lead slot, feed stat-boosting provisions, and clash straight across the bridge.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => onLaunchBannerClash()}
                className="flex-1 min-w-[125px] py-2.5 px-3.5 rounded-xl retro-cta text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Trophy size={14} />
                Play Run
              </button>
              <button
                onClick={() => onLaunchBannerClash('gauntlet')}
                className="py-2.5 px-3 rounded-xl bg-[#182B28] hover:bg-[#1E3B37] border border-[#36D399]/45 text-[#9DF2D1] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <Flame size={13} className="text-[#36D399]" />
                Gauntlet
              </button>
              <button
                onClick={() => onLaunchBannerClash('versus')}
                className="py-2.5 px-3 rounded-xl bg-[#212834] hover:bg-[#2C3545] border border-[#3E495E] text-[#F5F1E8] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <Users size={13} />
                2P
              </button>
            </div>
          </div>
        </article>

        {/* Arena 3: Relic Blitz */}
        <article className="card-surface rounded-2xl overflow-hidden flex flex-col border border-[#E7B04B]/40">
          <div className="relative h-44 overflow-hidden">
            <img
              src={ASSETS.relicBlitzCard}
              alt="Relic Blitz master blacksmith anvil with sword, rune staff, and emerald bow"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover transition-transform duration-500 hover:scale-[1.04]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#141820] via-[#141820]/30 to-transparent" />
            <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2">
              <h2 className="font-display text-2xl sm:text-[26px] font-bold text-[#F5F1E8] leading-none drop-shadow">
                Relic Blitz
              </h2>
              <span className="font-mono text-xs text-[#7CE8FF] font-semibold whitespace-nowrap">
                Quick 5-Wave Trial
              </span>
            </div>
          </div>

          <div className="p-4 flex-1 flex flex-col justify-between gap-3">
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-[#7CE8FF]">
                Fast Gear-Draft Skirmish · 5 Waves
              </div>
              <p className="text-xs text-[#B3BCCB] leading-relaxed">
                Short 5-minute mode focused on item crafting. Pick free item drops every wave, combine weapons on your Anvil, and defeat the final boss.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={onLaunchRelicBlitz}
                className="w-full py-2.5 px-4 rounded-xl retro-cta text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Hammer size={14} />
                Start Relic Blitz
              </button>
            </div>
          </div>
        </article>
      </section>
    </div>
  );
};
