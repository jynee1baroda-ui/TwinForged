import React, { useMemo } from 'react';
import {
  Bug,
  Calendar,
  CheckCircle2,
  FileCode2,
  Flame,
  FolderOpen,
  Globe,
  Hammer,
  HelpCircle,
  Palette,
  Play,
  ShieldCheck,
  Sparkles,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { ASSETS } from '../lib/assets';
import {
  DailyChallengeInfo,
  getTimeUntilNextDailyReset,
  getTodayDailyChallenge,
  isDailyChallengeCompleted,
} from '../lib/dailyChallenge';
import { getBoardTheme, getPedestalSeal, getVictoryStamp } from '../lib/cosmetics';
import { getRankTier, xpForNextLevel } from '../lib/progression';
import { APP_VERSION } from '../lib/releaseInfo';
import { PersistentStats, SaveSlotEntry } from '../lib/storage';
import { OakenCornerRivets, OakenDivider, OakenEmbers, OakenHearthGlow } from './OakenAtmosphere';
import { UnitEmblem } from './UnitArt';
import { ChampionPedestal } from './VictoryStampBanner';

interface LobbyViewProps {
  stats: PersistentStats;
  hasAnySave: boolean;
  latestSave: SaveSlotEntry | null;
  claimableRewardsCount: number;
  onLaunchCrownHex: (mode?: 'solo' | 'versus' | 'siege' | 'ladder') => void;
  onLaunchDailyRun: (daily: DailyChallengeInfo) => void;
  onLaunchBannerClash: (mode?: 'solo' | 'versus' | 'gauntlet') => void;
  onLaunchRelicBlitz: () => void;
  onOpenLoadModal: () => void;
  onOpenCoopHub: () => void;
  onOpenOnlineDuel?: () => void;
  onOpenCommunity: () => void;
  onOpenForge: () => void;
  onOpenArmory: () => void;
  onOpenGuide: () => void;
  onOpenSupport?: (tab?: 'changelog' | 'report' | 'diagnostics') => void;
  onResumeLatest: () => void;
}

export const LobbyView: React.FC<LobbyViewProps> = ({
  stats,
  hasAnySave,
  latestSave,
  claimableRewardsCount,
  onLaunchCrownHex,
  onLaunchDailyRun,
  onLaunchBannerClash,
  onLaunchRelicBlitz,
  onOpenLoadModal,
  onOpenCoopHub,
  onOpenOnlineDuel,
  onOpenCommunity,
  onOpenForge,
  onOpenArmory,
  onOpenGuide,
  onOpenSupport,
  onResumeLatest,
}) => {
  const { progression, preferences } = usePlayer();
  const nextXp = xpForNextLevel(progression.level);
  const xpPct = Math.min(100, Math.round((progression.xp / nextXp) * 100));
  const rankTier = useMemo(() => getRankTier(progression.level), [progression.level]);
  const daily = useMemo(() => getTodayDailyChallenge(), []);
  const dailyDone = useMemo(() => isDailyChallengeCompleted(daily.dateKey), [daily.dateKey]);
  const resetIn = useMemo(() => getTimeUntilNextDailyReset(), []);
  const isNewPlayer =
    stats.crownHexGames + stats.bannerClashGames + stats.relicBlitzRuns === 0 && !hasAnySave;
  const equippedBoard = getBoardTheme(preferences.qol.equippedCosmetics?.boardTheme);
  const equippedSeal = getPedestalSeal(preferences.qol.equippedCosmetics?.pedestalSeal);
  const equippedStamp = getVictoryStamp(preferences.qol.equippedCosmetics?.victoryStamp);

  return (
    <div className="max-w-[1380px] mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5">
      {/* Cinematic Hand-Carved Oaken Guildhall Hero Banner */}
      <section className="relative rounded-2xl overflow-hidden border border-[#E7B04B]/48 shadow-[0_24px_58px_rgba(0,0,0,0.68)]">
        <img
          src={ASSETS.forgeLobbyBg}
          alt="Twinforge Arena candlelit guildhall war table"
          referrerPolicy="no-referrer"
          onError={(e) => {
            e.currentTarget.style.opacity = '0';
          }}
          className="absolute inset-0 w-full h-full object-cover opacity-68"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#120B07]/94 via-[#170F0A]/78 to-[#120B07]/76" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#100A06]/92 via-transparent to-transparent" />
        <OakenHearthGlow variant="left" />
        <OakenEmbers count={14} tone="amber" />
        <OakenCornerRivets size="md" />

        <div className="relative z-10 px-6 sm:px-8 py-7 sm:py-9 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="flex items-start sm:items-center gap-5 min-w-0">
            <img
              src={ASSETS.crestTwinforge}
              alt="Twinforge Arena hexagonal brass crest"
              referrerPolicy="no-referrer"
              onError={(e) => {
                e.currentTarget.style.opacity = '0';
              }}
              className="hidden sm:block w-22 h-22 rounded-2xl object-cover oaken-rune-ring shrink-0"
            />
            <div className="space-y-2 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#D8CBB3]">
                <span
                  className="px-2 py-0.5 rounded-md border font-mono text-[10px] font-bold uppercase tracking-wider"
                  style={{
                    backgroundColor: rankTier.accentBg,
                    borderColor: `${rankTier.color}70`,
                    color: rankTier.color,
                  }}
                >
                  {rankTier.name}
                </span>
                {preferences.qol.activeTitle && (
                  <span className="px-2 py-0.5 rounded-full oaken-wax-seal text-[10px] font-semibold text-[#FFE9AA]">
                    {preferences.qol.activeTitle}
                  </span>
                )}
                <span className="font-mono tabular-nums text-[#F5C758]">Lv {progression.level}</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#7CECC2] font-mono tabular-nums">{progression.shards} Shards</span>
              </div>
              <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold text-[#FFF4DC] oaken-title-carved leading-[1.1] max-w-2xl text-balance">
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
              <button
                type="button"
                onClick={onOpenArmory}
                className="pt-1 flex flex-wrap items-center gap-2.5 text-[11px] text-[#D8CBB3] hover:text-[#FFF4DC] cursor-pointer text-left group"
                title="Click to open Shard Armory and customize your Board, Pedestal Seal & Victory Stamp"
              >
                <img
                  src={equippedBoard.boardBgUrl ?? ASSETS.crownHexArenaBg}
                  alt={equippedBoard.name}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    e.currentTarget.style.opacity = '0';
                  }}
                  className="w-7 h-5 rounded border border-white/20 object-cover shrink-0"
                />
                <span>
                  Board <strong style={{ color: equippedBoard.primaryColor }}>{equippedBoard.name}</strong>
                </span>
                <span aria-hidden="true" className="text-[#6F6454]">·</span>
                <span className="inline-flex items-center gap-1.5">
                  <ChampionPedestal sealId={equippedSeal.id}>
                    <UnitEmblem id="iron_guard" accent={equippedSeal.primaryColor} size={16} />
                  </ChampionPedestal>
                  <strong style={{ color: equippedSeal.primaryColor }}>{equippedSeal.name}</strong>
                </span>
                <span aria-hidden="true" className="text-[#6F6454]">·</span>
                <span>
                  Stamp <strong style={{ color: equippedStamp.primaryColor }}>{equippedStamp.name}</strong>
                </span>
              </button>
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
                onClick={() => (isNewPlayer ? onLaunchRelicBlitz() : onLaunchCrownHex('solo'))}
                className="retro-cta py-2.5 px-5 rounded-xl text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Play size={15} />
                {isNewPlayer ? 'Start First Run' : 'Quick Play'}
              </button>
            )}
            <button
              onClick={onOpenLoadModal}
              className="py-2.5 px-4 rounded-xl bg-[#141923]/90 border border-white/15 hover:border-[#E7B04B]/60 text-[#F5F1E8] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              <FolderOpen size={14} className="text-[#E7B04B]" />
              {hasAnySave ? 'Saved Matches' : 'Load Match'}
            </button>
            <button
              onClick={onOpenArmory}
              className="py-2.5 px-4 rounded-xl bg-[#141923]/90 border border-[#7CECC2]/35 hover:border-[#7CECC2]/75 text-[#D8FFF1] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
              title="Spend Shards on Board Themes, Pedestal Seals & Victory Stamps"
            >
              <Palette size={14} className="text-[#7CECC2]" />
              Shard Armory
            </button>
          </div>
        </div>
      </section>

      {/* Actionable Next Goal Strip (Claimable Rewards OR First-Run Recommendation) */}
      {(claimableRewardsCount > 0 || isNewPlayer) && (
        <section
          className={`rounded-2xl px-5 py-3.5 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            claimableRewardsCount > 0
              ? 'bg-[#291F11]/85 border-[#F5C758]/50'
              : 'bg-[#10222A]/85 border-[#7CE8FF]/40'
          }`}
        >
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            {claimableRewardsCount > 0 ? (
              <Sparkles size={18} className="text-[#F5C758] shrink-0 mt-0.5 sm:mt-0" />
            ) : (
              <HelpCircle size={18} className="text-[#7CE8FF] shrink-0 mt-0.5 sm:mt-0" />
            )}
            <div className="text-xs leading-relaxed">
              {claimableRewardsCount > 0 ? (
                <>
                  <strong className="text-[#FFE4A6]">
                    {claimableRewardsCount} {claimableRewardsCount === 1 ? 'reward ready' : 'rewards ready'} to claim
                  </strong>{' '}
                  <span className="text-[#D4CAB5]">
                    — completed quests, milestones, or strategic challenges are waiting in your Forge.
                  </span>
                </>
              ) : (
                <>
                  <strong className="text-[#B8F0FF]">New Commander tip:</strong>{' '}
                  <span className="text-[#C6D4E0]">
                    Try <strong>Relic Blitz (~5 min)</strong> first to learn weapon fusion and combat fast, or open the quick guide anytime.
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {claimableRewardsCount > 0 ? (
              <button
                type="button"
                onClick={onOpenForge}
                className="retro-cta py-2 px-4 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                Claim in Forge
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onOpenGuide}
                  className="py-2 px-3 rounded-xl bg-[#141A2E] border border-white/15 hover:border-[#7CE8FF]/60 text-xs font-semibold text-[#F5F1E8] whitespace-nowrap cursor-pointer"
                >
                  Open Guide
                </button>
                <button
                  type="button"
                  onClick={onLaunchRelicBlitz}
                  className="retro-cta py-2 px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer"
                >
                  Try Relic Blitz
                </button>
              </>
            )}
          </div>
        </section>
      )}

      <OakenDivider label="Multiplayer & Daily Challenge" />

      {/* Live 2v2 Double Board + Online Matchmaking + Daily Seeded Challenge Spotlights */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="relative lg:col-span-7 oaken-plaque rounded-2xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-[#E7B04B]/42">
          <OakenCornerRivets size="sm" />
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-[#0D121D] border border-[#E7B04B]/45 flex items-center justify-center text-[#F4C86A] shrink-0">
              <Users size={20} />
            </div>
            <div className="space-y-0.5 min-w-0">
              <div className="text-xs font-semibold text-[#F4C86A]">
                Multiplayer &amp; Live Co-op · Familiar 6×6 Prep
              </div>
              <p className="text-xs text-[#C6D0DF] leading-relaxed">
                Play live 2v2 double board co-op with friends, find online PvP matches across all 3 game modes, or share room invite links.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap sm:flex-col gap-1.5 shrink-0">
            {onOpenOnlineDuel && (
              <button
                onClick={onOpenOnlineDuel}
                className="py-2 px-4 rounded-xl bg-[#17283D] border border-[#5BA4F5]/50 hover:border-[#5BA4F5]/85 hover:bg-[#1E3552] text-[#9ED0FF] text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                title="Instant online matchmaking across all 3 game modes"
              >
                <Globe size={13} className="text-[#5BA4F5]" />
                Online Duel Matchmaking
              </button>
            )}
            <button
              onClick={onOpenCoopHub}
              className="py-2 px-4 rounded-xl bg-[#121926] border border-[#7CE8FF]/45 hover:border-[#7CE8FF]/85 hover:bg-[#192336] text-[#B8F0FF] text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              <Users size={13} className="text-[#7CE8FF]" />
              2v2 Co-op &amp; Room Codes
            </button>
            <button
              onClick={onOpenCommunity}
              className="py-1.5 px-3 rounded-xl bg-[#121926]/80 border border-white/12 hover:border-[#36D399]/60 text-[#9DF2D1] text-[11px] font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
            >
              <Trophy size={12} className="text-[#36D399]" />
              Leaderboards &amp; Builds
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 panel-surface rounded-2xl px-5 py-4 border border-[#F5C758]/35 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-0.5 min-w-0">
              <div className="text-[11px] font-mono text-[#F5C758] inline-flex items-center gap-1.5">
                <Calendar size={12} />
                Daily Challenge · {daily.displayDate} · Resets in {resetIn}
              </div>
              <div className="font-display text-lg font-bold text-[#F5F1E8] leading-tight">
                {daily.modifier.name}{' '}
                <span className="text-xs font-sans font-semibold" style={{ color: daily.modifier.accent }}>
                  ({daily.modifier.tagline})
                </span>
              </div>
              <p className="text-[11px] text-[#B4BECE] leading-snug">
                {daily.modifier.description}
              </p>
            </div>
            {dailyDone ? (
              <span className="font-mono text-[10px] text-[#7CECC2] bg-[#36D399]/16 border border-[#36D399]/40 rounded-lg px-2 py-1 shrink-0 inline-flex items-center gap-1">
                <CheckCircle2 size={11} />
                Claimed
              </span>
            ) : (
              <span className="font-mono text-[10px] text-[#FFE4A6] bg-[#E7B04B]/16 border border-[#E7B04B]/40 rounded-lg px-2 py-1 shrink-0 tabular-nums">
                +{daily.modifier.bonusShards}S
              </span>
            )}
          </div>
          <button
            onClick={() => onLaunchDailyRun(daily)}
            className="retro-cta w-full py-2 px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Flame size={13} />
            {dailyDone ? 'Replay Daily Run' : 'Play Daily Run'}
          </button>
        </div>
      </section>

      {/* Three Arena Showcase Cards */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
        {/* Arena 1: Crown Hex */}
        <article className="card-surface rounded-2xl overflow-hidden flex flex-col group">
          <div className="relative h-52 overflow-hidden">
            <img
              src={
                equippedBoard.id !== 'oaken_classic' && equippedBoard.boardBgUrl
                  ? equippedBoard.boardBgUrl
                  : ASSETS.crownHexCard
              }
              alt={`Crown Hex miniature champions on ${equippedBoard.name} tactical board`}
              referrerPolicy="no-referrer"
              onError={(e) => {
                e.currentTarget.style.opacity = '0';
              }}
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
              onError={(e) => {
                e.currentTarget.style.opacity = '0';
              }}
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
              onError={(e) => {
                e.currentTarget.style.opacity = '0';
              }}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.05]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0F131B] via-[#0F131B]/28 to-transparent" />
            <div className="absolute bottom-3.5 left-5 right-5 flex items-end justify-between gap-2">
              <h2 className="font-display text-2xl sm:text-[27px] font-bold text-[#F5F1E8] leading-none drop-shadow-md">
                Relic Blitz
              </h2>
              <span className="font-mono text-[11px] text-[#7CE8FF] tabular-nums whitespace-nowrap">
                {stats.relicBlitzBestWave > 0 ? `Best Wave ${stats.relicBlitzBestWave}` : '5-Wave + Endless'}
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

      {/* Calm Release, Autosave & Support Footer */}
      <footer className="rounded-2xl border border-white/10 bg-[#0E121B]/80 px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#9BA8C7]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="inline-flex items-center gap-1.5 text-[#D8CBB3]">
            <ShieldCheck size={13} className="text-[#36D399]" />
            Autosave &amp; Cloud Vault Ready
          </span>
          <span aria-hidden="true" className="text-[#566078]">·</span>
          <button
            type="button"
            onClick={() => onOpenSupport?.('changelog')}
            className="font-mono text-[#F5C758] hover:text-[#FFE9B0] hover:underline underline-offset-4 cursor-pointer"
          >
            Release v{APP_VERSION}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenSupport?.('changelog')}
            className="px-2.5 py-1 rounded-lg bg-[#141A2E] hover:bg-[#1E2642] border border-white/10 text-[11px] font-semibold text-[#D8E0EF] cursor-pointer transition-colors"
          >
            Changelog &amp; Known Issues
          </button>
          <button
            type="button"
            onClick={() => onOpenSupport?.('report')}
            className="px-2.5 py-1 rounded-lg bg-[#141A2E] hover:bg-[#1E2642] border border-white/10 text-[11px] font-semibold text-[#F5C758] inline-flex items-center gap-1 cursor-pointer transition-colors"
          >
            <Bug size={11} />
            Report Bug / Exploit
          </button>
          <button
            type="button"
            onClick={() => onOpenSupport?.('diagnostics')}
            className="px-2.5 py-1 rounded-lg bg-[#141A2E] hover:bg-[#1E2642] border border-white/10 text-[11px] font-semibold text-[#9ED0FF] inline-flex items-center gap-1 cursor-pointer transition-colors"
          >
            <FileCode2 size={11} />
            Diagnostics
          </button>
        </div>
      </footer>
    </div>
  );
};