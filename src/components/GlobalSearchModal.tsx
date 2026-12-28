import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Compass, Search, X } from 'lucide-react';
import { CHAMPIONS, CRAFTED_ITEMS, ITEMS, TRAITS } from '../games/crownHex/data';
import { BC_FOODS, BC_UNITS } from '../games/bannerClash/data';
import { QUESTS } from '../lib/progression';
import { AI_ARCHETYPES } from '../lib/packageSystems';
import { sfx } from '../lib/audio';

export type QuickDestination =
  | 'lobby'
  | 'crown-hex'
  | 'banner-clash'
  | 'relic-blitz'
  | 'progression'
  | 'armory'
  | 'workshop'
  | 'codex'
  | 'records'
  | 'community'
  | 'daily-run'
  | 'accessibility'
  | 'guide'
  | 'saves';

interface SearchEntry {
  id: string;
  kind: string;
  title: string;
  subtitle: string;
  dest: QuickDestination;
}

interface GlobalSearchModalProps {
  onNavigate: (dest: QuickDestination, queryHint?: string) => void;
  onClose: () => void;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({ onNavigate, onClose }) => {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const allEntries = useMemo<SearchEntry[]>(() => {
    const navs: SearchEntry[] = [
      { id: 'nav_lobby', kind: 'Navigation', title: 'Arena Lobby', subtitle: 'Choose Crown Hex, Banner Clash, or Relic Blitz', dest: 'lobby' },
      { id: 'nav_ch', kind: 'Arena', title: 'Crown Hex (6×6 Grid)', subtitle: 'Tactical auto battler, Boss Siege & AI Ladder', dest: 'crown-hex' },
      { id: 'nav_ladder', kind: 'Mode', title: 'AI Ladder (Crown Hex)', subtitle: '6 distinct AI Archetype encounters & Formation Lab', dest: 'crown-hex' },
      { id: 'nav_bc', kind: 'Arena', title: 'Banner Clash (5-Slot Line)', subtitle: 'Horizontal squad auto battler & Gauntlet', dest: 'banner-clash' },
      { id: 'nav_rb', kind: 'Arena', title: 'Relic Blitz (Forge-Draft)', subtitle: 'Fast 5-wave anvil fusion & Endless Boss Rush', dest: 'relic-blitz' },
      { id: 'nav_daily', kind: 'Daily', title: 'Today’s Daily Challenge', subtitle: 'Rotating daily modifier with bonus Shard bounty', dest: 'daily-run' },
      { id: 'nav_comm', kind: 'Community', title: 'Leaderboards & Shared Builds', subtitle: 'Friend rankings, exported squad codes & upvoting', dest: 'community' },
      { id: 'nav_prog', kind: 'Hub', title: 'Forge, Quests & Pantry', subtitle: 'Daily/weekly challenges, achievements, provisions & Forge', dest: 'progression' },
      { id: 'nav_armory', kind: 'Cosmetics', title: 'Shard Cosmetic Armory', subtitle: 'Spend Shards for Board Themes, Champion Pedestal Seals & Victory Stamps', dest: 'armory' },
      { id: 'nav_workshop', kind: 'Sandbox', title: 'Build Workshop (Zero-Cost Simulator)', subtitle: 'Test custom ★1–★5 teams, equip Relics free & simulate AI Archetypes', dest: 'workshop' },
      { id: 'nav_codex', kind: 'Encyclopedia', title: 'AI Archetypes & Unit Mastery', subtitle: 'Behavior profiles, Mastery tiers, heroes, items & traits', dest: 'codex' },
      { id: 'nav_rec', kind: 'Profile', title: 'Commander Profile & Lifetime Stats', subtitle: 'Titles, privacy toggle, win rates, favorite units & replays', dest: 'records' },
      { id: 'nav_acc', kind: 'Settings', title: 'Accessibility & Comfort', subtitle: 'Colorblind modes, text size, audio captions, keybinds', dest: 'accessibility' },
      { id: 'nav_guide', kind: 'Help', title: 'New Player Guide', subtitle: 'Placement tutorial & combat log guide', dest: 'guide' },
      { id: 'nav_saves', kind: 'Saves', title: 'Save & Load Vault', subtitle: 'Manage unlimited cloud & local save slots', dest: 'saves' },
    ];
    const archetypes: SearchEntry[] = AI_ARCHETYPES.map((a) => ({
      id: `arch_${a.id}`,
      kind: 'AI Archetype',
      title: `${a.name} (Tier ${a.tier})`,
      subtitle: `${a.identity} · Counter: ${a.counterTip}`,
      dest: 'codex',
    }));
    const champs: SearchEntry[] = CHAMPIONS.map((c) => ({
      id: `ch_${c.id}`,
      kind: 'Hero',
      title: c.name,
      subtitle: `${c.cost}g · ${c.abilityName} · ${c.traits.join(', ')}`,
      dest: 'codex',
    }));
    const items: SearchEntry[] = CRAFTED_ITEMS.map((id) => ({
      id: `it_${id}`,
      kind: 'Weapon/Relic',
      title: ITEMS[id].name,
      subtitle: ITEMS[id].shortText,
      dest: 'codex',
    }));
    const traits: SearchEntry[] = Object.values(TRAITS).map((t) => ({
      id: `tr_${t.id}`,
      kind: 'Trait',
      title: t.name,
      subtitle: t.summary,
      dest: 'codex',
    }));
    const units: SearchEntry[] = BC_UNITS.map((u) => ({
      id: `bc_${u.id}`,
      kind: 'Banner Unit',
      title: u.name,
      subtitle: `T${u.tier} · ${u.trigger} · ${u.abilityDesc}`,
      dest: 'codex',
    }));
    const foods: SearchEntry[] = BC_FOODS.map((f) => ({
      id: `fd_${f.id}`,
      kind: 'Provision',
      title: f.name,
      subtitle: f.description,
      dest: 'codex',
    }));
    const quests: SearchEntry[] = QUESTS.map((q) => ({
      id: `q_${q.id}`,
      kind: 'Quest',
      title: q.title,
      subtitle: q.description,
      dest: 'progression',
    }));
    return [...navs, ...archetypes, ...quests, ...items, ...champs, ...traits, ...units, ...foods];
  }, []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allEntries.slice(0, 12);
    return allEntries
      .filter(
        (e) =>
          e.title.toLowerCase().includes(q) ||
          e.subtitle.toLowerCase().includes(q) ||
          e.kind.toLowerCase().includes(q)
      )
      .slice(0, 18);
  }, [allEntries, query]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => Math.min(results.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && results[activeIdx]) {
      e.preventDefault();
      sfx.click();
      onNavigate(results[activeIdx].dest, query);
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 overlay-scrim flex items-start justify-center pt-[10vh] p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Global search and quick navigation"
        className="w-full max-w-xl modal-frame rounded-2xl overflow-hidden anim-toast-in"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="px-4 py-3 border-b border-white/10 flex items-center gap-2.5">
          <Search size={17} className="text-[#F5B742] shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search heroes, items, quests, settings, or jump anywhere..."
            className="flex-1 bg-transparent text-sm text-[#F2EEE4] placeholder:text-[#7D8BA8] focus:outline-none"
          />
          <button
            onClick={onClose}
            aria-label="Close global search"
            className="p-1.5 rounded-lg hover:bg-white/10 text-[#9BA8C7] cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2 space-y-1">
          {results.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#9BA8C7]">
              No matches found for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            results.map((r, i) => (
              <button
                key={r.id}
                onMouseEnter={() => setActiveIdx(i)}
                onClick={() => {
                  sfx.click();
                  onNavigate(r.dest, query);
                  onClose();
                }}
                className={`w-full px-3 py-2.5 rounded-xl flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                  i === activeIdx
                    ? 'bg-[#F5B742]/18 border border-[#F5B742]/50'
                    : 'border border-transparent hover:bg-white/5'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono uppercase text-[#F5B742] shrink-0">
                      [{r.kind}]
                    </span>
                    <span className="text-sm font-semibold text-[#F2EEE4] truncate">{r.title}</span>
                  </div>
                  <div className="text-xs text-[#9BA8C7] truncate mt-0.5">{r.subtitle}</div>
                </div>
                <ArrowRight size={14} className="text-[#9BA8C7] shrink-0" aria-hidden="true" />
              </button>
            ))
          )}
        </div>

        <div className="px-4 py-2 border-t border-white/10 flex items-center justify-between text-[11px] font-mono text-[#7D8BA8]">
          <span className="inline-flex items-center gap-1">
            <Compass size={12} /> ↑/↓ Navigate · Enter Jump · Esc Close
          </span>
          <span>{results.length} results</span>
        </div>
      </div>
    </div>
  );
};
