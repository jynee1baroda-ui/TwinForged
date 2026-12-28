import React from 'react';
import {
  AlertTriangle,
  Compass,
  Hammer,
  Lock,
  Sparkles,
  Target,
  Wand2,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { ITEMS, RELIC_ITEMS } from '../games/crownHex/data';
import { ItemId } from '../games/crownHex/types';
import {
  TeamCompAnalysis,
  getArmoryItemCount,
  getBannerClashGearEffect,
  getItemRecommendedRoles,
} from '../lib/autobattlerQol';
import { MATERIAL_META, MaterialId, xpForNextLevel } from '../lib/progression';
import { ItemTooltip } from './ItemTooltip';
import { ItemIcon } from './UnitArt';

interface BattleArmoryPanelProps {
  game: 'crown-hex' | 'banner-clash' | 'relic-blitz';
  canDeploy: boolean;
  selectedArmoryItemId?: ItemId | null;
  onSelectOrDeploy: (itemId: ItemId) => void;
  compact?: boolean;
}

export const BattleArmoryPanel: React.FC<BattleArmoryPanelProps> = ({
  game,
  canDeploy,
  selectedArmoryItemId = null,
  onSelectOrDeploy,
  compact = false,
}) => {
  const { preferences, progression } = usePlayer();
  const armory = preferences.qol.armory;
  const entries = (Object.entries(armory) as [ItemId, number][]).filter(
    ([id, qty]) => qty > 0 && Boolean(ITEMS[id])
  );
  const totalCount = getArmoryItemCount(armory);
  const targetId = preferences.qol.targetItemId as ItemId | null;
  const targetItem = targetId ? ITEMS[targetId] : null;

  return (
    <div className="space-y-2">
      {/* Pinned Target Tracker Pill (if player pinned one in Forge) */}
      {targetItem && (
        <div className="rounded-lg bg-[#0D1324]/90 border border-[#F5B742]/35 px-2.5 py-1.5 text-[10px] space-y-1">
          <div className="flex items-center justify-between gap-1.5">
            <span className="font-semibold text-[#F5B742] inline-flex items-center gap-1 truncate">
              <Target size={11} className="shrink-0" />
              Tracked: {targetItem.name}
            </span>
            <span className="font-mono text-[#9BA8C7] shrink-0">
              {armory[targetItem.id] ?? 0} in Vault
            </span>
          </div>
          {targetItem.recipe && (
            <div className="flex flex-wrap gap-2 text-[#D2D8E4]">
              {targetItem.recipe.map((mat, i) => {
                const owned = progression.materials[mat as MaterialId] ?? 0;
                return (
                  <span key={`${mat}_${i}`} className="font-mono">
                    {MATERIAL_META[mat as MaterialId]?.name.split(' ')[0]}:{' '}
                    <strong className={owned >= 1 ? 'text-[#52E5B0]' : 'text-[#FF9E9E]'}>
                      {owned}/1
                    </strong>
                  </span>
                );
              })}
            </div>
          )}
        </div>
      )}

      {entries.length === 0 ? (
        <div className="text-[11px] text-[#9BA8C7] py-3 px-2.5 text-center bg-[#0B0E1A]/55 rounded-xl border border-dashed border-white/12 leading-relaxed">
          <Hammer size={16} className="mx-auto mb-1 text-[#F5B742]/70" />
          No gear in your Vault yet. Visit{' '}
          <strong className="text-[#F2EEE4]">Forge &amp; Vault</strong> in the Guildhall to craft weapons &amp; Mythic Relics!
        </div>
      ) : (
        <div className={`grid gap-1.5 ${compact ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2'}`}>
          {entries.map(([itemId, qty]) => {
            const it = ITEMS[itemId];
            if (!it) return null;
            const isRelic = RELIC_ITEMS.includes(itemId);
            const isLocked = preferences.qol.lockedItems.includes(itemId);
            const isSel = selectedArmoryItemId === itemId;
            const bcFx = game === 'banner-clash' ? getBannerClashGearEffect(itemId) : null;
            return (
              <ItemTooltip
                key={itemId}
                itemId={itemId}
                contextLabel={
                  isRelic
                    ? `Vault Relic (×${qty})`
                    : `Forged Vault Gear (×${qty})`
                }
              >
                <button
                  type="button"
                  disabled={!canDeploy}
                  onClick={() => onSelectOrDeploy(itemId)}
                  className={`w-full p-2 rounded-lg text-left transition-all border relative cursor-pointer disabled:opacity-55 ${
                    isSel
                      ? 'card-gilded'
                      : isRelic
                        ? 'bg-[#17213B] border-[#7CE8FF]/45 hover:border-[#7CE8FF]'
                        : 'card-surface hover:border-[#F5B742]/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <ItemIcon id={itemId} size={14} color={it.color} className="shrink-0" />
                      <span className="text-[11px] font-semibold text-[#F2EEE4] truncate">
                        {it.name}
                      </span>
                    </div>
                    <span className="font-mono text-[10px] font-bold text-[#F5B742] shrink-0 inline-flex items-center gap-0.5">
                      {isLocked && <Lock size={9} className="text-[#36D399]" />}
                      ×{qty}
                    </span>
                  </div>
                  <div className="text-[10px] text-[#A6AEC0] mt-0.5 truncate">
                    {bcFx ? bcFx.summary : it.shortText}
                  </div>
                  <div className="text-[9px] text-[#7D8BA8] mt-0.5 truncate">
                    {canDeploy
                      ? isSel
                        ? game === 'banner-clash'
                          ? 'Now click any companion!'
                          : 'Held — click hero to equip!'
                        : game === 'banner-clash'
                          ? 'Click to select → click unit'
                          : 'Click to equip on hero'
                      : `${getItemRecommendedRoles(itemId)}`}
                  </div>
                </button>
              </ItemTooltip>
            );
          })}
        </div>
      )}

      <div className="text-[10px] text-[#7D8BA8] flex items-center justify-between px-0.5">
        <span>{totalCount} vaulted item(s) ready</span>
        <span>{canDeploy ? 'Prep phase active' : 'Combat view (inspect)'}</span>
      </div>
    </div>
  );
};

interface TacticalAnalyzerPanelProps {
  analysis: TeamCompAnalysis;
  canEdit: boolean;
  onApplySuggestedFormation: () => void;
  onPreviewSuggestedFormation?: (previewing: boolean) => void;
}

export const TacticalAnalyzerPanel: React.FC<TacticalAnalyzerPanelProps> = ({
  analysis,
  canEdit,
  onApplySuggestedFormation,
  onPreviewSuggestedFormation,
}) => {
  const meters: { label: string; value: number; color: string }[] = [
    { label: 'Frontline', value: analysis.scores.frontline, color: '#6C9CE6' },
    { label: 'Backline DPS', value: analysis.scores.backlineDps, color: '#54C28E' },
    { label: 'Defense', value: analysis.scores.defense, color: '#F5B742' },
    { label: 'Heal/Shield', value: analysis.scores.healingSupport, color: '#36D399' },
    { label: 'Control', value: analysis.scores.crowdControl, color: '#A882F5' },
  ];

  return (
    <div className="space-y-2 flex-1 min-h-0 overflow-y-auto pr-0.5 text-[11px]">
      <div className="space-y-1.5 bg-[#0D1324]/75 border border-white/10 rounded-lg p-2">
        <div className="flex items-center justify-between text-[10px] font-semibold text-[#F5B742]">
          <span className="inline-flex items-center gap-1">
            <Compass size={11} />
            Composition Coverage
          </span>
          <span className="text-[#9BA8C7]">Advisory</span>
        </div>
        {meters.map((m) => (
          <div key={m.label} className="space-y-0.5">
            <div className="flex justify-between text-[10px] font-mono tabular-nums">
              <span className="text-[#D2D8E4]">{m.label}</span>
              <span className="text-[#9BA8C7]">{m.value}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-[#090C16] overflow-hidden">
              <div
                className="h-full transition-all duration-300"
                style={{ width: `${Math.max(4, m.value)}%`, backgroundColor: m.color }}
              />
            </div>
          </div>
        ))}
      </div>

      {analysis.missingRoles.length > 0 && (
        <div className="rounded-lg bg-[#2A1F16]/80 border border-[#F5B742]/35 p-2 space-y-1">
          <div className="text-[10px] font-semibold text-[#FFCB63] flex items-center gap-1">
            <AlertTriangle size={11} />
            Coverage Gaps
          </div>
          <div className="flex flex-wrap gap-1">
            {analysis.missingRoles.map((r) => (
              <span
                key={r}
                className="text-[10px] px-1.5 py-0.5 rounded bg-[#0B0E1A]/75 text-[#F2EEE4]"
              >
                {r}
              </span>
            ))}
          </div>
        </div>
      )}

      {analysis.synergyHints.length > 0 && (
        <div className="rounded-lg bg-[#112A24]/80 border border-[#36D399]/35 p-2 space-y-1">
          <div className="text-[10px] font-semibold text-[#52E5B0] flex items-center gap-1">
            <Sparkles size={11} />
            Potential Synergies
          </div>
          {analysis.synergyHints.map((h, i) => (
            <div key={i} className="text-[10px] text-[#D2D8E4] leading-snug">
              <strong className="text-[#F5B742]">[{h.sourceLabel}]</strong> {h.championName} →{' '}
              <strong>{h.name}</strong> ({h.current + 1}/{h.needed})
            </div>
          ))}
        </div>
      )}

      {analysis.upgradeablePairs.length > 0 && (
        <div className="rounded-lg bg-[#1A2440]/80 border border-[#5BA4F5]/35 p-2 space-y-0.5">
          <div className="text-[10px] font-semibold text-[#8EC5FC]">Shop Pairs Ready</div>
          <div className="text-[10px] text-[#E2E8F4]">
            {analysis.upgradeablePairs.join(' · ')}
          </div>
        </div>
      )}

      {analysis.suggestions.length > 0 && (
        <div className="space-y-1 px-0.5">
          {analysis.suggestions.map((tip, i) => (
            <div key={i} className="text-[10px] text-[#C5CEE3] leading-snug flex items-start gap-1">
              <span className="text-[#F5B742]">•</span>
              <span>{tip}</span>
            </div>
          ))}
        </div>
      )}

      {canEdit && (
        <button
          type="button"
          onClick={onApplySuggestedFormation}
          onMouseEnter={() => onPreviewSuggestedFormation?.(true)}
          onMouseLeave={() => onPreviewSuggestedFormation?.(false)}
          className="w-full py-1.5 px-2.5 rounded-lg bg-[#1D2542] hover:bg-[#27345E] border border-[#F5B742]/45 text-[11px] font-semibold text-[#FFCB63] inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Wand2 size={12} />
          Apply Suggested Formation
        </button>
      )}
    </div>
  );
};

export interface PostMatchBreakdownProps {
  xpEarned: number;
  shardsEarned: number;
  unitsDeployed: number;
  synergiesActivated: number;
  roundsSurvived: number;
  damageDealt: number;
}

export const PostMatchBreakdown: React.FC<PostMatchBreakdownProps> = ({
  xpEarned,
  shardsEarned,
  unitsDeployed,
  synergiesActivated,
  roundsSurvived,
  damageDealt,
}) => {
  const { progression } = usePlayer();
  const nextXp = xpForNextLevel(progression.level);
  const xpRemaining = Math.max(0, nextXp - progression.xp);

  const rows = [
    { stat: 'XP earned', result: `+${xpEarned} XP` },
    { stat: `XP to Lv ${progression.level + 1}`, result: `${xpRemaining} XP left` },
    { stat: 'Units deployed', result: String(unitsDeployed) },
    { stat: 'Synergies activated', result: String(synergiesActivated) },
    { stat: 'Rounds survived', result: String(roundsSurvived) },
    { stat: 'Total combat damage', result: damageDealt.toLocaleString() },
    { stat: 'Rewards earned', result: `+${shardsEarned} Shards` },
  ];

  return (
    <div className="rounded-xl bg-[#0D1324]/88 border border-white/12 overflow-hidden text-left">
      <div className="px-3.5 py-2 border-b border-white/10 text-[11px] font-semibold text-[#F5B742] flex items-center justify-between">
        <span>Progression Breakdown</span>
        <span className="font-mono text-[#9BA8C7]">Account Lv {progression.level}</span>
      </div>
      <div className="divide-y divide-white/8 text-xs font-mono tabular-nums">
        {rows.map((r) => (
          <div key={r.stat} className="px-3.5 py-1.5 flex items-center justify-between">
            <span className="text-[#9BA8C7] font-sans text-[11px]">{r.stat}</span>
            <span className="text-[#F2EEE4] font-semibold text-[11px]">{r.result}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
