import React, { useMemo, useState } from 'react';
import {
  Check,
  FlaskConical,
  Play,
  Plus,
  Shield,
  Sparkles,
  Swords,
  Trash2,
  X,
} from 'lucide-react';
import { initCombat, stepCombat } from '../games/crownHex/combat';
import { CHAMP_BY_ID, getActiveTraitCounts } from '../games/crownHex/data';
import { OwnedUnit } from '../games/crownHex/types';
import {
  AI_ARCHETYPES,
  AI_ARCHETYPE_BY_ID,
  AiArchetypeId,
  evaluateBoardTactics,
  generateArchetypeArmy,
} from '../lib/packageSystems';
import { usePlayer } from '../context/PlayerContext';
import { sfx } from '../lib/audio';

export interface SavedFormationEntry {
  id: string;
  name: string;
  entries: { defId: string; row: number; col: number }[];
}

interface FormationLabModalProps {
  boardUnits: OwnedUnit[];
  round: number;
  augments: string[];
  savedFormations: SavedFormationEntry[];
  onSaveFormationNamed: (name: string) => void;
  onDeleteFormation: (id: string) => void;
  onApplyCoordinates: (map: Map<string, { row: number; col: number }>, label: string) => void;
  onClose: () => void;
}

interface SimCandidate {
  id: string;
  label: string;
  kind: 'current' | 'preset' | 'saved';
  coordMap: Map<string, { row: number; col: number }>;
  units: OwnedUnit[];
}

interface SimResult {
  candidateId: string;
  label: string;
  won: boolean;
  winner: 'a' | 'b' | 'draw';
  survivingA: number;
  survivingB: number;
  remainingHpA: number;
  duration: number;
  totalDamage: number;
  totalHealing: number;
  effectiveness: number;
}

function assignTemplatePositions(
  units: OwnedUnit[],
  template: 'wall' | 'split' | 'corner' | 'dive'
): Map<string, { row: number; col: number }> {
  const map = new Map<string, { row: number; col: number }>();
  const melee = units.filter((u) => (CHAMP_BY_ID[u.defId]?.range ?? 1) <= 1);
  const ranged = units.filter((u) => (CHAMP_BY_ID[u.defId]?.range ?? 1) >= 2);
  const used = new Set<string>();

  const claim = (uid: string, candidates: [number, number][]) => {
    for (const [r, c] of candidates) {
      const key = `${r},${c}`;
      if (!used.has(key)) {
        used.add(key);
        map.set(uid, { row: r, col: c });
        return;
      }
    }
    for (let r = 3; r <= 5; r++) {
      for (let c = 0; c < 6; c++) {
        const key = `${r},${c}`;
        if (!used.has(key)) {
          used.add(key);
          map.set(uid, { row: r, col: c });
          return;
        }
      }
    }
  };

  if (template === 'wall') {
    const frontSlots: [number, number][] = [
      [3, 2], [3, 3], [3, 1], [3, 4], [3, 0], [3, 5],
      [4, 2], [4, 3], [4, 1], [4, 4], [4, 0], [4, 5],
    ];
    const backSlots: [number, number][] = [
      [5, 2], [5, 3], [5, 1], [5, 4], [5, 0], [5, 5],
      [4, 2], [4, 3], [4, 1], [4, 4], [4, 0], [4, 5],
    ];
    melee.forEach((u) => claim(u.uid, frontSlots));
    ranged.forEach((u) => claim(u.uid, backSlots));
  } else if (template === 'split') {
    const frontSlots: [number, number][] = [
      [3, 0], [3, 5], [3, 1], [3, 4], [4, 0], [4, 5],
      [4, 1], [4, 4], [3, 2], [3, 3], [4, 2], [4, 3],
    ];
    const backSlots: [number, number][] = [
      [5, 0], [5, 5], [5, 1], [5, 4], [5, 2], [5, 3],
      [4, 0], [4, 5], [4, 1], [4, 4], [4, 2], [4, 3],
    ];
    melee.forEach((u) => claim(u.uid, frontSlots));
    ranged.forEach((u) => claim(u.uid, backSlots));
  } else if (template === 'corner') {
    const frontSlots: [number, number][] = [
      [4, 1], [4, 2], [3, 1], [3, 2], [4, 0], [3, 0],
      [3, 3], [4, 3], [3, 4], [4, 4], [3, 5], [4, 5],
    ];
    const backSlots: [number, number][] = [
      [5, 0], [5, 1], [5, 2], [4, 3], [5, 3], [4, 4],
      [5, 4], [4, 5], [5, 5], [4, 2], [4, 1], [4, 0],
    ];
    melee.forEach((u) => claim(u.uid, frontSlots));
    ranged.forEach((u) => claim(u.uid, backSlots));
  } else {
    const frontSlots: [number, number][] = [
      [3, 1], [3, 4], [3, 2], [3, 3], [3, 0], [3, 5],
      [4, 1], [4, 4], [4, 2], [4, 3], [4, 0], [4, 5],
    ];
    const backSlots: [number, number][] = [
      [4, 2], [4, 3], [4, 1], [4, 4], [5, 2], [5, 3],
      [5, 1], [5, 4], [5, 0], [5, 5], [4, 0], [4, 5],
    ];
    melee.forEach((u) => claim(u.uid, frontSlots));
    ranged.forEach((u) => claim(u.uid, backSlots));
  }
  return map;
}

