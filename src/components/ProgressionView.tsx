import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Award,
  CheckCircle2,
  Crosshair,
  Flame,
  FlaskConical,
  Hammer,
  History,
  Layers,
  Lock,
  Package,
  Palette,
  Search,
  Shield,
  Sparkles,
  Star,
  Target,
  Trophy,
  Unlock,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import {
  FORGE_PITY_THRESHOLD,
  LEVEL_MILESTONES,
  MATERIAL_META,
  MaterialId,
  QUESTS,
  forgeXpForNextLevel,
  getQuestMetricValue,
  getRankTier,
  xpForNextLevel,
} from '../lib/progression';
import { ASSETS } from '../lib/assets';
import { OakenCornerRivets, OakenEmbers, OakenHearthGlow } from './OakenAtmosphere';
import { CRAFTED_ITEMS, ITEMS, RELIC_ITEMS } from '../games/crownHex/data';
import { ItemId } from '../games/crownHex/types';
import { RARITY_MARKERS } from '../lib/preferences';
import {
  formatTimeAgo,
  getArmoryItemCount,
  getItemRecommendedRoles,
} from '../lib/autobattlerQol';
import {
  ACHIEVEMENT_DEFS,
  STRATEGIC_CHALLENGES,
  computeCollectionBreakdown,
} from '../lib/packageSystems';
import { ItemTooltip } from './ItemTooltip';
import { FoodIcon, ItemIcon } from './UnitArt';
import { BuildWorkshopPanel } from './BuildWorkshopPanel';
import { ShardArmoryPanel } from './ShardArmoryPanel';
import { BC_FOODS } from '../games/bannerClash/data';
import { sfx } from '../lib/audio';

type Tab = 'overview' | 'quests' | 'challenges' | 'collection' | 'forge' | 'armory' | 'workshop';

interface ProgressionViewProps {
  initialTab?: Tab;
}

