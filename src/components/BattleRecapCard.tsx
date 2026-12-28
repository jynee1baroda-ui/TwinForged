import React, { useMemo } from 'react';
import { Crown, Heart, Shield, Sparkles, Swords, X } from 'lucide-react';
import { CombatSnapshot } from '../games/crownHex/types';
import { CHAMP_BY_ID } from '../games/crownHex/data';
import { UnitEmblem } from './UnitArt';
import { ChampionPedestal } from './VictoryStampBanner';
import { usePlayer } from '../context/PlayerContext';

interface BattleRecapCardProps {
  snapshot: CombatSnapshot;
  roundLabel?: string;
  onDismiss?: () => void;
}

export const BattleRecapCard: React.FC<BattleRecapCardProps> = ({
  snapshot,
  roundLabel,
  onDismiss,
}) => {
  const { preferences } = usePlayer();
  const equippedSeal = preferences?.qol?.equippedCosmetics?.pedestalSeal;
  const summary = useMemo(() => {
    const allies = snapshot.units.filter((u) => u.team === 'a');
    const enemies = snapshot.units.filter((u) => u.team === 'b');
    const mvpDmg = [...allies].sort((a, b) => b.damageDealt - a.damageDealt)[0] ?? null;
    const mvpTank =
      [...allies].sort(
        (a, b) =>
          b.damageTaken + (b.shieldsGranted ?? b.shield ?? 0) - (a.damageTaken + (a.shieldsGranted ?? a.shield ?? 0))
      )[0] ?? null;
    const mvpHeal = [...allies].sort((a, b) => b.healingDone - a.healingDone)[0] ?? null;
    const allyTotalDmg = allies.reduce((s, u) => s + u.damageDealt, 0);
    const enemyTotalDmg = enemies.reduce((s, u) => s + u.damageDealt, 0);
    const allyTotalHeal = allies.reduce((s, u) => s + u.healingDone, 0);
    const enemyTotalHeal = enemies.reduce((s, u) => s + u.healingDone, 0);

    const won = snapshot.winner === 'a';
    let tip = '';
    if (won) {
      if (mvpDmg && mvpDmg.damageDealt >= allyTotalDmg * 0.45 && allyTotalDmg > 0) {
        tip = `${CHAMP_BY_ID[mvpDmg.defId]?.name ?? 'Your carry'} carried ${Math.round(
          (mvpDmg.damageDealt / allyTotalDmg) * 100
        )}% of team damage — keep protecting their backline.`;
      } else if (allyTotalHeal > 200) {
        tip = 'Your healing and sustain outlasted the enemy burst. Great frontline balance!';
      } else {
        tip = 'Balanced squad pressure overwhelmed the opposing line.';
      }
    } else if (snapshot.winner === 'b') {
      const backlineDiedFast = allies.some(
        (u) => !u.alive && (CHAMP_BY_ID[u.defId]?.range ?? 1) >= 2 && u.damageDealt < 120
      );
      if (backlineDiedFast) {
        tip = 'Enemy divers reached your ranged carries early. Add a Vanguard/Warden shield or reposition back.';
      } else if (enemyTotalHeal > allyTotalHeal + 250 && enemyTotalHeal > 220) {
        tip = 'Enemy healing outpaced your DPS. Stack burst relics or upgrade your carry star tier.';
      } else if (enemyTotalDmg > allyTotalDmg * 1.35) {
        tip = 'Opponents dealt significantly higher raw damage. Equip forged artifacts or ascend your lead carry.';
      } else {
        tip = 'Close fight! One extra tank item or front-row adjustment could flip this round.';
      }
    } else {
      tip = 'Dead heat! A tiny damage or sustain boost will tip the rematch.';
    }

    return { mvpDmg, mvpTank, mvpHeal, allyTotalDmg, enemyTotalDmg, tip, won };
  }, [snapshot]);

  if (snapshot.winner === null) return null;

  const won = snapshot.winner === 'a';
  const draw = snapshot.winner === 'draw';

  return (
    <div
      className={`rounded-xl border p-3.5 space-y-2.5 anim-toast-in ${
        won
          ? 'bg-[#122620]/92 border-[#36D399]/45'
          : draw
            ? 'bg-[#252116]/92 border-[#E5A93B]/45'
            : 'bg-[#2B171B]/92 border-[#F2645D]/45'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Crown
            size={15}
            className={won ? 'text-[#36D399]' : draw ? 'text-[#F5C758]' : 'text-[#F2645D]'}
          />
          <span className="text-xs font-bold text-[#F5F1E8] truncate">
            {roundLabel ? `${roundLabel} · ` : ''}
            {won ? 'Victory Recap' : draw ? 'Draw Recap' : 'Defeat Recap'}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="font-mono text-[10px] text-[#C6D0DF]">
            DMG {Math.round(summary.allyTotalDmg)} vs {Math.round(summary.enemyTotalDmg)}
          </span>
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Close battle recap"
              className="p-0.5 rounded hover:bg-white/10 text-[#9BA8C7] hover:text-[#F5F1E8] cursor-pointer"
            >
              <X size={13} />
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {summary.mvpDmg && (
          <div className="rounded-lg bg-black/30 border border-white/10 px-2.5 py-2 flex items-center gap-2 min-w-0">
            <ChampionPedestal sealId={equippedSeal} size="sm">
              <UnitEmblem
                id={summary.mvpDmg.defId}
                accent={CHAMP_BY_ID[summary.mvpDmg.defId]?.accent}
                size={28}
                className="shrink-0"
              />
            </ChampionPedestal>
            <div className="min-w-0">
              <div className="text-[10px] text-[#F5C758] font-semibold inline-flex items-center gap-1">
                <Swords size={10} /> MVP Damage
              </div>
              <div className="text-[11px] font-bold text-[#F5F1E8] truncate">
                {CHAMP_BY_ID[summary.mvpDmg.defId]?.name ?? summary.mvpDmg.defId}
              </div>
              <div className="font-mono text-[10px] text-[#B8C2D4]">
                {Math.round(summary.mvpDmg.damageDealt)} DMG · {summary.mvpDmg.kills} KO
              </div>
            </div>
          </div>
        )}

        {summary.mvpTank && (
          <div className="rounded-lg bg-black/30 border border-white/10 px-2.5 py-2 flex items-center gap-2 min-w-0">
            <ChampionPedestal sealId={equippedSeal} size="sm">
              <UnitEmblem
                id={summary.mvpTank.defId}
                accent={CHAMP_BY_ID[summary.mvpTank.defId]?.accent}
                size={28}
                className="shrink-0"
              />
            </ChampionPedestal>
            <div className="min-w-0">
              <div className="text-[10px] text-[#7CE8FF] font-semibold inline-flex items-center gap-1">
                <Shield size={10} /> Frontline Wall
              </div>
              <div className="text-[11px] font-bold text-[#F5F1E8] truncate">
                {CHAMP_BY_ID[summary.mvpTank.defId]?.name ?? summary.mvpTank.defId}
              </div>
              <div className="font-mono text-[10px] text-[#B8C2D4]">
                {Math.round(summary.mvpTank.damageTaken)} Absorbed
              </div>
            </div>
          </div>
        )}

        {summary.mvpHeal && summary.mvpHeal.healingDone > 0 ? (
          <div className="rounded-lg bg-black/30 border border-white/10 px-2.5 py-2 flex items-center gap-2 min-w-0">
            <ChampionPedestal sealId={equippedSeal} size="sm">
              <UnitEmblem
                id={summary.mvpHeal.defId}
                accent={CHAMP_BY_ID[summary.mvpHeal.defId]?.accent}
                size={28}
                className="shrink-0"
              />
            </ChampionPedestal>
            <div className="min-w-0">
              <div className="text-[10px] text-[#6CF2BA] font-semibold inline-flex items-center gap-1">
                <Heart size={10} /> Top Sustain
              </div>
              <div className="text-[11px] font-bold text-[#F5F1E8] truncate">
                {CHAMP_BY_ID[summary.mvpHeal.defId]?.name ?? summary.mvpHeal.defId}
              </div>
              <div className="font-mono text-[10px] text-[#B8C2D4]">
                {Math.round(summary.mvpHeal.healingDone)} Healed
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-lg bg-black/30 border border-white/10 px-2.5 py-2 flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-[#E7B04B]/14 border border-[#E7B04B]/35 flex items-center justify-center shrink-0">
              <Sparkles size={14} className="text-[#F5C758]" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] text-[#F5C758] font-semibold">Survivors</div>
              <div className="text-[11px] font-bold text-[#F5F1E8]">
                {snapshot.units.filter((u) => u.team === 'a' && u.alive).length} Allies Left
              </div>
              <div className="font-mono text-[10px] text-[#B8C2D4]">
                {snapshot.units.filter((u) => u.team === 'b' && u.alive).length} Enemies Left
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="text-[11px] text-[#D8DFEB] leading-snug flex items-start gap-1.5 pt-0.5">
        <Sparkles size={12} className="text-[#F5C758] shrink-0 mt-0.5" />
        <span>{summary.tip}</span>
      </div>
    </div>
  );
};
