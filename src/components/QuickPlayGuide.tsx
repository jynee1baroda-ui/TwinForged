import React, { useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, Cpu, Flame, Hammer, Shield, Sparkles, Swords, Trophy, Users, X } from 'lucide-react';

export type QuickGuideGame = 'crown-hex' | 'banner-clash' | 'relic-blitz';

interface QuickPlayGuideProps {
  game: QuickGuideGame;
  forceOpen?: boolean;
  onClose?: () => void;
}

type GuideTab = 'overview' | 'economy' | 'forge' | 'synergies' | 'archetypes' | 'tactics';

const GUIDE_TABS: { id: GuideTab; label: string; icon: React.ReactNode }[] = [
  { id: 'overview', label: 'Welcome & Lore', icon: <BookOpen size={14} /> },
  { id: 'economy', label: 'Gold & XP Economy', icon: <Trophy size={14} /> },
  { id: 'forge', label: 'Forge & Provisions', icon: <Hammer size={14} /> },
  { id: 'synergies', label: 'Traits & Synergies', icon: <Shield size={14} /> },
  { id: 'archetypes', label: 'AI Archetypes', icon: <Cpu size={14} /> },
  { id: 'tactics', label: 'Advanced Tactics', icon: <Swords size={14} /> },
];

export const QuickPlayGuide: React.FC<QuickPlayGuideProps> = ({
  forceOpen = false,
  onClose,
}) => {
  const [open, setOpen] = useState(forceOpen);
  const [activeTab, setActiveTab] = useState<GuideTab>('overview');

  useEffect(() => {
    if (forceOpen) {
      setOpen(true);
    }
  }, [forceOpen]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleDismiss();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const handleDismiss = () => {
    setOpen(false);
    onClose?.();
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70] overlay-scrim flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-3xl max-h-[90vh] modal-frame rounded-2xl flex flex-col shadow-2xl anim-toast-in overflow-hidden border border-[#343E4F]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between bg-[#141820]/95 backdrop-blur shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#E7B04B]/18 border border-[#E7B04B]/40 flex items-center justify-center shrink-0 shadow-[0_0_20px_rgba(231,176,75,0.22)]">
              <Sparkles size={20} className="text-[#E7B04B]" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-[#F5F1E8] tracking-wide">
                Strategy Handbook — Forge, Traits &amp; AI Guide
              </h2>
              <p className="text-xs text-[#A8B1C2]">
                Detailed reference for gold economy, item recipes, trait bonuses, and AI matchups
              </p>
            </div>
          </div>
          <button
            onClick={handleDismiss}
            className="p-2 rounded-xl text-[#A8B1C2] hover:text-[#F5F1E8] hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Close Handbook"
          >
            <X size={18} />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="px-4 py-2.5 bg-[#101318] border-b border-white/10 flex items-center gap-1.5 overflow-x-auto shrink-0">
          {GUIDE_TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-[#212834] text-[#E7B04B] border border-[#E7B04B]/35 shadow-md'
                  : 'text-[#A8B1C2] hover:text-[#F5F1E8] hover:bg-white/5'
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        {/* Body Content */}
        <div className="p-6 overflow-y-auto space-y-6 text-sm text-[#D6D9E2] leading-relaxed">
          {activeTab === 'overview' && (
            <div className="space-y-4">
              <div className="rounded-xl p-4 bg-[#181D26] border border-[#E7B04B]/25 space-y-2">
                <div className="text-xs font-bold text-[#E7B04B] uppercase tracking-wider">Quick 30-Second Rules (Read First!)</div>
                <div className="grid sm:grid-cols-2 gap-2 text-xs text-[#D6D9E2] pt-1">
                  <div><strong className="text-[#F5F1E8]">1. Auto-Merge &amp; ★5 Ascend:</strong> 3 copies merge to ★2 (3 ★2s to ★3), then pay Gold to Ascend heroes up to ★5.</div>
                  <div><strong className="text-[#F5F1E8]">2. Full 18-Hero Board:</strong> Level up to Lv.18 to fill all 18 hexes! Put Tanks up front (Row 4) and Ranged/Healers behind (Rows 5–6).</div>
                  <div><strong className="text-[#F5F1E8]">3. Forge &amp; ★5 Temper Gear:</strong> Give any hero up to 8 Artifacts/Relics, then Temper items up to ★5 for huge late-game power.</div>
                  <div><strong className="text-[#F5F1E8]">4. HP Sustain &amp; 10-Run Ladders:</strong> Fortify Max HP with gold, stack Mender healing, and advance into higher 10-run Ladder Tiers &amp; Endless Mode.</div>
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/8 space-y-1.5">
                  <div className="font-semibold text-xs text-[#E7B04B]">Crown Hex (6×6 Grid)</div>
                  <p className="text-[11px] text-[#A8B1C2]">10-run Ladder Tiers, 12-wave Boss Siege, and Endless scaling. Field up to 18 ★5 champions across 11 trait synergies.</p>
                </div>
                <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/8 space-y-1.5">
                  <div className="font-semibold text-xs text-[#34A87F]">Banner Clash (Dusk Line)</div>
                  <p className="text-[11px] text-[#A8B1C2]">5-companion lane duels. Feed provisions, merge matching beasts, and trigger chain abilities.</p>
                </div>
                <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/8 space-y-1.5">
                  <div className="font-semibold text-xs text-[#72A7EC]">Relic Blitz (Crucible)</div>
                  <p className="text-[11px] text-[#A8B1C2]">Rapid 5-wave forge gauntlet. Pick upgrade offers between waves and combine relics live.</p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'economy' && (
            <div className="space-y-4">
              <div className="rounded-xl p-4 bg-[#192238]/90 border border-white/10 space-y-2">
                <div className="text-xs font-bold text-[#36D399] uppercase tracking-wider">Gold Interest, HP Fortify &amp; Commander Leveling</div>
                <p className="text-xs text-[#9BA8C7]">Balanced gold economy and Commander HP upgrades power long 10-run Ladder Tiers and Endless runs.</p>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/8 space-y-1">
                  <div className="font-semibold text-[#ECE8DF] text-xs">Interest Compounding (+5g Max)</div>
                  <p className="text-xs text-[#9BA8C7]">Every 10 gold held in reserve at round end yields +1 bonus gold, capping at +5g when holding 50+ gold.</p>
                </div>
                <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/8 space-y-1">
                  <div className="font-semibold text-[#ECE8DF] text-xs">Commander Lv.18 (+2 Max HP/Lv)</div>
                  <p className="text-xs text-[#9BA8C7]">Buying XP expands your deployment cap up to all 18 hexes, each with 8 gear slots, and restores +2 Max HP &amp; +4 HP per level.</p>
                </div>
                <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/8 space-y-1">
                  <div className="font-semibold text-[#ECE8DF] text-xs">Fortify Max HP &amp; Shrines</div>
                  <p className="text-xs text-[#9BA8C7]">Spend gold on Fortify Max HP (+15 Max HP &amp; +15 HP heal) anytime, or claim +15 HP Mend / +10 Max HP at Sanctuary Shrines.</p>
                </div>
                <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/8 space-y-1">
                  <div className="font-semibold text-[#ECE8DF] text-xs">10-Run Ladder Tier Transitions</div>
                  <p className="text-xs text-[#9BA8C7]">Every 10 Ladder victories unlocks the next Tier (or Endless Mode), granting +20 Max HP &amp; +35 HP recovery.</p>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/8 space-y-1.5">
                <div className="font-semibold text-[#ECE8DF] text-xs text-[#F5B742]">Pair Pity &amp; Direct Ascension</div>
                <p className="text-xs text-[#9BA8C7]">
                  Built-in pair pity protects against dry streaks when hunting ★2/★3 pairs, and once a champion hits ★3 you can pay Gold in the Inspector to Ascend straight to ★4 and ★5.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'forge' && (
            <div className="space-y-4">
              <div className="rounded-xl p-4 bg-[#192238]/90 border border-white/10 space-y-2">
                <div className="text-xs font-bold text-[#5BA4F5] uppercase tracking-wider">Forging, ★5 Item Tempering &amp; 8 Gear Slots</div>
                <p className="text-xs text-[#9BA8C7]">Every weapon, component, Vault Relic, and provision in the codex is ready for long-run scaling:</p>
              </div>

              <div className="space-y-2.5 text-xs text-[#C7CEDA]">
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/8">
                  <strong className="text-[#5BA4F5]">8 Gear Slots &amp; Direct Forging:</strong> Drag or click two base components (Blade, Mail, Bow, Rod) onto any champion to fuse a Forged Artifact—up to 8 items per hero!
                </div>
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/8">
                  <strong className="text-[#36D399]">Temper Items Up to ★5:</strong> Click ↑★ on any stashed or equipped item to Temper it up to ★5, multiplying its bonus HP, AD, Armor, Attack Speed, and Spell Power up to 3.4×.
                </div>
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/8">
                  <strong className="text-[#F5B742]">8 Vault Relics &amp; Seraph Chalice:</strong> Discover 8 high-tier Vault Relics—including Seraph Chalice (+25% Healing &amp; Shield Power), Eclipse Crown, Immortal Aegis, and Chronos Hourglass.
                </div>
              </div>
            </div>
          )}

          {activeTab === 'synergies' && (
            <div className="space-y-4">
              <div className="rounded-xl p-4 bg-[#192238]/90 border border-white/10 space-y-2">
                <div className="text-xs font-bold text-[#E5A93B] uppercase tracking-wider">11 Trait Synergies &amp; Sustain Roles</div>
                <p className="text-xs text-[#9BA8C7]">Combine frontline mitigation, spell burst, and healing traits to outlast late-tier encounters.</p>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/8 space-y-1">
                  <div className="font-semibold text-[#ECE8DF] text-xs">Mender (2 / 4 Units) — New</div>
                  <p className="text-[11px] text-[#9BA8C7]">Boosts healing/shields (+18% / +40%) and pulses +40 / +95 HP every 3s across wounded allies. Pair with Dawn Cleric!</p>
                </div>
                <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/8 space-y-1">
                  <div className="font-semibold text-[#ECE8DF] text-xs">Vanguard &amp; Brawler (2 / 4 Units)</div>
                  <p className="text-[11px] text-[#9BA8C7]">Grants sturdy opening shields, armor, bonus max HP, and melee impact to hold the frontline.</p>
                </div>
                <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/8 space-y-1">
                  <div className="font-semibold text-[#ECE8DF] text-xs">Arcanist &amp; Ranger (2 / 4 Units)</div>
                  <p className="text-[11px] text-[#9BA8C7]">Amplifies Spell Power and mana gain for casters, or attack speed and critical chance for sharpshooters.</p>
                </div>
                <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/8 space-y-1">
                  <div className="font-semibold text-[#ECE8DF] text-xs">Royal, Shadow, Wild &amp; Void</div>
                  <p className="text-[11px] text-[#9BA8C7]">Layer team-wide damage, backline assassin leaps, Wild HP regeneration, and Void true-damage strikes.</p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'archetypes' && (
            <div className="space-y-4">
              <div className="rounded-xl p-4 bg-[#192238]/90 border border-white/10 space-y-2">
                <div className="text-xs font-bold text-[#F2645D] uppercase tracking-wider">AI Opponents &amp; Ladder Archetypes</div>
                <p className="text-xs text-[#9BA8C7]">Each AI opponent plays with a distinct strategic identity that tests different facets of your team:</p>
              </div>

              <div className="space-y-2">
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/8 flex items-start gap-3">
                  <Shield size={16} className="text-[#38BDF8] shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-xs text-[#ECE8DF]">The Bulwark:</strong>
                    <p className="text-[11px] text-[#9BA8C7]">Heavy defensive walls. Counter with armor penetration or backline focus.</p>
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/8 flex items-start gap-3">
                  <Flame size={16} className="text-[#F5B742] shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-xs text-[#ECE8DF]">The Arcanist:</strong>
                    <p className="text-[11px] text-[#9BA8C7]">Magic spell burst teams. Spread your formation to dodge area-of-effect damage.</p>
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/8 flex items-start gap-3">
                  <Swords size={16} className="text-[#F2645D] shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-xs text-[#ECE8DF]">The Executioner:</strong>
                    <p className="text-[11px] text-[#9BA8C7]">Single-target assassins. Protect your carries with taunt tanks in the frontline.</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'tactics' && (
            <div className="space-y-4">
              <div className="rounded-xl p-4 bg-[#192238]/90 border border-white/10 space-y-2">
                <div className="text-xs font-bold text-[#A78BFA] uppercase tracking-wider">Advanced Positioning &amp; Long-Run QoL Tips</div>
                <p className="text-xs text-[#9BA8C7]">Use these pro tips to dominate matches, clear Boss Siege Wave 12, and push deeper Ladder Tiers:</p>
              </div>

              <ul className="space-y-2.5 text-xs text-[#C7CEDA]">
                <li className="flex items-start gap-2">
                  <span className="text-[#A78BFA] font-bold">✓</span>
                  <span><strong>Balanced Sustain Anchors:</strong> Pair Dawn Cleric (Mender/Guardian) with a Vanguard frontline and Seraph Chalice to heal through multi-tier boss bursts.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-[#A78BFA] font-bold">✓</span>
                  <span><strong>Swap &amp; Unequip Gear Freely:</strong> Click × next to any equipped item in the Hero Inspector to return it to your stash before fusing or tempering.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-[#A78BFA] font-bold">✓</span>
                  <span><strong>Inspection &amp; Undo:</strong> Hover any unit on the board or enemy preview to see exact ★5 stats &amp; gear, and use Undo Swap/Sell during Prep if you misclick.</span>
                </li>
              </ul>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-[#141820]/95 border-t border-white/10 flex items-center justify-end gap-3 shrink-0">
          <button
            onClick={handleDismiss}
            className="px-5 py-2 rounded-xl retro-cta text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <CheckCircle2 size={14} /> Close Handbook
          </button>
        </div>
      </div>
    </div>
  );
};
