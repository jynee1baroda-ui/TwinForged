import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CHAMPIONS, getTraitTierIndex } from '../games/crownHex/data';
import { TraitDef } from '../games/crownHex/types';
import { usePlayer } from '../context/PlayerContext';
import { TraitIcon, UnitEmblem } from './UnitArt';

export interface TraitTooltipProps {
  trait: TraitDef;
  count: number;
  ownedDefIds?: string[];
  children: React.ReactNode;
  className?: string;
}

export const TraitTooltip: React.FC<TraitTooltipProps> = ({
  trait,
  count,
  ownedDefIds = [],
  children,
  className = 'block w-full min-w-0',
}) => {
  const { preferences } = usePlayer();
  const triggerRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const openTimer = useRef<number | null>(null);
  const closeTimer = useRef<number | null>(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });

  const scheduleOpen = () => {
    if (!preferences.showTooltips) return;
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    const delay = Math.min(180, preferences.motor.hoverDelayMs);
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
  }, [open, trait.id, count]);

  if (!preferences.showTooltips) return <>{children}</>;

  const tierIdx = getTraitTierIndex(trait.id, count);
  const nextThreshold = trait.thresholds.find((t) => count < t);
  const matchingChamps = CHAMPIONS.filter((c) => !c.isCreep && c.traits.includes(trait.id));
  const ownedSet = new Set(ownedDefIds);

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
              <div
                className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border"
                style={{
                  backgroundColor: `${trait.color}22`,
                  borderColor: `${trait.color}66`,
                }}
              >
                <TraitIcon id={trait.id} size={18} color={trait.color} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[#F2EEE4] truncate">{trait.name}</span>
                  <span
                    className="font-mono text-[11px] font-bold shrink-0"
                    style={{ color: tierIdx >= 0 ? trait.color : '#9BA8C7' }}
                  >
                    {count}/{nextThreshold ?? trait.thresholds[trait.thresholds.length - 1]}
                  </span>
                </div>
                <div className="text-[11px] text-[#9BA8C7] mt-0.5 leading-snug">
                  {tierIdx >= 0
                    ? nextThreshold !== undefined
                      ? `Tier ${tierIdx + 1} Active · ${nextThreshold - count} more for Tier ${tierIdx + 2}`
                      : `Max Tier Active (${count} unique)`
                    : `Need ${trait.thresholds[0] - count} more unique hero${trait.thresholds[0] - count === 1 ? '' : 'es'} to activate`}
                </div>
              </div>
            </div>

            <div className="text-xs text-[#D2D8E4] leading-snug">{trait.summary}</div>

            {/* Tier Bonuses */}
            <div className="space-y-1 py-2 border-y border-white/10">
              {trait.thresholds.map((req, idx) => {
                const isActive = tierIdx >= idx;
                const isCurrent = tierIdx === idx;
                return (
                  <div
                    key={req}
                    className={`flex items-start gap-2 text-[11px] rounded-md px-2 py-1 ${
                      isCurrent
                        ? 'bg-[#E5A93B]/15 border border-[#E5A93B]/40 text-[#FFF4D6]'
                        : isActive
                        ? 'text-[#D2D8E4]'
                        : 'text-[#7D8BA8]'
                    }`}
                  >
                    <span
                      className="font-mono font-bold shrink-0 w-6"
                      style={{ color: isActive ? trait.color : '#6E778D' }}
                    >
                      ({req})
                    </span>
                    <span className="leading-snug">{trait.bonuses[idx] ?? ''}</span>
                  </div>
                );
              })}
            </div>

            {/* Matching Champions */}
            {matchingChamps.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-[#9BA8C7]">
                  Champions ({matchingChamps.filter((c) => ownedSet.has(c.id)).length}/{matchingChamps.length} on board)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {matchingChamps.map((champ) => {
                    const isOwned = ownedSet.has(champ.id);
                    return (
                      <div
                        key={champ.id}
                        className={`inline-flex items-center gap-1.5 px-1.5 py-1 rounded-md border text-[10px] ${
                          isOwned
                            ? 'bg-[#36D399]/14 border-[#36D399]/50 text-[#ECFDF5]'
                            : 'bg-[#0B0E1A]/65 border-white/8 text-[#8C96AC]'
                        }`}
                      >
                        <UnitEmblem id={champ.id} accent={champ.accent} size={14} />
                        <span className="font-medium truncate max-w-[92px]">{champ.name}</span>
                        <span className="font-mono text-[9px] text-[#F5B742]">{champ.cost}g</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>,
          document.body
        )}
    </div>
  );
};
