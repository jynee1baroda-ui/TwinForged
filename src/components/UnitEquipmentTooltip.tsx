import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Hammer, Shield, Sparkles, Swords } from 'lucide-react';
import { CHAMP_BY_ID, ITEMS, MAX_UNIT_ITEMS, RELIC_ITEMS, computeAuthoritativeUnitStats } from '../games/crownHex/data';
import { ItemId, StarRank } from '../games/crownHex/types';
import { BC_UNIT_BY_ID } from '../games/bannerClash/data';
import { BcPerk, BcUnitDef } from '../games/bannerClash/types';
import { usePlayer } from '../context/PlayerContext';
import { RARITY_MARKERS } from '../lib/preferences';
import { BEHAVIOR_PROFILES, getUnitBehaviorProfile } from '../lib/packageSystems';
import { FoodIcon, ItemIcon, UnitEmblem } from './UnitArt';

export interface CrownHexLoadoutTooltipProps {
  defId: string;
  star: number;
  items: ItemId[];
  itemStars?: number[];
  teamLabel?: 'Ally' | 'Enemy';
  children: React.ReactNode;
  className?: string;
}

function getItemRarity(id: ItemId) {
  if (RELIC_ITEMS.includes(id)) return RARITY_MARKERS.relic;
  if (ITEMS[id]?.isComponent) return RARITY_MARKERS.component;
  return RARITY_MARKERS.forged;
}

/**
 * Full unit + equipped/forged gear hover inspector for Crown Hex & Relic Blitz.
 * Displays base stats, total bonus stats from items, and every equipped item with its recipe.
 */
