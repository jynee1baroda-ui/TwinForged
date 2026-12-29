import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Lock, Palette, Sparkles, X } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { ASSETS } from '../lib/assets';
import { sfx } from '../lib/audio';
import {
  AnyCosmeticId,
  BOARD_THEMES,
  CosmeticCategory,
  PEDESTAL_SEALS,
  VICTORY_STAMPS,
  normalizeUnlockedCosmetics,
} from '../lib/cosmetics';
import { UnitEmblem } from './UnitArt';
import { ChampionPedestal, VictoryStampBanner } from './VictoryStampBanner';

interface CosmeticSwitcherModalProps {
  onClose: () => void;
}

/**
 * Compact mid-match Cosmetic Armory modal rendered via React Portal directly
 * into document.body so it always floats cleanly above game boards, HUD bars,
 * and sticky headers without being trapped in parent CSS stacking contexts.
 */
export const CosmeticSwitcherModal: React.FC<CosmeticSwitcherModalProps> = ({ onClose }) => {
  const { progression, preferences, equipCosmetic, unlockCosmetic } = usePlayer();
  const [tab, setTab] = useState<CosmeticCategory>('boardTheme');
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const unlockedSet = useMemo(
    () => new Set<string>(normalizeUnlockedCosmetics(preferences.qol.unlockedCosmetics)),
    [preferences.qol.unlockedCosmetics]
  );
  const equipped = preferences.qol.equippedCosmetics;

  const list =
    tab === 'boardTheme'
      ? BOARD_THEMES
      : tab === 'pedestalSeal'
      ? PEDESTAL_SEALS
      : VICTORY_STAMPS;

  const modalContent = (
    <div
      className="fixed inset-0 z-[9999] overlay-scrim flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Arena Cosmetics Switcher"
        className="w-full max-w-xl max-h-[88vh] flex flex-col modal-frame rounded-2xl p-5 gap-3.5 anim-toast-in shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 shrink-0">
          <div>
            <div className="text-[11px] font-mono text-[#F5C758] inline-flex items-center gap-1.5">
              <Palette size={12} />
              Shard Cosmetic Armory
            </div>
            <h2 className="font-display text-2xl font-bold text-[#FFF4DC]">
              Customize Arena Style
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-bold text-[#7CECC2] tabular-nums px-2.5 py-1 rounded-lg bg-[#0B0E1A] border border-[#7CECC2]/40">
              {progression.shards} Shards
            </span>
            <button
              type="button"
              onClick={() => {
                sfx.click();
                onClose();
              }}
              aria-label="Close cosmetic switcher"
              className="p-1.5 rounded-lg bg-[#141A2E] border border-white/12 text-[#9BA8C7] hover:text-[#FFF4DC] cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#0B0E1A]/85 border border-white/10 text-xs font-semibold shrink-0">
          {(
            [
              { id: 'boardTheme', label: `Board Themes (${BOARD_THEMES.length})` },
              { id: 'pedestalSeal', label: `Pedestal Seals (${PEDESTAL_SEALS.length})` },
              { id: 'victoryStamp', label: `Victory Stamps (${VICTORY_STAMPS.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                sfx.parchment();
                setTab(t.id);
              }}
              className={`py-1.5 px-2 rounded-lg whitespace-nowrap cursor-pointer ${
                tab === t.id ? 'bg-[#F5C758] text-[#140E08]' : 'text-[#9BA8C7] hover:text-[#FFF4DC]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {msg && (
          <div
            role="status"
            className="px-3 py-1.5 rounded-lg bg-[#36D399]/14 border border-[#36D399]/40 text-xs text-[#7CECC2] shrink-0"
          >
            {msg}
          </div>
        )}

        <div className="space-y-2.5 flex-1 min-h-0 overflow-y-auto pr-1">
          {list.map((item) => {
            const isUnlocked = unlockedSet.has(item.id);
            const isEquipped = equipped[item.category] === item.id;
            const canAfford = progression.shards >= item.shardCost;
            return (
              <div
                key={item.id}
                className={`rounded-xl p-3 border flex items-center justify-between gap-3 transition-colors ${
                  isEquipped
                    ? 'bg-[#3A2815]/85 border-[#F5C758]/80'
                    : 'bg-[#121722]/85 border-white/10 hover:border-white/22'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  {item.category === 'boardTheme' && (
                    <div
                      className={`relative w-15 h-10 rounded-lg overflow-hidden border shrink-0 flex items-center justify-center ${item.frameClass}`}
                    >
                      <img
                        src={item.boardBgUrl ?? ASSETS.crownHexArenaBg}
                        alt={`${item.name} preview`}
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          e.currentTarget.style.opacity = '0';
                        }}
                        className="absolute inset-0 w-full h-full object-cover opacity-90"
                      />
                      <span className={`relative z-10 w-4 h-4 rounded border border-white/35 ${item.allyTileClass}`} />
                    </div>
                  )}

                  {item.category === 'pedestalSeal' && (
                    <div className="relative w-15 h-15 rounded-xl overflow-hidden border border-white/20 shrink-0 flex items-center justify-center group/seal bg-[#0D1119] shadow-inner">
                      {item.sealArtUrl && (
                        <>
                          <img
                            src={item.sealArtUrl}
                            alt={item.name}
                            onError={(e) => {
                              e.currentTarget.style.opacity = '0';
                            }}
                            className="absolute inset-0 w-full h-full object-cover opacity-55 transition-transform duration-500 group-hover/seal:scale-110"
                            referrerPolicy="no-referrer"
                          />
                          <div className="absolute inset-0 bg-black/45 group-hover/seal:bg-black/25 transition-colors" />
                        </>
                      )}
                      <div className="relative z-10 drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]">
                        <ChampionPedestal sealId={item.id} size="md" showArtBackdrop showOrbiters>
                          <UnitEmblem id="bastion_paladin" accent={item.primaryColor} size={24} />
                        </ChampionPedestal>
                      </div>
                    </div>
                  )}

                  {item.category === 'victoryStamp' && (
                    <div className="shrink-0 flex items-center">
                      <VictoryStampBanner stampId={item.id} size="sm" showParticles={false} />
                    </div>
                  )}

                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#FFF4DC] truncate">{item.name}</div>
                    {item.effectTag && (
                      <div className="text-[10px] font-mono truncate" style={{ color: item.primaryColor }}>
                        {item.effectTag}
                      </div>
                    )}
                    <div className="text-[11px] text-[#A8B4CA] truncate">{item.description}</div>
                  </div>
                </div>

                {isEquipped ? (
                  <span className="px-2.5 py-1 rounded-lg bg-[#36D399]/16 border border-[#36D399]/45 text-[11px] font-semibold text-[#7CECC2] inline-flex items-center gap-1 shrink-0">
                    <Check size={12} /> Active
                  </span>
                ) : isUnlocked ? (
                  <button
                    type="button"
                    onClick={() => {
                      const r = equipCosmetic(item.category, item.id as AnyCosmeticId);
                      if (r.ok) {
                        sfx.buy();
                        setMsg(`Equipped ${item.name} — active on this arena!`);
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg retro-cta text-xs font-semibold shrink-0 cursor-pointer"
                  >
                    Equip
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => {
                      const r = unlockCosmetic(item.id);
                      if (r.ok) {
                        sfx.merge();
                        setMsg(`Unlocked & equipped ${item.name}!`);
                      } else {
                        sfx.error();
                        setMsg(r.error ?? 'Not enough Shards');
                      }
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 shrink-0 tabular-nums ${
                      canAfford
                        ? 'retro-cta cursor-pointer'
                        : 'bg-[#17120E] border border-white/10 text-[#7F7566] cursor-not-allowed'
                    }`}
                  >
                    {canAfford ? <Sparkles size={11} /> : <Lock size={11} />}
                    {item.shardCost}S
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') {
    return modalContent;
  }
  return createPortal(modalContent, document.body);
};

export const CosmeticPaletteButton: React.FC<{
  compact?: boolean;
  className?: string;
}> = ({ compact = false, className = '' }) => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => {
          sfx.click();
          setOpen(true);
        }}
        title="Customize Board Theme, Pedestal Seal & Victory Stamp"
        aria-label="Open Arena Cosmetics"
        className={`px-2 py-1 rounded-lg bg-[#141821]/90 hover:bg-[#1E2534] border border-[#E7B04B]/35 hover:border-[#E7B04B]/70 text-[11px] font-medium text-[#F5C758] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${className}`}
      >
        <Palette size={12} />
        {!compact && <span className="hidden sm:inline">Style</span>}
      </button>
      {open && <CosmeticSwitcherModal onClose={() => setOpen(false)} />}
    </>
  );
};
