import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Lock,
  Palette,
  Play,
  Shield,
  Sparkles,
  Swords,
  Trash2,
  Trophy,
  Unlock,
  X,
} from 'lucide-react';
import { PersistentStats } from '../lib/storage';
import {
  MatchReplayRecord,
  clearMatchReplays,
  formatTimeAgo,
  loadMatchReplays,
} from '../lib/autobattlerQol';
import { CHAMPIONS, CHAMP_BY_ID, ITEMS, TRAITS } from '../games/crownHex/data';
import { ItemId, TraitId } from '../games/crownHex/types';
import { sfx } from '../lib/audio';
import { UnitEmblem } from './UnitArt';
import { usePlayer } from '../context/PlayerContext';
import {
  AI_ARCHETYPES,
  computeCollectionBreakdown,
  formatPlaytime,
  getUnitMasteryInfo,
} from '../lib/packageSystems';
import { CommunityHub } from './CommunityHub';
import { ASSETS } from '../lib/assets';
import { getRankTier, xpForNextLevel } from '../lib/progression';
import { OakenCornerRivets, OakenDivider, OakenEmbers, OakenHearthGlow } from './OakenAtmosphere';
import { TrophyHallSection } from './TrophyHallSection';
import { ChampionPedestal, VictoryStampBanner } from './VictoryStampBanner';
import { getBoardTheme, getPedestalSeal, getVictoryStamp } from '../lib/cosmetics';

interface RecordsViewProps {
  stats: PersistentStats;
  onClearStats: () => void;
  initialTab?: 'profile' | 'community';
  onOpenArmory?: () => void;
}

function formatModeLabel(mode: string): string {
  switch (mode) {
    case 'versus':
      return '2P Local Duel';
    case 'ladder':
      return 'AI Ladder';
    case 'siege':
      return 'Boss Siege';
    case 'gauntlet':
      return 'War Gauntlet';
    default:
      return 'Solo';
  }
}

