import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, Sparkles } from 'lucide-react';
import { ITEMS, MAX_ITEM_STAR, RELIC_ITEMS, getItemStarMultiplier } from '../games/crownHex/data';
import { ItemId } from '../games/crownHex/types';
import { RARITY_MARKERS } from '../lib/preferences';
import { usePlayer } from '../context/PlayerContext';
import { ItemIcon } from './UnitArt';

interface ItemTooltipProps {
  itemId: ItemId;
  itemStar?: number;
  compareItemId?: ItemId | null;
  compareItemStar?: number;
  contextLabel?: string;
  children: React.ReactNode;
}

function getNumericStats(id: ItemId, itemStar = 1): Record<string, number> {
  const it = ITEMS[id];
  if (!it) return {};
  const mult = getItemStarMultiplier(itemStar);
  return {
    AD: Math.round((it.stats.ad ?? 0) * mult),
    HP: Math.round((it.stats.hp ?? 0) * mult),
    Armor: Math.round((it.stats.armor ?? 0) * mult),
    AS: Math.round((it.stats.as ?? 0) * mult * 100),
    SP: Math.round((it.stats.sp ?? 0) * mult * 100),
    Crit: Math.round((it.stats.crit ?? 0) * (1 + (mult - 1) * 0.45) * 100),
    Lifesteal: Math.round((it.stats.lifesteal ?? 0) * (1 + (mult - 1) * 0.35) * 100),
    Thorns: Math.round((it.stats.thorns ?? 0) * mult),
    Mana: Math.round((it.stats.startMana ?? 0) * (1 + (mult - 1) * 0.4)),
  };
}

function getUpgradesFrom(componentId: ItemId): ItemId[] {
  return (Object.keys(ITEMS) as ItemId[]).filter((k) => {
    const rec = ITEMS[k].recipe;
    return rec && (rec[0] === componentId || rec[1] === componentId);
  });
}

function getRarity(id: ItemId) {
  if (RELIC_ITEMS.includes(id)) return RARITY_MARKERS.relic;
  if (ITEMS[id]?.isComponent) return RARITY_MARKERS.component;
  return RARITY_MARKERS.forged;
}

