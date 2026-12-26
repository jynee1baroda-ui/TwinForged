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
  const { progression } = usePlayer();
  const nextXp = xpForNextLevel(progression.level);
  const xpPct = Math.min(100, Math.round((progression.xp / nextXp) * 100));

  return (
    <div className="max-w-[1380px] mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5">
      {/* Cinematic Guildhall Hero Banner */}
      <section className="relative rounded-2xl overflow-hidden border border-[#E7B04B]/32 shadow-[0_22px_54px_rgba(0,0,0,0.58)]">
        <img
          src={ASSETS.forgeLobbyBg}
          alt="Twinforge Arena candlelit guildhall war table"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0A0D14]/94 via-[#0E131D]/82 to-[#0A0D14]/76" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0A0D14]/90 via-transparent to-transparent" />

        <div className="relative z-10 px-6 sm:px-8 py-7 sm:py-9 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="flex items-start sm:items-center gap-5 min-w-0">
            <img
              src={ASSETS.crestTwinforge}
              alt="Twinforge Arena hexagonal brass crest"
              referrerPolicy="no-referrer"
              className="hidden sm:block w-20 h-20 rounded-xl object-cover border border-[#E7B04B]/55 shrink-0 shadow-[0_12px_30px_rgba(0,0,0,0.65)]"
            />
            <div className="space-y-2 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#C8CFD9]">
                <span className="text-[#F4C86A] font-semibold">Twinforge Guildhall</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">Lv {progression.level}</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#7CECC2] font-mono tabular-nums">{progression.shards} Shards</span>
              </div>
              <h1 className="font-display text-3xl sm:text-4xl lg:text-[40px] font-bold text-[#F5F1E8] leading-[1.12] max-w-2xl text-balance drop-shadow-md">
                Command the war table across three distinct arenas.
              </h1>
              <div className="flex items-center gap-3 pt-1 max-w-sm">
                <div className="h-2 flex-1 rounded-full bg-black/55 overflow-hidden border border-[#E7B04B]/22">
                  <div
                    className="h-full bg-gradient-to-r from-[#E7B04B] to-[#36D399] transition-all duration-300"
                    style={{ width: `${xpPct}%` }}
                  />
                </div>
                <span className="font-mono text-[11px] text-[#B8C2D4] tabular-nums whitespace-nowrap">
                  {progression.xp}/{nextXp} XP
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {latestSave ? (
              <button
                onClick={onResumeLatest}
                className="retro-cta py-2.5 px-5 rounded-xl text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Play size={15} />
                Continue {latestSave.game === 'crown-hex' ? 'Crown Hex' : 'Banner Clash'}
              </button>
            ) : (
              <button
                onClick={() => onLaunchCrownHex('solo')}
                className="retro-cta py-2.5 px-5 rounded-xl text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Play size={15} />
                Quick Play
              </button>
            )}
            <button
              onClick={onOpenLoadModal}
              className="py-2.5 px-4 rounded-xl bg-[#141923]/90 border border-white/15 hover:border-[#E7B04B]/60 text-[#F5F1E8] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              <FolderOpen size={14} className="text-[#E7B04B]" />
              {hasAnySave ? 'Saved Matches' : 'Load Match'}
            </button>
          </div>
        </div>
      </section>

      {/* Live 2v2 Double Board Spotlight */}
      <section className="coop-dual-glow rounded-2xl px-5 sm:px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-[#0D121D] border border-[#E7B04B]/45 flex items-center justify-center text-[#F4C86A] shrink-0">
            <Users size={20} />
          </div>
          <div className="space-y-0.5 min-w-0">
            <div className="text-xs font-semibold text-[#F4C86A]">
              Live 2v2 Double Board Co-op · 12×6 Combined Arena
            </div>
            <p className="text-xs text-[#C6D0DF] leading-relaxed">
              Team up with a friend online (or an AI ally) on a shared battlefield, send gold, heal your team, and resume saved rooms anytime.
            </p>
          </div>
        </div>
        <button
          onClick={onOpenCoopHub}
          className="py-2.5 px-5 rounded-xl bg-[#121926] border border-[#7CE8FF]/45 hover:border-[#7CE8FF]/85 hover:bg-[#192336] text-[#B8F0FF] text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors shrink-0"
        >
          <Users size={14} className="text-[#7CE8FF]" />
          Open Co-op &amp; Invite Links
        </button>
      </section>

      {/* Three Arena Showcase Cards */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
        {/* Arena 1: Crown Hex */}
        <article className="card-surface rounded-2xl overflow-hidden flex flex-col group">
          <div className="relative h-52 overflow-hidden">
            <img
              src={ASSETS.crownHexCard}
              alt="Crown Hex miniature champions on an obsidian and brass tactical board"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.05]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0F131B] via-[#0F131B]/28 to-transparent" />
            <div className="absolute bottom-3.5 left-5 right-5 flex items-end justify-between gap-2">
              <h2 className="font-display text-2xl sm:text-[27px] font-bold text-[#F5F1E8] leading-none drop-shadow-md">
                Crown Hex
              </h2>
              <span className="font-mono text-[11px] text-[#F4C86A] tabular-nums whitespace-nowrap">
                {stats.crownHexWins}W · {stats.crownHexGames}G
              </span>
            </div>
          </div>

          <div className="p-5 flex-1 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#E7B04B]">
                6×6 Tactical Grid · Up to Lv.18 · ★5 Ascensions
              </div>
              <p className="text-xs text-[#B4BECE] leading-relaxed">
                Draft synergies, position armored tanks ahead of ranged carries, and forge up to 8 relics onto your strongest champions.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-white/8">
              <button
                onClick={() => onLaunchCrownHex()}
                className="flex-1 min-w-[110px] py-2.5 px-3 rounded-xl retro-cta text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Swords size={14} />
                Play Solo
              </button>
              <button
                onClick={() => onLaunchCrownHex('ladder')}
                className="py-2.5 px-2.5 rounded-xl bg-[#182130] hover:bg-[#222F44] border border-[#7CE8FF]/35 text-[#B4F3FF] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
                title="Challenge 6 distinct AI Archetype opponents in Competitive Ladder"
              >
                <Trophy size={13} className="text-[#7CE8FF]" />
                Ladder
              </button>
              <button
                onClick={() => onLaunchCrownHex('siege')}
                className="py-2.5 px-2.5 rounded-xl bg-[#2B191D] hover:bg-[#3A2227] border border-[#F2645D]/40 text-[#FFD2CE] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
              >
                <Flame size={13} className="text-[#F58549]" />
                Siege
              </button>
              <button
                onClick={() => onLaunchCrownHex('versus')}
                className="py-2.5 px-2.5 rounded-xl bg-[#1C222D] hover:bg-[#273040] border border-white/14 text-[#F5F1E8] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
              >
                <Users size={13} />
                2P
              </button>
            </div>
          </div>
        </article>

        {/* Arena 2: Banner Clash */}
        <article className="card-surface rounded-2xl overflow-hidden flex flex-col group">
          <div className="relative h-52 overflow-hidden">
            <img
              src={ASSETS.bannerClashCard}
              alt="Banner Clash heraldic knights facing off across a twilight stone bridge"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.05]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0F131B] via-[#0F131B]/28 to-transparent" />
            <div className="absolute bottom-3.5 left-5 right-5 flex items-end justify-between gap-2">
              <h2 className="font-display text-2xl sm:text-[27px] font-bold text-[#F5F1E8] leading-none drop-shadow-md">
                Banner Clash
              </h2>
              <span className="font-mono text-[11px] text-[#7CECC2] tabular-nums whitespace-nowrap">
                {stats.bannerClashWins}W · {stats.bannerClashGames}G
              </span>
            </div>
          </div>

          <div className="p-5 flex-1 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#36D399]">
                5-Slot Bridge Line · Fast &amp; Approachable
              </div>
              <p className="text-xs text-[#B4BECE] leading-relaxed">
                Streamlined single-lane brawler. Anchor your strongest champion at the front, feed boosting provisions, and clash straight across the gorge.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/8">
              <button
                onClick={() => onLaunchBannerClash()}
                className="flex-1 min-w-[125px] py-2.5 px-3.5 rounded-xl retro-cta text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Trophy size={14} />
                Play Run
              </button>
              <button
                onClick={() => onLaunchBannerClash('gauntlet')}
                className="py-2.5 px-3 rounded-xl bg-[#152825] hover:bg-[#1D3732] border border-[#36D399]/40 text-[#9DF2D1] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
              >
                <Flame size={13} className="text-[#36D399]" />
                Gauntlet
              </button>
              <button
                onClick={() => onLaunchBannerClash('versus')}
                className="py-2.5 px-3 rounded-xl bg-[#1C222D] hover:bg-[#273040] border border-white/14 text-[#F5F1E8] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
              >
                <Users size={13} />
                2P
              </button>
            </div>
          </div>
        </article>

        {/* Arena 3: Relic Blitz */}
        <article className="card-surface rounded-2xl overflow-hidden flex flex-col group">
          <div className="relative h-52 overflow-hidden">
            <img
              src={ASSETS.relicBlitzCard}
              alt="Relic Blitz master forge anvil with engraved greatsword, rune staff, and emerald bow"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.05]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0F131B] via-[#0F131B]/28 to-transparent" />
            <div className="absolute bottom-3.5 left-5 right-5 flex items-end justify-between gap-2">
              <h2 className="font-display text-2xl sm:text-[27px] font-bold text-[#F5F1E8] leading-none drop-shadow-md">
                Relic Blitz
              </h2>
              <span className="font-mono text-[11px] text-[#7CE8FF] tabular-nums whitespace-nowrap">
                5-Wave Trial
              </span>
            </div>
          </div>

          <div className="p-5 flex-1 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#7CE8FF]">
                Quick Gear-Draft Skirmish · ~5 Min
              </div>
              <p className="text-xs text-[#B4BECE] leading-relaxed">
                Short forge-focused blitz. Claim item drops after every wave, temper relics on your anvil, and break through the final boss.
              </p>
            </div>

            <div className="pt-2 border-t border-white/8">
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

      {/* Calm 3-Step New Player Strip beneath the arenas */}
      <section className="panel-surface rounded-2xl px-6 py-4 grid grid-cols-1 md:grid-cols-3 gap-5 text-xs">
        <div className="flex items-start gap-3">
          <span className="font-display text-lg font-bold text-[#F4C86A] leading-none pt-0.5 tabular-nums">
            01
          </span>
          <div className="space-y-0.5">
            <div className="font-semibold text-[#F5F1E8]">Draft &amp; Merge Heroes</div>
            <p className="text-[11px] text-[#A2AEC2] leading-relaxed">
              Collect 3 matching heroes to automatically merge them into a stronger ★2 or ★3 unit.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <span className="font-display text-lg font-bold text-[#7CECC2] leading-none pt-0.5 tabular-nums">
            02
          </span>
          <div className="space-y-0.5">
            <div className="font-semibold text-[#F5F1E8]">Position Your Line</div>
            <p className="text-[11px] text-[#A2AEC2] leading-relaxed">
              Anchor armored melee Tanks up front and protect Archers and Mages behind them.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <span className="font-display text-lg font-bold text-[#7CE8FF] leading-none pt-0.5 tabular-nums">
            03
          </span>
          <div className="space-y-0.5">
            <div className="font-semibold text-[#F5F1E8]">Temper Relics &amp; Fight</div>
            <p className="text-[11px] text-[#A2AEC2] leading-relaxed">
              Combine base components into artifacts, equip up to 8 items per hero, and watch the battle unfold.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
