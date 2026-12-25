import React, { useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, Cpu, Flame, Hammer, Shield, Sparkles, Swords, Trophy, Users, X } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';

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
  game,
  forceOpen = false,
  onClose,
}) => {
  const { preferences, updatePreferences } = usePlayer();
  const hintKey = `quick_guide_${game}`;
  const isDismissed = preferences.dismissedHints.includes(hintKey);
  const [open, setOpen] = useState(forceOpen || !isDismissed);
  const [activeTab, setActiveTab] = useState<GuideTab>('overview');
  const [dontShowAgain, setDontShowAgain] = useState(false);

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
  }, [open, dontShowAgain]);

  const handleDismiss = () => {
    if (dontShowAgain && !preferences.dismissedHints.includes(hintKey)) {
      updatePreferences({
        dismissedHints: [...preferences.dismissedHints, hintKey],
      });
    }
    setOpen(false);
    onClose?.();
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70] overlay-scrim flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-3xl max-h-[90vh] modal-frame rounded-2xl flex flex-col shadow-2xl anim-toast-in overflow-hidden border border-[#3A455C]/70">
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between bg-[#141A2E]/90 backdrop-blur shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#F5B742]/18 border border-[#F5B742]/40 flex items-center justify-center shrink-0 shadow-[0_0_20px_rgba(245,183,66,0.25)]">
              <Sparkles size={20} className="text-[#F5B742]" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-[#ECE8DF] tracking-wide">
                Twinforged Arena — Ultimate Strategy &amp; Newcomer Handbook
              </h2>
              <p className="text-xs text-[#9BA8C7]">
                Master the autobattler mechanics, item forging recipes, and tactical synergies
              </p>
            </div>
          </div>
          <button
            onClick={handleDismiss}
            className="p-2 rounded-xl text-[#9BA8C7] hover:text-[#ECE8DF] hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Close Handbook"
          >
            <X size={18} />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="px-4 py-2.5 bg-[#111627] border-b border-white/10 flex items-center gap-1.5 overflow-x-auto shrink-0">
          {GUIDE_TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-[#263156] text-[#F5B742] border border-[#F5B742]/30 shadow-md'
                  : 'text-[#9BA8C7] hover:text-[#ECE8DF] hover:bg-white/5'
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        {/* Body Content */}
        <div className="p-6 overflow-y-auto space-y-6 text-sm text-[#D2D8E4] leading-relaxed">
          {activeTab === 'overview' && (
            <div className="space-y-4">
              <div className="rounded-xl p-4 bg-[#192238]/90 border border-white/10 space-y-2">
                <div className="text-xs font-bold text-[#F5B742] uppercase tracking-wider">Welcome to Twinforged Arena</div>
                <p className="text-xs text-[#9BA8C7] leading-relaxed">
                  Set in the legendary twin-forge realms of Crown Hex, Banner Clash, and Relic Blitz, your goal is to assemble an unstoppable squad of champions, forge legendary weapons, activate powerful trait synergies, and outsmart rival commanders in tactical automated combat.
                </p>
              </div>

              <div className="grid sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/8 space-y-1.5">
                  <div className="font-semibold text-[#ECE8DF] text-xs text-[#38BDF8]">Crown Hex (6×6 Grid)</div>
                  <p className="text-[11px] text-[#A6AEC0]">Tactical autobattler. Position frontline tanks and backline snipers, buy shop champions, and merge duplicates into ★2 and ★3 powerhouses.</p>
                </div>
                <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/8 space-y-1.5">
                  <div className="font-semibold text-[#ECE8DF] text-xs text-[#36D399]">Banner Clash (Dusk Line)</div>
                  <p className="text-[11px] text-[#A6AEC0]">5-companion frontline duels. Feed provisions, stack lead beasts, and trigger devastating chain abilities.</p>
                </div>
                <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/8 space-y-1.5">
                  <div className="font-semibold text-[#ECE8DF] text-xs text-[#F5B742]">Relic Blitz (Crucible)</div>
                  <p className="text-[11px] text-[#A6AEC0]">Rapid 5-wave draft challenge. Choose forge offers between waves and fuse items live on the anvil.</p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'economy' && (
            <div className="space-y-4">
              <div className="rounded-xl p-4 bg-[#192238]/90 border border-white/10 space-y-2">
                <div className="text-xs font-bold text-[#36D399] uppercase tracking-wider">Gold Interest, XP Compounding &amp; Shop Odds</div>
                <p className="text-xs text-[#9BA8C7]">Mastering your economy separates casual players from legendary arena grandmasters.</p>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/8 space-y-1">
                  <div className="font-semibold text-[#ECE8DF] text-xs">Interest Compounding (+5g Max)</div>
                  <p className="text-xs text-[#9BA8C7]">Every 10 gold you hold in reserve at the end of a round yields +1 bonus interest gold, capping at +5g when holding 50+ gold.</p>
                </div>
                <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/8 space-y-1">
                  <div className="font-semibold text-[#ECE8DF] text-xs">Commander Leveling (+1 Slot)</div>
                  <p className="text-xs text-[#9BA8C7]">Investing 4 gold grants +6 XP. Leveling up increases your max unit deployment slot (up to Lv.8) and recovers modest HP.</p>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/8 space-y-1.5">
                <div className="font-semibold text-[#ECE8DF] text-xs text-[#F5B742]">Pair Pity &amp; Shop Rerolling</div>
                <p className="text-xs text-[#9BA8C7]">
                  Shop cards roll based on your commander level. When hunting for champion upgrades, Twinforge&apos;s built-in pair pity protection prevents prolonged dry streaks on matching units.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'forge' && (
            <div className="space-y-4">
              <div className="rounded-xl p-4 bg-[#192238]/90 border border-white/10 space-y-2">
                <div className="text-xs font-bold text-[#5BA4F5] uppercase tracking-wider">Item Forging, Components &amp; Provisions</div>
                <p className="text-xs text-[#9BA8C7]">Every weapon, component, and food provision in the codex is fully usable in battle:</p>
              </div>

              <div className="space-y-2.5 text-xs text-[#C7CEDA]">
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/8">
                  <strong className="text-[#5BA4F5]">Base Components:</strong> Blade (+14 AD), Mail (+22 Armor, +90 HP), Bow (+25% Attack Speed), Rod (+20 Ability Power). Drop from PvE rounds or shop.
                </div>
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/8">
                  <strong className="text-[#36D399]">Direct Champion Forging:</strong> Drag or click a component onto a champion already holding one to instantly combine them into a Forged Weapon (e.g. Blade + Blade = Sunblade).
                </div>
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/8">
                  <strong className="text-[#F5B742]">Provisions &amp; Vault Relics:</strong> Provisions (Honey, Garlic, Meat, Chili, Melon, Pike) attach lasting battle perks, while Vault Relics grant permanent cross-run boons.
                </div>
              </div>
            </div>
          )}

          {activeTab === 'synergies' && (
            <div className="space-y-4">
              <div className="rounded-xl p-4 bg-[#192238]/90 border border-white/10 space-y-2">
                <div className="text-xs font-bold text-[#E5A93B] uppercase tracking-wider">Trait Synergies &amp; Team Composition</div>
                <p className="text-xs text-[#9BA8C7]">Synergies multiply your squad&apos;s combat effectiveness by rewarding diverse or dedicated roster building.</p>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/8 space-y-1">
                  <div className="font-semibold text-[#ECE8DF] text-xs">Vanguard (2 / 4 Units)</div>
                  <p className="text-[11px] text-[#9BA8C7]">Grants frontline defenders sturdy starting shields and armor to absorb enemy openings.</p>
                </div>
                <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/8 space-y-1">
                  <div className="font-semibold text-[#ECE8DF] text-xs">Brawler (2 / 4 Units)</div>
                  <p className="text-[11px] text-[#9BA8C7]">Boosts max HP and melee strike damage for relentless frontline supremacy.</p>
                </div>
                <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/8 space-y-1">
                  <div className="font-semibold text-[#ECE8DF] text-xs">Arcanist (2 / 3 Units)</div>
                  <p className="text-[11px] text-[#9BA8C7]">Amplifies ability power and mana regeneration for devastating spell cascades.</p>
                </div>
                <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/8 space-y-1">
                  <div className="font-semibold text-[#ECE8DF] text-xs">Ranger (2 / 4 Units)</div>
                  <p className="text-[11px] text-[#9BA8C7]">Grants attack speed and critical strike chance to ranged backline carries.</p>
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
                <div className="text-xs font-bold text-[#A78BFA] uppercase tracking-wider">Advanced Positioning &amp; QoL Tips</div>
                <p className="text-xs text-[#9BA8C7]">Use these pro tips to dominate matches and climb the ladder:</p>
              </div>

              <ul className="space-y-2.5 text-xs text-[#C7CEDA]">
                <li className="flex items-start gap-2">
                  <span className="text-[#A78BFA] font-bold">✓</span>
                  <span><strong>Tank Placement:</strong> Always place your Vanguard or Brawler tanks on the front rows (rows 3–4 in Crown Hex) to intercept enemy melee strikes.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-[#A78BFA] font-bold">✓</span>
                  <span><strong>Lock Feature:</strong> Lock shop units when you need one more duplicate next turn so the shop doesn&apos;t automatically reroll.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-[#A78BFA] font-bold">✓</span>
                  <span><strong>Inspection Tooltips:</strong> Hover over any unit on the board or enemy preview to inspect their health, attack damage, active gear, and traits.</span>
                </li>
              </ul>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-[#141A2E]/90 border-t border-white/10 flex items-center justify-between gap-3 shrink-0">
          <label className="flex items-center gap-2 text-xs text-[#9BA8C7] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={dontShowAgain}
              onChange={(e) => setDontShowAgain(e.target.checked)}
              className="accent-[#F5B742]"
            />
            Don&apos;t auto-show on start
          </label>

          <button
            onClick={handleDismiss}
            className="px-5 py-2 rounded-xl retro-cta text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <CheckCircle2 size={14} /> Got it, Let&apos;s Play
          </button>
        </div>
      </div>
    </div>
  );
};