export const ItemTooltip: React.FC<ItemTooltipProps> = ({
  itemId,
  itemStar = 1,
  compareItemId,
  compareItemStar = 1,
  contextLabel,
  children,
}) => {
  const { preferences } = usePlayer();
  const triggerRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const openTimer = useRef<number | null>(null);
  const closeTimer = useRef<number | null>(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });

  const safeStar = Math.max(1, Math.min(MAX_ITEM_STAR, Math.round(itemStar)));
  const safeCompStar = Math.max(1, Math.min(MAX_ITEM_STAR, Math.round(compareItemStar)));
  const item = ITEMS[itemId];
  const compareItem =
    compareItemId && (compareItemId !== itemId || safeCompStar !== safeStar)
      ? ITEMS[compareItemId]
      : null;

  const scheduleOpen = () => {
    if (!preferences.showTooltips) return;
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    const delay = preferences.motor.hoverDelayMs;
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
  }, [open, itemId, safeStar, compareItemId, safeCompStar]);

  if (!item || !preferences.showTooltips) return <>{children}</>;

  const rarity = getRarity(itemId);
  const mult = getItemStarMultiplier(safeStar);
  const stats = getNumericStats(itemId, safeStar);
  const compStats = compareItem ? getNumericStats(compareItem.id, safeCompStar) : null;
  const upgrades = item.isComponent ? getUpgradesFrom(itemId).slice(0, 4) : [];
  const showShape = preferences.visual.nonColorMarkers;
  const isFav = preferences.qol.favoriteItems.includes(itemId);
  const isLocked = preferences.qol.lockedItems.includes(itemId);

  const statRows = Object.entries(stats).filter(
    ([k, val]) => val !== 0 || (compStats && compStats[k] !== 0)
  );

  return (
    <div
      ref={triggerRef}
      className="inline-flex"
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
            className="fixed z-[90] w-72 modal-frame rounded-xl p-3.5 text-left space-y-2.5 shadow-2xl pointer-events-none"
            onMouseDown={() => setOpen(false)}
          >
            {/* Header */}
            <div className="flex items-start gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-[#20150D] border border-[#7A5028]/70 shadow-inner flex items-center justify-center shrink-0">
                <ItemIcon id={item.id} size={26} color={item.color} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[#F2EEE4] truncate">
                    {isFav ? '★ ' : ''}
                    {item.name}
                    {safeStar > 1 && (
                      <span className="ml-1.5 font-mono text-[11px] font-bold text-[#FFCB63]">
                        ★{safeStar}
                      </span>
                    )}
                  </span>
                  <span className="font-mono text-[10px] text-[#9BA8C7] shrink-0">
                    iLvl {rarity.ilvl}
                  </span>
                </div>
                <div className="flex items-center gap-2 mt-0.5 text-[11px] flex-wrap">
                  <span className="font-semibold" style={{ color: rarity.color }}>
                    {showShape ? `${rarity.shape} ` : ''}
                    {rarity.label}
                  </span>
                  {safeStar > 1 && (
                    <span className="font-mono text-[10px] text-[#7CECC2]">
                      ×{mult.toFixed(2).replace(/\.00$/, '')} tempered
                    </span>
                  )}
                  {isLocked && <span className="text-[#F5B742]">[LOCKED]</span>}
                  {contextLabel && <span className="text-[#9BA8C7]">· {contextLabel}</span>}
                </div>
              </div>
            </div>

            {/* Stat breakdown + comparison delta */}
            {statRows.length > 0 && (
              <div className="space-y-1 py-2 border-y border-white/10 font-mono text-[11px]">
                {statRows.map(([k, val]) => {
                  const pct = k === 'AS' || k === 'SP' || k === 'Crit' || k === 'Lifesteal';
                  const delta = compStats ? val - (compStats[k] ?? 0) : null;
                  return (
                    <div key={k} className="flex items-center justify-between gap-2 tabular-nums">
                      <span className="text-[#9BA8C7]">{k}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-[#F2EEE4] font-semibold">
                          {val > 0 ? `+${val}${pct ? '%' : ''}` : `0${pct ? '%' : ''}`}
                        </span>
                        {delta !== null && delta !== 0 && (
                          <span
                            className="text-[10px] font-bold"
                            style={{
                              color: delta > 0 ? 'var(--color-stat-pos)' : 'var(--color-stat-neg)',
                            }}
                          >
                            ({delta > 0 ? `▲ +${delta}` : `▼ ${delta}`}
                            {pct ? '%' : ''})
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Effect description */}
            <div className="text-xs text-[#D2D8E4] leading-snug flex items-start gap-1.5">
              <Sparkles size={12} className="shrink-0 mt-0.5 text-[#F5B742]" aria-hidden="true" />
              <span>{item.shortText}</span>
            </div>

            {/* Recipe source */}
            {item.recipe && (
              <div className="pt-1.5 border-t border-white/8 text-[11px] text-[#9BA8C7] flex items-center gap-1.5 flex-wrap">
                <span className="font-semibold text-[#D2D8E4]">Recipe:</span>
                <span>{ITEMS[item.recipe[0]]?.name}</span>
                <span>+</span>
                <span>{ITEMS[item.recipe[1]]?.name}</span>
              </div>
            )}

            {/* Upgrades into (for components) */}
            {upgrades.length > 0 && (
              <div className="pt-1.5 border-t border-white/8 space-y-1">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-[#F5B742]">
                  Forges Into
                </div>
                <div className="space-y-0.5">
                  {upgrades.map((uid) => (
                    <div key={uid} className="text-[11px] text-[#C5CEE3] flex items-center gap-1.5">
                      <ArrowRight size={10} className="text-[#F5B742] shrink-0" aria-hidden="true" />
                      <span className="truncate">{ITEMS[uid]?.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {compareItem && (
              <div className="pt-1 text-[10px] text-[#7D8BA8]">
                Compared against: <span className="text-[#D2D8E4]">{compareItem.name}</span>
              </div>
            )}
          </div>,
          document.body
        )}
    </div>
  );
};