function runDeterministicSim(
  allyUnits: OwnedUnit[],
  enemyUnits: OwnedUnit[],
  augments: string[]
): Omit<SimResult, 'candidateId' | 'label' | 'effectiveness'> {
  const traitsA = getActiveTraitCounts(allyUnits);
  const traitsB = getActiveTraitCounts(enemyUnits);
  let snap = initCombat(allyUnits, enemyUnits, augments, [], false);
  let steps = 0;
  while (!snap.winner && steps < 600) {
    snap = stepCombat(snap, 0.08, traitsA, traitsB).snapshot;
    steps += 1;
  }
  const allyPost = snap.units.filter((u) => u.team === 'a');
  const remainingHpA = allyPost.reduce((s, u) => s + (u.alive ? Math.round(u.hp) : 0), 0);
  const totalDamage = allyPost.reduce((s, u) => s + u.damageDealt, 0);
  const totalHealing = allyPost.reduce((s, u) => s + u.healingDone + u.shieldsGranted, 0);
  const winner = snap.winner ?? 'draw';
  return {
    won: winner === 'a',
    winner,
    survivingA: snap.survivingA,
    survivingB: snap.survivingB,
    remainingHpA,
    duration: Number(snap.elapsed.toFixed(1)),
    totalDamage,
    totalHealing,
  };
}

