import React, { useMemo, useState } from 'react';
import { CheckCircle2, Medal, Scale, Search, Shield, Star, X } from 'lucide-react';
import { AUGMENTS, CHAMPIONS, CRAFTED_ITEMS, ITEMS, RELIC_ITEMS, TRAITS } from '../games/crownHex/data';
import { BC_FOODS, BC_UNITS } from '../games/bannerClash/data';
import { RARITY_MARKERS } from '../lib/preferences';
import { usePlayer } from '../context/PlayerContext';
import { ASSETS } from '../lib/assets';
import { sfx } from '../lib/audio';
import { getItemRecommendedRoles } from '../lib/autobattlerQol';
import {
  AI_ARCHETYPES,
  BEHAVIOR_PROFILES,
  getUnitBehaviorProfile,
  getUnitMasteryInfo,
  getUnitStrategicInsight,
} from '../lib/packageSystems';
import { OakenCornerRivets, OakenEmbers, OakenHearthGlow } from './OakenAtmosphere';
import { BoonIcon, FoodIcon, ItemIcon, TraitIcon, UnitEmblem } from './UnitArt';
import { ItemTooltip } from './ItemTooltip';

type Tab = 'champions' | 'traits' | 'items' | 'boons' | 'archetypes' | 'beasts' | 'foods' | 'modes';

const CodexEmptyState: React.FC<{ label: string; onReset: () => void }> = ({ label, onReset }) => (
  <div className="oaken-plaque rounded-2xl p-8 text-center space-y-3 border border-white/10">
    <div className="font-display text-xl font-bold text-[#FFF4DC]">No matching {label}</div>
    <p className="text-xs text-[#B8A78D] max-w-md mx-auto">
      Try clearing your search term or switching filters to inspect the full archive.
    </p>
    <button
      type="button"
      onClick={() => {
        sfx.click();
        onReset();
      }}
      className="px-4 py-2 rounded-xl bg-[#1C222D] hover:bg-[#252D3B] border border-[#E7B04B]/45 text-xs font-semibold text-[#F5C758] cursor-pointer"
    >
      Clear Search &amp; Filters
    </button>
  </div>
);

