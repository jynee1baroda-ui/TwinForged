import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Shield, Sparkles } from 'lucide-react';
import { AugmentDef } from '../games/crownHex/types';
import { usePlayer } from '../context/PlayerContext';

const COMBAT_AURA_BOONS = new Set([
  'blood_oath',
  'arcana_well',
  'iron_bastion',
  'shadow_cloak',
  'vampiric_pact',
  'thunder_tempo',
  'synergy_heart',
  'immortal_fountain',
  'titans_apotheosis',
]);

const TIER_META: Record<
  AugmentDef['tier'],
  { label: string; color: string; bg: string; border: string }
> = {
  prismatic: {
    label: 'Prismatic Tier',
    color: '#7CE8FF',
    bg: 'rgba(124, 232, 255, 0.14)',
    border: 'rgba(124, 232, 255, 0.45)',
  },
  gold: {
    label: 'Gold Tier',
    color: '#F5C758',
    bg: 'rgba(229, 169, 59, 0.16)',
    border: 'rgba(229, 169, 59, 0.45)',
  },
  silver: {
    label: 'Silver Tier',
    color: '#C5CAD4',
    bg: 'rgba(197, 202, 212, 0.12)',
    border: 'rgba(197, 202, 212, 0.35)',
  },
};

export interface BoonTooltipProps {
  augment: AugmentDef;
  stacks?: number;
  children: React.ReactNode;
  className?: string;
}

export const BoonTooltip: React.FC<BoonTooltipProps> = ({
  augment,
  stacks = 1,
  children,
  className = 'block w-full',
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
  }, [open, augment.id, stacks]);

  if (!preferences.showTooltips) return <>{children}</>;

  const meta = TIER_META[augment.tier];
  const isAura = COMBAT_AURA_BOONS.has(augment.id);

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
              <div
                className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border"
                style={{
                  backgroundColor: meta.bg,
                  borderColor: meta.border,
                  color: meta.color,
                }}
              >
                <Sparkles size={17} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[#F2EEE4] truncate">
                    {augment.name}
                  </span>
                  {stacks > 1 && (
                    <span className="px-1.5 py-0.5 rounded bg-[#E7B04B]/20 border border-[#E7B04B]/45 font-mono text-[10px] font-bold text-[#FFE08A] shrink-0">
                      ×{stacks}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 text-[11px] mt-0.5">
                  <span className="font-semibold" style={{ color: meta.color }}>
                    {meta.label}
                  </span>
                  <span className="text-[#6E778D]">·</span>
                  <span className="text-[#9BA8C7] inline-flex items-center gap-1">
                    <Shield size={10} className="text-[#36D399]" />
                    {isAura ? 'Active Combat Aura' : 'Foundry & Roster Grant'}
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-white/10 text-xs text-[#D2D8E4] leading-relaxed">
              {augment.description}
            </div>

            {stacks > 1 && (
              <div className="text-[10px] font-mono text-[#7CECC2]">
                Drafted {stacks}× this match — grant/aura effects stack per pick.
              </div>
            )}
          </div>,
          document.body
        )}
    </div>
  );
};