export const FormationLabModal: React.FC<FormationLabModalProps> = ({
  boardUnits,
  round,
  augments,
  savedFormations,
  onSaveFormationNamed,
  onDeleteFormation,
  onApplyCoordinates,
  onClose,
}) => {
  const { incrementChallengeCounter } = usePlayer();
  const [archetypeId, setArchetypeId] = useState<AiArchetypeId>('bulwark');
  const [testRound, setTestRound] = useState<number>(Math.max(3, round));
  const [newName, setNewName] = useState<string>('');
  const [results, setResults] = useState<SimResult[]>([]);

  const enemyArmy = useMemo(
    () => generateArchetypeArmy(archetypeId, testRound, boardUnits),
    [archetypeId, testRound, boardUnits]
  );

  const candidates = useMemo<SimCandidate[]>(() => {
    const curMap = new Map<string, { row: number; col: number }>();
    boardUnits.forEach((u) => {
      if (u.boardPos) curMap.set(u.uid, { ...u.boardPos });
    });

    const list: SimCandidate[] = [
      {
        id: 'current',
        label: 'Current Board',
        kind: 'current',
        coordMap: curMap,
        units: boardUnits,
      },
    ];

    const presets: { id: 'wall' | 'split' | 'corner' | 'dive'; label: string }[] = [
      { id: 'wall', label: 'Shield Wall (Frontline)' },
      { id: 'split', label: 'Split Flanks (Anti-AoE)' },
      { id: 'corner', label: 'Corner Bastion (Anti-Dive)' },
      { id: 'dive', label: 'Aggressive Wedge' },
    ];

    for (const p of presets) {
      const cmap = assignTemplatePositions(boardUnits, p.id);
      list.push({
        id: p.id,
        label: p.label,
        kind: 'preset',
        coordMap: cmap,
        units: boardUnits.map((u) => ({
          ...u,
          boardPos: cmap.get(u.uid) ?? u.boardPos,
        })),
      });
    }

    for (const sf of savedFormations) {
      const cmap = new Map<string, { row: number; col: number }>();
      const usedCoords = new Set<string>();
      for (const e of sf.entries) {
        const key = `${e.row},${e.col}`;
        if (usedCoords.has(key)) continue;
        const match = boardUnits.find((u) => u.defId === e.defId && !cmap.has(u.uid));
        if (match) {
          usedCoords.add(key);
          cmap.set(match.uid, { row: e.row, col: e.col });
        }
      }
      if (cmap.size > 0) {
        list.push({
          id: sf.id,
          label: sf.name,
          kind: 'saved',
          coordMap: cmap,
          units: boardUnits.map((u) => ({
            ...u,
            boardPos: cmap.get(u.uid) ?? u.boardPos,
          })),
        });
      }
    }

    return list;
  }, [boardUnits, savedFormations]);

  const handleRunComparison = () => {
    if (boardUnits.length === 0) return;
    sfx.cast();
    const out: SimResult[] = candidates.map((c) => {
      const sim = runDeterministicSim(c.units, enemyArmy, augments);
      const tactics = evaluateBoardTactics(c.units, enemyArmy);
      return {
        candidateId: c.id,
        label: c.label,
        effectiveness: tactics.effectivenessScore,
        ...sim,
      };
    });
    out.sort((a, b) => {
      if (a.won !== b.won) return a.won ? -1 : 1;
      if (a.survivingA !== b.survivingA) return b.survivingA - a.survivingA;
      return b.remainingHpA - a.remainingHpA;
    });
    setResults(out);
    incrementChallengeCounter('formationTests', 1);
  };

  const arch = AI_ARCHETYPE_BY_ID[archetypeId];

  return (
    <div
      className="fixed inset-0 z-50 overlay-scrim flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Formation Laboratory"
    >
      <div className="w-full max-w-4xl modal-frame rounded-2xl p-5 sm:p-6 space-y-4 max-h-[90vh] flex flex-col overflow-hidden anim-toast-in">
        <div className="flex items-start justify-between gap-3 shrink-0">
          <div>
            <div className="text-xs font-semibold text-[#F5B742] inline-flex items-center gap-1.5">
              <FlaskConical size={13} />
              Formation Laboratory
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F2EEE4]">
              Test &amp; Compare Formations
            </h2>
            <p className="text-xs text-[#9BA8C7] mt-0.5">
              Benchmark your current squad layouts against the exact same controlled AI Archetype without rebuilding your team.
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close Formation Laboratory"
            className="p-2 rounded-lg bg-[#141A2E] border border-white/15 text-[#C5CEE3] hover:text-[#F2EEE4] cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto space-y-4 pr-1">
          {/* Save Named Formation + Opponent Selector */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-7 panel-surface rounded-xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-semibold text-[#ECE8DF]">
                <span>Controlled AI Opponent</span>
                <span className="font-mono text-[11px] text-[#9BA8C7]">
                  Scale Round:
                  <select
                    value={testRound}
                    onChange={(e) => setTestRound(Number(e.target.value))}
                    className="ml-1.5 bg-[#0B0E1A] border border-white/15 rounded px-1.5 py-0.5 text-[#F5B742]"
                  >
                    {Array.from(new Set([2, 4, 6, 8, 10, 12, 15, 20, 25, Math.max(3, round)]))
                      .sort((a, b) => a - b)
                      .map((r) => (
                        <option key={r} value={r}>
                          R{r}{r > 10 ? ` (T${Math.ceil(r / 10)})` : ''}
                        </option>
                      ))}
                  </select>
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {AI_ARCHETYPES.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => {
                      sfx.click();
                      setArchetypeId(a.id);
                    }}
                    className={`px-2.5 py-1.5 rounded-lg border text-left text-[11px] transition-colors cursor-pointer ${
                      archetypeId === a.id
                        ? 'bg-[#1D2542] border-[#F5B742] text-[#F2EEE4]'
                        : 'bg-[#0B0E1A]/65 border-white/10 text-[#9BA8C7] hover:border-white/25'
                    }`}
                  >
                    <div className="font-semibold truncate" style={{ color: a.accent }}>
                      {a.name}
                    </div>
                    <div className="text-[10px] truncate text-[#C5CEE3]">{a.identity}</div>
                  </button>
                ))}
              </div>
              <div className="text-[11px] text-[#C5CEE3] bg-[#0B0E1A]/65 border border-white/8 rounded-lg p-2">
                <span className="font-semibold" style={{ color: arch.accent }}>
                  {arch.name}:
                </span>{' '}
                {arch.strategyDesc}
              </div>
            </div>

            <div className="lg:col-span-5 panel-surface rounded-xl p-3.5 flex flex-col justify-between gap-2.5">
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#ECE8DF]">Save &amp; Name Current Board</div>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newName}
                    maxLength={28}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder={`Formation R${round}`}
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#0B0E1A] border border-white/15 text-xs text-[#F2EEE4]"
                  />
                  <button
                    type="button"
                    disabled={boardUnits.length === 0}
                    onClick={() => {
                      const label = newName.trim() || `Custom R${round} (${boardUnits.length})`;
                      onSaveFormationNamed(label);
                      setNewName('');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#1D2542] hover:bg-[#263560] border border-[#36D399]/45 text-xs font-semibold text-[#52E5B0] inline-flex items-center gap-1 cursor-pointer disabled:opacity-45"
                  >
                    <Plus size={12} /> Save
                  </button>
                </div>

                {savedFormations.length > 0 && (
                  <div className="space-y-1 max-h-20 overflow-y-auto pr-0.5">
                    {savedFormations.map((sf) => (
                      <div
                        key={sf.id}
                        className="flex items-center justify-between text-[11px] bg-[#0B0E1A]/60 border border-white/8 rounded px-2 py-1"
                      >
                        <span className="text-[#D2D8E4] truncate">{sf.name}</span>
                        <button
                          type="button"
                          onClick={() => onDeleteFormation(sf.id)}
                          className="text-[#9BA8C7] hover:text-[#F2645D] p-0.5 cursor-pointer"
                          title="Delete saved formation"
                        >
                          <Trash2 size={11} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={boardUnits.length === 0}
                onClick={handleRunComparison}
                className="w-full py-2.5 px-4 rounded-xl retro-cta font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45"
              >
                <Play size={14} />
                Simulate All Formations ({candidates.length}) vs {arch.name}
              </button>
            </div>
          </div>

          {/* Comparison Results */}
          {boardUnits.length === 0 ? (
            <div className="panel-surface rounded-xl p-6 text-center text-xs text-[#9BA8C7]">
              Deploy at least 1 unit on your Crown Hex board first to benchmark formations.
            </div>
          ) : results.length === 0 ? (
            <div className="panel-surface rounded-xl p-6 text-center space-y-1.5">
              <Swords size={22} className="mx-auto text-[#F5B742]/75" />
              <div className="text-sm font-semibold text-[#F2EEE4]">Ready to Benchmark</div>
              <p className="text-xs text-[#9BA8C7]">
                Click <strong>Simulate All Formations</strong> above to run {candidates.length} deterministic battles against <strong>{arch.name}</strong> and rank the strongest layout.
              </p>
            </div>
          ) : (
            <div className="panel-surface rounded-xl overflow-hidden">
              <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between text-xs">
                <span className="font-semibold text-[#F5B742] inline-flex items-center gap-1.5">
                  <Sparkles size={13} />
                  Head-to-Head Results vs {arch.name} (R{testRound})
                </span>
                <span className="font-mono text-[11px] text-[#9BA8C7]">
                  Best remaining HP &amp; survivors ranked first
                </span>
              </div>
              <div className="divide-y divide-white/8">
                {results.map((r, idx) => {
                  const cand = candidates.find((c) => c.id === r.candidateId);
                  return (
                    <div
                      key={r.candidateId}
                      className={`px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                        idx === 0 ? 'bg-[#36D399]/8' : ''
                      }`}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-mono text-[11px] text-[#F5B742] font-bold">#{idx + 1}</span>
                          <span className="font-bold text-[#F2EEE4] truncate">{r.label}</span>
                          <span
                            className={`text-[10px] font-mono font-bold ${
                              r.won ? 'text-[#36D399]' : 'text-[#F2645D]'
                            }`}
                          >
                            {r.won ? '▲ WIN' : '▼ LOSS'}
                          </span>
                          <span className="text-[10px] font-mono text-[#9BA8C7]">
                            · Fit {r.effectiveness}%
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-3 text-[11px] font-mono tabular-nums text-[#C5CEE3]">
                          <span>Survivors: {r.survivingA} vs {r.survivingB}</span>
                          <span>HP Left: {r.remainingHpA}</span>
                          <span>DMG: {r.totalDamage}</span>
                          <span>Heal/SHD: {r.totalHealing}</span>
                          <span>Time: {r.duration}s</span>
                        </div>
                      </div>
                      {cand && cand.id !== 'current' && (
                        <button
                          type="button"
                          onClick={() => {
                            sfx.merge();
                            onApplyCoordinates(cand.coordMap, cand.label);
                            onClose();
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#1D2542] hover:bg-[#27345E] border border-[#36D399]/50 text-xs font-semibold text-[#7CECC2] inline-flex items-center gap-1 shrink-0 cursor-pointer"
                        >
                          <Check size={13} />
                          Apply Layout
                        </button>
                      )}
                      {cand && cand.id === 'current' && (
                        <span className="text-[11px] font-semibold text-[#9BA8C7] inline-flex items-center gap-1 shrink-0">
                          <Shield size={12} /> Active
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
