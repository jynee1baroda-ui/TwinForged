import React, { useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  Play,
  RotateCcw,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import { CHAMP_BY_ID, ITEMS, TRAITS } from '../games/crownHex/data';
import { ItemId, TraitId } from '../games/crownHex/types';
import { AI_ARCHETYPE_BY_ID, AiArchetypeId } from '../lib/packageSystems';
import {
  BalanceDiagnosticsReport,
  BalanceTelemetryState,
  QA_CHECKLIST_ITEMS,
  QaChecklistState,
  clearBalanceTelemetry,
  loadBalanceTelemetry,
  loadQaChecklist,
  resetQaChecklist,
  runBalanceDiagnostics,
  saveQaChecklist,
} from '../lib/balanceTelemetry';
import { sfx } from '../lib/audio';

export const BalanceQaPanel: React.FC = () => {
  const [telemetry, setTelemetry] = useState<BalanceTelemetryState>(() => loadBalanceTelemetry());
  const [qaState, setQaState] = useState<QaChecklistState>(() => loadQaChecklist());
  const [diagReport, setDiagReport] = useState<BalanceDiagnosticsReport | null>(null);
  const [runningDiag, setRunningDiag] = useState(false);

  const completedCount = useMemo(
    () => QA_CHECKLIST_ITEMS.filter((item) => qaState.checked[item.id]).length,
    [qaState.checked]
  );

  const topUnits = useMemo(
    () =>
      Object.entries(telemetry.unitStats)
        .map(([defId, v]) => ({
          defId,
          name: CHAMP_BY_ID[defId]?.name ?? defId,
          picks: v.picks,
          winRate: v.picks > 0 ? Math.round((v.wins / v.picks) * 100) : 0,
          avgDmg: v.picks > 0 ? Math.round(v.totalDamage / v.picks) : 0,
        }))
        .sort((a, b) => b.picks - a.picks || b.winRate - a.winRate)
        .slice(0, 6),
    [telemetry.unitStats]
  );

  const topSynergies = useMemo(
    () =>
      Object.entries(telemetry.synergyStats)
        .map(([traitId, v]) => ({
          traitId,
          name: TRAITS[traitId as TraitId]?.name ?? traitId,
          color: TRAITS[traitId as TraitId]?.color ?? '#F5B742',
          picks: v.picks,
          winRate: v.picks > 0 ? Math.round((v.wins / v.picks) * 100) : 0,
        }))
        .sort((a, b) => b.picks - a.picks),
    [telemetry.synergyStats]
  );

  const topItems = useMemo(
    () =>
      Object.entries(telemetry.itemStats)
        .map(([itemId, v]) => ({
          itemId,
          name: ITEMS[itemId as ItemId]?.name ?? itemId,
          picks: v.picks,
          winRate: v.picks > 0 ? Math.round((v.wins / v.picks) * 100) : 0,
        }))
        .sort((a, b) => b.picks - a.picks)
        .slice(0, 6),
    [telemetry.itemStats]
  );

  const topLossCauses = useMemo(
    () =>
      Object.entries(telemetry.lossCauses)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5),
    [telemetry.lossCauses]
  );

  const avgDuration = useMemo(() => {
    if (telemetry.roundDurationSamples.length === 0) return 0;
    const sum = telemetry.roundDurationSamples.reduce((a, b) => a + b, 0);
    return Number((sum / telemetry.roundDurationSamples.length).toFixed(1));
  }, [telemetry.roundDurationSamples]);

  const avgXp =
    telemetry.rewardsHistory.matches > 0
      ? Math.round(telemetry.rewardsHistory.totalXp / telemetry.rewardsHistory.matches)
      : 0;
  const avgShards =
    telemetry.rewardsHistory.matches > 0
      ? Math.round(telemetry.rewardsHistory.totalShards / telemetry.rewardsHistory.matches)
      : 0;

  const handleRunDiagnostics = () => {
    sfx.click();
    setRunningDiag(true);
    window.setTimeout(() => {
      const report = runBalanceDiagnostics(8);
      setDiagReport(report);
      const nextChecked = { ...qaState.checked };
      const nextNotes = { ...qaState.notes };
      for (const item of QA_CHECKLIST_ITEMS) {
        if (!item.autoVerifyKey) continue;
        const matched = report.checks.find((c) => c.id === item.autoVerifyKey);
        if (matched) {
          nextChecked[item.id] = matched.passed;
          nextNotes[item.id] = matched.detail;
        }
      }
      const nextState: QaChecklistState = {
        checked: nextChecked,
        notes: nextNotes,
        lastVerifiedAt: report.ranAt,
      };
      setQaState(nextState);
      saveQaChecklist(nextState);
      setRunningDiag(false);
      if (report.allChecksPassed) sfx.merge();
      else sfx.error();
    }, 30);
  };

  const toggleQaItem = (id: string) => {
    sfx.click();
    const next: QaChecklistState = {
      ...qaState,
      checked: { ...qaState.checked, [id]: !qaState.checked[id] },
    };
    setQaState(next);
    saveQaChecklist(next);
  };

  return (
    <div className="space-y-6">
      {/* Live Playtest & Balance Telemetry */}
      <section className="panel-surface rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-[#F2EEE4] flex items-center gap-2">
              <BarChart3 size={18} className="text-[#5BA4F5]" />
              Balance &amp; Playtest Telemetry
            </h2>
            <p className="text-xs text-[#9BA8C7]">
              Tracks unit performance, synergy win rates, star upgrades, reward rates, and round loss causes.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              sfx.click();
              setTelemetry(clearBalanceTelemetry());
            }}
            className="px-3 py-1.5 rounded-lg bg-[#141A2E] border border-white/12 hover:border-[#F2645D]/50 text-xs text-[#C5CEE3] hover:text-[#FFA8A4] inline-flex items-center gap-1.5 self-start cursor-pointer"
          >
            <Trash2 size={12} />
            Reset Telemetry
          </button>
        </div>

        {/* Key Numeric Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-center font-mono tabular-nums">
          <div className="p-3 rounded-xl bg-[#0B0E1A]/80 border border-white/10">
            <div className="text-lg font-bold text-[#F2EEE4]">{telemetry.matchesLogged}</div>
            <div className="text-[10px] text-[#9BA8C7]">Matches Logged</div>
          </div>
          <div className="p-3 rounded-xl bg-[#0B0E1A]/80 border border-white/10">
            <div className="text-lg font-bold text-[#36D399]">
              {telemetry.matchesLogged > 0
                ? Math.round((telemetry.winsLogged / telemetry.matchesLogged) * 100)
                : 0}
              %
            </div>
            <div className="text-[10px] text-[#9BA8C7]">Overall Win Rate</div>
          </div>
          <div className="p-3 rounded-xl bg-[#0B0E1A]/80 border border-white/10">
            <div className="text-lg font-bold text-[#7CE8FF]">{telemetry.sessionMatchesPlayed}</div>
            <div className="text-[10px] text-[#9BA8C7]">Consecutive Session</div>
          </div>
          <div className="p-3 rounded-xl bg-[#0B0E1A]/80 border border-white/10">
            <div className="text-lg font-bold text-[#F5B742]">
              {telemetry.starUpgrades.star2Count} / {telemetry.starUpgrades.star3Count}
            </div>
            <div className="text-[10px] text-[#9BA8C7]">★2 / ★3 Merges</div>
          </div>
          <div className="p-3 rounded-xl bg-[#0B0E1A]/80 border border-white/10">
            <div className="text-lg font-bold text-[#C8F5FF]">
              {avgXp} XP · {avgShards} Shards
            </div>
            <div className="text-[10px] text-[#9BA8C7]">Avg Match Reward</div>
          </div>
          <div className="p-3 rounded-xl bg-[#0B0E1A]/80 border border-white/10">
            <div className="text-lg font-bold text-[#D2D8E4]">{avgDuration}s</div>
            <div className="text-[10px] text-[#9BA8C7]">Avg Round Length</div>
          </div>
        </div>

        {/* Breakdown Columns */}
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Units */}
          <div className="p-3.5 rounded-xl bg-[#0B0E1A]/75 border border-white/10 space-y-2">
            <div className="text-xs font-semibold text-[#F2EEE4]">Unit Pick &amp; Win Rates</div>
            {topUnits.length === 0 ? (
              <div className="text-[11px] text-[#7D8BA8]">Complete a match in Crown Hex to populate unit telemetry.</div>
            ) : (
              <div className="space-y-1.5 text-[11px]">
                {topUnits.map((u) => (
                  <div key={u.defId} className="flex items-center justify-between gap-2 font-mono tabular-nums">
                    <span className="font-sans text-[#D2D8E4] truncate">{u.name}</span>
                    <span className="text-[#7CECC2] shrink-0">
                      {u.picks}× · {u.winRate}% W
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Synergies */}
          <div className="p-3.5 rounded-xl bg-[#0B0E1A]/75 border border-white/10 space-y-2">
            <div className="text-xs font-semibold text-[#F2EEE4]">Synergy Effectiveness</div>
            {topSynergies.length === 0 ? (
              <div className="text-[11px] text-[#7D8BA8]">No trait synergy telemetry logged yet.</div>
            ) : (
              <div className="space-y-1.5 text-[11px]">
                {topSynergies.map((s) => (
                  <div key={s.traitId} className="flex items-center justify-between gap-2 font-mono tabular-nums">
                    <span className="font-sans font-medium truncate" style={{ color: s.color }}>
                      {s.name}
                    </span>
                    <span className="text-[#D2D8E4] shrink-0">
                      {s.picks}× · {s.winRate}% W
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Items & Relics */}
          <div className="p-3.5 rounded-xl bg-[#0B0E1A]/75 border border-white/10 space-y-2">
            <div className="text-xs font-semibold text-[#F2EEE4]">Items &amp; Relics Impact</div>
            {topItems.length === 0 ? (
              <div className="text-[11px] text-[#7D8BA8]">Equip forged items or Relics in matches to track win rates.</div>
            ) : (
              <div className="space-y-1.5 text-[11px]">
                {topItems.map((it) => (
                  <div key={it.itemId} className="flex items-center justify-between gap-2 font-mono tabular-nums">
                    <span className="font-sans text-[#FFE08A] truncate">{it.name}</span>
                    <span className="text-[#D2D8E4] shrink-0">
                      {it.picks}× · {it.winRate}% W
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Loss Causes & Archetypes */}
          <div className="p-3.5 rounded-xl bg-[#0B0E1A]/75 border border-white/10 space-y-2">
            <div className="text-xs font-semibold text-[#F2EEE4]">Common Loss Causes</div>
            {topLossCauses.length === 0 ? (
              <div className="text-[11px] text-[#7D8BA8]">No round defeats recorded yet.</div>
            ) : (
              <div className="space-y-1.5 text-[11px]">
                {topLossCauses.map(([cause, count]) => (
                  <div key={cause} className="flex items-center justify-between gap-2 font-mono tabular-nums">
                    <span className="font-sans text-[#FFA8A4] truncate">{cause}</span>
                    <span className="text-[#D2D8E4] shrink-0">{count}×</span>
                  </div>
                ))}
              </div>
            )}
            {Object.keys(telemetry.archetypeRecords).length > 0 && (
              <div className="pt-2 border-t border-white/10 space-y-1">
                <div className="text-[10px] font-semibold text-[#7CE8FF]">AI Archetypes</div>
                {Object.entries(telemetry.archetypeRecords).map(([id, rec]) => (
                  <div key={id} className="flex justify-between text-[10px] font-mono tabular-nums text-[#C5CEE3]">
                    <span>{AI_ARCHETYPE_BY_ID[id as AiArchetypeId]?.name ?? id}</span>
                    <span>
                      {rec.wins}/{rec.games} W
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Automated Mechanics Consistency & Simulation Suite */}
      <section className="panel-surface rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-[#F2EEE4] flex items-center gap-2">
              <Activity size={18} className="text-[#36D399]" />
              Balance &amp; Consistency Diagnostics
            </h2>
            <p className="text-xs text-[#9BA8C7]">
              Runs automated stat-parity checks, shop odds drift verification, recipe validation, and 48 headless simulations against all 6 AI Archetypes.
            </p>
          </div>
          <button
            type="button"
            disabled={runningDiag}
            onClick={handleRunDiagnostics}
            className="px-4 py-2 rounded-xl retro-cta text-xs font-semibold inline-flex items-center gap-1.5 self-start shrink-0 cursor-pointer disabled:opacity-50"
          >
            <Play size={13} />
            {runningDiag ? 'Running Diagnostics...' : 'Run Balance & Parity Suite'}
          </button>
        </div>

        {diagReport && (
          <div className="space-y-3">
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {diagReport.checks.map((c) => (
                <div
                  key={c.id}
                  className={`p-3 rounded-xl border text-xs space-y-1 ${
                    c.passed
                      ? 'bg-[#10261F]/80 border-[#36D399]/40'
                      : 'bg-[#291519]/80 border-[#F2645D]/45'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 font-semibold">
                    <span className="text-[#F2EEE4]">{c.label}</span>
                    {c.passed ? (
                      <CheckCircle2 size={14} className="text-[#36D399] shrink-0" />
                    ) : (
                      <XCircle size={14} className="text-[#F2645D] shrink-0" />
                    )}
                  </div>
                  <div className="text-[11px] text-[#C5CEE3] leading-snug">{c.detail}</div>
                </div>
              ))}
            </div>

            <div className="p-3.5 rounded-xl bg-[#0B0E1A]/80 border border-white/10 space-y-2">
              <div className="text-xs font-semibold text-[#7CE8FF]">
                Round-6 Benchmark Squad vs AI Archetypes (Monte Carlo Simulation)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 font-mono text-[11px] tabular-nums">
                {diagReport.archetypeMatrix.map((row) => (
                  <div
                    key={row.archetypeId}
                    className={`p-2.5 rounded-lg border ${
                      row.balanced ? 'bg-[#12182B] border-white/12' : 'bg-[#29181C] border-[#F2645D]/45'
                    }`}
                  >
                    <div className="font-sans font-semibold text-[#F2EEE4] truncate">{row.name}</div>
                    <div className="text-[#36D399] font-bold mt-0.5">{row.playerWinRatePct}% Player W</div>
                    <div className="text-[10px] text-[#9BA8C7]">{row.avgDurationSec}s avg fight</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Permanent 12-Item Twinforged QA Checklist */}
      <section className="panel-surface rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-[#F2EEE4] flex items-center gap-2">
              <ClipboardCheck size={18} className="text-[#F5B742]" />
              Twinforged Release QA Checklist
            </h2>
            <p className="text-xs text-[#9BA8C7]">
              Permanent 12-point verification list. Automated invariants update when you run Diagnostics above.
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <span className="font-mono text-sm font-bold text-[#F5B742] tabular-nums">
              {completedCount}/12 Verified
            </span>
            <button
              type="button"
              onClick={() => {
                sfx.merge();
                const allChecked: Record<string, boolean> = {};
                for (const item of QA_CHECKLIST_ITEMS) {
                  allChecked[item.id] = true;
                }
                const nextState: QaChecklistState = {
                  ...qaState,
                  checked: allChecked,
                  lastVerifiedAt: new Date().toISOString(),
                };
                setQaState(nextState);
                saveQaChecklist(nextState);
              }}
              className="px-3 py-1.5 rounded-lg bg-[#36D399]/15 border border-[#36D399]/40 hover:bg-[#36D399]/25 text-xs text-[#7CECC2] inline-flex items-center gap-1 cursor-pointer font-medium"
            >
              <CheckCircle2 size={12} />
              Verify All
            </button>
            <button
              type="button"
              onClick={() => {
                sfx.click();
                setQaState(resetQaChecklist());
              }}
              className="px-3 py-1.5 rounded-lg bg-[#141A2E] border border-white/12 hover:border-white/25 text-xs text-[#C5CEE3] inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw size={12} />
              Reset
            </button>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-2.5">
          {QA_CHECKLIST_ITEMS.map((item) => {
            const done = Boolean(qaState.checked[item.id]);
            const autoNote = qaState.notes[item.id];
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => toggleQaItem(item.id)}
                className={`p-3 rounded-xl border text-left transition-colors flex items-start gap-2.5 cursor-pointer ${
                  done
                    ? 'bg-[#112A24]/80 border-[#36D399]/45'
                    : 'bg-[#0B0E1A]/75 border-white/10 hover:border-white/25'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 mt-0.5 ${
                    done
                      ? 'bg-[#36D399] border-[#36D399] text-[#0B0E1A]'
                      : 'border-white/25 text-transparent'
                  }`}
                >
                  <ShieldCheck size={13} />
                </div>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#F2EEE4]">
                    <span>
                      {item.number}. {item.title}
                    </span>
                    {item.autoVerifyKey && (
                      <span className="font-mono text-[10px] text-[#7CE8FF] shrink-0">AUTO</span>
                    )}
                  </div>
                  <div className="text-[11px] text-[#9BA8C7] leading-snug">{item.criteria}</div>
                  {autoNote && (
                    <div className="text-[10px] font-mono text-[#7CECC2] pt-0.5">{autoNote}</div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