export const CodexView: React.FC = () => {
  const { progression, preferences, toggleFavoriteItem } = usePlayer();
  const [tab, setTab] = useState<Tab>('champions');
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<'default' | 'name' | 'value'>('default');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [discoveryFilter, setDiscoveryFilter] = useState<'all' | 'discovered' | 'undiscovered'>('all');
  const [compareChampIds, setCompareChampIds] = useState<string[]>([]);
  const [compareBeastIds, setCompareBeastIds] = useState<string[]>([]);

  const discoveredUnitsSet = useMemo(() => new Set(progression.discoveredUnits), [progression.discoveredUnits]);
  const discoveredItemsSet = useMemo(() => new Set(progression.discoveredItems), [progression.discoveredItems]);

  const toggleCompare = (kind: 'champ' | 'beast', id: string) => {
    const setter = kind === 'champ' ? setCompareChampIds : setCompareBeastIds;
    setter((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev.slice(-1), id]));
  };

  const resetFilters = () => {
    setQuery('');
    setFavoritesOnly(false);
    setDiscoveryFilter('all');
  };

  const q = query.trim().toLowerCase();

  const sortedChampions = useMemo(() => {
    const list = CHAMPIONS.filter((c) => {
      const isDisc = discoveredUnitsSet.has(c.id);
      if (discoveryFilter === 'discovered' && !isDisc) return false;
      if (discoveryFilter === 'undiscovered' && isDisc) return false;
      return (
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.abilityName.toLowerCase().includes(q) ||
        c.traits.some((t) => t.includes(q))
      );
    });
    if (sortBy === 'name') return [...list].sort((a, b) => a.name.localeCompare(b.name));
    if (sortBy === 'value') return [...list].sort((a, b) => b.cost - a.cost || b.maxHp - a.maxHp);
    return list;
  }, [discoveredUnitsSet, discoveryFilter, q, sortBy]);

  const sortedItems = useMemo(() => {
    const list = CRAFTED_ITEMS.map((id) => ITEMS[id]).filter((it) => {
      if (favoritesOnly && !preferences.qol.favoriteItems.includes(it.id)) return false;
      const isDisc = discoveredItemsSet.has(it.id);
      if (discoveryFilter === 'discovered' && !isDisc) return false;
      if (discoveryFilter === 'undiscovered' && isDisc) return false;
      return !q || it.name.toLowerCase().includes(q) || it.shortText.toLowerCase().includes(q);
    });
    if (sortBy === 'name') return [...list].sort((a, b) => a.name.localeCompare(b.name));
    if (sortBy === 'value') {
      return [...list].sort((a, b) => {
        const ra = RELIC_ITEMS.includes(a.id) ? 2 : 1;
        const rb = RELIC_ITEMS.includes(b.id) ? 2 : 1;
        return rb - ra || a.name.localeCompare(b.name);
      });
    }
    return list;
  }, [discoveredItemsSet, discoveryFilter, favoritesOnly, preferences.qol.favoriteItems, q, sortBy]);

  const filteredTraits = useMemo(
    () =>
      Object.values(TRAITS).filter(
        (t) => !q || t.name.toLowerCase().includes(q) || t.summary.toLowerCase().includes(q)
      ),
    [q]
  );

  const filteredBoons = useMemo(
    () =>
      AUGMENTS.filter(
        (b) =>
          !q ||
          b.name.toLowerCase().includes(q) ||
          b.description.toLowerCase().includes(q) ||
          b.tier.toLowerCase().includes(q)
      ),
    [q]
  );

  const filteredArchetypes = useMemo(
    () =>
      AI_ARCHETYPES.filter(
        (a) =>
          !q ||
          a.name.toLowerCase().includes(q) ||
          a.identity.toLowerCase().includes(q) ||
          a.strategyDesc.toLowerCase().includes(q)
      ),
    [q]
  );

  const filteredBeasts = useMemo(
    () =>
      BC_UNITS.filter(
        (u) =>
          !q ||
          u.name.toLowerCase().includes(q) ||
          u.abilityDesc.toLowerCase().includes(q) ||
          u.trigger.toLowerCase().includes(q)
      ),
    [q]
  );

  const filteredFoods = useMemo(
    () =>
      BC_FOODS.filter(
        (f) => !q || f.name.toLowerCase().includes(q) || f.description.toLowerCase().includes(q)
      ),
    [q]
  );

  const discUnitsCount = CHAMPIONS.filter((c) => discoveredUnitsSet.has(c.id)).length;
  const discItemsCount = CRAFTED_ITEMS.filter((id) => discoveredItemsSet.has(id)).length;

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-8 py-6 space-y-5">
      {/* Ornate Oaken Encyclopedia Header Banner */}
      <div className="relative rounded-2xl overflow-hidden border border-[#E7B04B]/48 shadow-[0_20px_50px_rgba(0,0,0,0.62)]">
        <img
          src={ASSETS.trophyHallBg}
          alt=""
          referrerPolicy="no-referrer"
          onError={(e) => {
            e.currentTarget.style.opacity = '0';
          }}
          className="absolute inset-0 w-full h-full object-cover opacity-44"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#120B07]/95 via-[#18100A]/86 to-[#120B07]/94" />
        <OakenHearthGlow variant="left" />
        <OakenEmbers count={8} tone="amber" />
        <OakenCornerRivets size="md" />

        <div className="relative z-10 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#F5C758]">
              <span>Searchable Encyclopedia</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#7CECC2] tabular-nums">
                {discUnitsCount}/{CHAMPIONS.length} Heroes Discovered
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-[#FFE4A6] tabular-nums">
                {discItemsCount}/{CRAFTED_ITEMS.length} Gear &amp; Relics Discovered
              </span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#FFF4DC] oaken-title-carved leading-none">
              Arena Codex
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-56">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#7D869B]" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter name, trait, effect..."
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#0D1017]/90 border border-white/15 text-xs text-[#ECE8DF] placeholder:text-[#6E778D]"
              />
            </div>
            <select
              aria-label="Sort codex entries"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'default' | 'name' | 'value')}
              className="px-2.5 py-2 rounded-lg bg-[#0D1017]/90 border border-white/15 text-xs text-[#ECE8DF] cursor-pointer"
            >
              <option value="default">Sort: Default</option>
              <option value="name">Sort: Name</option>
              <option value="value">Sort: Cost / Rarity</option>
            </select>
          </div>
        </div>
      </div>

      {/* Interactive Segmented Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 panel-surface rounded-xl w-fit">
        {(
          [
            { id: 'champions', label: `Heroes (${CHAMPIONS.length})` },
            { id: 'traits', label: 'Traits' },
            { id: 'items', label: `Weapons & Relics (${CRAFTED_ITEMS.length})` },
            { id: 'boons', label: `Boons (${AUGMENTS.length})` },
            { id: 'archetypes', label: `AI Archetypes (${AI_ARCHETYPES.length})` },
            { id: 'beasts', label: `Banner Units (${BC_UNITS.length})` },
            { id: 'foods', label: `Provisions (${BC_FOODS.length})` },
            { id: 'modes', label: 'Modes & Roles' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            onClick={() => {
              sfx.click();
              setTab(t.id);
            }}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              tab === t.id ? 'bg-[#E5A93B] text-[#11141B]' : 'text-[#9BA3B5] hover:text-[#ECE8DF]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'champions' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {(
              [
                { id: 'all', label: `All (${CHAMPIONS.length})` },
                { id: 'discovered', label: `Discovered (${discUnitsCount})` },
                { id: 'undiscovered', label: `Undiscovered (${CHAMPIONS.length - discUnitsCount})` },
              ] as const
            ).map((df) => (
              <button
                key={df.id}
                type="button"
                onClick={() => {
                  sfx.click();
                  setDiscoveryFilter(df.id);
                }}
                className={`px-3 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                  discoveryFilter === df.id
                    ? 'border-[#7CECC2] bg-[#36D399]/16 text-[#7CECC2]'
                    : 'border-white/12 bg-[#141A2E] text-[#9BA8C7] hover:text-[#ECE8DF]'
                }`}
              >
                {df.label}
              </button>
            ))}
          </div>

          {compareChampIds.length > 0 && (() => {
            const [c1, c2] = compareChampIds.map((id) => CHAMPIONS.find((c) => c.id === id)).filter(Boolean);
            if (!c1) return null;
            const renderDelta = (v1: number, v2: number, unit = '') => {
              const d = v1 - v2;
              if (d === 0) return <span className="text-[#9BA8C7]">0{unit}</span>;
              return (
                <span className={d > 0 ? 'text-[#36D399]' : 'text-[#F2645D]'}>
                  {d > 0 ? `+${d}` : d}
                  {unit}
                </span>
              );
            };
            return (
              <div className="panel-surface rounded-xl p-4 space-y-3 border border-[#5BA4F5]/40">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#F2EEE4]">
                    <Scale size={14} className="text-[#5BA4F5]" />
                    Hero Comparison ({compareChampIds.length}/2 selected)
                  </div>
                  <button
                    onClick={() => setCompareChampIds([])}
                    className="px-2 py-1 rounded bg-[#141A2E] border border-white/12 text-[11px] text-[#C5CEE3] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <X size={11} /> Clear
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center">
                  <div className="card-surface rounded-lg p-3 flex items-center gap-3">
                    <UnitEmblem id={c1.id} accent={c1.accent} size={40} />
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#ECE8DF] truncate">{c1.name} ({c1.cost}g)</div>
                      <div className="font-mono text-[11px] text-[#D2D8E4]">
                        HP {c1.maxHp} · AD {c1.ad} · Arm {c1.armor} · Rng {c1.range}
                      </div>
                      <div className="text-[10px] text-[#9BA8C7] truncate">{c1.abilityName}</div>
                    </div>
                  </div>
                  {c2 ? (
                    <>
                      <div className="rounded-lg bg-[#0B0E1A]/85 border border-white/10 p-2.5 text-center font-mono text-[11px] space-y-1">
                        <div className="text-[10px] text-[#7D8BA8] uppercase">Diff ({c1.name} vs {c2.name})</div>
                        <div className="flex flex-wrap justify-center gap-3">
                          <span>HP {renderDelta(c1.maxHp, c2.maxHp)}</span>
                          <span>AD {renderDelta(c1.ad, c2.ad)}</span>
                          <span>Arm {renderDelta(c1.armor, c2.armor)}</span>
                          <span>Rng {renderDelta(c1.range, c2.range)}</span>
                        </div>
                      </div>
                      <div className="card-surface rounded-lg p-3 flex items-center gap-3">
                        <UnitEmblem id={c2.id} accent={c2.accent} size={40} />
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[#ECE8DF] truncate">{c2.name} ({c2.cost}g)</div>
                          <div className="font-mono text-[11px] text-[#D2D8E4]">
                            HP {c2.maxHp} · AD {c2.ad} · Arm {c2.armor} · Rng {c2.range}
                          </div>
                          <div className="text-[10px] text-[#9BA8C7] truncate">{c2.abilityName}</div>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="md:col-span-2 text-xs text-[#9BA8C7]">
                      Click <strong className="text-[#F2EEE4]">Compare</strong> on a second hero card to inspect side-by-side stat differences.
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {sortedChampions.length === 0 ? (
            <CodexEmptyState label="Heroes" onReset={resetFilters} />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {sortedChampions.map((c) => {
                const isFront = c.range <= 1;
                const isCmp = compareChampIds.includes(c.id);
                const isDiscovered = discoveredUnitsSet.has(c.id);
                const profile = BEHAVIOR_PROFILES[getUnitBehaviorProfile(c.id)];
                const mStats = preferences.qol.unitMastery[c.id];
                const mastery = getUnitMasteryInfo(mStats);
                const insight = getUnitStrategicInsight(c.id);
                return (
                  <div
                    key={c.id}
                    className={`card-surface rounded-xl p-4 space-y-2.5 transition-all flex flex-col justify-between ${
                      isCmp ? 'border-[#5BA4F5]' : !isDiscovered ? 'opacity-90' : ''
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <UnitEmblem id={c.id} accent={c.accent} size={48} />
                        <div className="text-right space-y-1">
                          <span className="font-mono text-xs font-semibold text-[#F0BC5A] tabular-nums block">
                            {c.cost}g · {isFront ? '▲ Front' : '● Back'}
                          </span>
                          <span
                            className="text-[10px] font-mono font-bold block"
                            style={{ color: profile.color }}
                            title={profile.targetLogic}
                          >
                            {profile.label} AI
                          </span>
                          <button
                            onClick={() => toggleCompare('champ', c.id)}
                            aria-pressed={isCmp}
                            className={`px-2 py-0.5 rounded border text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                              isCmp
                                ? 'bg-[#5BA4F5]/20 border-[#5BA4F5] text-[#B8D7FF]'
                                : 'bg-[#0B0E1A]/80 border-white/12 text-[#9BA8C7] hover:text-[#ECE8DF]'
                            }`}
                          >
                            <Scale size={10} />
                            {isCmp ? 'Selected' : 'Compare'}
                          </button>
                        </div>
                      </div>
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-semibold text-sm text-[#ECE8DF] inline-flex items-center gap-1 min-w-0 truncate">
                            <span className="truncate">{c.name}</span>
                            {isDiscovered && (
                              <span title="Fielded in Battle">
                                <CheckCircle2 size={12} className="text-[#36D399] shrink-0" />
                              </span>
                            )}
                          </h3>
                          <span
                            className="text-[10px] font-mono font-semibold shrink-0"
                            style={{ color: mastery.color }}
                            title={mastery.cosmeticReward}
                          >
                            {mastery.badgeIcon} {mastery.label}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#A6AEC0] mt-1">
                          {c.traits.map((t) => (
                            <span key={t} className="inline-flex items-center gap-1">
                              <TraitIcon id={t} size={12} color={TRAITS[t].color} />
                              {TRAITS[t].name}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2 py-1.5 border-y border-white/5 font-mono text-[11px] tabular-nums text-[#D2D8E4]">
                        <span>HP {c.maxHp}</span>
                        <span>AD {c.ad}</span>
                        <span>Rng {c.range}</span>
                      </div>
                      <div className="text-xs text-[#9BA3B5] leading-relaxed">
                        <span className="text-[#ECE8DF] font-medium">{c.abilityName}:</span> {c.abilityDesc}
                      </div>
                    </div>
                    <div className="pt-2 border-t border-white/6 space-y-1 text-[10px]">
                      <div className="text-[#7CECC2] truncate" title={insight.strengths.join(' · ')}>
                        + {insight.strengths[0]}
                      </div>
                      <div className="text-[#FFA8A4] truncate" title={insight.weaknesses.join(' · ')}>
                        − {insight.weaknesses[0] ?? 'Vulnerable to focus fire'}
                      </div>
                      <div className="flex items-center justify-between text-[#9BA8C7] font-mono pt-0.5">
                        <span>
                          Rec: {insight.recommendedItems.slice(0, 2).map((r) => ITEMS[r.itemId]?.name.split(' ')[0]).join(' + ')}
                        </span>
                        <span>{mStats?.uses ?? 0}u · {mStats?.wins ?? 0}w</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'traits' && (
        filteredTraits.length === 0 ? (
          <CodexEmptyState label="Traits" onReset={resetFilters} />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredTraits.map((t) => (
              <div key={t.id} className="card-surface rounded-xl p-5 space-y-3 transition-all">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#11141B]/70 border border-white/10 flex items-center justify-center">
                    <TraitIcon id={t.id} size={22} color={t.color} />
                  </div>
                  <h3 className="font-display text-xl font-semibold text-[#ECE8DF]">{t.name}</h3>
                </div>
                <p className="text-sm text-[#A6AEC0]">{t.summary}</p>
                <div className="space-y-1 text-xs font-mono text-[#D2D8E4] pt-2 border-t border-white/5">
                  {t.bonuses.map((b, i) => (
                    <div key={i}>{b}</div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {tab === 'items' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              onClick={() => setFavoritesOnly((v) => !v)}
              className={`px-3 py-1.5 rounded-lg border font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                favoritesOnly
                  ? 'border-[#F5B742] bg-[#F5B742]/18 text-[#F5B742]'
                  : 'border-white/12 bg-[#141A2E] text-[#9BA8C7]'
              }`}
            >
              <Star size={12} fill={favoritesOnly ? 'currentColor' : 'none'} />
              Favorites Only
            </button>
            {(
              [
                { id: 'all', label: `All (${CRAFTED_ITEMS.length})` },
                { id: 'discovered', label: `Discovered (${discItemsCount})` },
                { id: 'undiscovered', label: `Undiscovered (${CRAFTED_ITEMS.length - discItemsCount})` },
              ] as const
            ).map((df) => (
              <button
                key={df.id}
                type="button"
                onClick={() => {
                  sfx.click();
                  setDiscoveryFilter(df.id);
                }}
                className={`px-3 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                  discoveryFilter === df.id
                    ? 'border-[#7CECC2] bg-[#36D399]/16 text-[#7CECC2]'
                    : 'border-white/12 bg-[#141A2E] text-[#9BA8C7] hover:text-[#ECE8DF]'
                }`}
              >
                {df.label}
              </button>
            ))}
          </div>
          {sortedItems.length === 0 ? (
            <CodexEmptyState label="Weapons or Relics" onReset={resetFilters} />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {sortedItems.map((it) => {
                const isRelic = RELIC_ITEMS.includes(it.id);
                const rarity = isRelic ? RARITY_MARKERS.relic : RARITY_MARKERS.forged;
                const isFav = preferences.qol.favoriteItems.includes(it.id);
                const isDiscovered = discoveredItemsSet.has(it.id);
                return (
                  <div
                    key={it.id}
                    className={`card-surface rounded-xl p-4 space-y-2.5 transition-all ${
                      isRelic ? 'border-[#F5B742]/45' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <ItemTooltip itemId={it.id} contextLabel={rarity.label}>
                        <div className="flex items-center gap-3 cursor-help min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-[#11141B]/70 border border-white/10 flex items-center justify-center shrink-0">
                            <ItemIcon id={it.id} size={22} color={it.color} />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span style={{ color: rarity.color }} className="text-xs font-mono">
                                {rarity.shape}
                              </span>
                              <h3 className="font-semibold text-sm text-[#ECE8DF] truncate">{it.name}</h3>
                              {isDiscovered && (
                                <span title="Forged or Looted">
                                  <CheckCircle2 size={12} className="text-[#36D399] shrink-0" />
                                </span>
                              )}
                            </div>
                            <div className="text-xs font-mono text-[#D2D8E4] truncate">{it.shortText}</div>
                          </div>
                        </div>
                      </ItemTooltip>
                      <button
                        onClick={() => toggleFavoriteItem(it.id)}
                        aria-label={isFav ? `Unfavorite ${it.name}` : `Favorite ${it.name}`}
                        className={`p-1.5 rounded border cursor-pointer shrink-0 ${
                          isFav ? 'border-[#F5B742] text-[#F5B742]' : 'border-white/10 text-[#7D8BA8]'
                        }`}
                      >
                        <Star size={12} fill={isFav ? 'currentColor' : 'none'} />
                      </button>
                    </div>
                    <div className="text-[10px] text-[#7CECC2]">{getItemRecommendedRoles(it.id)}</div>
                    {it.recipe ? (
                      <div className="flex items-center gap-2 text-[11px] text-[#9BA3B5] pt-2 border-t border-white/5">
                        <ItemIcon id={it.recipe[0]} size={14} color={ITEMS[it.recipe[0]].color} />
                        <span>{ITEMS[it.recipe[0]].name}</span>
                        <span>+</span>
                        <ItemIcon id={it.recipe[1]} size={14} color={ITEMS[it.recipe[1]].color} />
                        <span>{ITEMS[it.recipe[1]].name}</span>
                      </div>
                    ) : (
                      <div className="text-[11px] text-[#D8B46C] pt-2 border-t border-white/5">
                        Boss Siege wave drop &amp; Vault Relic Pity Forge (5/5 guaranteed)
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'boons' && (
        filteredBoons.length === 0 ? (
          <CodexEmptyState label="Boons" onReset={resetFilters} />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredBoons.map((b) => {
              const tierColor =
                b.tier === 'prismatic'
                  ? '#7CE8FF'
                  : b.tier === 'gold'
                  ? '#F5C758'
                  : '#D2D8E4';
              return (
                <div
                  key={b.id}
                  className={`card-surface rounded-xl p-5 space-y-3 transition-all flex flex-col justify-between ${
                    b.tier === 'prismatic'
                      ? 'border-[#7CE8FF]/50 shadow-[0_0_14px_rgba(124,232,255,0.12)]'
                      : b.tier === 'gold'
                      ? 'border-[#E5A93B]/45'
                      : 'border-white/10'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <BoonIcon id={b.id} tier={b.tier} size={40} className="shrink-0" />
                        <div>
                          <h3 className="font-display text-lg font-semibold text-[#ECE8DF]">{b.name}</h3>
                          <span className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: tierColor }}>
                            {b.tier} Tier Boon
                          </span>
                        </div>
                      </div>
                    </div>
                    <p className="text-xs text-[#A6AEC0] leading-relaxed pt-2 border-t border-white/5">
                      {b.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {tab === 'archetypes' && (
        filteredArchetypes.length === 0 ? (
          <CodexEmptyState label="AI Archetypes" onReset={resetFilters} />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredArchetypes.map((a) => {
              const defeated = preferences.qol.defeatedArchetypes.includes(a.id);
              return (
                <div
                  key={a.id}
                  className={`card-surface rounded-xl p-5 space-y-3 flex flex-col justify-between ${
                    defeated ? 'border-[#36D399]/50' : ''
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono font-bold" style={{ color: a.accent }}>
                        TIER {a.tier} · {a.title.toUpperCase()}
                      </span>
                      {defeated ? (
                        <span className="text-[11px] font-semibold text-[#36D399] inline-flex items-center gap-1">
                          <Medal size={12} /> Cleared
                        </span>
                      ) : (
                        <span className="text-[11px] font-mono text-[#9BA8C7] inline-flex items-center gap-1">
                          <Shield size={12} /> Active Challenger
                        </span>
                      )}
                    </div>
                    <div>
                      <h3 className="font-display text-2xl font-bold text-[#ECE8DF]">{a.name}</h3>
                      <div className="text-xs font-semibold text-[#F5B742] mt-0.5">{a.identity}</div>
                    </div>
                    <p className="text-xs italic text-[#C5CEE3]">&ldquo;{a.introQuote}&rdquo;</p>
                    <p className="text-xs text-[#9BA8C7] leading-relaxed">{a.strategyDesc}</p>
                  </div>
                  <div className="space-y-1.5 pt-2 border-t border-white/8 text-[11px]">
                    <div className="text-[#7CECC2]">
                      <strong>Counter:</strong> {a.counterTip}
                    </div>
                    <div className="font-mono text-[#F5B742]">
                      First Clear: +{a.rewardShards} Shards · +{a.rewardXp} XP · Title &ldquo;{a.rewardBadge}&rdquo;
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {tab === 'beasts' && (
        <div className="space-y-4">
          {compareBeastIds.length > 0 && (() => {
            const [b1, b2] = compareBeastIds.map((id) => BC_UNITS.find((u) => u.id === id)).filter(Boolean);
            if (!b1) return null;
            return (
              <div className="panel-surface rounded-xl p-4 space-y-3 border border-[#5BA4F5]/40">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#F2EEE4]">
                    <Scale size={14} className="text-[#5BA4F5]" />
                    Banner Unit Comparison ({compareBeastIds.length}/2 selected)
                  </div>
                  <button
                    onClick={() => setCompareBeastIds([])}
                    className="px-2 py-1 rounded bg-[#141A2E] border border-white/12 text-[11px] text-[#C5CEE3] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <X size={11} /> Clear
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center">
                  <div className="card-surface rounded-lg p-3 flex items-center gap-3">
                    <UnitEmblem id={b1.id} accent={b1.accent} size={40} />
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#ECE8DF] truncate">{b1.name} (T{b1.tier})</div>
                      <div className="font-mono text-[11px] text-[#D2D8E4]">
                        ATK {b1.atk} · HP {b1.hp} · {b1.trigger}
                      </div>
                      <div className="text-[10px] text-[#9BA8C7] truncate">{b1.abilityDesc}</div>
                    </div>
                  </div>
                  {b2 ? (
                    <>
                      <div className="rounded-lg bg-[#0B0E1A]/85 border border-white/10 p-2.5 text-center font-mono text-[11px] space-y-1">
                        <div className="text-[10px] text-[#7D8BA8] uppercase">Diff ({b1.name} vs {b2.name})</div>
                        <div className="flex justify-center gap-4">
                          <span className={b1.atk - b2.atk >= 0 ? 'text-[#36D399]' : 'text-[#F2645D]'}>
                            ATK {b1.atk - b2.atk >= 0 ? `+${b1.atk - b2.atk}` : b1.atk - b2.atk}
                          </span>
                          <span className={b1.hp - b2.hp >= 0 ? 'text-[#36D399]' : 'text-[#F2645D]'}>
                            HP {b1.hp - b2.hp >= 0 ? `+${b1.hp - b2.hp}` : b1.hp - b2.hp}
                          </span>
                        </div>
                      </div>
                      <div className="card-surface rounded-lg p-3 flex items-center gap-3">
                        <UnitEmblem id={b2.id} accent={b2.accent} size={40} />
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[#ECE8DF] truncate">{b2.name} (T{b2.tier})</div>
                          <div className="font-mono text-[11px] text-[#D2D8E4]">
                            ATK {b2.atk} · HP {b2.hp} · {b2.trigger}
                          </div>
                          <div className="text-[10px] text-[#9BA8C7] truncate">{b2.abilityDesc}</div>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="md:col-span-2 text-xs text-[#9BA8C7]">
                      Select a second Banner Unit to compare ATK, HP, trigger timing, and ability.
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
          {filteredBeasts.length === 0 ? (
            <CodexEmptyState label="Banner Units" onReset={resetFilters} />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {filteredBeasts.map((u) => {
                const isCmp = compareBeastIds.includes(u.id);
                return (
                  <div
                    key={u.id}
                    className={`card-surface rounded-xl p-4 space-y-3 transition-all ${
                      isCmp ? 'border-[#5BA4F5]' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <UnitEmblem id={u.id} accent={u.accent} size={48} />
                      <div className="text-right space-y-1">
                        <span className="font-mono text-xs text-[#A6AEC0] block">Tier {u.tier}</span>
                        <button
                          onClick={() => toggleCompare('beast', u.id)}
                          aria-pressed={isCmp}
                          className={`px-2 py-0.5 rounded border text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                            isCmp
                              ? 'bg-[#5BA4F5]/20 border-[#5BA4F5] text-[#B8D7FF]'
                              : 'bg-[#0B0E1A]/80 border-white/12 text-[#9BA8C7] hover:text-[#ECE8DF]'
                          }`}
                        >
                          <Scale size={10} />
                          {isCmp ? 'Selected' : 'Compare'}
                        </button>
                      </div>
                    </div>
                    <div>
                      <h3 className="font-semibold text-sm text-[#ECE8DF]">{u.name}</h3>
                      <div className="text-[11px] text-[#9BA3B5] capitalize mt-0.5">
                        {u.pack === 'both' ? 'All Packs' : u.pack} · {u.trigger}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 font-mono text-xs font-bold tabular-nums py-1.5 border-y border-white/5">
                      <span className="text-[#F0B64D]">ATK {u.atk}</span>
                      <span className="text-[#E06C75]">HP {u.hp}</span>
                    </div>
                    <p className="text-xs text-[#9BA3B5] leading-relaxed">{u.abilityDesc}</p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'foods' && (
        filteredFoods.length === 0 ? (
          <CodexEmptyState label="Provisions" onReset={resetFilters} />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {filteredFoods.map((f) => (
              <div key={f.id} className="card-surface rounded-xl p-4 space-y-2.5 transition-all">
                <div className="flex items-center justify-between">
                  <div className="w-11 h-11 rounded-xl bg-[#11141B]/70 border border-white/10 flex items-center justify-center">
                    <FoodIcon id={f.id} size={26} color={f.color} />
                  </div>
                  <span className="font-mono text-xs text-[#F0BC5A] tabular-nums">
                    T{f.minTier}+ · {f.cost}g
                  </span>
                </div>
                <h3 className="font-semibold text-sm text-[#ECE8DF]">{f.name}</h3>
                <p className="text-xs text-[#9BA3B5] leading-relaxed">{f.description}</p>
              </div>
            ))}
          </div>
        )
      )}

      {tab === 'modes' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="card-surface rounded-xl p-5 space-y-2.5 border-[#F5B742]/35">
            <div className="text-[11px] font-semibold text-[#F5B742] uppercase tracking-wide">
              Crown Hex Mode
            </div>
            <h3 className="font-display text-2xl font-bold text-[#ECE8DF]">Boss Siege</h3>
            <p className="text-sm text-[#A6AEC0] leading-relaxed">
              Fight through 12 escalating siege waves against armored bosses (plus Endless Tier scaling). Armor-piercing physical carries and magic Arcanists counter high-armor frontlines; place Vanguard and Mender units to sustain through AoE casts.
            </p>
          </div>
          <div className="card-surface rounded-xl p-5 space-y-2.5 border-[#36D399]/35">
            <div className="text-[11px] font-semibold text-[#36D399] uppercase tracking-wide">
              Banner Clash Mode
            </div>
            <h3 className="font-display text-2xl font-bold text-[#ECE8DF]">War Gauntlet</h3>
            <p className="text-sm text-[#A6AEC0] leading-relaxed">
              Clear 7 elite enemy lines. Place high-HP tanks with Garlic/Melon shields in the rightmost Lead Slot while protecting buffers and snipers behind them.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
