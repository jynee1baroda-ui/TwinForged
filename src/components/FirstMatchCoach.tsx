import React from 'react';
import { CheckCircle2, Compass, HelpCircle, X } from 'lucide-react';
import { sfx } from '../lib/audio';

interface FirstMatchCoachProps {
  totalOwnedUnits: number;
  deployedCount: number;
  stashItemCount: number;
  equippedItemCount: number;
  onDismiss: () => void;
  onOpenGuide: () => void;
}

export const FirstMatchCoach: React.FC<FirstMatchCoachProps> = ({
  totalOwnedUnits,
  deployedCount,
  stashItemCount,
  equippedItemCount,
  onDismiss,
  onOpenGuide,
}) => {
  const step1Done = totalOwnedUnits >= 2;
  const step2Done = deployedCount >= 2;
  const step3Done = equippedItemCount >= 1 || stashItemCount === 0;

  const steps = [
    { id: 1, label: '1. Recruit Hero', done: step1Done },
    { id: 2, label: '2. Deploy Squad', done: step2Done },
    { id: 3, label: '3. Equip Item', done: step3Done },
    { id: 4, label: '4. Start Combat', done: false },
  ];

  const activeIdx = !step1Done ? 0 : !step2Done ? 1 : !step3Done ? 2 : 3;

  const activeHint =
    activeIdx === 0
      ? 'Click any hero card in the Shop below to recruit your second champion.'
      : activeIdx === 1
      ? 'Click your new Bench hero, then click a green tile (Row 4 Front for melee, Rows 5–6 for ranged).'
      : activeIdx === 2
      ? 'Click an item in your Stash (right), then click a hero on the board to equip it.'
      : 'Squad geared and positioned — click Start Combat to fight Round 1!';

  return (
    <div
      role="region"
      aria-label="First-Match Coach"
      className="rounded-xl bg-gradient-to-r from-[#231A0E]/95 via-[#181410]/95 to-[#141A26]/95 border border-[#F5C758]/50 px-3 py-2 shrink-0 shadow-[0_8px_24px_rgba(0,0,0,0.4)] anim-toast-in"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Compass size={14} className="text-[#F5C758] shrink-0" />
          <span className="text-[11px] font-bold text-[#FFE7AE] whitespace-nowrap">
            Round 1 Coach:
          </span>
          <span className="text-[11px] text-[#E6DAC4] truncate">{activeHint}</span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              sfx.click();
              onOpenGuide();
            }}
            className="px-2 py-0.5 rounded-md bg-[#141A2E] hover:bg-[#1E2642] border border-white/12 text-[10px] font-semibold text-[#CBD4E6] inline-flex items-center gap-1 cursor-pointer"
          >
            <HelpCircle size={10} />
            Guide
          </button>
          <button
            type="button"
            onClick={() => {
              sfx.click();
              onDismiss();
            }}
            className="px-2 py-0.5 rounded-md bg-[#141A2E] hover:bg-[#222B42] border border-white/12 text-[10px] font-semibold text-[#9BA8C7] hover:text-[#F5F1E8] inline-flex items-center gap-1 cursor-pointer"
            title="Hide First-Match Coach permanently"
          >
            <X size={10} />
            Skip Coach
          </button>
        </div>
      </div>

      <div className="mt-1.5 grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[10px]">
        {steps.map((s, idx) => {
          const isCurrent = idx === activeIdx;
          return (
            <div
              key={s.id}
              className={`px-2 py-1 rounded-md border flex items-center gap-1.5 font-medium transition-colors ${
                s.done
                  ? 'bg-[#36D399]/14 border-[#36D399]/45 text-[#9DF2D1]'
                  : isCurrent
                  ? 'bg-[#F5C758]/16 border-[#F5C758]/70 text-[#FFF4DC]'
                  : 'bg-[#0E121B]/75 border-white/8 text-[#8D96A8]'
              }`}
            >
              {s.done ? (
                <CheckCircle2 size={11} className="text-[#36D399] shrink-0" />
              ) : (
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    isCurrent ? 'bg-[#F5C758] animate-pulse' : 'bg-[#4E586E]'
                  }`}
                />
              )}
              <span className="truncate">{s.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
