import React, { useEffect, useState } from 'react';
import {
  Bell,
  Brain,
  Eye,
  Keyboard,
  Music,
  Palette,
  RotateCcw,
  Volume2,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { sfx } from '../lib/audio';
import {
  COLOR_MODE_OPTIONS,
  CUSTOM_PALETTE_OPTIONS,
  FontScale,
  KeybindSettings,
  MusicVibe,
  NotificationCategory,
  NotificationFrequency,
  RARITY_MARKERS,
  UiScale,
  formatKeyLabel,
} from '../lib/preferences';

type SubTab = 'color' | 'visual' | 'audio' | 'motor' | 'cognitive';

const KEYBIND_LABELS: { key: keyof KeybindSettings; label: string; desc: string }[] = [
  { key: 'roll', label: 'Roll Shop', desc: 'Refresh shop cards during prep' },
  { key: 'buyXp', label: 'Buy XP', desc: 'Level up commander in Crown Hex' },
  { key: 'lockShop', label: 'Lock Shop', desc: 'Keep current shop between rounds' },
  { key: 'pause', label: 'Pause / Resume', desc: 'Toggle combat pause' },
  { key: 'openSearch', label: 'Global Search', desc: 'Open quick search & navigation' },
  { key: 'openAccess', label: 'Accessibility', desc: 'Open this settings panel' },
  { key: 'openGuide', label: 'New Player Guide', desc: 'Open interactive tutorial' },
];

const NOTIFY_LABELS: { id: NotificationCategory; label: string }[] = [
  { id: 'levelUp', label: 'Level-ups' },
  { id: 'xpGain', label: 'XP gains' },
  { id: 'itemDrop', label: 'Item drops' },
  { id: 'rareDrop', label: 'Rare relic drops' },
  { id: 'questProgress', label: 'Quest progress' },
  { id: 'questComplete', label: 'Quest completion' },
  { id: 'achievement', label: 'Milestones & discoveries' },
  { id: 'crafting', label: 'Material trading' },
  { id: 'forging', label: 'Forging results' },
  { id: 'saveConfirm', label: 'Save confirmations' },
  { id: 'connection', label: 'Connection alerts' },
];

export const AccessibilityPanel: React.FC = () => {
  const { preferences, updatePreferences, resetPreferences, notify } = usePlayer();
  const [subTab, setSubTab] = useState<SubTab>('color');
  const [capturingKey, setCapturingKey] = useState<keyof KeybindSettings | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (!capturingKey) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') {
        setCapturingKey(null);
        return;
      }
      if (e.key.length === 1) {
        const nextVal = e.key === ' ' ? ' ' : e.key.toLowerCase();
        updatePreferences({
          motor: {
            ...preferences.motor,
            keybinds: { ...preferences.motor.keybinds, [capturingKey]: nextVal },
          },
        });
        sfx.buy();
        setCapturingKey(null);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [capturingKey, preferences.motor, updatePreferences]);

  const toggleClass = (on: boolean) =>
    `px-3 py-1 rounded-lg text-xs font-bold border transition-colors ${
      on
        ? 'bg-[#36D399]/18 border-[#36D399]/60 text-[#7CECC2]'
        : 'bg-[#0B0E1A] border-white/15 text-[#9BA8C7]'
    }`;

  return (
    <div className="space-y-4">
      {/* Sub-navigation bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Accessibility categories">
          {(
            [
              { id: 'color', label: 'Color Vision', icon: Palette },
              { id: 'visual', label: 'Visual', icon: Eye },
              { id: 'audio', label: 'Audio & Captions', icon: Volume2 },
              { id: 'motor', label: 'Motor & Keys', icon: Keyboard },
              { id: 'cognitive', label: 'Cognitive & Alerts', icon: Brain },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                role="tab"
                aria-selected={subTab === t.id}
                onClick={() => { sfx.click(); setSubTab(t.id); }}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border ${
                  subTab === t.id
                    ? 'bg-[#F5B742] text-[#0B0E1A] border-[#F5B742]'
                    : 'bg-[#0B0E1A]/80 border-white/10 text-[#C5CEE3] hover:border-white/25'
                }`}
              >
                <Icon size={13} />
                {t.label}
              </button>
            );
          })}
        </div>

        {!confirmReset ? (
          <button
            onClick={() => { sfx.click(); setConfirmReset(true); }}
            className="px-2.5 py-1.5 rounded-lg bg-[#141A2E] border border-white/15 text-[11px] font-semibold text-[#C5CEE3] hover:border-[#F5B742] inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw size={12} />
            Reset Defaults
          </button>
        ) : (
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => {
                resetPreferences();
                setConfirmReset(false);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-[#F2645D] text-[#0B0E1A] text-[11px] font-bold cursor-pointer"
            >
              Confirm Reset
            </button>
            <button
              onClick={() => setConfirmReset(false)}
              className="px-2 py-1.5 rounded-lg bg-[#141A2E] border border-white/15 text-[11px] text-[#9BA8C7] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}
      </div>

      {/* COLOR VISION */}
      {subTab === 'color' && (
        <div className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-2.5">
            {COLOR_MODE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                onClick={() => {
                  sfx.click();
                  updatePreferences({ colorMode: opt.id });
                }}
                aria-pressed={preferences.colorMode === opt.id}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  preferences.colorMode === opt.id
                    ? 'border-[#F5B742] bg-[#F5B742]/12'
                    : 'border-white/10 bg-[#141A2E] hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#F2EEE4]">{opt.label}</span>
                  <div className="flex items-center gap-1" aria-hidden="true">
                    <span className="w-3.5 h-3.5 rounded-full border border-white/20" style={{ backgroundColor: opt.allySwatch }} />
                    <span className="w-3.5 h-3.5 rounded-full border border-white/20" style={{ backgroundColor: opt.enemySwatch }} />
                    <span className="w-3.5 h-3.5 rounded-full border border-white/20" style={{ backgroundColor: opt.accentSwatch }} />
                  </div>
                </div>
                <p className="text-[11px] text-[#9BA8C7] mt-1">{opt.desc}</p>
              </button>
            ))}
          </div>

          {preferences.colorMode === 'custom' && (
            <div className="panel-surface rounded-xl p-3.5 space-y-2">
              <div className="text-xs font-semibold text-[#F2EEE4]">Custom Theme Palette</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {CUSTOM_PALETTE_OPTIONS.map((cp) => (
                  <button
                    key={cp.id}
                    onClick={() => {
                      sfx.click();
                      updatePreferences({
                        visual: { ...preferences.visual, customPalette: cp.id },
                      });
                    }}
                    className={`p-2 rounded-lg border text-xs cursor-pointer ${
                      preferences.visual.customPalette === cp.id
                        ? 'border-[#F5B742] bg-[#F5B742]/15 text-[#F2EEE4]'
                        : 'border-white/10 bg-[#0B0E1A] text-[#9BA8C7]'
                    }`}
                  >
                    <div className="flex justify-center gap-1 mb-1">
                      <span className="w-3 h-3 rounded-full" style={{ backgroundColor: cp.ally }} />
                      <span className="w-3 h-3 rounded-full" style={{ backgroundColor: cp.enemy }} />
                      <span className="w-3 h-3 rounded-full" style={{ backgroundColor: cp.accent }} />
                    </div>
                    <span className="text-[11px] font-semibold">{cp.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-3">
            <label className="panel-surface rounded-xl p-3.5 space-y-2 block">
              <div className="flex justify-between text-xs">
                <span className="font-semibold text-[#F2EEE4]">Color Intensity</span>
                <span className="font-mono text-[#F5B742]">{Math.round(preferences.visual.colorIntensity * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.6}
                max={1.4}
                step={0.05}
                value={preferences.visual.colorIntensity}
                onChange={(e) =>
                  updatePreferences({
                    visual: { ...preferences.visual, colorIntensity: Number(e.target.value) },
                  })
                }
                className="w-full accent-[#F5B742]"
              />
            </label>

            <button
              onClick={() => {
                sfx.click();
                updatePreferences({
                  visual: { ...preferences.visual, nonColorMarkers: !preferences.visual.nonColorMarkers },
                });
              }}
              aria-pressed={preferences.visual.nonColorMarkers}
              className="panel-surface rounded-xl p-3.5 flex items-center justify-between gap-2 text-xs cursor-pointer"
            >
              <div className="text-left">
                <div className="font-semibold text-[#F2EEE4]">Non-Color Shapes &amp; Labels</div>
                <div className="text-[11px] text-[#9BA8C7]">Shows ▲ Ally, ▼ Enemy, [REQ]/[OPT], rarity shapes</div>
              </div>
              <span className={toggleClass(preferences.visual.nonColorMarkers)}>
                {preferences.visual.nonColorMarkers ? 'On' : 'Off'}
              </span>
            </button>
          </div>

          {/* Live Preview Strip */}
          <div className="panel-surface rounded-xl p-3.5 space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-[#9BA8C7]">
              Live Shape &amp; Color Preview
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
              <span className="px-2 py-1 rounded border" style={{ borderColor: 'var(--color-team-ally)', color: 'var(--color-team-ally)' }}>
                ▲ Ally / +Buff
              </span>
              <span className="px-2 py-1 rounded border" style={{ borderColor: 'var(--color-team-enemy)', color: 'var(--color-team-enemy)' }}>
                ▼ Enemy / -Debuff
              </span>
              {(['component', 'forged', 'relic'] as const).map((r) => (
                <span key={r} className="px-2 py-1 rounded bg-[#0B0E1A] border border-white/15" style={{ color: RARITY_MARKERS[r].color }}>
                  {RARITY_MARKERS[r].shape} {RARITY_MARKERS[r].label}
                </span>
              ))}
              <span className="px-2 py-1 rounded bg-[#0B0E1A] border border-white/15 text-[#F5B742]">[REQ] Quest</span>
              <span className="px-2 py-1 rounded bg-[#0B0E1A] border border-white/15 text-[#9BA8C7]">[OPT] Bonus</span>
            </div>
          </div>
        </div>
      )}

      {/* VISUAL */}
      {subTab === 'visual' && (
        <div className="space-y-3">
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="panel-surface rounded-xl p-3.5 space-y-2">
              <div className="text-xs font-semibold text-[#F2EEE4]">Text Size</div>
              <div className="grid grid-cols-4 gap-1">
                {(['normal', 'large', 'xlarge', 'xxlarge'] as FontScale[]).map((s) => (
                  <button
                    key={s}
                    onClick={() => { sfx.click(); updatePreferences({ fontScale: s }); }}
                    className={`py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                      preferences.fontScale === s
                        ? 'border-[#F5B742] bg-[#F5B742]/15 text-[#F5B742]'
                        : 'border-white/10 bg-[#0B0E1A] text-[#9BA8C7]'
                    }`}
                  >
                    {s === 'normal' ? '100%' : s === 'large' ? '106%' : s === 'xlarge' ? '115%' : '125%'}
                  </button>
                ))}
              </div>
            </div>

            <div className="panel-surface rounded-xl p-3.5 space-y-2">
              <div className="text-xs font-semibold text-[#F2EEE4]">Interface Scaling</div>
              <div className="grid grid-cols-4 gap-1">
                {([0.9, 1, 1.1, 1.2] as UiScale[]).map((sc) => (
                  <button
                    key={sc}
                    onClick={() => {
                      sfx.click();
                      updatePreferences({ visual: { ...preferences.visual, uiScale: sc } });
                    }}
                    className={`py-1.5 rounded-lg text-[11px] font-mono font-bold border cursor-pointer ${
                      preferences.visual.uiScale === sc
                        ? 'border-[#F5B742] bg-[#F5B742]/15 text-[#F5B742]'
                        : 'border-white/10 bg-[#0B0E1A] text-[#9BA8C7]'
                    }`}
                  >
                    {Math.round(sc * 100)}%
                  </button>
                ))}
              </div>
            </div>

            <label className="panel-surface rounded-xl p-3.5 space-y-2 block">
              <div className="flex justify-between text-xs">
                <span className="font-semibold text-[#F2EEE4]">Brightness</span>
                <span className="font-mono text-[#F5B742]">{Math.round(preferences.visual.brightness * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.75}
                max={1.25}
                step={0.05}
                value={preferences.visual.brightness}
                onChange={(e) =>
                  updatePreferences({
                    visual: { ...preferences.visual, brightness: Number(e.target.value) },
                  })
                }
                className="w-full accent-[#F5B742]"
              />
            </label>

            <label className="panel-surface rounded-xl p-3.5 space-y-2 block">
              <div className="flex justify-between text-xs">
                <span className="font-semibold text-[#F2EEE4]">Panel Opacity</span>
                <span className="font-mono text-[#F5B742]">{Math.round(preferences.visual.uiOpacity * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.72}
                max={1}
                step={0.02}
                value={preferences.visual.uiOpacity}
                onChange={(e) =>
                  updatePreferences({
                    visual: { ...preferences.visual, uiOpacity: Number(e.target.value) },
                  })
                }
                className="w-full accent-[#F5B742]"
              />
            </label>
          </div>

          <div className="grid sm:grid-cols-2 gap-2.5">
            {(
              [
                {
                  label: 'High-Contrast Text & Borders',
                  val: preferences.visual.highContrastText,
                  flip: () => updatePreferences({ visual: { ...preferences.visual, highContrastText: !preferences.visual.highContrastText } }),
                },
                {
                  label: 'Larger Interaction Targets (44px+)',
                  val: preferences.visual.largeTargets,
                  flip: () => updatePreferences({ visual: { ...preferences.visual, largeTargets: !preferences.visual.largeTargets } }),
                },
                {
                  label: 'Reduced Motion (All Animations)',
                  val: preferences.reducedMotion,
                  flip: () => updatePreferences({ reducedMotion: !preferences.reducedMotion }),
                },
                {
                  label: 'Reduced Screen Shake & Lunges',
                  val: preferences.visual.reducedShake,
                  flip: () => updatePreferences({ visual: { ...preferences.visual, reducedShake: !preferences.visual.reducedShake } }),
                },
                {
                  label: 'Reduced Flashing & Pulse Effects',
                  val: preferences.visual.reducedFlash,
                  flip: () => updatePreferences({ visual: { ...preferences.visual, reducedFlash: !preferences.visual.reducedFlash } }),
                },
                {
                  label: 'Simplified Combat Visuals',
                  val: preferences.visual.simplifiedCombat,
                  flip: () => updatePreferences({ visual: { ...preferences.visual, simplifiedCombat: !preferences.visual.simplifiedCombat } }),
                },
              ] as const
            ).map((item) => (
              <button
                key={item.label}
                onClick={() => { sfx.click(); item.flip(); }}
                aria-pressed={item.val}
                className="px-3.5 py-2.5 rounded-xl panel-surface text-xs flex items-center justify-between gap-2 cursor-pointer"
              >
                <span className="text-left">{item.label}</span>
                <span className={toggleClass(item.val)}>{item.val ? 'On' : 'Off'}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* AUDIO & CAPTIONS */}
      {subTab === 'audio' && (
        <div className="space-y-3">
          <div className="grid sm:grid-cols-2 gap-3">
            {(
              [
                { key: 'sfxVolume', label: 'Sound Effects Volume', val: preferences.audio.sfxVolume },
                { key: 'musicVolume', label: 'Arena Synth Music Volume', val: preferences.audio.musicVolume },
                { key: 'ambientVolume', label: 'Dusk Forge Ambient Volume', val: preferences.audio.ambientVolume },
                { key: 'notifyVolume', label: 'Notification Alert Volume', val: preferences.audio.notifyVolume },
              ] as const
            ).map((sl) => (
              <label key={sl.key} className="panel-surface rounded-xl p-3.5 space-y-2 block">
                <div className="flex justify-between text-xs">
                  <span className="font-semibold text-[#F2EEE4]">{sl.label}</span>
                  <span className="font-mono text-[#F5B742]">{Math.round(sl.val * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={sl.val}
                  onChange={(e) =>
                    updatePreferences({
                      audio: { ...preferences.audio, [sl.key]: Number(e.target.value) },
                    })
                  }
                  className="w-full accent-[#F5B742]"
                />
              </label>
            ))}
          </div>

          <div className="grid sm:grid-cols-3 gap-2.5">
            <button
              onClick={() => updatePreferences({ audio: { ...preferences.audio, muted: !preferences.audio.muted } })}
              aria-pressed={preferences.audio.muted}
              className="px-3 py-2.5 rounded-xl panel-surface text-xs flex items-center justify-between cursor-pointer"
            >
              <span>Master Mute</span>
              <span className={toggleClass(preferences.audio.muted)}>{preferences.audio.muted ? 'Muted' : 'Active'}</span>
            </button>
            <button
              onClick={() => updatePreferences({ audio: { ...preferences.audio, captions: !preferences.audio.captions } })}
              aria-pressed={preferences.audio.captions}
              className="px-3 py-2.5 rounded-xl panel-surface text-xs flex items-center justify-between cursor-pointer"
            >
              <span>Live Audio Captions</span>
              <span className={toggleClass(preferences.audio.captions)}>{preferences.audio.captions ? 'On' : 'Off'}</span>
            </button>
            <button
              onClick={() => updatePreferences({ audio: { ...preferences.audio, notifySounds: !preferences.audio.notifySounds } })}
              aria-pressed={preferences.audio.notifySounds}
              className="px-3 py-2.5 rounded-xl panel-surface text-xs flex items-center justify-between cursor-pointer"
            >
              <span>Notification Chimes</span>
              <span className={toggleClass(preferences.audio.notifySounds)}>{preferences.audio.notifySounds ? 'On' : 'Off'}</span>
            </button>
          </div>

          <div className="panel-surface rounded-xl p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#F2EEE4] inline-flex items-center gap-1.5">
                <Music size={13} className="text-[#F5B742]" />
                Soundtrack Vibe
              </span>
              <span className="text-[11px] text-[#9BA8C7]">
                Auto adapts across Tavern, Prep, Combat, and Boss arenas
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
              {(
                [
                  { id: 'auto', label: 'Auto (Dynamic)' },
                  { id: 'hearth', label: 'Tavern Lute' },
                  { id: 'prep', label: 'War-Table' },
                  { id: 'combat', label: 'Battle Drums' },
                  { id: 'boss', label: 'Forge Crucible' },
                ] as { id: MusicVibe; label: string }[]
              ).map((vibe) => {
                const active = (preferences.audio.musicVibe ?? 'auto') === vibe.id;
                return (
                  <button
                    key={vibe.id}
                    type="button"
                    onClick={() => {
                      sfx.unlock();
                      updatePreferences({
                        audio: {
                          ...preferences.audio,
                          muted: false,
                          musicVolume: preferences.audio.musicVolume > 0.05 ? preferences.audio.musicVolume : 0.34,
                          musicVibe: vibe.id,
                        },
                      });
                      sfx.click();
                    }}
                    className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                      active
                        ? 'border-[#F5B742] bg-[#F5B742]/18 text-[#F5B742]'
                        : 'border-white/10 bg-[#0B0E1A] text-[#9BA8C7] hover:text-[#F2EEE4]'
                    }`}
                  >
                    {vibe.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => {
                sfx.unlock();
                sfx.crit();
                notify('levelUp', 'Test alert: Audio cue & visual caption triggered!');
              }}
              className="px-3.5 py-2 rounded-lg retro-cta text-xs font-semibold cursor-pointer"
            >
              Test Sound &amp; Caption Cue
            </button>
            <button
              onClick={() => {
                sfx.unlock();
                updatePreferences({
                  audio: {
                    ...preferences.audio,
                    muted: false,
                    sfxVolume: 0.75,
                    musicVolume: 0.34,
                    ambientVolume: 0.24,
                    musicVibe: 'auto',
                  },
                });
                sfx.relic();
              }}
              className="px-3.5 py-2 rounded-lg panel-surface text-xs font-semibold text-[#7CECC2] hover:border-[#36D399]/50 cursor-pointer"
            >
              Preset: Balanced Tavern Music &amp; Hearth
            </button>
            <button
              onClick={() => {
                updatePreferences({
                  audio: {
                    ...preferences.audio,
                    muted: false,
                    sfxVolume: 0.65,
                    musicVolume: 0,
                    ambientVolume: 0,
                  },
                });
                sfx.click();
              }}
              className="px-3.5 py-2 rounded-lg panel-surface text-xs font-semibold text-[#D2D8E4] hover:border-white/25 cursor-pointer"
            >
              Preset: Quiet SFX Only
            </button>
          </div>
        </div>
      )}

      {/* MOTOR & KEYBINDS */}
      {subTab === 'motor' && (
        <div className="space-y-3">
          <div className="grid sm:grid-cols-3 gap-3">
            <div className="panel-surface rounded-xl p-3.5 space-y-2">
              <div className="text-xs font-semibold text-[#F2EEE4]">Board Interaction</div>
              <div className="grid grid-cols-2 gap-1.5">
                {(['click', 'toggle'] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => {
                      sfx.click();
                      updatePreferences({ motor: { ...preferences.motor, interactionMode: m } });
                    }}
                    className={`py-1.5 rounded-lg text-[11px] font-semibold border capitalize cursor-pointer ${
                      preferences.motor.interactionMode === m
                        ? 'border-[#F5B742] bg-[#F5B742]/15 text-[#F5B742]'
                        : 'border-white/10 bg-[#0B0E1A] text-[#9BA8C7]'
                    }`}
                  >
                    {m === 'click' ? 'Click Move' : 'Toggle Select'}
                  </button>
                ))}
              </div>
              <p className="text-[10px] text-[#9BA8C7]">Drag-free alternatives work on every board slot.</p>
            </div>

            <div className="panel-surface rounded-xl p-3.5 space-y-2">
              <div className="text-xs font-semibold text-[#F2EEE4]">Tooltip Hover Delay</div>
              <div className="grid grid-cols-3 gap-1">
                {([0, 180, 350] as const).map((ms) => (
                  <button
                    key={ms}
                    onClick={() => {
                      sfx.click();
                      updatePreferences({ motor: { ...preferences.motor, hoverDelayMs: ms } });
                    }}
                    className={`py-1.5 rounded-lg text-[11px] font-mono border cursor-pointer ${
                      preferences.motor.hoverDelayMs === ms
                        ? 'border-[#F5B742] bg-[#F5B742]/15 text-[#F5B742]'
                        : 'border-white/10 bg-[#0B0E1A] text-[#9BA8C7]'
                    }`}
                  >
                    {ms === 0 ? 'Instant' : `${ms}ms`}
                  </button>
                ))}
              </div>
            </div>

            <div className="panel-surface rounded-xl p-3.5 space-y-2">
              <div className="text-xs font-semibold text-[#F2EEE4]">Default Combat Speed</div>
              <div className="grid grid-cols-5 gap-1">
                {([0.5, 0.75, 1, 1.5, 2] as const).map((spd) => (
                  <button
                    key={spd}
                    onClick={() => { sfx.click(); updatePreferences({ combatSpeed: spd }); }}
                    className={`py-1.5 rounded-lg text-[10px] font-mono font-bold border cursor-pointer ${
                      preferences.combatSpeed === spd
                        ? 'border-[#F5B742] bg-[#F5B742]/15 text-[#F5B742]'
                        : 'border-white/10 bg-[#0B0E1A] text-[#9BA8C7]'
                    }`}
                  >
                    {spd}×
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="panel-surface rounded-xl p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold text-[#F2EEE4]">Remappable Keyboard Shortcuts</div>
              <span className="text-[11px] text-[#9BA8C7]">
                {capturingKey ? 'Press any single key (Esc cancels)' : 'Click a key badge to rebind'}
              </span>
            </div>
            <div className="grid sm:grid-cols-2 gap-2">
              {KEYBIND_LABELS.map((kb) => {
                const active = capturingKey === kb.key;
                return (
                  <div
                    key={kb.key}
                    className="rounded-lg bg-[#0B0E1A]/85 border border-white/10 px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-[#F2EEE4] truncate">{kb.label}</div>
                      <div className="text-[10px] text-[#9BA8C7] truncate">{kb.desc}</div>
                    </div>
                    <button
                      onClick={() => {
                        sfx.click();
                        setCapturingKey(active ? null : kb.key);
                      }}
                      className={`px-2.5 py-1 rounded font-mono text-xs font-bold border shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#F5B742] text-[#0B0E1A] border-[#F5B742]'
                          : 'bg-[#141A2E] text-[#F5B742] border-[#F5B742]/45 hover:bg-[#1D2542]'
                      }`}
                    >
                      {active ? 'Press…' : formatKeyLabel(preferences.motor.keybinds[kb.key])}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* COGNITIVE & NOTIFICATIONS */}
      {subTab === 'cognitive' && (
        <div className="space-y-3">
          <div className="grid sm:grid-cols-2 gap-2.5">
            {(
              [
                {
                  label: 'Beginner-Friendly Mode',
                  val: preferences.cognitive.beginnerMode,
                  flip: () => updatePreferences({ cognitive: { ...preferences.cognitive, beginnerMode: !preferences.cognitive.beginnerMode } }),
                },
                {
                  label: 'Board Placement Guides (Front/Back)',
                  val: preferences.showBoardGuides,
                  flip: () => updatePreferences({ showBoardGuides: !preferences.showBoardGuides }),
                },
                {
                  label: 'Hover Equipment Tooltips',
                  val: preferences.showTooltips,
                  flip: () => updatePreferences({ showTooltips: !preferences.showTooltips }),
                },
                {
                  label: 'Simplified Interface (Less Decoration)',
                  val: preferences.cognitive.simplifiedUi,
                  flip: () => updatePreferences({ cognitive: { ...preferences.cognitive, simplifiedUi: !preferences.cognitive.simplifiedUi } }),
                },
                {
                  label: 'Reduced Notification Clutter',
                  val: preferences.cognitive.reducedClutter,
                  flip: () => updatePreferences({ cognitive: { ...preferences.cognitive, reducedClutter: !preferences.cognitive.reducedClutter } }),
                },
              ] as const
            ).map((item) => (
              <button
                key={item.label}
                onClick={() => { sfx.click(); item.flip(); }}
                aria-pressed={item.val}
                className="px-3.5 py-2.5 rounded-xl panel-surface text-xs flex items-center justify-between gap-2 cursor-pointer"
              >
                <span className="text-left">{item.label}</span>
                <span className={toggleClass(item.val)}>{item.val ? 'On' : 'Off'}</span>
              </button>
            ))}
          </div>

          <div className="panel-surface rounded-xl p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-[#F2EEE4] inline-flex items-center gap-1.5">
                <Bell size={13} className="text-[#F5B742]" />
                Notification Frequency &amp; Categories
              </div>
              <div className="flex items-center gap-1">
                {(['all', 'important', 'minimal'] as NotificationFrequency[]).map((f) => (
                  <button
                    key={f}
                    onClick={() =>
                      updatePreferences({ notifications: { ...preferences.notifications, frequency: f } })
                    }
                    className={`px-2 py-1 rounded text-[11px] font-semibold capitalize border cursor-pointer ${
                      preferences.notifications.frequency === f
                        ? 'border-[#F5B742] bg-[#F5B742]/15 text-[#F5B742]'
                        : 'border-white/10 bg-[#0B0E1A] text-[#9BA8C7]'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {NOTIFY_LABELS.map((cat) => {
                const enabled = preferences.notifications.categories[cat.id];
                return (
                  <button
                    key={cat.id}
                    onClick={() =>
                      updatePreferences({
                        notifications: {
                          ...preferences.notifications,
                          categories: { ...preferences.notifications.categories, [cat.id]: !enabled },
                        },
                      })
                    }
                    aria-pressed={enabled}
                    className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium flex items-center justify-between gap-1 cursor-pointer ${
                      enabled
                        ? 'bg-[#1D2542] border-[#36D399]/45 text-[#F2EEE4]'
                        : 'bg-[#0B0E1A]/60 border-white/10 text-[#7D8BA8]'
                    }`}
                  >
                    <span className="truncate">{cat.label}</span>
                    <span className="font-mono font-bold">{enabled ? '✓' : '—'}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
