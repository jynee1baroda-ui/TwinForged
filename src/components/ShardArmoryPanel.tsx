import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, Crown, Lock, Palette, Play, RotateCcw, Sparkles, Swords } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { ASSETS } from '../lib/assets';
import { sfx } from '../lib/audio';
import {
  ALL_COSMETICS,
  AnyCosmeticId,
  BOARD_THEMES,
  CosmeticCategory,
  CosmeticDef,
  PEDESTAL_SEALS,
  VICTORY_STAMPS,
  getBoardTheme,
  getPedestalSeal,
  getVictoryStamp,
  normalizeUnlockedCosmetics,
} from '../lib/cosmetics';
import { BoardThemeBackdrop } from './BoardThemeBackdrop';
import { UnitEmblem } from './UnitArt';
import { ChampionPedestal, VictoryStampBanner } from './VictoryStampBanner';

const CATEGORY_TABS: { id: 'all' | CosmeticCategory; label: string; count: number }[] = [
  { id: 'all', label: 'All Cosmetics', count: ALL_COSMETICS.length },
  { id: 'boardTheme', label: 'Board Themes', count: BOARD_THEMES.length },
  { id: 'pedestalSeal', label: 'Pedestal Seals', count: PEDESTAL_SEALS.length },
  { id: 'victoryStamp', label: 'Victory Stamps', count: VICTORY_STAMPS.length },
];

interface ShardArmoryPanelProps {
  onReturnToLobby?: () => void;
}

const SHOWCASE_HEROES: { id: 'bastion_paladin' | 'iron_guard' | 'oak_archer' | 'ember_witch'; label: string }[] = [
  { id: 'bastion_paladin', label: 'Paladin' },
  { id: 'iron_guard', label: 'Guard' },
  { id: 'oak_archer', label: 'Archer' },
  { id: 'ember_witch', label: 'Pyromancer' },
];