export const CrownHexLoadoutTooltip: React.FC<CrownHexLoadoutTooltipProps> = ({
  defId,
  star,
  items,
  itemStars,
  teamLabel = 'Ally',
  children,
  className = 'w-full h-full flex',
}) => {
  const { preferences } = usePlayer();
  const triggerRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const openTimer = useRef<number | null>(null);
  const closeTimer = useRef<number | null>(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });

  const def = CHAMP_BY_ID[defId];

  const scheduleOpen = () => {
    if (!preferences.showTooltips) return;
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    const delay = Math.min(220, preferences.motor.hoverDelayMs);
    if (delay <= 0) {
      setOpen(true);
      return;
    }
    if (openTimer.current) window.clearTimeout(openTimer.current);
    openTimer.current = window.setTimeout(() => setOpen(true), delay);
  };

  const scheduleClose = () => {
    if (openTimer.current) window.clearTimeout(openTimer.current);
    closeTimer.current = window.setTimeout(() => setOpen(false), 140);
  };

  useEffect(() => {
    return () => {
      if (openTimer.current) window.clearTimeout(openTimer.current);
      if (closeTimer.current) window.clearTimeout(closeTimer.current);
    };
  }, []);

  useLayoutEffect(() => {
    if (!open || !triggerRef.current || !tipRef.current) return;
    const tRect = triggerRef.current.getBoundingClientRect();
    const pRect = tipRef.current.getBoundingClientRect();
    const pad = 12;

    let left = tRect.right + 10;
    if (left + pRect.width > window.innerWidth - pad) {
      left = tRect.left - pRect.width - 10;
    }
    if (left < pad) {
      left = Math.max(pad, Math.min(window.innerWidth - pRect.width - pad, tRect.left));
    }

    let top = tRect.top + tRect.height / 2 - pRect.height / 2;
    top = Math.max(pad, Math.min(window.innerHeight - pRect.height - pad, top));
    setPos({ top, left });
  }, [open, defId, items.length, star]);

  if (!def || !preferences.showTooltips) return <>{children}</>;

  const safeStar = Math.max(1, Math.min(5, Math.round(star))) as StarRank;
  const authStats = computeAuthoritativeUnitStats(defId, safeStar, items, undefined, [], itemStars);
  const showShape = preferences.visual.nonColorMarkers;
  const hasForged = items.some((id) => !ITEMS[id]?.isComponent);

  return (
    <div
      ref={triggerRef}
      className={className}
      onMouseEnter={scheduleOpen}
      onMouseLeave={scheduleClose}
      onFocus={scheduleOpen}
      onBlur={scheduleClose}
    >
      {children}
      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={tipRef}
            role="tooltip"
            onMouseEnter={() => {
              if (closeTimer.current) window.clearTimeout(closeTimer.current);
            }}
            onMouseLeave={scheduleClose}
            style={{ top: pos.top, left: pos.left }}
            className="fixed z-[95] w-80 max-w-[calc(100vw-24px)] modal-frame rounded-xl p-3.5 text-left space-y-2.5 shadow-2xl pointer-events-auto"
          >
            {/* Header */}
            <div className="flex items-start gap-2.5">
              <UnitEmblem id={def.id} accent={def.accent} size={42} className="shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[#F2EEE4] truncate">{def.name}</span>
                  <span
                    className="font-mono text-[11px] font-bold shrink-0"
                    style={{
                      color:
                        teamLabel === 'Ally' ? 'var(--color-team-ally)' : 'var(--color-team-enemy)',
                    }}
                  >
                    {teamLabel === 'Ally' ? '▲' : '▼'}{' '}
                    {safeStar >= 4 ? `★${safeStar}` : '★'.repeat(safeStar)}
                  </span>
                </div>
                <div className="text-[11px] text-[#9BA8C7] mt-0.5 flex items-center gap-1.5 flex-wrap">
                  <span>{def.traits.join(' · ')}</span>
                  <span>·</span>
                  <span>Rng {def.range}</span>
                  <span>·</span>
                  <span
                    className="font-semibold"
                    style={{ color: BEHAVIOR_PROFILES[getUnitBehaviorProfile(def.id)].color }}
                  >
                    {BEHAVIOR_PROFILES[getUnitBehaviorProfile(def.id)].label}
                  </span>
                  {hasForged && (
                    <span className="text-[#F5B742] font-semibold">· Forged Gear</span>
                  )}
                </div>
              </div>
            </div>

            {/* Combined Authoritative Stats (Star Base + Gear Bonuses) */}
            <div className="grid grid-cols-4 gap-2 py-2 border-y border-white/10 font-mono text-[11px] tabular-nums">
              <div>
                <div className="text-[10px] text-[#7D8BA8] flex items-center gap-1">
                  <Shield size={10} /> HP
                </div>
                <div className="font-bold text-[#F2EEE4]">{authStats.maxHp}</div>
                {authStats.gearHp > 0 && (
                  <div className="text-[10px] text-[#36D399]">+{authStats.gearHp} gear</div>
                )}
              </div>
              <div>
                <div className="text-[10px] text-[#7D8BA8] flex items-center gap-1">
                  <Swords size={10} /> AD
                </div>
                <div className="font-bold text-[#F2EEE4]">{authStats.ad}</div>
                {authStats.gearAd > 0 && (
                  <div className="text-[10px] text-[#F5B742]">+{authStats.gearAd} gear</div>
                )}
              </div>
              <div>
                <div className="text-[10px] text-[#7D8BA8]">Armor</div>
                <div className="font-bold text-[#F2EEE4]">{authStats.armor}</div>
                {authStats.gearArmor > 0 && (
                  <div className="text-[10px] text-[#6C9CE6]">+{authStats.gearArmor} gear</div>
                )}
              </div>
              <div>
                <div className="text-[10px] text-[#7D8BA8]">AS</div>
                <div className="font-bold text-[#F2EEE4]">{authStats.as}</div>
                {authStats.gearAs > 0 && (
                  <div className="text-[10px] text-[#7CE8FF]">+{Math.round(authStats.gearAs * 100)}%</div>
                )}
              </div>
            </div>

            {/* Extra Aggregate Gear & Trait Bonuses */}
            {(authStats.gearSp > 0 ||
              authStats.critChance > 0.12 ||
              authStats.dodgeChance > 0 ||
              authStats.lifesteal > 0 ||
              authStats.thorns > 0 ||
              authStats.gearStartMana > 0) && (
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10px] font-mono text-[#7CECC2] tabular-nums">
                {authStats.gearSp > 0 && <span>+{Math.round(authStats.gearSp * 100)}% SP</span>}
                <span>{Math.round(authStats.critChance * 100)}% Crit</span>
                {authStats.dodgeChance > 0 && <span>{Math.round(authStats.dodgeChance * 100)}% Evade</span>}
                {authStats.lifesteal > 0 && <span>{Math.round(authStats.lifesteal * 100)}% Lifesteal</span>}
                {authStats.thorns > 0 && <span>+{authStats.thorns} Reflect</span>}
                {authStats.gearStartMana > 0 && <span>+{authStats.gearStartMana} Start Mana</span>}
              </div>
            )}

            {/* Ability */}
            <div className="text-[11px] text-[#C5CEE3] leading-snug">
              <span className="text-[#F5B742] font-semibold">{def.abilityName}:</span>{' '}
              {def.abilityDesc}
            </div>

            {/* Equipped Items & Forge Breakdown */}
            <div className="pt-2 border-t border-white/10 space-y-1.5">
              <div className="text-[10px] font-semibold text-[#F5B742] flex items-center gap-1.5">
                <Hammer size={11} />
                Equipped Gear ({items.length}/{MAX_UNIT_ITEMS})
              </div>
              {items.length === 0 ? (
                <div className="text-[11px] text-[#7D8BA8] leading-snug">
                  No gear equipped yet. Select or drag 2 base components onto this unit to forge an upgraded weapon!
                </div>
              ) : (
                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
                  {items.map((id, i) => {
                    const it = ITEMS[id];
                    if (!it) return null;
                    const rar = getItemRarity(id);
                    const isRelic = RELIC_ITEMS.includes(id);
                    const iStar = Math.max(1, Math.min(5, Math.round(itemStars?.[i] ?? 1)));
                    return (
                      <div
                        key={`${id}_${i}`}
                        className="flex items-start gap-2 rounded-lg bg-[#0B0E1A]/75 border border-white/10 p-2"
                      >
                        <div className="w-7 h-7 rounded-md bg-[#141A2E] border border-white/15 flex items-center justify-center shrink-0">
                          <ItemIcon id={it.id} size={16} color={it.color} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[11px] font-bold text-[#F2EEE4] truncate">
                              {it.name}
                              {iStar > 1 && (
                                <span className="ml-1 text-[#FFCB63] font-mono">★{iStar}</span>
                              )}
                            </span>
                            <span
                              className="text-[10px] font-semibold shrink-0"
                              style={{ color: rar.color }}
                            >
                              {showShape ? `${rar.shape} ` : ''}
                              {isRelic ? 'Relic' : it.isComponent ? 'Base' : 'Forged'}
                            </span>
                          </div>
                          <div className="text-[10px] text-[#C5CEE3] leading-snug">
                            {it.shortText}
                          </div>
                          {it.recipe && (
                            <div className="text-[10px] text-[#9BA8C7] mt-0.5 flex items-center gap-1">
                              <Sparkles size={9} className="text-[#F5B742] shrink-0" />
                              Forged: {ITEMS[it.recipe[0]]?.name} + {ITEMS[it.recipe[1]]?.name}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export interface BannerUnitTooltipProps {
  defId: string;
  atk: number;
  hp: number;
  level: number;
  perk: BcPerk;
  xpCurrent?: number;
  xpMax?: number;
  teamLabel?: 'Ally' | 'Enemy';
  children: React.ReactNode;
  className?: string;
}

const PERK_INFO: Record<
  BcPerk,
  { name: string; foodId: string; effect: string; color: string } | null
> = {
  none: null,
  honey: { name: 'Honey Shield', foodId: 'honey', effect: 'Summons a 1/1 Honey Bee when fainting.', color: '#F0BC5A' },
  garlic: { name: 'Garlic Armor', foodId: 'garlic', effect: 'Takes 2 less damage from every hit (min 1).', color: '#D7DEE8' },
  meat: { name: 'Meat Bone', foodId: 'meat', effect: '+5 bonus attack damage on every clash.', color: '#E06C75' },
  chili: { name: 'Chili Pepper', foodId: 'chili', effect: 'Deals 5 splash damage to the enemy behind the target.', color: '#E56D4C' },
  melon: { name: 'Melon Ward', foodId: 'melon', effect: 'Blocks up to 20 damage from the next hit taken.', color: '#54C28E' },
  horn: { name: 'War Horn', foodId: 'war_horn', effect: 'Rallies ALL allies +2/+1 at the start of battle.', color: '#F5B742' },
  pike: { name: 'Iron Pike', foodId: 'iron_pike', effect: '+4 attack and pierces through Garlic Armor.', color: '#A8B5C9' },
};

/**
 * Rich hover tooltip for Banner Clash squad units showing stats, ability, XP, and active perk/food bonus.
 */
export const BannerUnitTooltip: React.FC<BannerUnitTooltipProps> = ({
  defId,
  atk,
  hp,
  level,
  perk,
  xpCurrent,
  xpMax,
  teamLabel = 'Ally',
  children,
  className = 'inline-flex',
}) => {
  const { preferences } = usePlayer();
  const triggerRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const openTimer = useRef<number | null>(null);
  const closeTimer = useRef<number | null>(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });

  const def: BcUnitDef | undefined = BC_UNIT_BY_ID[defId];

  const scheduleOpen = () => {
    if (!preferences.showTooltips) return;
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    const delay = Math.min(200, preferences.motor.hoverDelayMs);
    if (delay <= 0) {
      setOpen(true);
      return;
    }
    if (openTimer.current) window.clearTimeout(openTimer.current);
    openTimer.current = window.setTimeout(() => setOpen(true), delay);
  };

  const scheduleClose = () => {
    if (openTimer.current) window.clearTimeout(openTimer.current);
    closeTimer.current = window.setTimeout(() => setOpen(false), 120);
  };

  useEffect(() => {
    return () => {
      if (openTimer.current) window.clearTimeout(openTimer.current);
      if (closeTimer.current) window.clearTimeout(closeTimer.current);
    };
  }, []);

  useLayoutEffect(() => {
    if (!open || !triggerRef.current || !tipRef.current) return;
    const tRect = triggerRef.current.getBoundingClientRect();
    const pRect = tipRef.current.getBoundingClientRect();
    const pad = 12;

    let left = tRect.left + tRect.width / 2 - pRect.width / 2;
    left = Math.max(pad, Math.min(window.innerWidth - pRect.width - pad, left));

    let top = tRect.top - pRect.height - 10;
    if (top < pad) {
      top = Math.min(window.innerHeight - pRect.height - pad, tRect.bottom + 10);
    }
    setPos({ top, left });
  }, [open, defId, atk, hp, level, perk]);

  if (!def || !preferences.showTooltips) return <>{children}</>;

  const perkInfo = PERK_INFO[perk];

  return (
    <div
      ref={triggerRef}
      className={className}
      onMouseEnter={scheduleOpen}
      onMouseLeave={scheduleClose}
      onFocus={scheduleOpen}
      onBlur={scheduleClose}
    >
      {children}
      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={tipRef}
            role="tooltip"
            onMouseEnter={() => {
              if (closeTimer.current) window.clearTimeout(closeTimer.current);
            }}
            onMouseLeave={scheduleClose}
            style={{ top: pos.top, left: pos.left }}
            className="fixed z-[95] w-72 max-w-[calc(100vw-24px)] modal-frame rounded-xl p-3.5 text-left space-y-2 shadow-2xl pointer-events-auto"
          >
            <div className="flex items-start gap-2.5">
              <UnitEmblem id={def.id} accent={def.accent} size={40} className="shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[#F2EEE4] truncate">{def.name}</span>
                  <span
                    className="font-mono text-[11px] font-bold shrink-0"
                    style={{
                      color:
                        teamLabel === 'Ally' ? 'var(--color-team-ally)' : 'var(--color-team-enemy)',
                    }}
                  >
                    {teamLabel === 'Ally' ? '▲' : '▼'} Lv{level}
                  </span>
                </div>
                <div className="text-[11px] text-[#9BA8C7] mt-0.5 font-mono tabular-nums">
                  ATK {atk} · HP {hp}
                  {xpCurrent !== undefined && xpMax !== undefined && level < 3 && (
                    <> · XP {xpCurrent}/{xpMax}</>
                  )}
                </div>
              </div>
            </div>

            <div className="text-[11px] text-[#C5CEE3] leading-snug pt-1.5 border-t border-white/10">
              <span className="text-[#F5B742] font-semibold">{def.trigger}:</span>{' '}
              {def.abilityDesc}
            </div>

            <div className="pt-1.5 border-t border-white/10">
              <div className="text-[10px] font-semibold text-[#F5B742] mb-1">Active Perk &amp; Gear</div>
              {perkInfo ? (
                <div className="flex items-start gap-2 rounded-lg bg-[#0B0E1A]/75 border border-white/10 p-2">
                  <FoodIcon id={perkInfo.foodId} size={20} color={perkInfo.color} className="shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold" style={{ color: perkInfo.color }}>
                      {perkInfo.name}
                    </div>
                    <div className="text-[10px] text-[#C5CEE3] leading-snug">
                      {perkInfo.effect}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-[11px] text-[#7D8BA8] leading-snug">
                  No perk equipped. Buy a provision (Honey, Garlic, Meat, Chili, Melon, Pike) and click this unit to attach it.
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