export const RecordsView: React.FC<RecordsViewProps> = ({
  stats,
  onClearStats,
  initialTab = 'profile',
  onOpenArmory,
}) => {
  const { user, progression, preferences, setProfilePrivacy, setActiveTitle, syncAchievements } = usePlayer();
  const [activeTab, setActiveTab] = useState<'profile' | 'community'>(initialTab);
  const [replays, setReplays] = useState<MatchReplayRecord[]>(() => loadMatchReplays());
  const [activeReplay, setActiveReplay] = useState<MatchReplayRecord | null>(null);
  const [replayRoundIdx, setReplayRoundIdx] = useState(0);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    syncAchievements();
  }, [syncAchievements]);

  useEffect(() => {
    if (!activeReplay) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveReplay(null);
      if (e.key === 'ArrowLeft') setReplayRoundIdx((i) => Math.max(0, i - 1));
      if (e.key === 'ArrowRight') {
        setReplayRoundIdx((i) => Math.min(activeReplay.rounds.length - 1, i + 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeReplay]);

  const handleClear = () => {
    sfx.click();
    clearMatchReplays();
    setReplays([]);
    setActiveReplay(null);
    onClearStats();
  };

  const openReplay = (rec: MatchReplayRecord) => {
    sfx.click();
    setActiveReplay(rec);
    setReplayRoundIdx(0);
  };

  const currentRound = activeReplay?.rounds[replayRoundIdx] ?? null;

  const qol = preferences.qol;
  const totalGames = stats.crownHexGames + stats.bannerClashGames;
  const totalWins = stats.crownHexWins + stats.bannerClashWins;
  const overallWinRate = totalGames > 0 ? Math.round((totalWins / totalGames) * 100) : 0;

  const collection = useMemo(
    () =>
      computeCollectionBreakdown({
        discoveredUnits: progression.discoveredUnits,
        discoveredItems: progression.discoveredItems,
        unitMastery: qol.unitMastery,
        defeatedArchetypes: qol.defeatedArchetypes,
        synergyUses: qol.synergyUses,
        relicUses: qol.relicUses,
        savedFormationsCount: qol.presets.length,
        achievements: progression.achievements,
      }),
    [
      progression.achievements,
      progression.discoveredItems,
      progression.discoveredUnits,
      qol.defeatedArchetypes,
      qol.presets.length,
      qol.relicUses,
      qol.synergyUses,
      qol.unitMastery,
    ]
  );

  const favoriteChampions = useMemo(() => {
    return CHAMPIONS.filter((c) => !c.isCreep && (qol.unitMastery[c.id]?.uses ?? 0) > 0)
      .map((c) => ({
        def: c,
        stats: qol.unitMastery[c.id],
        mastery: getUnitMasteryInfo(qol.unitMastery[c.id]),
      }))
      .sort((a, b) => b.stats.uses - a.stats.uses || b.mastery.score - a.mastery.score)
      .slice(0, 6);
  }, [qol.unitMastery]);

  const topMasteryBadges = useMemo(() => {
    return favoriteChampions.filter((x) => x.mastery.tier >= 1).slice(0, 5);
  }, [favoriteChampions]);

  const topSynergies = useMemo(() => {
    return Object.entries(qol.synergyUses)
      .filter(([id, count]) => count > 0 && Boolean(TRAITS[id as TraitId]))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);
  }, [qol.synergyUses]);

  const topRelics = useMemo(() => {
    return Object.entries(qol.relicUses)
      .filter(([id, count]) => count > 0 && Boolean(ITEMS[id as ItemId]))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);
  }, [qol.relicUses]);

  const bestFormations = useMemo(() => {
    return Object.entries(qol.formationStats)
      .filter(([, v]) => v.games > 0)
      .map(([name, v]) => ({
        name,
        wins: v.wins,
        games: v.games,
        rate: Math.round((v.wins / v.games) * 100),
      }))
      .sort((a, b) => b.rate - a.rate || b.wins - a.wins)
      .slice(0, 4);
  }, [qol.formationStats]);

  const gearCollectionPct =
    collection.totalGear > 0
      ? Math.round((collection.unlockedGear / collection.totalGear) * 100)
      : 0;
  const rankTier = useMemo(() => getRankTier(progression.level), [progression.level]);
  const nextXp = xpForNextLevel(progression.level);
  const xpPct = Math.min(100, Math.round((progression.xp / nextXp) * 100));

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#E5A93B] mb-1">Commander Profile &amp; Match History</p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#ECE8DF]">
            Profile, Stats &amp; Replays
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-[#0B0E1A]/80 border border-white/10 rounded-xl text-xs font-semibold">
            <button
              type="button"
              onClick={() => { sfx.parchment(); setActiveTab('profile'); }}
              className={`px-3 py-1.5 rounded-lg whitespace-nowrap cursor-pointer ${
                activeTab === 'profile' ? 'bg-[#F5B742] text-[#11141B]' : 'text-[#9BA8C7] hover:text-[#F2EEE4]'
              }`}
            >
              Profile &amp; Replays
            </button>
            <button
              type="button"
              onClick={() => { sfx.parchment(); setActiveTab('community'); }}
              className={`px-3 py-1.5 rounded-lg whitespace-nowrap cursor-pointer ${
                activeTab === 'community' ? 'bg-[#36D399] text-[#0B0E1A]' : 'text-[#9BA8C7] hover:text-[#F2EEE4]'
              }`}
            >
              Community
            </button>
          </div>
          {activeTab === 'profile' && (stats.matches.length > 0 || replays.length > 0) && (
            <button
              onClick={handleClear}
              className="px-3.5 py-2 rounded-lg bg-[#202736] border border-[#2C3446] hover:border-[#D95353]/60 text-xs text-[#9BA3B5] hover:text-[#F5A0A0] inline-flex items-center gap-1.5 transition-colors w-fit cursor-pointer"
            >
              <Trash2 size={13} />
              Clear Match History
            </button>
          )}
        </div>
      </div>

      {activeTab === 'community' ? (
        <CommunityHub stats={stats} />
      ) : (
        <>
      {/* Ornate Oaken Trophy Hall Commander Profile Hero */}
      <section className="relative rounded-2xl overflow-hidden border border-[#E7B04B]/48 shadow-[0_24px_60px_rgba(0,0,0,0.68)]">
        <img
          src={ASSETS.trophyHallBg}
          alt="Hand-carved Oaken trophy hall"
          referrerPolicy="no-referrer"
          onError={(e) => {
            e.currentTarget.style.opacity = '0';
          }}
          className="absolute inset-0 w-full h-full object-cover object-center opacity-[0.68]"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#120B07]/94 via-[#160E09]/76 to-[#120B07]/90" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#100A06]/96 via-transparent to-[#100A06]/42" />
        <OakenHearthGlow variant="center" />
        <OakenEmbers count={14} tone="gold" />
        <OakenCornerRivets size="md" />

        <div className="relative z-10 p-5 sm:p-7 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="flex items-start sm:items-center gap-4 sm:gap-5 min-w-0">
              <div className="relative shrink-0">
                <div
                  className="w-18 h-18 sm:w-20 sm:h-20 rounded-2xl flex items-center justify-center font-display text-3xl font-bold text-[#140D08] oaken-rune-ring anim-rune-pulse"
                  style={{ backgroundColor: progression.avatarColor || '#F5B742' }}
                >
                  {(progression.displayName || 'C').slice(0, 1).toUpperCase()}
                </div>
                <span
                  className="absolute -bottom-2 -right-2 px-2 py-0.5 rounded-md font-mono text-[10px] font-bold border shadow-md"
                  style={{
                    backgroundColor: '#1A110B',
                    borderColor: rankTier.color,
                    color: rankTier.color,
                  }}
                >
                  Lv {progression.level}
                </span>
              </div>

              <div className="min-w-0 space-y-2 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="px-2.5 py-0.5 rounded-md border font-mono text-[10px] font-bold uppercase tracking-wider"
                    style={{
                      backgroundColor: rankTier.accentBg,
                      borderColor: `${rankTier.color}70`,
                      color: rankTier.color,
                    }}
                  >
                    Rank {rankTier.badge} · {rankTier.name}
                  </span>
                  {qol.activeTitle && (
                    <span className="px-2.5 py-0.5 rounded-full oaken-wax-seal text-[11px] font-semibold text-[#FFE9AA] inline-flex items-center gap-1">
                      <Sparkles size={11} />
                      {qol.activeTitle}
                    </span>
                  )}
                </div>

                <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#FFF4DC] oaken-title-carved truncate leading-tight">
                  {progression.displayName || 'Commander'}
                </h2>

                <div className="flex items-center gap-3 max-w-md">
                  <div className="h-2.5 flex-1 rounded-full bg-black/60 border border-[#E7B04B]/32 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#DA9424] via-[#F5C758] to-[#58E0AC] transition-all duration-500"
                      style={{ width: `${xpPct}%` }}
                    />
                  </div>
                  <span className="font-mono text-[11px] text-[#E6D9C3] tabular-nums shrink-0">
                    {progression.xp}/{nextXp} XP
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#CBBBA0]">
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                    <Clock size={12} className="text-[#7CE8FF]" />
                    {formatPlaytime(qol.playtimeSeconds)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Award size={12} className="text-[#58E0AC]" />
                    {progression.achievements.length}/{collection.totalAchievements} Achievements
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 tabular-nums text-[#F5C758]">
                    <Trophy size={12} />
                    {progression.unlockedTitles.length} Titles
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-[#7CE8FF]">
                    {user ? 'Cloud Synced' : 'Local Profile'}
                  </span>
                </div>
              </div>
            </div>

            {/* Interactive Title Selector & Privacy Toggle */}
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <label className="flex items-center gap-2 bg-[#17100B]/92 border border-[#E7B04B]/35 rounded-xl px-3 py-2 text-xs">
                <span className="text-[#C7B79D] whitespace-nowrap">Title:</span>
                <select
                  value={qol.activeTitle ?? ''}
                  onChange={(e) => {
                    sfx.click();
                    setActiveTitle(e.target.value ? e.target.value : null);
                  }}
                  aria-label="Select active commander title"
                  className="bg-transparent text-[#F5C758] font-semibold focus:outline-none cursor-pointer"
                >
                  <option value="" className="bg-[#1B120C] text-[#D8CBB3]">
                    None
                  </option>
                  {progression.unlockedTitles.map((t) => (
                    <option key={t} value={t} className="bg-[#1B120C] text-[#FFF4DC]">
                      {t}
                    </option>
                  ))}
                </select>
              </label>

              <button
                onClick={() => {
                  sfx.click();
                  setProfilePrivacy(qol.profilePrivacy === 'public' ? 'private' : 'public');
                }}
                className={`px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  qol.profilePrivacy === 'public'
                    ? 'bg-[#36D399]/16 border-[#36D399]/45 text-[#7CECC2]'
                    : 'bg-[#17100B]/92 border-[#E7B04B]/28 text-[#E0D2BA] hover:border-[#F5C758]/60'
                }`}
                title="Toggle whether your profile card is marked Public Ready or Private"
              >
                {qol.profilePrivacy === 'public' ? <Unlock size={13} /> : <Lock size={13} />}
                {qol.profilePrivacy === 'public' ? 'Public Ready' : 'Private'}
              </button>
            </div>
          </div>

          {/* Top Earned Mastery Badges */}
          <div className="pt-3.5 border-t border-[#E7B04B]/24 flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold text-[#EADCC4] flex items-center gap-1.5">
              <Shield size={13} className="text-[#F5C758]" />
              Top Hero Mastery Badges
            </div>
            {topMasteryBadges.length === 0 ? (
              <span className="text-xs text-[#B6A58B]">
                Deploy champions in Crown Hex combat to earn Adept, Veteran, Master &amp; Grandmaster badges.
              </span>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                {topMasteryBadges.map(({ def, stats: mStats, mastery }) => (
                  <div
                    key={def.id}
                    className="px-2.5 py-1 rounded-lg bg-[#1A110B]/90 border border-[#E7B04B]/26 inline-flex items-center gap-2 text-xs"
                    title={`${def.name}: ${mastery.label} (${mStats.uses} uses, ${mStats.wins} wins)`}
                  >
                    <UnitEmblem id={def.id} accent={def.accent} size={20} />
                    <span className="font-semibold text-[#FFF4DC]">{def.name}</span>
                    <span
                      className="font-mono text-[11px] font-bold"
                      style={{ color: mastery.color }}
                    >
                      {mastery.badgeIcon} {mastery.label}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Equipped Shard Armory Style Strip */}
          {(() => {
            const bt = getBoardTheme(qol.equippedCosmetics?.boardTheme);
            const ps = getPedestalSeal(qol.equippedCosmetics?.pedestalSeal);
            const vs = getVictoryStamp(qol.equippedCosmetics?.victoryStamp);
            return (
              <div className="pt-3 border-t border-[#E7B04B]/18 flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-3.5 text-xs">
                  <span className="font-semibold text-[#EADCC4] inline-flex items-center gap-1.5">
                    <Palette size={13} className="text-[#7CECC2]" />
                    Arena Cosmetics:
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[#C7B79D]">
                    <img
                      src={bt.boardBgUrl ?? ASSETS.crownHexArenaBg}
                      alt={bt.name}
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        e.currentTarget.style.opacity = '0';
                      }}
                      className="w-7 h-5 rounded border border-white/20 object-cover shrink-0"
                    />
                    <strong style={{ color: bt.primaryColor }}>{bt.name}</strong>
                  </span>
                  <span aria-hidden="true" className="text-[#6F6454]">·</span>
                  <span className="inline-flex items-center gap-1.5 text-[#C7B79D]">
                    <ChampionPedestal sealId={ps.id}>
                      <UnitEmblem id="bastion_paladin" accent={ps.primaryColor} size={18} />
                    </ChampionPedestal>
                    <strong style={{ color: ps.primaryColor }}>{ps.name}</strong>
                  </span>
                  <span aria-hidden="true" className="text-[#6F6454]">·</span>
                  <VictoryStampBanner stampId={vs.id} size="sm" />
                </div>
                {onOpenArmory && (
                  <button
                    type="button"
                    onClick={() => {
                      sfx.click();
                      onOpenArmory();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#17100B]/92 border border-[#7CECC2]/40 hover:border-[#7CECC2]/80 text-xs font-semibold text-[#7CECC2] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Palette size={12} />
                    Customize in Shard Armory
                  </button>
                )}
              </div>
            );
          })()}
        </div>
      </section>

      {/* Lifetime KPIs */}
      <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="card-surface rounded-xl p-4">
          <div className="text-[11px] text-[#9BA3B5]">Lifetime Win Rate</div>
          <div className="font-mono text-2xl font-semibold text-[#36D399] mt-1 tabular-nums">
            {totalGames > 0 ? `${overallWinRate}%` : '—'}
          </div>
          <div className="text-[11px] font-mono text-[#7D8BA8] tabular-nums">
            {totalWins}W / {totalGames}G total
          </div>
        </div>

        <div className="card-surface rounded-xl p-4">
          <div className="text-[11px] text-[#9BA3B5]">Crown Hex Best</div>
          <div className="font-mono text-2xl font-semibold text-[#ECE8DF] mt-1 tabular-nums">
            {stats.crownHexBestRound > 0 ? `R${stats.crownHexBestRound}` : '—'}
          </div>
          <div className="text-[11px] font-mono text-[#7D8BA8] tabular-nums">
            {stats.crownHexWins}W / {stats.crownHexGames}G
          </div>
        </div>

        <div className="card-surface rounded-xl p-4">
          <div className="text-[11px] text-[#9BA3B5]">Banner Best Trophies</div>
          <div className="font-mono text-2xl font-semibold text-[#F0BC5A] mt-1 tabular-nums">
            {stats.bannerClashBestTrophies > 0 ? `${stats.bannerClashBestTrophies}/10` : '—'}
          </div>
          <div className="text-[11px] font-mono text-[#7D8BA8] tabular-nums">
            {stats.bannerClashWins}W / {stats.bannerClashGames}G
          </div>
        </div>

        <div className="card-surface rounded-xl p-4">
          <div className="text-[11px] text-[#9BA3B5]">Relic Blitz Best</div>
          <div className="font-mono text-2xl font-semibold text-[#7CE8FF] mt-1 tabular-nums">
            {stats.relicBlitzBestWave > 0 ? `W${stats.relicBlitzBestWave}` : '—'}
          </div>
          <div className="text-[11px] font-mono text-[#7D8BA8] tabular-nums">
            {stats.relicBlitzClears} clears · Ladder {qol.ladderClearedTier}/6
          </div>
        </div>

        <div className="card-surface rounded-xl p-4">
          <div className="text-[11px] text-[#9BA3B5]">Codex Gear %</div>
          <div className="font-mono text-2xl font-semibold text-[#F5B742] mt-1 tabular-nums">
            {gearCollectionPct}%
          </div>
          <div className="text-[11px] font-mono text-[#7D8BA8] tabular-nums">
            {collection.unlockedGear}/{collection.totalGear} forged items
          </div>
        </div>

        <div className="card-surface rounded-xl p-4">
          <div className="text-[11px] text-[#9BA3B5]">Total Combat Dmg</div>
          <div className="font-mono text-2xl font-semibold text-[#F2645D] mt-1 tabular-nums">
            {progression.stats.totalDamageDealt.toLocaleString()}
          </div>
          <div className="text-[11px] font-mono text-[#7D8BA8] tabular-nums">
            {progression.stats.totalItemsForged} items crafted
          </div>
        </div>
      </section>

      {/* Carved Titles Gallery & Achievement Shield Wall */}
      <TrophyHallSection
        unlockedTitles={progression.unlockedTitles}
        activeTitle={qol.activeTitle}
        earnedAchievements={progression.achievements}
        onSelectTitle={setActiveTitle}
      />

      <OakenDivider label="Combat Analytics & Replays" />

      {/* Strategic Breakdown Sub-Panels */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Favorite Champions */}
        <div className="card-surface rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#ECE8DF] flex items-center gap-1.5">
              <Swords size={15} className="text-[#F5B742]" />
              Favorite Champions
            </h2>
            <span className="text-[11px] font-mono text-[#7D8BA8]">By deployments</span>
          </div>
          {favoriteChampions.length === 0 ? (
            <p className="text-xs text-[#8A94A8]">
              Play Crown Hex rounds to track champion usage, wins, and damage dealt.
            </p>
          ) : (
            <div className="space-y-2">
              {favoriteChampions.slice(0, 4).map(({ def, stats: mStats, mastery }) => (
                <div
                  key={def.id}
                  className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-[#0B0E1A]/75 border border-white/8"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <UnitEmblem id={def.id} accent={def.accent} size={26} />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#F2EEE4] truncate">{def.name}</div>
                      <div className="text-[10px] font-mono" style={{ color: mastery.color }}>
                        {mastery.badgeIcon} {mastery.label} · ★{mStats.maxStar}
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-mono text-[11px] shrink-0 tabular-nums">
                    <div className="text-[#ECE8DF]">{mStats.uses} uses</div>
                    <div className="text-[#36D399]">{mStats.wins}W · {mStats.kills}K</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Top Synergies & Vault Relics */}
        <div className="card-surface rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#ECE8DF] flex items-center gap-1.5">
              <Sparkles size={15} className="text-[#36D399]" />
              Top Synergies &amp; Relics
            </h2>
            <span className="text-[11px] font-mono text-[#7D8BA8]">{collection.overallPct}% Codex</span>
          </div>
          {topSynergies.length === 0 && topRelics.length === 0 ? (
            <p className="text-xs text-[#8A94A8]">
              Activate Trait Synergies and equip forged Relics in battle to see your top picks here.
            </p>
          ) : (
            <div className="space-y-2.5">
              {topSynergies.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[10px] uppercase tracking-wider text-[#9BA8C7] font-semibold">
                    Most Activated Traits
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {topSynergies.map(([tId, count]) => (
                      <span
                        key={tId}
                        className="px-2 py-1 rounded-lg bg-[#0B0E1A]/80 border border-white/10 text-[11px] font-mono text-[#ECE8DF] tabular-nums"
                      >
                        {TRAITS[tId as TraitId].name} · {count}×
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {topRelics.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[10px] uppercase tracking-wider text-[#9BA8C7] font-semibold">
                    Signature Relics &amp; Gear
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {topRelics.map(([itemId, count]) => (
                      <span
                        key={itemId}
                        className="px-2 py-1 rounded-lg bg-[#F5B742]/10 border border-[#F5B742]/30 text-[11px] font-mono text-[#FFCB63] tabular-nums"
                      >
                        {ITEMS[itemId as ItemId].name} · {count}×
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Defeated AI Archetypes Strip */}
          <div className="pt-2 border-t border-white/8 space-y-1.5">
            <div className="text-[10px] uppercase tracking-wider text-[#9BA8C7] font-semibold">
              AI Ladder Cleared
            </div>
            <div className="flex flex-wrap gap-1.5">
              {AI_ARCHETYPES.map((arch) => {
                const beaten = qol.defeatedArchetypes.includes(arch.id);
                return (
                  <span
                    key={arch.id}
                    className={`px-2 py-0.5 rounded text-[10px] font-mono border ${
                      beaten
                        ? 'bg-[#36D399]/15 border-[#36D399]/40 text-[#7CECC2]'
                        : 'bg-[#0B0E1A]/60 border-white/8 text-[#7D8BA8]'
                    }`}
                  >
                    {beaten ? '✓ ' : ''}
                    {arch.name}
                  </span>
                );
              })}
            </div>
          </div>
        </div>

        {/* Best Formations */}
        <div className="card-surface rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#ECE8DF] flex items-center gap-1.5">
              <Compass size={15} className="text-[#5BA4F5]" />
              Best Formations
            </h2>
            <span className="text-[11px] font-mono text-[#7D8BA8]">Win Rate</span>
          </div>
          {bestFormations.length === 0 ? (
            <p className="text-xs text-[#8A94A8]">
              Apply or test named layouts in Crown Hex&apos;s Formation Lab to track win rates per formation.
            </p>
          ) : (
            <div className="space-y-2">
              {bestFormations.map((f) => (
                <div
                  key={f.name}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#0B0E1A]/75 border border-white/8"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#F2EEE4] truncate">{f.name}</div>
                    <div className="text-[10px] font-mono text-[#8A94A8] tabular-nums">
                      {f.wins}W / {f.games} battles
                    </div>
                  </div>
                  <span className="font-mono text-xs font-bold text-[#7CECC2] tabular-nums shrink-0">
                    {f.rate}%
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Interactive Match Replays */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold text-[#ECE8DF] flex items-center gap-2">
            <Play size={16} className="text-[#5BA4F5]" />
            Match Replays ({replays.length})
          </h2>
          <span className="text-xs text-[#9BA3B5]">Step through every round&apos;s combat stats &amp; highlights</span>
        </div>

        {replays.length === 0 ? (
          <div className="card-surface rounded-xl p-5 text-xs text-[#9BA3B5]">
            Complete a Crown Hex or Banner Clash run to record a round-by-round replay here.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {replays.map((rec) => (
              <div
                key={rec.id}
                className="card-surface rounded-xl p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-[#ECE8DF]">
                      {rec.game === 'crown-hex' ? 'Crown Hex' : 'Banner Clash'}
                    </span>
                    <span className="text-[#4B556B]">·</span>
                    <span className="text-[#9BA3B5]">{formatModeLabel(rec.mode)}</span>
                    <span className="text-[#4B556B]">·</span>
                    <span className="text-[#F5B742] font-semibold">{rec.result}</span>
                  </div>
                  <div className="text-[11px] font-mono text-[#8A94A8]">
                    {rec.rounds.length} rounds recorded · {formatTimeAgo(rec.date)}
                  </div>
                </div>
                <button
                  onClick={() => openReplay(rec)}
                  className="px-3 py-2 rounded-lg bg-[#1D2542] hover:bg-[#273259] border border-[#5BA4F5]/45 text-xs font-semibold text-[#B8D7FF] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Play size={12} />
                  Watch Replay
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Match History */}
      {stats.matches.length === 0 ? (
        <div className="panel-surface rounded-2xl p-12 text-center space-y-2">
          <Trophy size={28} className="mx-auto text-[#E5A93B]/60" />
          <h2 className="font-display text-xl text-[#ECE8DF]">No completed matches yet</h2>
          <p className="text-sm text-[#9BA3B5]">
            Finish a Crown Hex tournament, AI Ladder, or Banner Clash run to save your winning squad here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <h2 className="font-display text-xl font-semibold text-[#ECE8DF]">Completed Runs</h2>
          {stats.matches.map((m) => (
            <div
              key={m.id}
              className="card-surface rounded-xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-semibold text-[#ECE8DF]">
                    {m.game === 'crown-hex' ? 'Crown Hex' : 'Banner Clash'}
                  </span>
                  <span className="text-[#4B556B]">·</span>
                  <span className="text-[#9BA3B5]">{formatModeLabel(m.mode)}</span>
                  <span className="text-[#4B556B]">·</span>
                  <span
                    className={
                      m.result === 'win' || m.result === 'p1-win' || m.result === 'p2-win'
                        ? 'text-[#34A87F] font-medium'
                        : 'text-[#E06C75] font-medium'
                    }
                  >
                    {m.winnerLabel}
                  </span>
                </div>
                <div className="text-xs font-mono text-[#8A94A8] tabular-nums">
                  {m.game === 'crown-hex'
                    ? `Round ${m.roundReached}${m.remainingHp !== undefined ? ` · ${m.remainingHp} HP left` : ''}`
                    : `Turn ${m.roundReached} · ${m.trophies ?? 0} Trophies`}
                  {' · '}
                  {new Date(m.date).toLocaleDateString()}
                </div>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {m.squadSummary.map((u, idx) => (
                  <div
                    key={idx}
                    className="p-0.5 rounded-lg"
                    title={`${u.name} (${m.game === 'crown-hex' ? `★${u.levelOrStar}` : `Lv${u.levelOrStar}`})`}
                  >
                    <UnitEmblem id={u.unitId} size={32} />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Match Replay Viewer Modal */}
      {activeReplay && currentRound && (
        <div
          className="fixed inset-0 z-50 bg-[#05070E]/85 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Match Replay Viewer"
        >
          <div className="panel-surface rounded-2xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden border border-[#5BA4F5]/45">
            <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-[#5BA4F5]">
                  {activeReplay.game === 'crown-hex' ? 'Crown Hex Replay' : 'Banner Clash Replay'} · {activeReplay.result}
                </div>
                <h3 className="font-display text-xl font-bold text-[#F2EEE4]">
                  Round {currentRound.round} vs {currentRound.opponentName}
                </h3>
              </div>
              <button
                onClick={() => setActiveReplay(null)}
                aria-label="Close replay viewer"
                className="p-2 rounded-lg bg-[#141A2E] border border-white/12 text-[#C5CEE3] hover:text-[#F2EEE4] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* Step Controls */}
            <div className="px-5 py-2.5 bg-[#0B0E1A]/80 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setReplayRoundIdx((i) => Math.max(0, i - 1))}
                  disabled={replayRoundIdx === 0}
                  className="px-2.5 py-1 rounded bg-[#141A2E] border border-white/12 text-xs text-[#D2D8E4] disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                >
                  <ChevronLeft size={13} /> Prev
                </button>
                <span className="font-mono text-xs text-[#F2EEE4] px-2 tabular-nums">
                  Round {replayRoundIdx + 1} / {activeReplay.rounds.length}
                </span>
                <button
                  onClick={() => setReplayRoundIdx((i) => Math.min(activeReplay.rounds.length - 1, i + 1))}
                  disabled={replayRoundIdx >= activeReplay.rounds.length - 1}
                  className="px-2.5 py-1 rounded bg-[#141A2E] border border-white/12 text-xs text-[#D2D8E4] disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                >
                  Next <ChevronRight size={13} />
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                {activeReplay.rounds.map((r, idx) => (
                  <button
                    key={idx}
                    onClick={() => setReplayRoundIdx(idx)}
                    className={`w-6 h-6 rounded text-[11px] font-mono font-bold cursor-pointer ${
                      idx === replayRoundIdx
                        ? 'bg-[#F5B742] text-[#0B0E1A]'
                        : r.winner === 'a'
                          ? 'bg-[#36D399]/18 text-[#7CECC2]'
                          : 'bg-[#F2645D]/18 text-[#FFA8A4]'
                    }`}
                  >
                    {r.round}
                  </button>
                ))}
              </div>
            </div>

            {/* Round Body */}
            <div className="p-5 overflow-y-auto space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 font-mono text-xs">
                <div className="card-surface rounded-lg p-2.5">
                  <div className="text-[10px] text-[#9BA8C7]">Outcome</div>
                  <div className={`font-bold ${currentRound.winner === 'a' ? 'text-[#36D399]' : currentRound.winner === 'b' ? 'text-[#F2645D]' : 'text-[#F5B742]'}`}>
                    {currentRound.winner === 'a' ? '▲ Victory' : currentRound.winner === 'b' ? '▼ Defeat' : '◆ Draw'}
                  </div>
                </div>
                <div className="card-surface rounded-lg p-2.5">
                  <div className="text-[10px] text-[#9BA8C7]">HP / Lives After</div>
                  <div className="font-bold text-[#F2EEE4]">{currentRound.hpAfter}</div>
                </div>
                <div className="card-surface rounded-lg p-2.5">
                  <div className="text-[10px] text-[#9BA8C7]">Damage Taken</div>
                  <div className="font-bold text-[#FFA8A4]">{currentRound.damageTaken}</div>
                </div>
                <div className="card-surface rounded-lg p-2.5">
                  <div className="text-[10px] text-[#9BA8C7]">Ally Total Dmg</div>
                  <div className="font-bold text-[#F5B742]">{currentRound.totalDamageDealt}</div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(['a', 'b'] as const).map((teamKey) => {
                  const teamUnits = currentRound.units.filter((u) => u.team === teamKey);
                  return (
                    <div key={teamKey} className="card-surface rounded-xl p-3 space-y-2">
                      <div className="text-xs font-bold flex items-center gap-1.5 text-[#F2EEE4]">
                        <Swords size={12} className={teamKey === 'a' ? 'text-[#36D399]' : 'text-[#F2645D]'} />
                        {teamKey === 'a' ? 'Your Squad' : currentRound.opponentName}
                      </div>
                      {teamUnits.length === 0 ? (
                        <div className="text-[11px] text-[#7D8BA8]">No unit telemetry recorded for this side.</div>
                      ) : (
                        <div className="space-y-1.5">
                          {teamUnits.map((u, i) => {
                            const accent = CHAMP_BY_ID[u.defId]?.accent ?? '#6C9CE6';
                            return (
                              <div
                                key={`${u.defId}_${i}`}
                                className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-[#0B0E1A]/75 border border-white/8 text-[11px]"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <UnitEmblem id={u.defId} accent={accent} size={22} />
                                  <span className="font-semibold text-[#F2EEE4] truncate">
                                    {u.name} ({activeReplay.game === 'crown-hex' ? `★${u.star}` : `Lv${u.star}`})
                                  </span>
                                </div>
                                <div className="flex items-center gap-2 font-mono shrink-0">
                                  <span className="text-[#F5B742]">{u.damageDealt}d</span>
                                  {u.healingDone > 0 && <span className="text-[#36D399]">{u.healingDone}h</span>}
                                  <span className={u.alive ? 'text-[#7CECC2]' : 'text-[#7D8BA8]'}>
                                    {u.alive ? 'OK' : 'KO'}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {currentRound.highlights.length > 0 && (
                <div className="card-surface rounded-xl p-3 space-y-1.5">
                  <div className="text-xs font-bold text-[#F2EEE4]">Round Combat Highlights</div>
                  <div className="max-h-36 overflow-y-auto space-y-1 font-mono text-[11px] text-[#B8C4DE]">
                    {currentRound.highlights.map((line, i) => (
                      <div key={i}>{line}</div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
};