export const ShardArmoryPanel: React.FC<ShardArmoryPanelProps> = ({ onReturnToLobby }) => {
  const { progression, preferences, unlockCosmetic, equipCosmetic } = usePlayer();
  const [catFilter, setCatFilter] = useState<'all' | CosmeticCategory>('all');
  const [showcaseHeroId, setShowcaseHeroId] = useState<'bastion_paladin' | 'iron_guard' | 'oak_archer' | 'ember_witch'>('bastion_paladin');
  const [previewOverride, setPreviewOverride] = useState<{
    boardTheme?: string;
    pedestalSeal?: string;
    victoryStamp?: string;
  }>({});
  const [stampReplayTick, setStampReplayTick] = useState(0);
  const [dioramaSlamTick, setDioramaSlamTick] = useState(0);
  const [showDioramaSlam, setShowDioramaSlam] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const slamTimerRef = useRef<number | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (slamTimerRef.current) window.clearTimeout(slamTimerRef.current);
      if (feedbackTimerRef.current) window.clearTimeout(feedbackTimerRef.current);
    };
  }, []);

  const unlockedList = useMemo(
    () => normalizeUnlockedCosmetics(preferences.qol.unlockedCosmetics),
    [preferences.qol.unlockedCosmetics]
  );
  const unlockedSet = useMemo(() => new Set<string>(unlockedList), [unlockedList]);
  const equipped = preferences.qol.equippedCosmetics;

  const activeBoard = getBoardTheme(previewOverride.boardTheme ?? equipped.boardTheme);
  const activeSeal = getPedestalSeal(previewOverride.pedestalSeal ?? equipped.pedestalSeal);
  const activeStamp = getVictoryStamp(previewOverride.victoryStamp ?? equipped.victoryStamp);
  const hasPreviewOverride = Boolean(
    (previewOverride.boardTheme && previewOverride.boardTheme !== equipped.boardTheme) ||
      (previewOverride.pedestalSeal && previewOverride.pedestalSeal !== equipped.pedestalSeal) ||
      (previewOverride.victoryStamp && previewOverride.victoryStamp !== equipped.victoryStamp)
  );

  const visibleItems = useMemo(() => {
    if (catFilter === 'all') return ALL_COSMETICS;
    return ALL_COSMETICS.filter((c) => c.category === catFilter);
  }, [catFilter]);

  const unlockedCount = unlockedList.length;
  const unlockPct = Math.round((unlockedCount / Math.max(1, ALL_COSMETICS.length)) * 100);

  const flash = (kind: 'ok' | 'err', text: string) => {
    if (feedbackTimerRef.current) window.clearTimeout(feedbackTimerRef.current);
    setFeedback({ kind, text });
    feedbackTimerRef.current = window.setTimeout(() => setFeedback(null), 3000);
  };

  const triggerDioramaSlam = () => {
    if (slamTimerRef.current) window.clearTimeout(slamTimerRef.current);
    setShowDioramaSlam(true);
    setDioramaSlamTick((t) => t + 1);
    setStampReplayTick((t) => t + 1);
    slamTimerRef.current = window.setTimeout(() => setShowDioramaSlam(false), 2400);
  };

  const handlePreview = (item: CosmeticDef) => {
    sfx.click();
    setPreviewOverride((prev) => ({
      ...prev,
      [item.category]: item.id,
    }));
    if (item.category === 'victoryStamp') {
      triggerDioramaSlam();
    }
  };

  const handleUnlock = (item: CosmeticDef) => {
    const res = unlockCosmetic(item.id);
    if (!res.ok) {
      sfx.error();
      flash('err', res.error ?? 'Not enough Shards.');
      return;
    }
    sfx.merge();
    setPreviewOverride((prev) => ({
      ...prev,
      [item.category]: item.id,
    }));
    if (item.category === 'victoryStamp') {
      triggerDioramaSlam();
    }
    flash('ok', `Unlocked & equipped ${item.name} across all arenas.`);
  };

  const handleEquip = (item: CosmeticDef) => {
    const res = equipCosmetic(item.category, item.id as AnyCosmeticId);
    if (!res.ok) {
      sfx.error();
      flash('err', res.error ?? 'Unable to equip.');
      return;
    }
    sfx.buy();
    setPreviewOverride((prev) => ({
      ...prev,
      [item.category]: item.id,
    }));
    if (item.category === 'victoryStamp') {
      triggerDioramaSlam();
    }
    flash('ok', `Equipped ${item.name} across Crown Hex, 2v2 Co-op, Banner Clash & Relic Blitz.`);
  };

  return (
    <div className="space-y-4">
      <div className="panel-surface rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {onReturnToLobby && (
            <button
              type="button"
              onClick={onReturnToLobby}
              className="p-2 rounded-lg bg-[#141A2E] border border-white/12 hover:border-[#F5B742]/60 text-[#F2EEE4] cursor-pointer transition-colors"
              aria-label="Back to lobby"
              title="Back to Arena Lobby"
            >
              <ArrowLeft size={16} />
            </button>
          )}
          <img
            src={ASSETS.crestTwinforge}
            alt="Twinforge Armory emblem"
            referrerPolicy="no-referrer"
            onError={(e) => {
              e.currentTarget.style.opacity = '0';
            }}
            className="w-9 h-9 rounded-lg object-cover border border-[#F5B742]/45 shrink-0"
          />
          <div>
            <h2 className="font-display text-xl font-bold text-[#FFF4DC] leading-none">
              Shard Cosmetic Armory
            </h2>
            <div className="text-[11px] text-[#9BA8C7] mt-0.5 inline-flex items-center gap-1.5">
              <Palette size={12} className="text-[#F5C758]" />
              Applied Across Crown Hex, 2v2 Co-op, Banner Clash &amp; Relic Blitz
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4 shrink-0 text-right">
          <div>
            <div className="text-[10px] text-[#9BA8C7] font-mono uppercase">Available Shards</div>
            <div className="font-mono text-xl font-bold text-[#7CECC2] tabular-nums">
              {progression.shards}
            </div>
          </div>
          <div className="h-8 w-px bg-white/12" aria-hidden="true" />
          <div>
            <div className="text-[10px] text-[#9BA8C7] font-mono uppercase">Unlocked</div>
            <div className="font-mono text-xl font-bold text-[#F5C758] tabular-nums">
              {unlockedCount}/{ALL_COSMETICS.length}
            </div>
          </div>
        </div>
      </div>

      {/* Live Interactive Battlefield Diorama */}
      <div className="panel-surface rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-bold text-[#FFF4DC]">
              Customize War Tables, Pedestal Seals &amp; Victory Stamps
            </h3>
            <p className="text-xs text-[#B8C4DE] mt-0.5">
              Preview any board, seal, or stamp live on the war table below. Unlocking or equipping updates every arena immediately.
            </p>
          </div>
        </div>

        <div className="h-1.5 rounded-full bg-[#0B0E1A] border border-white/10 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#E7B04B] via-[#F5C758] to-[#36D399] transition-all duration-300"
            style={{ width: `${unlockPct}%` }}
          />
        </div>

        {/* Live Interactive Battlefield Diorama */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div
            className={`lg:col-span-7 relative rounded-2xl overflow-hidden border p-4 flex flex-col justify-between gap-3 min-h-[248px] ${activeBoard.frameClass}`}
          >
            <BoardThemeBackdrop
              themeId={activeBoard.id}
              defaultBgUrl={ASSETS.crownHexArenaBg}
              defaultAlt={`${activeBoard.name} live arena preview`}
              overlayClassName="bg-[#0B0E14]/25"
              compact
            />

            <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="font-semibold text-[#FFF4DC] drop-shadow-sm">
                Live Battlefield Stage ·{' '}
                <strong style={{ color: activeBoard.primaryColor }}>{activeBoard.name}</strong>
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    sfx.merge();
                    triggerDioramaSlam();
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[#141926]/88 hover:bg-[#1D263A] border border-[#E7B04B]/45 text-[10px] font-semibold text-[#FFE9AA] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Swords size={11} />
                  Test Victory Slam
                </button>
                {hasPreviewOverride && (
                  <button
                    type="button"
                    onClick={() => {
                      sfx.click();
                      setPreviewOverride({});
                      setStampReplayTick((t) => t + 1);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-black/60 hover:bg-black/80 border border-white/20 text-[10px] text-[#E4E9F2] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw size={10} />
                    Reset to Equipped
                  </button>
                )}
              </div>
            </div>

            {/* Miniature 4x2 Arena Row Pair */}
            <div className="relative z-10 grid grid-cols-4 gap-2 max-w-[360px] mx-auto w-full my-1">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={`enemy_${idx}`}
                  className={`h-13 rounded-xl border border-[#8C4552]/45 bg-[#21151B]/55 backdrop-blur-[1px] flex items-center justify-center ${activeBoard.enemyTileClass}`}
                >
                  {idx === 1 && <UnitEmblem id="stone_bruiser" accent="#F2645D" size={30} />}
                  {idx === 2 && <UnitEmblem id="ember_witch" accent="#F58549" size={28} />}
                </div>
              ))}
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={`ally_${idx}`}
                  className={`h-15 rounded-xl border border-[#34A87F]/45 bg-[#141E26]/65 backdrop-blur-[1px] flex items-center justify-center ${activeBoard.allyTileClass}`}
                >
                  {idx === 0 && (
                    <ChampionPedestal sealId={activeSeal.id} size="md">
                      <UnitEmblem id="iron_guard" accent="#36D399" size={30} />
                    </ChampionPedestal>
                  )}
                  {idx === 1 && (
                    <ChampionPedestal sealId={activeSeal.id} size="md">
                      <UnitEmblem id={showcaseHeroId} accent={activeSeal.primaryColor} size={32} />
                    </ChampionPedestal>
                  )}
                  {idx === 2 && (
                    <ChampionPedestal sealId={activeSeal.id} size="md">
                      <UnitEmblem id="oak_archer" accent="#F5C758" size={30} />
                    </ChampionPedestal>
                  )}
                </div>
              ))}
            </div>

            {/* Victory Slam Overlay right onto the battle diorama */}
            {showDioramaSlam && (
              <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-black/35 backdrop-blur-[1px]">
                <VictoryStampBanner
                  stampId={activeStamp.id}
                  size="md"
                  animateKey={`slam_${activeStamp.id}_${dioramaSlamTick}`}
                />
              </div>
            )}

            <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#DCE3F0] drop-shadow-sm">
              <span>
                Seal: <strong style={{ color: activeSeal.primaryColor }}>{activeSeal.name}</strong>
              </span>
              <span>
                Stamp: <strong style={{ color: activeStamp.primaryColor }}>{activeStamp.name}</strong>
              </span>
            </div>
          </div>

          {/* Victory Stamp Crest Plaque */}
          <div className="lg:col-span-5 oaken-plaque rounded-2xl p-4 flex flex-col items-center justify-between text-center gap-3">
            <div className="w-full flex items-center justify-between text-[11px]">
              <span className="font-semibold text-[#F5C758] inline-flex items-center gap-1.5">
                <Crown size={13} />
                Heraldic Victory Stamp
              </span>
              <button
                type="button"
                onClick={() => {
                  sfx.merge();
                  setStampReplayTick((t) => t + 1);
                }}
                className="px-2.5 py-1 rounded-lg bg-[#1D2542] hover:bg-[#273259] border border-[#E7B04B]/45 text-[10px] font-semibold text-[#FFF4DC] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Play size={10} />
                Replay Crest
              </button>
            </div>

            <div className="relative w-full py-3 min-h-[128px] rounded-xl bg-[#0D1017]/80 border border-white/8 flex items-center justify-center overflow-hidden">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-30"
                style={{
                  background: `radial-gradient(circle at 50% 45%, ${activeStamp.primaryColor}55 0%, transparent 65%)`,
                }}
              />
              <VictoryStampBanner
                stampId={activeStamp.id}
                size="md"
                animateKey={`plaque_${activeStamp.id}_${stampReplayTick}`}
              />
            </div>

            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-[#FFF4DC]">{activeStamp.name}</div>
              <div className="text-[11px] text-[#B8A78D] leading-snug">{activeStamp.description}</div>
            </div>
          </div>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`px-4 py-2.5 rounded-xl text-xs font-medium border ${
            feedback.kind === 'ok'
              ? 'bg-[#36D399]/14 border-[#36D399]/45 text-[#7CECC2]'
              : 'bg-[#F2645D]/14 border-[#F2645D]/45 text-[#FFA8A4]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Category Filter Tabs & Hero Seal Model Selector */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {CATEGORY_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                sfx.parchment();
                setCatFilter(t.id);
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border whitespace-nowrap cursor-pointer transition-colors ${
                catFilter === t.id
                  ? 'bg-[#F5C758] text-[#140E08] border-[#F5C758]'
                  : 'bg-[#141A2E] border-white/12 text-[#C5CEE3] hover:text-[#FFF4DC]'
              }`}
            >
              {t.label} ({t.count})
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 text-[11px] text-[#B8A78D]">
          <span className="font-mono uppercase tracking-wider text-[10px]">Seal Model:</span>
          {SHOWCASE_HEROES.map((hero) => (
            <button
              key={hero.id}
              type="button"
              onClick={() => {
                sfx.click();
                setShowcaseHeroId(hero.id);
              }}
              className={`px-2 py-1 rounded-lg border text-[11px] font-medium cursor-pointer transition-colors ${
                showcaseHeroId === hero.id
                  ? 'bg-[#26324F] border-[#7CE8FF]/70 text-[#FFF4DC]'
                  : 'bg-[#111524] border-white/10 text-[#9BA8C7] hover:text-[#FFF4DC]'
              }`}
            >
              {hero.label}
            </button>
          ))}
        </div>
      </div>

      {/* Cosmetic Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {visibleItems.map((item) => {
          const isUnlocked = unlockedSet.has(item.id);
          const isEquipped = equipped[item.category] === item.id;
          const isPreviewing = previewOverride[item.category] === item.id;
          const canAfford = progression.shards >= item.shardCost;
          const categoryLabel =
            item.category === 'boardTheme'
              ? 'Board Theme'
              : item.category === 'pedestalSeal'
              ? 'Pedestal Seal'
              : 'Victory Stamp';

          return (
            <div
              key={item.id}
              className={`rounded-2xl p-4 flex flex-col justify-between gap-3 transition-all ${
                isEquipped
                  ? 'oaken-frame-ornate'
                  : isPreviewing
                  ? 'oaken-plaque border-[#7CE8FF]/65 shadow-[0_0_24px_rgba(124,232,255,0.14)]'
                  : isUnlocked
                  ? 'oaken-plaque border-[#58E0AC]/35'
                  : 'oaken-plaque'
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] font-mono uppercase tracking-wider flex items-center gap-1.5">
                      <span className="font-bold" style={{ color: item.primaryColor }}>
                        {categoryLabel}
                      </span>
                      <span className="text-[#6F6454]">·</span>
                      <span className="text-[#B8A78D] tabular-nums">
                        {item.isStarter ? 'Starter' : `${item.shardCost} Shards`}
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-bold text-[#FFF4DC] truncate mt-0.5">
                      {item.name}
                    </h3>
                    <div className="text-[11px] text-[#CBBBA0]">{item.subtitle}</div>
                  </div>
                  {isEquipped ? (
                    <span className="px-2 py-0.5 rounded-full oaken-wax-seal text-[10px] font-bold text-[#FFE9AA] shrink-0 inline-flex items-center gap-1">
                      <Check size={10} />
                      Equipped
                    </span>
                  ) : isUnlocked ? (
                    <span className="text-[11px] font-mono font-semibold text-[#7CECC2] shrink-0 pt-0.5">
                      Owned
                    </span>
                  ) : (
                    <span className="text-[11px] font-mono font-semibold text-[#F5C758] shrink-0 tabular-nums inline-flex items-center gap-1 pt-0.5">
                      <Lock size={10} />
                      {item.shardCost}S
                    </span>
                  )}
                </div>

                {/* Rich Artwork Showcase Swatch (zero blank gradient rectangles) */}
                <div className="relative rounded-xl bg-[#0B0E1A]/85 border border-white/10 overflow-hidden flex items-center justify-center min-h-[106px]">
                  {item.category === 'boardTheme' && (
                    <div className={`relative w-full h-[106px] border ${item.frameClass} overflow-hidden flex items-center justify-center`}>
                      <img
                        src={item.boardBgUrl ?? ASSETS.crownHexArenaBg}
                        alt={`${item.name} board texture`}
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          e.currentTarget.style.opacity = '0';
                        }}
                        className="absolute inset-0 w-full h-full object-cover opacity-90"
                      />
                      <div className="absolute inset-0 bg-black/22" />
                      <div className="relative z-10 grid grid-cols-3 gap-2">
                        <span className={`w-9 h-9 rounded-lg border border-white/20 backdrop-blur-[1px] ${item.enemyTileClass}`} />
                        <span className={`w-9 h-9 rounded-lg border border-white/25 backdrop-blur-[1px] flex items-center justify-center ${item.allyTileClass}`}>
                          <UnitEmblem id="iron_guard" accent={item.primaryColor} size={22} />
                        </span>
                        <span className={`w-9 h-9 rounded-lg border border-white/25 backdrop-blur-[1px] ${item.allyTileClass}`} />
                      </div>
                    </div>
                  )}
                  {item.category === 'pedestalSeal' && (
                    <div className="relative w-full h-[122px] flex items-center justify-center overflow-hidden group/seal">
                      {item.sealArtUrl && (
                        <>
                          <img
                            src={item.sealArtUrl}
                            alt={`${item.name} medallion texture`}
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              e.currentTarget.style.opacity = '0';
                            }}
                            className="absolute inset-0 w-full h-full object-cover opacity-45 scale-110 group-hover/seal:scale-120 group-hover/seal:opacity-65 transition-all duration-500"
                          />
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0"
                            style={{
                              background: `radial-gradient(circle at 50% 50%, ${item.primaryColor}33 0%, rgba(11, 14, 24, 0.84) 78%)`,
                            }}
                          />
                        </>
                      )}
                      <div className="relative z-10 flex items-center gap-6">
                        <ChampionPedestal sealId={item.id} size="lg">
                          <UnitEmblem id={showcaseHeroId} accent={item.primaryColor} size={40} />
                        </ChampionPedestal>
                        <ChampionPedestal sealId={item.id} size="md">
                          <UnitEmblem
                            id={showcaseHeroId === 'oak_archer' ? 'bastion_paladin' : 'oak_archer'}
                            accent={item.secondaryColor}
                            size={30}
                          />
                        </ChampionPedestal>
                      </div>
                    </div>
                  )}
                  {item.category === 'victoryStamp' && (
                    <div className="relative w-full h-[122px] flex items-center justify-center overflow-hidden">
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 opacity-30"
                        style={{
                          background: `radial-gradient(circle at 50% 45%, ${item.primaryColor}50 0%, transparent 65%)`,
                        }}
                      />
                      <div className="scale-[0.76] origin-center">
                        <VictoryStampBanner stampId={item.id} size="md" showParticles={false} />
                      </div>
                    </div>
                  )}
                </div>

                {item.effectTag && (
                  <div className="text-[11px] font-mono text-[#E7D8BE]/90 truncate" title={item.effectTag}>
                    {item.effectTag}
                  </div>
                )}
                <p className="text-xs text-[#B8A78D] leading-snug">{item.description}</p>
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-white/8">
                <button
                  type="button"
                  onClick={() => handlePreview(item)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                    isPreviewing
                      ? 'bg-[#17283A] border-[#7CE8FF]/65 text-[#B8F0FF]'
                      : 'bg-[#141A2E] hover:bg-[#1E2744] border-white/15 text-[#D2D8E4]'
                  }`}
                >
                  {isPreviewing ? 'Previewing' : 'Preview'}
                </button>
                {isEquipped ? (
                  <button
                    type="button"
                    disabled
                    className="flex-1 py-1.5 px-3 rounded-lg bg-[#36D399]/14 border border-[#36D399]/40 text-xs font-semibold text-[#7CECC2] cursor-default whitespace-nowrap"
                  >
                    Active Now
                  </button>
                ) : isUnlocked ? (
                  <button
                    type="button"
                    onClick={() => handleEquip(item)}
                    className="flex-1 py-1.5 px-3 rounded-lg retro-cta text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Equip Style
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleUnlock(item)}
                    disabled={!canAfford}
                    className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                      canAfford
                        ? 'retro-cta cursor-pointer'
                        : 'bg-[#17120E] border border-white/10 text-[#877B68] cursor-not-allowed'
                    }`}
                    title={
                      canAfford
                        ? `Spend ${item.shardCost} Shards to unlock & equip`
                        : `Need ${item.shardCost - progression.shards} more Shards`
                    }
                  >
                    <Sparkles size={12} />
                    Unlock ({item.shardCost}S)
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
