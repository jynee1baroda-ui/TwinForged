import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Eye,
  Shield,
  Sparkles,
  Swords,
  X,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { COLOR_MODE_OPTIONS } from '../lib/preferences';
import { formatGoogleSignInError } from '../lib/firebase';
import { sfx } from '../lib/audio';

interface OnboardingModalProps {
  onClose: () => void;
}

const TOTAL_STEPS = 5;

export const OnboardingModal: React.FC<OnboardingModalProps> = ({ onClose }) => {
  const { preferences, updatePreferences, user, signIn } = usePlayer();
  const [step, setStep] = useState(0);
  const [signingIn, setSigningIn] = useState(false);
  const [signInErr, setSignInErr] = useState<string | null>(null);

  const handleSignIn = async () => {
    if (signingIn) return;
    sfx.click();
    setSignInErr(null);
    setSigningIn(true);
    try {
      await signIn();
    } catch (error) {
      setSignInErr(formatGoogleSignInError(error));
    } finally {
      setSigningIn(false);
    }
  };

  const finish = () => {
    sfx.buy();
    updatePreferences({ onboardingDone: true });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 overlay-scrim flex items-center justify-center p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="New player guide"
        className="w-full max-w-2xl modal-frame rounded-2xl overflow-hidden anim-toast-in max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between gap-4 shrink-0">
          <div>
            <div className="text-xs font-semibold text-[#F5B742]">
              New Player Guide · Step {step + 1} of {TOTAL_STEPS}
            </div>
            <h2 className="font-display text-2xl font-bold text-[#F2EEE4] leading-tight">
              {step === 0 && 'Welcome to Twinforge Arena'}
              {step === 1 && 'Board Placement: Why Tanks Go in Front'}
              {step === 2 && 'Reading Battles & Movement'}
              {step === 3 && 'Hover Gear, Forging & Pity Guarantees'}
              {step === 4 && 'Universal Colorblind & Comfort Options'}
            </h2>
          </div>
          <button
            onClick={() => {
              sfx.click();
              onClose();
            }}
            className="p-2 rounded-lg hover:bg-white/10 text-[#9BA8C7] hover:text-[#F2EEE4] cursor-pointer"
            aria-label="Close guide"
          >
            <X size={18} />
          </button>
        </div>

        {/* Step Progress Bar */}
        <div className="px-6 pt-3 flex items-center gap-1.5 shrink-0">
          {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
            <button
              key={i}
              onClick={() => { sfx.click(); setStep(i); }}
              className={`h-1.5 flex-1 rounded-full transition-colors cursor-pointer ${
                i <= step ? 'bg-[#F5B742]' : 'bg-white/12'
              }`}
              aria-label={`Go to step ${i + 1}`}
            />
          ))}
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-4 text-sm text-[#D2D8E4]">
          {step === 0 && (
            <div className="space-y-4">
              <p className="leading-relaxed">
                Twinforge Arena packs three distinct auto-battlers into one war table:
                <strong className="text-[#F5B742]"> Crown Hex</strong> (6×6 tactical grid),
                <strong className="text-[#36D399]"> Banner Clash</strong> (5-slot bridge duel), and
                <strong className="text-[#7CE8FF]"> Relic Blitz</strong> (fast 5-wave forge trial with Endless Boss Rush).
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div className="panel-surface rounded-xl p-3 space-y-1">
                  <div className="font-semibold text-[#F5C758]">Daily Challenge</div>
                  <p className="text-[#9BA8C7] leading-snug">
                    A fresh daily modifier every day awards extra Shards on your first completed run.
                  </p>
                </div>
                <div className="panel-surface rounded-xl p-3 space-y-1">
                  <div className="font-semibold text-[#7CE8FF]">Live 2v2 Co-op &amp; Community</div>
                  <p className="text-[#9BA8C7] leading-snug">
                    Invite friends with one link, trade gold live, and browse shared builds &amp; leaderboards.
                  </p>
                </div>
              </div>
              <div className="panel-surface rounded-xl p-4 space-y-2.5 border-[#36D399]/35">
                <div className="flex items-center gap-2 font-semibold text-[#F2EEE4]">
                  <Cloud size={17} className="text-[#36D399]" />
                  Permanent Cloud Saves
                </div>
                <p className="text-xs text-[#9BA8C7] leading-relaxed">
                  Sign in with Google once so your account level, XP, quests, forged items, backups, and saved matches stay permanently linked to you across browsers, restarts, and devices—even when you share the link with friends.
                </p>
                {user ? (
                  <div className="text-xs font-semibold text-[#36D399]">
                    ✓ Private cloud vault active ({user.displayName || 'Player'})
                  </div>
                ) : (
                  <div className="space-y-2">
                    <button
                      type="button"
                      disabled={signingIn}
                      onClick={() => void handleSignIn()}
                      className="px-4 py-2 rounded-lg retro-cta text-xs font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
                    >
                      <Cloud size={14} />
                      {signingIn ? 'Signing in...' : 'Sign In with Google to Sync Forever'}
                    </button>
                    {signInErr && (
                      <div className="px-3 py-2 rounded-lg bg-[#F2645D]/14 border border-[#F2645D]/40 text-xs text-[#FFA8A4]">
                        {signInErr}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <p className="leading-relaxed">
                During setup, <strong className="text-[#F2EEE4]">closest units always get targeted first</strong>. That is why you place shields and tanks on the front row to soak damage while ranged archers and mages safely attack from behind!
              </p>
              <div className="grid grid-cols-3 gap-2 p-4 rounded-xl bg-[#0B0E1A] border border-white/12 text-center text-xs">
                <div className="col-span-3 text-[11px] font-semibold uppercase tracking-wide pb-1" style={{ color: 'var(--color-team-enemy)' }}>
                  ▲ Enemy Side (Rows 0–2) — Attacks Straight Down
                </div>
                {['Shield Tank', 'Bruiser', 'Shield Tank'].map((lbl, i) => (
                  <div
                    key={i}
                    className="rounded-lg p-2.5 border-2 font-semibold flex flex-col items-center gap-1"
                    style={{
                      borderColor: 'var(--color-team-ally)',
                      backgroundColor: 'var(--color-team-ally-bg)',
                    }}
                  >
                    <Shield size={16} />
                    <span>{lbl}</span>
                    <span className="text-[10px] text-[#9BA8C7]">Front Row · Soaks Hits</span>
                  </div>
                ))}
                <div className="col-span-3 flex items-center justify-center gap-2 text-[11px] text-[#9BA8C7] py-0.5">
                  <ArrowDown size={13} /> Enemies hit Front Row first, keeping your Back Row alive
                </div>
                {['Archer', 'Mage', 'Healer'].map((lbl, i) => (
                  <div
                    key={i}
                    className="rounded-lg p-2.5 border border-[#5BA4F5]/55 bg-[#5BA4F5]/12 font-semibold flex flex-col items-center gap-1"
                  >
                    <Swords size={15} className="text-[#5BA4F5]" />
                    <span>{lbl}</span>
                    <span className="text-[10px] text-[#9BA8C7]">Back Row · Deals DMG</span>
                  </div>
                ))}
              </div>
              <p className="text-xs text-[#9BA8C7] leading-relaxed">
                <strong>Banner Clash tip:</strong> Put your toughest unit in <strong>Slot 5 (Front)</strong> because the front unit collides directly with the enemy front unit!
              </p>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="panel-surface rounded-xl p-4 space-y-2">
                <div className="font-semibold text-[#F2EEE4]">Why Units Move Across the Board</div>
                <p className="text-xs text-[#C5CEE3] leading-relaxed">
                  Melee fighters (range 1) automatically step tile-by-tile toward the nearest living enemy so they can swing. Ranged units (range 2–4) stand still and fire over allies until their target moves out of range.
                </p>
              </div>
              <div className="panel-surface rounded-xl p-4 space-y-2">
                <div className="font-semibold text-[#F2EEE4]">Understand Every Hit in the Combat Log</div>
                <p className="text-xs text-[#C5CEE3] leading-relaxed">
                  Each battle lets you choose <strong>0.5× (Slow Study)</strong>, <strong>0.75×</strong>, <strong>1×</strong>, or <strong>Step-by-Step</strong>. Every log entry clearly shows:
                </p>
                <div className="rounded-lg bg-[#0B0E1A] border border-white/10 p-2.5 font-mono text-[11px] space-y-1">
                  <div>
                    <span style={{ color: 'var(--color-team-ally)' }}>▲ Iron Guard</span>
                    <span className="text-[#9BA8C7]"> hit </span>
                    <span style={{ color: 'var(--color-team-enemy)' }}>▼ Shadow Scout</span>
                    <span className="text-[#F5B742]"> for 58 DMG (Crit!)</span>
                  </div>
                  <div>
                    <span style={{ color: 'var(--color-team-ally)' }}>▲ Arcanist</span>
                    <span className="text-[#9BA8C7]"> cast Storm Bolt on </span>
                    <span style={{ color: 'var(--color-team-enemy)' }}>▼ Brute</span>
                    <span className="text-[#7CECC2]"> for 142 Ability DMG</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="panel-surface rounded-xl p-4 space-y-2">
                <div className="font-semibold text-[#F2EEE4] flex items-center gap-2">
                  <Sparkles size={15} className="text-[#F5B742]" />
                  Hover Any Item Anywhere
                </div>
                <p className="text-xs text-[#C5CEE3] leading-relaxed">
                  Hover or focus any weapon in your inventory, inside the Forge, or equipped on an enemy champion to see its rarity, stats, recipe, upgrade paths, and <strong>▲/▼ stat differences</strong> compared to your selected gear.
                </p>
              </div>
              <div className="panel-surface rounded-xl p-4 space-y-2">
                <div className="font-semibold text-[#F2EEE4]">Fair Forging &amp; Pity Guarantee</div>
                <p className="text-xs text-[#C5CEE3] leading-relaxed">
                  Every match grants XP, Shards, and crafting materials. Every forge without a Vault Relic fills the <strong>Pity Bar</strong>; at <strong>5/5</strong>, your next forge is a <strong>100% guaranteed Vault Relic</strong>. Extra materials can be exchanged for Shards to buy the exact component you want!
                </p>
              </div>
              <div className="text-xs text-[#9BA8C7] flex items-center gap-1.5">
                <ArrowRight size={13} className="text-[#F5B742]" />
                Visit the <strong>Progression &amp; Forge</strong> hub anytime to claim quests, milestones, and exchange materials.
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 font-semibold text-[#F2EEE4]">
                <Eye size={16} className="text-[#36D399]" />
                Pick Your Vision Profile (Instant Preview)
              </div>
              <div className="grid sm:grid-cols-2 gap-2.5">
                {COLOR_MODE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => {
                      sfx.click();
                      updatePreferences({ colorMode: opt.id });
                    }}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      preferences.colorMode === opt.id
                        ? 'border-[#F5B742] bg-[#F5B742]/12'
                        : 'border-white/10 bg-[#141A2E] hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#F2EEE4]">{opt.label}</span>
                      <div className="flex items-center gap-1">
                        <span className="w-3 h-3 rounded-full" style={{ backgroundColor: opt.allySwatch }} title="Ally color" />
                        <span className="w-3 h-3 rounded-full" style={{ backgroundColor: opt.enemySwatch }} title="Enemy color" />
                        <span className="w-3 h-3 rounded-full" style={{ backgroundColor: opt.accentSwatch }} title="Accent color" />
                      </div>
                    </div>
                    <p className="text-[11px] text-[#9BA8C7] mt-1 leading-snug">{opt.desc}</p>
                  </button>
                ))}
              </div>
              <div className="grid sm:grid-cols-2 gap-2.5 pt-1">
                <button
                  onClick={() => {
                    sfx.click();
                    updatePreferences({ showBoardGuides: !preferences.showBoardGuides });
                  }}
                  className="px-3 py-2 rounded-lg panel-surface text-xs flex items-center justify-between cursor-pointer"
                >
                  <span>Board Placement Guides</span>
                  <span className="font-semibold text-[#F5B742]">
                    {preferences.showBoardGuides ? 'On' : 'Off'}
                  </span>
                </button>
                <button
                  onClick={() => {
                    sfx.click();
                    updatePreferences({ reducedMotion: !preferences.reducedMotion });
                  }}
                  className="px-3 py-2 rounded-lg panel-surface text-xs flex items-center justify-between cursor-pointer"
                >
                  <span>Reduced Motion</span>
                  <span className="font-semibold text-[#F5B742]">
                    {preferences.reducedMotion ? 'On' : 'Off'}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-white/10 flex items-center justify-between gap-3 shrink-0">
          <button
            onClick={() => {
              sfx.click();
              setStep((s) => Math.max(0, s - 1));
            }}
            disabled={step === 0}
            className="px-3.5 py-2 rounded-lg bg-[#141A2E] border border-white/12 text-xs font-semibold text-[#F2EEE4] disabled:opacity-35 inline-flex items-center gap-1 cursor-pointer"
          >
            <ChevronLeft size={14} />
            Back
          </button>

          {step < TOTAL_STEPS - 1 ? (
            <button
              onClick={() => {
                sfx.click();
                setStep((s) => s + 1);
              }}
              className="px-5 py-2 rounded-lg retro-cta text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              Next
              <ChevronRight size={14} />
            </button>
          ) : (
            <button
              onClick={finish}
              className="px-5 py-2 rounded-lg retro-cta text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              Start Playing
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