export const ProgressionView: React.FC<ProgressionViewProps> = ({ initialTab = 'overview' }) => {
  const {
    progression,
    preferences,
    forgeItem,
    buildRecipeItem,
    setTargetItemId,
    tradeMaterial,
    claimQuest,
    claimMilestone,
    claimStrategicChallenge,
    deleteStrategyLoadout,
    toggleFavoriteItem,
    toggleLockItem,
    toggleFavoriteRecipe,
    buyPantryItem,
  } = usePlayer();
  const [tab, setTab] = useState<Tab>(initialTab);
  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);
  const [questFilter, setQuestFilter] = useState<'all' | 'required' | 'optional'>('all');
  const [recipeQuery, setRecipeQuery] = useState('');
  const [recipeSort, setRecipeSort] = useState<'name' | 'rarity' | 'favorite'>('favorite');
  const [tradeQty, setTradeQty] = useState<1 | 5>(1);
  const [lastForged, setLastForged] = useState<{
    itemId: ItemId;
    wasRelic: boolean;
    usedPity: boolean;
  } | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const flash = (kind: 'ok' | 'err', text: string) => {
    setFeedback({ kind, text });
    window.setTimeout(() => setFeedback(null), 2800);
  };

  const nextXp = xpForNextLevel(progression.level);
  const xpPct = Math.min(100, Math.round((progression.xp / nextXp) * 100));
  const xpRemaining = Math.max(0, nextXp - progression.xp);
  const nextForgeXp = forgeXpForNextLevel(progression.forgeLevel);
  const forgePct = Math.min(100, Math.round((progression.forgeXp / nextForgeXp) * 100));
  const forgeRemaining = Math.max(0, nextForgeXp - progression.forgeXp);
  const pityPct = Math.min(100, Math.round((progression.forgePity / FORGE_PITY_THRESHOLD) * 100));
  const discount = progression.level >= 4 ? 0.9 : 1;

  // Transparent crafting probabilities matching applyForgeAttempt
  const relicBonus = progression.level >= 7 ? 0.05 : 0;
  const masteryBonus = Math.min(0.18, (progression.forgeLevel - 1) * 0.03);
  const standardRelicPct =
    progression.forgePity >= FORGE_PITY_THRESHOLD
      ? 100
      : Math.min(100, Math.round((0.14 + relicBonus + masteryBonus) * 100));
  const relicForgePct =
    progression.forgePity >= FORGE_PITY_THRESHOLD
      ? 100
      : Math.min(100, Math.round((0.36 + relicBonus + masteryBonus) * 100));

  const nextMilestone = LEVEL_MILESTONES.find((m) => m.level > progression.level);
  const rankTier = useMemo(() => getRankTier(progression.level), [progression.level]);
  const claimableMilestones = useMemo(
    () =>
      LEVEL_MILESTONES.filter(
        (ms) => progression.level >= ms.level && !progression.claimedMilestones.includes(`lv_${ms.level}`)
      ).length,
    [progression.claimedMilestones, progression.level]
  );
  const claimableQuests = useMemo(
    () =>
      QUESTS.filter(
        (q) => !progression.completedQuests.includes(q.id) && getQuestMetricValue(progression, q.metric) >= q.goal
      ).length,
    [progression]
  );
  const claimableChallenges = useMemo(
    () =>
      STRATEGIC_CHALLENGES.filter(
        (ch) =>
          !preferences.qol.claimedChallenges.includes(ch.id) &&
          (preferences.qol.challengeCounters[ch.counterKey] ?? 0) >= ch.goal
      ).length,
    [preferences.qol.challengeCounters, preferences.qol.claimedChallenges]
  );

  const handleForge = (relicMode: boolean, count = 1) => {
    const cost: Partial<Record<MaterialId, number>> = relicMode
      ? { blade: 1, mail: 1, essence: 1 }
      : { blade: 1, rod: 1 };
    const res = forgeItem(cost, relicMode, count);
    const forgedIds = res.forgedItemIds ?? (res.forgedItemId ? [res.forgedItemId] : []);
    if (!res.ok || forgedIds.length === 0) {
      sfx.error();
      flash('err', res.error ?? 'Not enough materials.');
      return;
    }
    const latestId = forgedIds[forgedIds.length - 1];
    sfx.merge();
    setLastForged({
      itemId: latestId,
      wasRelic: res.wasRelic,
      usedPity: res.usedPity,
    });
    flash(
      'ok',
      forgedIds.length > 1
        ? `Bulk forged ${forgedIds.length}× items! Latest: ${ITEMS[latestId]?.name}`
        : res.usedPity
          ? `Pity Triggered! Forged ${ITEMS[latestId]?.name}!`
          : `Forged ${ITEMS[latestId]?.name}!`
    );
  };

  const filteredQuests = useMemo(() => {
    return QUESTS.filter((q) => {
      const isReq = q.category === 'combat' || q.category === 'forge';
      if (questFilter === 'required') return isReq;
      if (questFilter === 'optional') return !isReq;
      return true;
    });
  }, [questFilter]);

  const recipeList = useMemo(() => {
    const q = recipeQuery.trim().toLowerCase();
    const list = CRAFTED_ITEMS.filter((id) => {
      const it = ITEMS[id];
      if (!it) return false;
      if (!q) return true;
      return (
        it.name.toLowerCase().includes(q) ||
        it.shortText.toLowerCase().includes(q) ||
        (it.recipe?.some((r) => ITEMS[r]?.name.toLowerCase().includes(q)) ?? false)
      );
    });
    return [...list].sort((a, b) => {
      const aFav = preferences.qol.favoriteRecipes.includes(a) ? 1 : 0;
      const bFav = preferences.qol.favoriteRecipes.includes(b) ? 1 : 0;
      if (recipeSort === 'favorite' && aFav !== bFav) return bFav - aFav;
      if (recipeSort === 'rarity') {
        const aR = RELIC_ITEMS.includes(a) ? 2 : 1;
        const bR = RELIC_ITEMS.includes(b) ? 2 : 1;
        if (aR !== bR) return bR - aR;
      }
      return ITEMS[a].name.localeCompare(ITEMS[b].name);
    });
  }, [preferences.qol.favoriteRecipes, recipeQuery, recipeSort]);

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-8 py-6 space-y-5">
      {/* Ornate Hand-Carved Header Banner */}
      <div className="relative rounded-2xl overflow-hidden border border-[#E7B04B]/48 shadow-[0_20px_50px_rgba(0,0,0,0.62)]">
        <img
          src={ASSETS.trophyHallBg}
          alt=""
          referrerPolicy="no-referrer"
          onError={(e) => {
            e.currentTarget.style.opacity = '0';
          }}
          className="absolute inset-0 w-full h-full object-cover opacity-48"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#120B07]/95 via-[#18100A]/84 to-[#120B07]/92" />
        <OakenHearthGlow variant="left" />
        <OakenEmbers count={10} tone="gold" />
        <OakenCornerRivets size="md" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-5 sm:p-6">
          <div className="space-y-1.5 flex-1">
            <div className="text-xs font-semibold text-[#F5C758] flex flex-wrap items-center gap-2">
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
              <span className="font-mono tabular-nums">Lv {progression.level}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-[#7CE8FF]">Forge Lv {progression.forgeLevel}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-[#7CECC2]">{progression.shards} Shards</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#FFF4DC] oaken-title-carved leading-none">
              Progression, Quests &amp; Forge
            </h1>
            <div className="flex items-center gap-3 pt-1.5 w-full max-w-md">
              <div className="h-2.5 flex-1 rounded-full bg-black/55 overflow-hidden border border-[#E7B04B]/28">
                <div
                  className="h-full bg-gradient-to-r from-[#DA9424] via-[#F5C758] to-[#36D399] transition-all duration-300"
                  style={{ width: `${xpPct}%` }}
                />
              </div>
              <span className="font-mono text-xs text-[#EADCC4] tabular-nums shrink-0">
                {progression.xp}/{nextXp} XP ({xpRemaining} left)
              </span>
            </div>
            {nextMilestone && (
              <div className="text-[11px] text-[#CBBBA0]">
                Next Unlock: <strong className="text-[#FFF4DC]">Lv {nextMilestone.level} {nextMilestone.title}</strong> — {nextMilestone.rewardText}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#140D09]/88 border border-[#E7B04B]/28 rounded-xl text-xs font-semibold shrink-0">
            {(
              [
                { id: 'overview', label: 'Milestones', icon: Award, count: claimableMilestones },
                { id: 'quests', label: 'Quests', icon: Target, count: claimableQuests },
                { id: 'challenges', label: 'Challenges', icon: Shield, count: claimableChallenges },
                { id: 'collection', label: 'Collection', icon: Layers, count: 0 },
                { id: 'forge', label: 'Forge & Vault', icon: Hammer, count: 0 },
                { id: 'armory', label: 'Shard Armory', icon: Palette, count: 0 },
                { id: 'workshop', label: 'Build Workshop', icon: FlaskConical, count: 0 },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  onClick={() => { sfx.parchment(); setTab(t.id); }}
                  className={`px-3.5 py-2 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                    tab === t.id ? 'bg-[#F5C758] text-[#140E08]' : 'text-[#CBBBA0] hover:text-[#FFF4DC]'
                  }`}
                >
                  <Icon size={13} aria-hidden="true" />
                  <span>{t.label}</span>
                  {t.count > 0 && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full font-mono text-[10px] leading-none font-bold ${
                        tab === t.id ? 'bg-[#140E08] text-[#F5C758]' : 'oaken-wax-seal text-[#FFE9AA]'
                      }`}
                    >
                      {t.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`px-4 py-2 rounded-xl text-xs font-medium border ${
            feedback.kind === 'ok'
              ? 'bg-[#36D399]/12 border-[#36D399]/35 text-[#7CECC2]'
              : 'bg-[#F2645D]/12 border-[#F2645D]/40 text-[#FFA8A4]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {tab === 'overview' && (
        <div className="space-y-4">
          {/* Skill & Mastery Summary */}
          <div className="grid sm:grid-cols-2 gap-3.5">
            <div className="card-surface rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#F2EEE4]">Forge Mastery Skill</span>
                <span className="font-mono text-[#F5B742]">Lv {progression.forgeLevel} · {forgeRemaining} XP to next</span>
              </div>
              <div className="h-2 rounded-full bg-[#0B0E1A] overflow-hidden">
                <div className="h-full bg-[#5BA4F5]" style={{ width: `${forgePct}%` }} />
              </div>
              <p className="text-[11px] text-[#9BA8C7]">
                Bonus Vault Relic chance: <strong className="text-[#36D399]">+{Math.round(masteryBonus * 100)}%</strong>. Training tip: forge regular gear to fill both Mastery XP and the Pity Bar.
              </p>
            </div>
            <div className="card-surface rounded-xl p-4 space-y-2">
              <div className="text-xs font-bold text-[#F2EEE4]">Saved Loadout Presets</div>
              {preferences.qol.presets.length === 0 ? (
                <p className="text-[11px] text-[#9BA8C7]">
                  Save your favorite squads or items inside Crown Hex or Banner Clash to track builds here.
                </p>
              ) : (
                <div className="space-y-1">
                  {preferences.qol.presets.slice(0, 3).map((pr) => (
                    <div key={pr.id} className="text-[11px] flex justify-between text-[#D2D8E4]">
                      <span className="truncate font-semibold">{pr.name}</span>
                      <span className="text-[#9BA8C7]">{pr.game === 'crown-hex' ? 'Crown Hex' : 'Banner Clash'}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="card-surface rounded-xl p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-[#F2EEE4]">XP &amp; Level Pacing Guide</span>
              <span className="font-mono text-[11px] text-[#7CECC2]">Account + In-Match Progression</span>
            </div>
            <div className="grid sm:grid-cols-3 gap-2.5 text-[11px] text-[#B8C4DE]">
              <div className="rounded-lg bg-[#0B0E1A]/75 border border-white/8 p-2.5">
                <div className="font-semibold text-[#F2EEE4]">Account XP Sources</div>
                <p className="text-[#9BA8C7] mt-0.5">
                  Arena matches award +85 to +220 XP, Quests +60–180 XP, and Forge crafting +12–20 XP per attempt.
                </p>
              </div>
              <div className="rounded-lg bg-[#0B0E1A]/75 border border-white/8 p-2.5">
                <div className="font-semibold text-[#F2EEE4]">Crown Hex Match XP</div>
                <p className="text-[#9BA8C7] mt-0.5">
                  Gain +4 XP automatically after every round, or spend 4g for +7 XP. Practice mode starts at Lv.3 with 28g.
                </p>
              </div>
              <div className="rounded-lg bg-[#0B0E1A]/75 border border-white/8 p-2.5">
                <div className="font-semibold text-[#F2EEE4]">Expected Match Pace</div>
                <p className="text-[#9BA8C7] mt-0.5">
                  Hit Lv.4 by Round 3, Lv.6 by Round 6, and Lv.8–10 late game for higher 3–4g carry odds &amp; larger team cap.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {LEVEL_MILESTONES.map((ms) => {
              const reached = progression.level >= ms.level;
              const claimed = progression.claimedMilestones.includes(`lv_${ms.level}`);
              return (
                  <div
                  key={ms.level}
                  className={`relative rounded-xl p-4 space-y-2.5 flex flex-col justify-between transition-all ${
                    reached && !claimed
                      ? 'oaken-frame-ornate oaken-shimmer'
                      : claimed
                      ? 'oaken-plaque border-[#58E0AC]/42'
                      : 'oaken-plaque opacity-88'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-[#F5C758]">
                        Level {ms.level}
                      </span>
                      {claimed ? (
                        <span className="text-[11px] font-semibold text-[#58E0AC] inline-flex items-center gap-1">
                          <CheckCircle2 size={12} /> Claimed
                        </span>
                      ) : reached ? (
                        <span className="px-2 py-0.5 rounded-full oaken-wax-seal text-[10px] font-bold text-[#FFE9AA]">
                          Ready
                        </span>
                      ) : (
                        <span className="text-[11px] text-[#9B8C76]">Locked</span>
                      )}
                    </div>
                    <h3 className="font-display text-xl font-bold text-[#FFF4DC]">{ms.title}</h3>
                    <p className="text-xs text-[#C7B79D]">{ms.rewardText}</p>
                    {ms.unlockTitle && (
                      <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#F5C758]/14 border border-[#F5C758]/36 text-[10px] font-mono text-[#FFE4A6]">
                        <Sparkles size={10} />
                        Title: {ms.unlockTitle}
                      </div>
                    )}
                  </div>
                  {reached && !claimed && (
                    <button
                      onClick={() => {
                        const res = claimMilestone(ms.level);
                        if (res.ok) {
                          sfx.buy();
                          flash('ok', res.rewardText ?? 'Claimed!');
                        }
                      }}
                      className="w-full py-2 rounded-lg retro-cta text-xs font-semibold cursor-pointer"
                    >
                      Claim Reward
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'quests' && (
        <div className="space-y-3.5">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'all', label: 'All Objectives' },
                { id: 'required', label: 'Core Progression' },
                { id: 'optional', label: 'Bonus Goals' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                onClick={() => setQuestFilter(f.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                  questFilter === f.id
                    ? 'bg-[#F5B742] text-[#0B0E1A] border-[#F5B742]'
                    : 'bg-[#141A2E] border-white/12 text-[#C5CEE3]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredQuests.map((q) => {
              const val = getQuestMetricValue(progression, q.metric);
              const pct = Math.min(100, Math.round((val / q.goal) * 100));
              const done = val >= q.goal;
              const claimed = progression.completedQuests.includes(q.id);
              const isReq = q.category === 'combat' || q.category === 'forge';
              return (
                <div
                  key={q.id}
                  className={`rounded-xl p-4 space-y-2.5 transition-all ${
                    done && !claimed
                      ? 'oaken-frame-ornate oaken-shimmer'
                      : claimed
                      ? 'oaken-plaque border-[#58E0AC]/42'
                      : 'oaken-plaque'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[10px] font-mono font-semibold uppercase tracking-wide flex items-center gap-2">
                        <span className={isReq ? 'text-[#F5B742]' : 'text-[#9BA8C7]'}>
                          {isReq ? 'Core' : 'Bonus'} · {q.category}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-[#F2EEE4]">{q.title}</h3>
                      <p className="text-xs text-[#9BA8C7] mt-0.5">{q.description}</p>
                    </div>
                    {claimed ? (
                      <span className="text-xs font-semibold text-[#36D399] shrink-0">✓ Done</span>
                    ) : done ? (
                      <button
                        onClick={() => {
                          const res = claimQuest(q.id);
                          if (res.ok) {
                            sfx.buy();
                            flash('ok', res.rewardText ?? 'Quest claimed!');
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg retro-cta text-xs font-semibold shrink-0 cursor-pointer"
                      >
                        Claim
                      </button>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2.5">
                    <div className="h-2 flex-1 rounded-full bg-[#0B0E1A] overflow-hidden">
                      <div className="h-full bg-[#36D399]" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="font-mono text-[11px] text-[#D2D8E4] tabular-nums">
                      {Math.min(val, q.goal)}/{q.goal}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-[#9BA8C7]">
                    Reward: +{q.xpReward} XP · +{q.shardReward} Shards · +{q.essenceReward} Essence
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'challenges' && (
        <div className="space-y-4">
          <div className="card-surface rounded-xl p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div>
              <h2 className="font-display text-lg font-bold text-[#F2EEE4]">
                Daily &amp; Weekly Strategic Challenges
              </h2>
              <p className="text-[#9BA8C7] text-[11px]">
                Skill-focused objectives that reward experimenting with Formation Lab, Archetypes, Synergies, and Forging.
              </p>
            </div>
            <span className="font-mono text-[#7CECC2] text-[11px]">
              {preferences.qol.claimedChallenges.length}/{STRATEGIC_CHALLENGES.length} Claimed
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {STRATEGIC_CHALLENGES.map((ch) => {
              const cur = preferences.qol.challengeCounters[ch.counterKey] ?? 0;
              const pct = Math.min(100, Math.round((cur / ch.goal) * 100));
              const done = cur >= ch.goal;
              const claimed = preferences.qol.claimedChallenges.includes(ch.id);
              return (
                <div
                  key={ch.id}
                  className={`rounded-xl p-4 space-y-2.5 flex flex-col justify-between transition-all ${
                    done && !claimed
                      ? 'oaken-frame-ornate oaken-shimmer'
                      : claimed
                      ? 'oaken-plaque border-[#58E0AC]/42'
                      : 'oaken-plaque'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span
                          className={`text-[10px] font-mono font-bold uppercase tracking-wider ${
                            ch.cadence === 'daily' ? 'text-[#5BA4F5]' : 'text-[#F5B742]'
                          }`}
                        >
                          {ch.cadence === 'daily' ? 'Daily Challenge' : 'Weekly Challenge'}
                        </span>
                        <h3 className="text-sm font-bold text-[#F2EEE4] mt-0.5">{ch.title}</h3>
                        <p className="text-xs text-[#9BA8C7] mt-0.5">{ch.description}</p>
                      </div>
                      {claimed ? (
                        <span className="text-xs font-semibold text-[#36D399] shrink-0">✓ Done</span>
                      ) : done ? (
                        <button
                          onClick={() => {
                            const res = claimStrategicChallenge(ch.id);
                            if (res.ok) {
                              sfx.merge();
                              flash('ok', res.rewardText ?? 'Challenge claimed!');
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg retro-cta text-xs font-semibold shrink-0 cursor-pointer"
                        >
                          Claim
                        </button>
                      ) : null}
                    </div>
                    <div className="text-[11px] text-[#7CECC2] bg-[#0B0E1A]/65 border border-white/8 rounded-lg px-2.5 py-1.5">
                      Tip: {ch.hint}
                    </div>
                  </div>
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center gap-2.5">
                      <div className="h-2 flex-1 rounded-full bg-[#0B0E1A] overflow-hidden">
                        <div
                          className="h-full transition-all"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: ch.cadence === 'daily' ? '#5BA4F5' : '#F5B742',
                          }}
                        />
                      </div>
                      <span className="font-mono text-[11px] text-[#D2D8E4] tabular-nums">
                        {Math.min(cur, ch.goal)}/{ch.goal}
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-[#9BA8C7]">
                      Reward: +{ch.rewardXp} XP · +{ch.rewardShards} Shards · +{ch.rewardEssence} Essence
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'collection' && (() => {
        const col = computeCollectionBreakdown({
          discoveredUnits: progression.discoveredUnits,
          discoveredItems: progression.discoveredItems,
          unitMastery: preferences.qol.unitMastery,
          defeatedArchetypes: preferences.qol.defeatedArchetypes,
          synergyUses: preferences.qol.synergyUses,
          relicUses: preferences.qol.relicUses,
          savedFormationsCount: preferences.qol.presets.length,
          achievements: progression.achievements,
        });
        const meters = [
          { label: 'Heroes Discovered', cur: col.unlockedHeroes, max: col.totalHeroes, color: '#5BA4F5' },
          { label: 'Heroes Mastered (Veteran+)', cur: col.masteredHeroes, max: col.totalHeroes, color: '#7CE8FF' },
          { label: 'Weapons & Relics', cur: col.unlockedGear, max: col.totalGear, color: '#F5B742' },
          { label: 'Vault Relics Found', cur: col.unlockedRelics, max: col.totalRelics, color: '#A882F5' },
          { label: 'Synergies Activated', cur: col.usedSynergies, max: col.totalSynergies, color: '#36D399' },
          { label: 'AI Archetypes Defeated', cur: col.defeatedArchCount, max: col.totalArchetypes, color: '#FF914D' },
        ];
        return (
          <div className="space-y-4">
            <div className="panel-surface rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#F2EEE4]">
                    Unified Registry Completion
                  </h2>
                  <p className="text-xs text-[#9BA8C7]">
                    Track every hero, weapon, Vault Relic, synergy, AI Archetype, and achievement milestone.
                  </p>
                </div>
                <div className="font-mono text-2xl font-bold text-[#F5B742] tabular-nums">
                  {col.overallPct}% Complete
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {meters.map((m) => (
                  <div key={m.label} className="card-surface rounded-xl p-3 space-y-1.5">
                    <div className="flex justify-between text-xs font-mono tabular-nums">
                      <span className="text-[#D2D8E4] font-sans font-semibold">{m.label}</span>
                      <span style={{ color: m.color }}>
                        {m.cur}/{m.max}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#0B0E1A] overflow-hidden">
                      <div
                        className="h-full transition-all"
                        style={{
                          width: `${Math.min(100, Math.round((m.cur / Math.max(1, m.max)) * 100))}%`,
                          backgroundColor: m.color,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Saved Strategy Equipment Loadouts + Dismantle Protection Note */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="panel-surface rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[#F2EEE4]">
                    Saved Equipment Loadouts ({preferences.qol.loadoutPresets.length})
                  </h3>
                  <span className="text-[11px] font-mono text-[#7CECC2]">
                    {preferences.qol.lockedItems.length} Protected Items
                  </span>
                </div>
                {preferences.qol.loadoutPresets.length === 0 ? (
                  <p className="text-xs text-[#9BA8C7]">
                    Inspect any equipped unit inside Crown Hex and click <strong>Save Build</strong> to store strategy item presets here.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {preferences.qol.loadoutPresets.map((lp) => (
                      <div
                        key={lp.id}
                        className="px-3 py-2 rounded-lg bg-[#0B0E1A]/75 border border-white/10 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#F2EEE4] truncate">{lp.name}</div>
                          <div className="text-[10px] text-[#9BA8C7] capitalize">
                            {lp.strategy} · {lp.items.map((id) => ITEMS[id as ItemId]?.name ?? id).join(' + ')}
                          </div>
                        </div>
                        <button
                          onClick={() => {
                            sfx.click();
                            deleteStrategyLoadout(lp.id);
                          }}
                          className="text-[10px] text-[#9BA8C7] hover:text-[#F2645D] cursor-pointer shrink-0"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="panel-surface rounded-xl p-5 space-y-2">
                <div className="flex items-center gap-2 text-sm font-bold text-[#F2EEE4]">
                  <Lock size={14} className="text-[#36D399]" />
                  Equipment Lock Protection
                </div>
                <p className="text-xs text-[#9BA8C7] leading-relaxed">
                  Lock any weapon or Vault Relic in Forge &amp; Vault to protect it from accidental dismantling or exchange. You currently have{' '}
                  <strong className="text-[#7CECC2]">{preferences.qol.lockedItems.length}</strong> protected item(s).
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {preferences.qol.lockedItems.slice(0, 8).map((id) => (
                    <span
                      key={id}
                      className="px-2 py-1 rounded-lg bg-[#0B0E1A] border border-[#36D399]/35 text-[11px] text-[#7CECC2] inline-flex items-center gap-1"
                    >
                      <Lock size={10} />
                      {ITEMS[id as ItemId]?.name ?? id}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Achievement Registry */}
            <div className="panel-surface rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#F2EEE4] inline-flex items-center gap-2">
                  <Trophy size={15} className="text-[#F5B742]" />
                  Achievements ({col.unlockedAchievements}/{col.totalAchievements})
                </h3>
                <span className="text-[11px] text-[#9BA8C7]">Auto-awarded upon completion</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {ACHIEVEMENT_DEFS.map((ach) => {
                  const unlocked = progression.achievements.includes(ach.id);
                  return (
                    <div
                      key={ach.id}
                      className={`card-surface rounded-xl p-3.5 flex items-start justify-between gap-3 ${
                        unlocked ? 'border-[#36D399]/55' : 'opacity-80'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-mono uppercase text-[#F5B742]">
                            {ach.category}
                          </span>
                          {unlocked && (
                            <span className="text-[10px] font-mono font-bold text-[#36D399]">
                              ✓ UNLOCKED
                            </span>
                          )}
                        </div>
                        <div className="text-sm font-bold text-[#F2EEE4]">{ach.title}</div>
                        <p className="text-xs text-[#9BA8C7]">{ach.description}</p>
                        <div className="text-[11px] font-mono text-[#D2D8E4]">
                          +{ach.rewardShards} Shards · +{ach.rewardXp} XP
                          {ach.rewardTitle ? ` · Title "${ach.rewardTitle}"` : ''}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })()}

      {tab === 'forge' && (
        <div className="space-y-4">
          {/* Pity + Forge Actions */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="card-surface rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h3 className="font-display text-2xl font-bold text-[#F2EEE4] inline-flex items-center gap-2">
                  <Hammer size={18} className="text-[#F5B742]" />
                  Anvil &amp; Pity Bar
                </h3>
                <span className="font-mono text-xs text-[#36D399]">
                  Mastery Lv {progression.forgeLevel} ({forgePct}%)
                </span>
              </div>
              <p className="text-xs text-[#9BA8C7] leading-relaxed">
                Odds: Gear Forge = <strong className="text-[#F2EEE4]">{standardRelicPct}% Relic</strong> · Relic Forge = <strong className="text-[#F5B742]">{relicForgePct}% Relic</strong>. At{' '}
                <strong className="text-[#F5B742]">{FORGE_PITY_THRESHOLD}/{FORGE_PITY_THRESHOLD}</strong> Pity, your next forge is guaranteed!
              </p>
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] font-mono">
                  <span className="text-[#D2D8E4]">Relic Pity Progress</span>
                  <span className="text-[#F5B742]">
                    {progression.forgePity}/{FORGE_PITY_THRESHOLD}
                    {progression.forgePity >= FORGE_PITY_THRESHOLD ? ' · ★ GUARANTEED!' : ''}
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-[#0B0E1A] overflow-hidden border border-white/10">
                  <div
                    className="h-full bg-gradient-to-r from-[#5BA4F5] to-[#F5B742] transition-all"
                    style={{ width: `${pityPct}%` }}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                <button
                  onClick={() => handleForge(false, 1)}
                  className="py-2 px-2.5 rounded-xl bg-[#1D2542] hover:bg-[#273259] border border-white/15 text-[11px] font-semibold text-[#F2EEE4] cursor-pointer"
                >
                  Forge ×1
                </button>
                <button
                  onClick={() => handleForge(false, 3)}
                  className="py-2 px-2.5 rounded-xl bg-[#1D2542] hover:bg-[#273259] border border-[#5BA4F5]/45 text-[11px] font-semibold text-[#B8D7FF] cursor-pointer"
                >
                  Bulk ×3
                </button>
                <button
                  onClick={() => handleForge(true, 1)}
                  className="col-span-2 py-2 px-3 rounded-xl retro-cta text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Flame size={14} />
                  Relic Forge ({relicForgePct}%)
                </button>
              </div>
            </div>

            <div className="card-surface rounded-xl p-5 flex flex-col justify-between gap-3">
              <div>
                <h3 className="font-display text-2xl font-bold text-[#F2EEE4] inline-flex items-center gap-2">
                  <Sparkles size={18} className="text-[#F5B742]" />
                  Last Forged Outcome
                </h3>
                <p className="text-xs text-[#9BA8C7] mt-1">
                  Hover or tab-focus to inspect stats, rarity shape, recipe, and comparisons.
                </p>
              </div>
              {lastForged ? (
                <ItemTooltip itemId={lastForged.itemId} contextLabel="Freshly Forged">
                  <div className="p-3.5 rounded-xl bg-[#0B0E1A] border border-[#F5B742]/50 flex items-center gap-3 cursor-help w-full">
                    <div className="w-12 h-12 rounded-xl bg-[#141A2E] border border-white/15 flex items-center justify-center shrink-0">
                      <ItemIcon
                        id={lastForged.itemId}
                        size={26}
                        color={ITEMS[lastForged.itemId]?.color ?? '#F5B742'}
                      />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-[#F2EEE4]">
                        {lastForged.wasRelic ? `${RARITY_MARKERS.relic.shape} ` : `${RARITY_MARKERS.forged.shape} `}
                        {ITEMS[lastForged.itemId]?.name}
                      </div>
                      <div className="text-xs text-[#F5B742]">
                        {lastForged.usedPity
                          ? 'Guaranteed Vault Relic (Pity!)'
                          : lastForged.wasRelic
                            ? 'Rare Vault Relic'
                            : 'Forged Gear'}{' '}
                        · Hover to inspect
                      </div>
                    </div>
                  </div>
                </ItemTooltip>
              ) : (
                <div className="p-4 rounded-xl bg-[#0B0E1A]/60 border border-white/8 text-xs text-[#7D8BA8] text-center">
                  Forge an item on the left to preview it here!
                </div>
              )}
            </div>
          </div>

          {/* Surplus Material Exchange (with Bulk x1 / x5) */}
          <div className="panel-surface rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ArrowLeftRight size={16} className="text-[#36D399]" />
                <h3 className="text-sm font-bold text-[#F2EEE4]">Material Stock &amp; Bulk Exchange</h3>
              </div>
              <div className="flex items-center gap-3">
                <div className="inline-flex rounded-lg overflow-hidden border border-white/12 bg-[#0B0E1A] text-[11px] font-mono">
                  {([1, 5] as const).map((q) => (
                    <button
                      key={q}
                      onClick={() => setTradeQty(q)}
                      className={`px-2.5 py-1 font-bold cursor-pointer ${
                        tradeQty === q ? 'bg-[#F5B742] text-[#0B0E1A]' : 'text-[#9BA8C7]'
                      }`}
                    >
                      ×{q}
                    </button>
                  ))}
                </div>
                <span className="font-mono text-xs text-[#F5B742]">
                  {progression.shards} Shards {discount < 1 ? '(-10%)' : ''}
                </span>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {(Object.keys(MATERIAL_META) as MaterialId[]).map((mat) => {
                const meta = MATERIAL_META[mat];
                const buyPrice = Math.round(meta.buyCost * discount) * tradeQty;
                return (
                  <div key={mat} className="card-surface rounded-xl p-3 space-y-2 flex flex-col justify-between">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#F2EEE4] truncate">{meta.name}</span>
                        <span className="font-mono text-sm font-bold text-[#F5B742] tabular-nums">
                          ×{progression.materials[mat]}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#9BA8C7] leading-snug">{meta.shortDesc}</p>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 pt-1">
                      <button
                        onClick={() => {
                          const res = tradeMaterial('buy', mat, tradeQty);
                          if (res.ok) sfx.buy();
                          else { sfx.error(); flash('err', res.error ?? 'Not enough Shards'); }
                        }}
                        className="py-1.5 rounded-lg bg-[#36D399]/14 hover:bg-[#36D399]/24 border border-[#36D399]/40 text-[11px] font-semibold text-[#7CECC2] cursor-pointer"
                      >
                        Buy {buyPrice}
                      </button>
                      <button
                        onClick={() => {
                          const res = tradeMaterial('sell', mat, tradeQty);
                          if (res.ok) sfx.click();
                          else { sfx.error(); flash('err', res.error ?? 'None to sell'); }
                        }}
                        className="py-1.5 rounded-lg bg-[#141A2E] hover:bg-[#1D2542] border border-white/12 text-[11px] font-semibold text-[#D2D8E4] cursor-pointer"
                      >
                        Sell +{meta.sellValue * tradeQty}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Banner Clash Provision Pantry */}
          <div className="panel-surface rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles size={16} className="text-[#36D399]" />
                <h3 className="text-sm font-bold text-[#F2EEE4]">
                  Banner Clash Provision Pantry
                </h3>
              </div>
              <span className="text-[11px] font-mono text-[#7CECC2]">
                {Object.values(preferences.qol.pantry).reduce((s, n) => s + (n > 0 ? n : 0), 0)} stocked · 15 Shards each
              </span>
            </div>
            <p className="text-[11px] text-[#9BA8C7]">
              Stock battle provisions here and feed them straight to any companion from the <strong className="text-[#F2EEE4]">Pantry</strong> tab in Banner Clash at zero gold cost.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {BC_FOODS.map((food) => {
                const qty = preferences.qol.pantry[food.id] ?? 0;
                return (
                  <div key={food.id} className="card-surface rounded-xl p-3 flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-[#0B0E1A] border border-white/12 flex items-center justify-center shrink-0">
                        <FoodIcon id={food.id} size={20} color={food.color} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#F2EEE4] truncate">
                          {food.name}{' '}
                          <span className="font-mono text-[#F5B742]">×{qty}</span>
                        </div>
                        <div className="text-[10px] text-[#9BA8C7] truncate">{food.description}</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const res = buyPantryItem(food.id, 15);
                        if (res.ok) {
                          sfx.buy();
                          flash('ok', `Stocked +1 ${food.name} into your Provision Pantry.`);
                        } else {
                          sfx.error();
                          flash('err', res.error ?? 'Not enough Shards.');
                        }
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-[#36D399]/14 hover:bg-[#36D399]/24 border border-[#36D399]/40 text-[10px] font-semibold text-[#7CECC2] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      +1 · 15S
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Battle Armory & Target Equipment Tracker */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="panel-surface rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Package size={16} className="text-[#F5B742]" />
                  <h3 className="text-sm font-bold text-[#F2EEE4]">
                    Battle Armory ({getArmoryItemCount(preferences.qol.armory)} stored)
                  </h3>
                </div>
                <span className="text-[11px] font-mono text-[#7CECC2]">Usable in Battle</span>
              </div>
              <p className="text-[11px] text-[#9BA8C7]">
                Every forged item or direct build stored here appears in <strong className="text-[#F2EEE4]">Crown Hex (Armory)</strong>,{' '}
                <strong className="text-[#F2EEE4]">Banner Clash (Forge Armory)</strong>, and <strong className="text-[#F2EEE4]">Relic Blitz (Vault)</strong>.
              </p>
              {Object.entries(preferences.qol.armory).filter(([, qty]) => qty > 0).length === 0 ? (
                <div className="p-3.5 rounded-lg bg-[#0B0E1A]/65 border border-white/8 text-xs text-[#7D8BA8] text-center">
                  No forged gear in Armory yet — Forge above or click Build on any recipe below!
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[210px] overflow-y-auto pr-1">
                  {Object.entries(preferences.qol.armory)
                    .filter(([, qty]) => qty > 0)
                    .map(([rawId, qty]) => {
                      const id = rawId as ItemId;
                      const it = ITEMS[id];
                      if (!it) return null;
                      const isRelic = RELIC_ITEMS.includes(id);
                      const rarity = isRelic ? RARITY_MARKERS.relic : RARITY_MARKERS.forged;
                      return (
                        <ItemTooltip key={id} itemId={id} contextLabel={`In Armory ×${qty}`}>
                          <div className="card-surface rounded-lg p-2.5 flex items-center gap-2.5 cursor-help">
                            <div className="w-8 h-8 rounded-lg bg-[#0B0E1A] border border-white/12 flex items-center justify-center shrink-0">
                              <ItemIcon id={id} size={18} color={it.color} />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-xs font-bold text-[#F2EEE4] truncate">
                                  <span style={{ color: rarity.color }}>{rarity.shape} </span>
                                  {it.name}
                                </span>
                                <span className="font-mono text-[11px] font-bold text-[#F5B742] shrink-0">
                                  ×{qty}
                                </span>
                              </div>
                              <div className="text-[10px] text-[#9BA8C7] truncate">
                                {getItemRecommendedRoles(id)}
                              </div>
                            </div>
                          </div>
                        </ItemTooltip>
                      );
                    })}
                </div>
              )}
            </div>

            <div className="panel-surface rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Crosshair size={16} className="text-[#5BA4F5]" />
                  <h3 className="text-sm font-bold text-[#F2EEE4]">Target Equipment Tracker</h3>
                </div>
                {preferences.qol.targetItemId && (
                  <button
                    onClick={() => { sfx.click(); setTargetItemId(null); }}
                    className="text-[11px] text-[#9BA8C7] hover:text-[#F2EEE4] underline cursor-pointer"
                  >
                    Clear Target
                  </button>
                )}
              </div>
              {(() => {
                const tid = preferences.qol.targetItemId as ItemId | null;
                const target = tid ? ITEMS[tid] : null;
                if (!target || !tid) {
                  return (
                    <div className="p-4 rounded-lg bg-[#0B0E1A]/65 border border-white/8 text-xs text-[#9BA8C7] space-y-1">
                      <div className="font-semibold text-[#F2EEE4]">No target equipment pinned</div>
                      <p>
                        Click the <strong className="text-[#5BA4F5]">Track</strong> crosshair button on any item in the Recipe &amp; Item Vault below to monitor material requirements and drop sources.
                      </p>
                    </div>
                  );
                }
                const isRelic = RELIC_ITEMS.includes(tid);
                const reqs: { mat: MaterialId; label: string; have: number; need: number }[] = target.recipe
                  ? target.recipe.reduce((acc, comp) => {
                      const m = comp as MaterialId;
                      const found = acc.find((r) => r.mat === m);
                      if (found) found.need += 1;
                      else acc.push({ mat: m, label: MATERIAL_META[m]?.name ?? comp, have: progression.materials[m] ?? 0, need: 1 });
                      return acc;
                    }, [] as { mat: MaterialId; label: string; have: number; need: number }[])
                  : [
                      { mat: 'blade', label: MATERIAL_META.blade.name, have: progression.materials.blade, need: 1 },
                      { mat: 'mail', label: MATERIAL_META.mail.name, have: progression.materials.mail, need: 1 },
                      { mat: 'essence', label: MATERIAL_META.essence.name, have: progression.materials.essence, need: 1 },
                    ];
                const canBuildNow = target.recipe ? reqs.every((r) => r.have >= r.need) : false;
                return (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#0B0E1A] border border-[#5BA4F5]/40">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <ItemIcon id={tid} size={22} color={target.color} />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#F2EEE4] truncate">{target.name}</div>
                          <div className="text-[11px] text-[#9BA8C7] truncate">{target.shortText}</div>
                        </div>
                      </div>
                      {target.recipe && (
                        <button
                          onClick={() => {
                            const res = buildRecipeItem(tid);
                            if (res.ok) {
                              sfx.merge();
                              flash('ok', `Built ${target.name} into your Battle Armory!`);
                            } else {
                              sfx.error();
                              flash('err', res.error ?? 'Missing materials');
                            }
                          }}
                          disabled={!canBuildNow}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold shrink-0 cursor-pointer ${
                            canBuildNow
                              ? 'retro-cta'
                              : 'bg-[#141A2E] text-[#7D8BA8] border border-white/10 opacity-70 cursor-not-allowed'
                          }`}
                        >
                          Build Now
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {reqs.map((r) => {
                        const ok = r.have >= r.need;
                        return (
                          <div
                            key={r.mat}
                            className={`px-2.5 py-1.5 rounded-lg border text-[11px] flex items-center justify-between ${
                              ok
                                ? 'bg-[#36D399]/10 border-[#36D399]/40 text-[#7CECC2]'
                                : 'bg-[#0B0E1A]/80 border-white/10 text-[#C5CEE3]'
                            }`}
                          >
                            <span className="truncate">{r.label}</span>
                            <span className="font-mono font-bold shrink-0">
                              {Math.min(r.have, r.need)}/{r.need}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                    <div className="text-[11px] text-[#9BA8C7]">
                      Sources:{' '}
                      <strong className="text-[#D2D8E4]">
                        {isRelic
                          ? 'Relic Forge · Pity 5/5 Guarantee · Boss Siege Drops'
                          : 'PvE Waves (R1/R5/R10) · Material Exchange · Arena Drops'}
                      </strong>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>

          {/* Searchable Recipe Vault with Track, Build, Favorites & Item Locking */}
          <div className="panel-surface rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-[#F2EEE4]">Recipe &amp; Item Vault</h3>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#7D8BA8]" />
                  <input
                    type="search"
                    value={recipeQuery}
                    onChange={(e) => setRecipeQuery(e.target.value)}
                    placeholder="Search recipe or effect..."
                    className="pl-8 pr-3 py-1.5 rounded-lg bg-[#0B0E1A] border border-white/15 text-xs text-[#F2EEE4] placeholder:text-[#7D8BA8]"
                  />
                </div>
                <select
                  aria-label="Sort recipes"
                  value={recipeSort}
                  onChange={(e) => setRecipeSort(e.target.value as 'name' | 'rarity' | 'favorite')}
                  className="px-2.5 py-1.5 rounded-lg bg-[#0B0E1A] border border-white/15 text-xs text-[#F2EEE4]"
                >
                  <option value="favorite">Sort: Favorites</option>
                  <option value="rarity">Sort: Rarity</option>
                  <option value="name">Sort: Name</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {recipeList.map((id) => {
                const it = ITEMS[id];
                const isRelic = RELIC_ITEMS.includes(id);
                const rarity = isRelic ? RARITY_MARKERS.relic : RARITY_MARKERS.forged;
                const isFav = preferences.qol.favoriteRecipes.includes(id);
                const isLocked = preferences.qol.lockedItems.includes(id);
                const isFavItem = preferences.qol.favoriteItems.includes(id);
                const isTracked = preferences.qol.targetItemId === id;
                const ownedQty = preferences.qol.armory[id] ?? 0;
                return (
                  <div key={id} className="card-surface rounded-xl p-3 flex flex-col justify-between gap-2">
                    <div className="flex items-start justify-between gap-2">
                      <ItemTooltip itemId={id} contextLabel={rarity.label}>
                        <div className="flex items-center gap-2.5 min-w-0 cursor-help">
                          <div className="w-9 h-9 rounded-lg bg-[#0B0E1A] border border-white/12 flex items-center justify-center shrink-0">
                            <ItemIcon id={id} size={20} color={it.color} />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#F2EEE4] truncate">
                              <span style={{ color: rarity.color }}>{rarity.shape} </span>
                              {it.name}
                              {ownedQty > 0 && (
                                <span className="ml-1 font-mono text-[10px] text-[#7CECC2]">×{ownedQty}</span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#9BA8C7] truncate">
                              {it.recipe ? `${ITEMS[it.recipe[0]].name} + ${ITEMS[it.recipe[1]].name}` : 'Relic / Pity Forge'}
                            </div>
                          </div>
                        </div>
                      </ItemTooltip>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => {
                            sfx.click();
                            setTargetItemId(isTracked ? null : id);
                          }}
                          title={isTracked ? 'Stop tracking item' : 'Track recipe materials'}
                          aria-label={isTracked ? `Untrack ${it.name}` : `Track ${it.name}`}
                          className={`p-1.5 rounded border cursor-pointer ${
                            isTracked ? 'border-[#5BA4F5] text-[#5BA4F5] bg-[#5BA4F5]/14' : 'border-white/10 text-[#7D8BA8]'
                          }`}
                        >
                          <Crosshair size={12} />
                        </button>
                        <button
                          onClick={() => {
                            sfx.click();
                            toggleFavoriteRecipe(id);
                            if (!isFav && !isFavItem) toggleFavoriteItem(id);
                          }}
                          title={isFav ? 'Unfavorite recipe' : 'Favorite recipe'}
                          aria-label={isFav ? `Unfavorite ${it.name}` : `Favorite ${it.name}`}
                          className={`p-1.5 rounded border cursor-pointer ${
                            isFav ? 'border-[#F5B742] text-[#F5B742] bg-[#F5B742]/12' : 'border-white/10 text-[#7D8BA8]'
                          }`}
                        >
                          <Star size={12} fill={isFav ? 'currentColor' : 'none'} />
                        </button>
                        <button
                          onClick={() => {
                            sfx.click();
                            toggleLockItem(id);
                          }}
                          title={isLocked ? 'Unlock item' : 'Lock item'}
                          aria-label={isLocked ? `Unlock ${it.name}` : `Lock ${it.name}`}
                          className={`p-1.5 rounded border cursor-pointer ${
                            isLocked ? 'border-[#36D399] text-[#36D399] bg-[#36D399]/12' : 'border-white/10 text-[#7D8BA8]'
                          }`}
                        >
                          {isLocked ? <Lock size={12} /> : <Unlock size={12} />}
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/6">
                      <span className="text-[10px] text-[#7D8BA8] truncate">{getItemRecommendedRoles(id)}</span>
                      {it.recipe && (
                        <button
                          onClick={() => {
                            const res = buildRecipeItem(id);
                            if (res.ok) {
                              sfx.merge();
                              setLastForged({ itemId: id, wasRelic: false, usedPity: false });
                              flash('ok', `Built ${it.name} into your Battle Armory!`);
                            } else {
                              sfx.error();
                              flash('err', res.error ?? 'Missing materials');
                            }
                          }}
                          className="px-2.5 py-1 rounded bg-[#1D2542] hover:bg-[#273259] border border-[#F5B742]/45 text-[10px] font-semibold text-[#F5B742] shrink-0 cursor-pointer"
                        >
                          Build
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Forging History */}
          <div className="panel-surface rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <History size={16} className="text-[#9BA8C7]" />
                <h3 className="text-sm font-bold text-[#F2EEE4]">Forging History</h3>
              </div>
              <span className="text-[11px] font-mono text-[#7D8BA8]">
                {preferences.qol.forgeHistory.length} recent
              </span>
            </div>
            {preferences.qol.forgeHistory.length === 0 ? (
              <div className="text-xs text-[#7D8BA8]">No items forged yet. Craft or build an item above to log it here.</div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {preferences.qol.forgeHistory.slice(0, 12).map((entry, idx) => {
                  const it = ITEMS[entry.itemId as ItemId];
                  if (!it) return null;
                  const srcLabel =
                    entry.source === 'relic-forge'
                      ? 'Relic Forge'
                      : entry.source === 'recipe'
                        ? 'Direct Build'
                        : entry.source === 'match'
                          ? 'Match Drop'
                          : 'Anvil Forge';
                  return (
                    <div
                      key={`${entry.itemId}_${entry.at}_${idx}`}
                      className="px-3 py-2 rounded-lg bg-[#0B0E1A]/75 border border-white/8 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <ItemIcon id={it.id} size={16} color={it.color} />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#F2EEE4] truncate">{it.name}</div>
                          <div className="text-[10px] text-[#9BA8C7] truncate">
                            {entry.isRelic ? 'Vault Relic' : 'Forged Gear'} · {srcLabel}
                          </div>
                        </div>
                      </div>
                      <span className="text-[10px] font-mono text-[#7D8BA8] shrink-0">
                        {formatTimeAgo(entry.at)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'armory' && <ShardArmoryPanel />}

      {tab === 'workshop' && <BuildWorkshopPanel />}
    </div>
  );
};
