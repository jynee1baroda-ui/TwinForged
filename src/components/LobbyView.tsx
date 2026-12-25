import React from 'react';
import {
  ArrowRight,
  Cloud,
  Flame,
  FolderOpen,
  Hammer,
  HelpCircle,
  Play,
  ShieldCheck,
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
  onOpenSafety: () => void;
  onOpenProgression: () => void;
  onOpenAccount: () => void;
  onOpenGuide: () => void;
  onResumeLatest: () => void;
  onOpenCodex: () => void;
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
  onOpenSafety,
  onOpenProgression,
  onOpenAccount,
  onOpenGuide,
  onResumeLatest,
  onOpenCodex,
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
            className="hidden sm:block w-16 h-16 rounded-2xl object-cover border border-[#F5B742]/45 shrink-0 shadow-lg"
          />
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#F5B742]">
              <span>Three Auto Battler Modes</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#D2D8E4] font-mono tabular-nums">Lv {progression.level}</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#36D399] font-mono tabular-nums">{progression.shards} Shards</span>
              {user && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#7CECC2]">Cloud {sync.state}</span>
                </>
              )}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-[#F2EEE4] leading-tight text-balance">
              Forge, position, and clash—across three distinct arenas.
            </h1>
            <div className="flex items-center gap-2.5 pt-1 max-w-sm">
              <div className="h-2 flex-1 rounded-full bg-[#0B0E1A] overflow-hidden border border-white/10">
                <div
                  className="h-full bg-gradient-to-r from-[#F5B742] to-[#36D399] transition-all"
                  style={{ width: `${xpPct}%` }}
                />
              </div>
              <span className="font-mono text-[11px] text-[#9BA8C7] tabular-nums whitespace-nowrap">
                {progression.xp}/{nextXp} XP
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {latestSave && (
            <button
              onClick={onResumeLatest}
              className="retro-cta py-2 px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Play size={14} />
              Continue {latestSave.game === 'crown-hex' ? 'Crown Hex' : 'Banner Clash'}
            </button>
          )}
          <button
            onClick={onOpenAccount}
            className="py-2 px-3 rounded-xl bg-[#141A2E] border border-[#36D399]/40 hover:border-[#36D399]/75 text-[#7CECC2] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Cloud size={14} />
            {user ? 'Cloud Vault' : 'Sign In & Sync'}
          </button>
          <button
            onClick={onOpenProgression}
            className="py-2 px-3 rounded-xl bg-[#141A2E] border border-white/12 hover:border-[#F5B742]/60 text-[#F2EEE4] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Hammer size={14} className="text-[#F5B742]" />
            Quests &amp; Forge
          </button>
          <button
            onClick={onOpenLoadModal}
            className="py-2 px-3 rounded-xl bg-[#141A2E] border border-white/12 hover:border-[#F5B742]/55 text-[#F2EEE4] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <FolderOpen size={14} className="text-[#F5B742]" />
            {hasAnySave ? 'Saves' : 'Load'}
          </button>
          <button
            onClick={onOpenGuide}
            className="py-2 px-3 rounded-xl bg-[#141A2E] border border-white/12 hover:border-[#5BA4F5]/60 text-[#F2EEE4] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <HelpCircle size={14} className="text-[#5BA4F5]" />
            Guide
          </button>
        </div>
      </section>

      {/* Three Arena Cards Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
        {/* Arena 1: Crown Hex */}
        <article className="card-surface rounded-2xl overflow-hidden flex flex-col">
          <div className="relative h-44 overflow-hidden">
            <img
              src={ASSETS.crownHexCard}
              alt="Crown Hex tactical miniature champions on a dark carved stone hex board"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover transition-transform duration-500 hover:scale-[1.04]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#101526] via-[#101526]/25 to-transparent" />
            <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F2EEE4] leading-none drop-shadow">
                Crown Hex
              </h2>
              <span className="font-mono text-xs text-[#F5B742] tabular-nums whitespace-nowrap">
                W:{stats.crownHexWins} / G:{stats.crownHexGames}
              </span>
            </div>
          </div>

          <div className="p-4 flex-1 flex flex-col justify-between gap-3">
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-[#F5B742]">
                6×6 Grid · 18 Heroes · Auto-Forge Gear
              </div>
              <p className="text-xs text-[#9BA8C7] leading-relaxed">
                Position shields up front and casters behind. Combine 2 base components onto any champion to forge weapons, then hover the enlarged gear icons to inspect bonuses.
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
                className="py-2.5 px-2.5 rounded-xl bg-[#1A2744] hover:bg-[#24365C] border border-[#7CE8FF]/45 text-[#B4F3FF] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                title="Challenge 6 distinct AI Archetype opponents in Competitive Ladder"
              >
                <Trophy size={13} className="text-[#7CE8FF]" />
                Ladder
              </button>
              <button
                onClick={() => onLaunchCrownHex('siege')}
                className="py-2.5 px-2.5 rounded-xl bg-[#3A1E24] hover:bg-[#4D252E] border border-[#F2645D]/45 text-[#FFD2CE] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <Flame size={13} className="text-[#F58549]" />
                Siege
              </button>
              <button
                onClick={() => onLaunchCrownHex('versus')}
                className="py-2.5 px-2.5 rounded-xl bg-[#1D2542] hover:bg-[#273259] border border-[#354470] text-[#F2EEE4] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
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
              alt="Banner Clash woodland animal knights and companions on a dusk stone road"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover transition-transform duration-500 hover:scale-[1.04]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#101526] via-[#101526]/25 to-transparent" />
            <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F2EEE4] leading-none drop-shadow">
                Banner Clash
              </h2>
              <span className="font-mono text-xs text-[#F5B742] tabular-nums whitespace-nowrap">
                W:{stats.bannerClashWins} / G:{stats.bannerClashGames}
              </span>
            </div>
          </div>

          <div className="p-4 flex-1 flex flex-col justify-between gap-3">
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-[#F5B742]">
                5-Slot Line · 18 Beasts · Provision Perks
              </div>
              <p className="text-xs text-[#9BA8C7] leading-relaxed">
                Merge duplicate beasts to level up abilities, put your toughest tank in the Lead slot, and feed War Horns, Garlic Armor, or Iron Pikes to build unstoppable perks.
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
                className="py-2.5 px-3 rounded-xl bg-[#16312E] hover:bg-[#1D423E] border border-[#36D399]/45 text-[#9DF2D1] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <Flame size={13} className="text-[#36D399]" />
                Gauntlet
              </button>
              <button
                onClick={() => onLaunchBannerClash('versus')}
                className="py-2.5 px-3 rounded-xl bg-[#1D2542] hover:bg-[#273259] border border-[#354470] text-[#F2EEE4] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <Users size={13} />
                2P
              </button>
            </div>
          </div>
        </article>

        {/* Arena 3: Relic Blitz (NEW MODE!) */}
        <article className="card-surface rounded-2xl overflow-hidden flex flex-col border border-[#F5B742]/45">
          <div className="relative h-44 overflow-hidden">
            <img
              src={ASSETS.relicBlitzCard}
              alt="Relic Blitz golden anvil flanked by enchanted sword, crystal staff, and emerald bow"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover transition-transform duration-500 hover:scale-[1.04]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#101526] via-[#101526]/25 to-transparent" />
            <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F2EEE4] leading-none drop-shadow">
                Relic Blitz
              </h2>
              <span className="font-mono text-xs text-[#7CE8FF] font-semibold whitespace-nowrap">
                New · 5 Waves
              </span>
            </div>
          </div>

          <div className="p-4 flex-1 flex flex-col justify-between gap-3">
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-[#7CE8FF]">
                Forge-Draft · Live Anvil · Boss Crucible
              </div>
              <p className="text-xs text-[#9BA8C7] leading-relaxed">
                Fast 5-wave skirmish built around forging. Draft components or rare relics each wave, fuse two items live on the Anvil, and beat the Crucible Sovereign for XP and Shards.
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

      {/* Forge Highlight + Compact Utility Row */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <button
          onClick={onOpenProgression}
          className="relative overflow-hidden panel-surface hover:border-[#F5B742]/60 rounded-xl p-3.5 text-left flex items-center justify-between gap-3 cursor-pointer"
        >
          <img
            src={ASSETS.forgeAnvilBanner}
            alt="Master blacksmith anvil"
            referrerPolicy="no-referrer"
            className="w-11 h-11 rounded-lg object-cover border border-[#F5B742]/35 shrink-0"
          />
          <div className="min-w-0 flex-1">
            <div className="font-bold text-[#F2EEE4] truncate">Quests &amp; Forge</div>
            <div className="text-[11px] text-[#9BA8C7] mt-0.5 truncate">Craft relics &amp; exchange mats</div>
          </div>
          <ArrowRight size={15} className="text-[#F5B742] shrink-0" />
        </button>

        <button
          onClick={onOpenCoopHub}
          className="panel-surface hover:border-[#36D399]/50 rounded-xl p-3.5 text-left flex items-center justify-between gap-2 cursor-pointer"
        >
          <div className="min-w-0">
            <div className="font-bold text-[#F2EEE4]">Co-op &amp; Squad Codes</div>
            <div className="text-[11px] text-[#9BA8C7] mt-0.5">Verified rooms &amp; friend duels</div>
          </div>
          <Users size={16} className="text-[#36D399] shrink-0" />
        </button>

        <button
          onClick={onOpenSafety}
          className="panel-surface hover:border-[#36D399]/50 rounded-xl p-3.5 text-left flex items-center justify-between gap-2 cursor-pointer"
        >
          <div className="min-w-0">
            <div className="font-bold text-[#F2EEE4]">Safety &amp; Integrity</div>
            <div className="text-[11px] text-[#9BA8C7] mt-0.5">Checksums &amp; safe backups</div>
          </div>
          <ShieldCheck size={16} className="text-[#36D399] shrink-0" />
        </button>

        <button
          onClick={onOpenCodex}
          className="panel-surface hover:border-[#F5B742]/55 rounded-xl p-3.5 text-left flex items-center justify-between gap-2 cursor-pointer"
        >
          <div className="min-w-0">
            <div className="font-bold text-[#F2EEE4]">Encyclopedia &amp; Codex</div>
            <div className="text-[11px] text-[#9BA8C7] mt-0.5">36 units, recipes &amp; synergies</div>
          </div>
          <ArrowRight size={15} className="text-[#F5B742] shrink-0" />
        </button>
      </section>
    </div>
  );
};
