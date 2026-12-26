import React from 'react';
import { Activity, Shield, Sparkles, Swords, X } from 'lucide-react';
import { CHAMP_BY_ID, ITEMS, MAX_UNIT_ITEMS } from '../games/crownHex/data';
import { ItemId, StarRank } from '../games/crownHex/types';
import { BEHAVIOR_PROFILES, getUnitBehaviorProfile } from '../lib/packageSystems';
import { ItemIcon, UnitEmblem } from './UnitArt';

export interface CombatUnitBreakdownData {
  uid?: string;
  defId: string;
  name: string;
  team: 'a' | 'b';
  star: StarRank;
  damageDealt: number;
  damageTaken: number;
  healingDone: number;
  shieldsGranted: number;
  kills: number;
  evades: number;
  casts: number;
  alive: boolean;
  items: ItemId[];
  itemStars?: number[];
}

interface CombatBreakdownModalProps {
  unit: CombatUnitBreakdownData;
  teamTotalDamage: number;
  onClose: () => void;
}

export const CombatBreakdownModal: React.FC<CombatBreakdownModalProps> = ({
  unit,
  teamTotalDamage,
  onClose,
}) => {
  const def = CHAMP_BY_ID[unit.defId];
  const profile = BEHAVIOR_PROFILES[getUnitBehaviorProfile(unit.defId)];
  const dmgShare = teamTotalDamage > 0 ? Math.round((unit.damageDealt / teamTotalDamage) * 100) : 0;

  return (
    <div
      className="fixed inset-0 z-[60] overlay-scrim flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Combat Breakdown: ${unit.name}`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md modal-frame rounded-2xl p-5 space-y-4 anim-toast-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <UnitEmblem id={unit.defId} accent={def?.accent} size={46} className="shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs">
                <span
                  className="font-mono font-bold"
                  style={{
                    color: unit.team === 'a' ? 'var(--color-team-ally)' : 'var(--color-team-enemy)',
                  }}
                >
                  {unit.team === 'a' ? '▲ ALLY' : '▼ ENEMY'}{' '}
                  {unit.star >= 4 ? `★${unit.star}` : '★'.repeat(unit.star)}
                </span>
                <span className="text-[#9BA8C7]">·</span>
                <span className="font-semibold" style={{ color: profile.color }}>
                  {profile.label}
                </span>
              </div>
              <h3 className="font-display text-2xl font-bold text-[#F2EEE4] truncate">{unit.name}</h3>
              <div className="text-[11px] text-[#9BA8C7]">{unit.alive ? 'Survived Combat' : 'Defeated in Combat'}</div>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close combat breakdown"
            className="p-1.5 rounded-lg bg-[#141A2E] border border-white/15 text-[#C5CEE3] hover:text-[#F2EEE4] cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2 font-mono tabular-nums text-center">
          <div className="rounded-xl bg-[#0D1324] border border-white/10 p-2.5">
            <div className="text-[10px] text-[#9BA8C7] flex items-center justify-center gap-1">
              <Swords size={10} className="text-[#F5B742]" /> Damage
            </div>
            <div className="text-base font-bold text-[#F2EEE4] mt-0.5">{unit.damageDealt.toLocaleString()}</div>
            <div className="text-[10px] text-[#F5B742]">{dmgShare}% of team</div>
          </div>
          <div className="rounded-xl bg-[#0D1324] border border-white/10 p-2.5">
            <div className="text-[10px] text-[#9BA8C7] flex items-center justify-center gap-1">
              <Shield size={10} className="text-[#5BA4F5]" /> Taken
            </div>
            <div className="text-base font-bold text-[#F2EEE4] mt-0.5">{unit.damageTaken.toLocaleString()}</div>
            <div className="text-[10px] text-[#9BA8C7]">{unit.evades} Evaded</div>
          </div>
          <div className="rounded-xl bg-[#0D1324] border border-white/10 p-2.5">
            <div className="text-[10px] text-[#9BA8C7] flex items-center justify-center gap-1">
              <Activity size={10} className="text-[#36D399]" /> Heal / Shd
            </div>
            <div className="text-base font-bold text-[#52E5B0] mt-0.5">
              {(unit.healingDone + unit.shieldsGranted).toLocaleString()}
            </div>
            <div className="text-[10px] text-[#9BA8C7]">{unit.casts} Casts · {unit.kills} KO</div>
          </div>
        </div>

        <div className="rounded-xl bg-[#0B0E1A]/75 border border-white/10 p-3 space-y-1 text-xs">
          <div className="font-semibold text-[#F5B742] flex items-center gap-1.5">
            <Sparkles size={12} />
            AI Targeting &amp; Ability ({def?.abilityName ?? 'Ability'})
          </div>
          <p className="text-[#D2D8E4] leading-snug">{profile.targetLogic}</p>
          {def && <p className="text-[#9BA8C7] text-[11px] leading-snug">{def.abilityDesc}</p>}
        </div>

        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold text-[#9BA8C7]">
            Equipped Items ({unit.items.length}/{MAX_UNIT_ITEMS})
          </div>
          {unit.items.length === 0 ? (
            <div className="text-xs text-[#7D8BA8] italic">No items equipped during this fight.</div>
          ) : (
            <div className="grid grid-cols-1 gap-1.5 max-h-48 overflow-y-auto pr-0.5">
              {unit.items.map((itId, i) => {
                const it = ITEMS[itId];
                if (!it) return null;
                const iStar = Math.max(1, Math.min(5, Math.round(unit.itemStars?.[i] ?? 1)));
                return (
                  <div
                    key={`${itId}_${i}`}
                    className="flex items-center gap-2.5 rounded-lg bg-[#0D1324] border border-white/10 px-3 py-2"
                  >
                    <ItemIcon id={it.id} size={15} color={it.color} className="shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-[#F2EEE4] flex items-center gap-1.5">
                        <span className="truncate">{it.name}</span>
                        {iStar > 1 && (
                          <span className="text-[10px] font-mono font-bold text-[#FFCB63] shrink-0">
                            ★{iStar}
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-[#9BA8C7] truncate">{it.shortText}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
