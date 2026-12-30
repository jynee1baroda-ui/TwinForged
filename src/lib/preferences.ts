import {
  DEFAULT_EQUIPPED_COSMETICS,
  EquippedCosmetics,
  STARTER_COSMETIC_IDS,
  normalizeEquippedCosmetics,
  normalizeUnlockedCosmetics,
} from './cosmetics';

export type ColorMode =
  | 'default'
  | 'deuteranopia'
  | 'protanopia'
  | 'tritanopia'
  | 'high-contrast'
  | 'custom';

export type CustomPaletteId =
  | 'slate-gold'
  | 'ocean-amber'
  | 'violet-mint'
  | 'crimson-ivory';

export type FontScale = 'normal' | 'large' | 'xlarge' | 'xxlarge';
export type UiScale = 0.9 | 1 | 1.1 | 1.2;
export type NotificationFrequency = 'all' | 'important' | 'minimal';

export type NotificationCategory =
  | 'levelUp'
  | 'xpGain'
  | 'itemDrop'
  | 'rareDrop'
  | 'questProgress'
  | 'questComplete'
  | 'achievement'
  | 'crafting'
  | 'forging'
  | 'saveConfirm'
  | 'connection';

export type MusicScene = 'hearth' | 'prep' | 'combat' | 'boss';
export type MusicVibe = 'auto' | MusicScene;

export interface AudioSettings {
  muted: boolean;
  sfxVolume: number; // 0..1
  musicVolume: number; // 0..1
  ambientVolume: number; // 0..1
  notifyVolume: number; // 0..1
  captions: boolean;
  notifySounds: boolean;
  musicVibe?: MusicVibe;
}

export interface KeybindSettings {
  roll: string;
  pause: string;
  buyXp: string;
  lockShop: string;
  openSearch: string;
  openGuide: string;
  openAccess: string;
}

export interface MotorSettings {
  interactionMode: 'click' | 'toggle';
  hoverDelayMs: 0 | 180 | 350;
  pointerSensitivity: 0.7 | 1 | 1.3;
  keybinds: KeybindSettings;
}

export interface CognitiveSettings {
  beginnerMode: boolean;
  simplifiedUi: boolean;
  reducedClutter: boolean;
}

export interface NotificationSettings {
  frequency: NotificationFrequency;
  categories: Record<NotificationCategory, boolean>;
}

export interface VisualExtraSettings {
  uiScale: UiScale;
  highContrastText: boolean;
  brightness: number; // 0.75..1.25
  colorIntensity: number; // 0.6..1.4
  uiOpacity: number; // 0.72..1
  reducedShake: boolean;
  reducedFlash: boolean;
  simplifiedCombat: boolean;
  largeTargets: boolean;
  nonColorMarkers: boolean;
  customPalette: CustomPaletteId;
}

export interface EquipmentPresetSummary {
  id: string;
  name: string;
  game: 'crown-hex' | 'banner-clash';
  summary: string;
  savedAt: string;
}

export interface ForgeHistoryEntry {
  itemId: string;
  at: string;
  isRelic: boolean;
  source: 'anvil' | 'relic-forge' | 'recipe' | 'match';
}

export interface QolCollections {
  favoriteItems: string[];
  lockedItems: string[];
  favoriteRecipes: string[];
  presets: EquipmentPresetSummary[];
  armory: Record<string, number>;
  pantry: Record<string, number>;
  targetItemId: string | null;
  forgeHistory: ForgeHistoryEntry[];
  unitMastery: Record<
    string,
    {
      uses: number;
      wins: number;
      damageDealt: number;
      healingDone: number;
      shieldsGranted: number;
      kills: number;
      maxStar: 1 | 2 | 3 | 4 | 5;
    }
  >;
  favoriteUnitItems: Record<string, string[]>;
  loadoutPresets: {
    id: string;
    name: string;
    strategy: 'frontline' | 'crit-carry' | 'spell-burst' | 'sustain';
    items: string[];
    unitDefId?: string;
  }[];
  ladderClearedTier: number;
  defeatedArchetypes: string[];
  synergyUses: Record<string, number>;
  relicUses: Record<string, number>;
  formationStats: Record<string, { wins: number; games: number }>;
  playtimeSeconds: number;
  profilePrivacy: 'private' | 'public';
  claimedChallenges: string[];
  challengeCounters: Record<string, number>;
  activeTitle: string | null;
  unlockedCosmetics: string[];
  equippedCosmetics: EquippedCosmetics;
}

/**
 * NOTE: Keep top-level key count <= 18 so Firestore rule
 * `data.preferences is map && data.preferences.size() <= 20` always passes.
 */
export interface PlayerPreferences {
  colorMode: ColorMode;
  combatSpeed: 0.5 | 0.75 | 1 | 1.5 | 2;
  showBoardGuides: boolean;
  showTooltips: boolean;
  reducedMotion: boolean;
  fontScale: FontScale;
  onboardingDone: boolean;
  dismissedHints: string[];
  visual: VisualExtraSettings;
  audio: AudioSettings;
  motor: MotorSettings;
  cognitive: CognitiveSettings;
  notifications: NotificationSettings;
  qol: QolCollections;
}

export const DEFAULT_KEYBINDS: KeybindSettings = {
  roll: 'r',
  pause: ' ',
  buyXp: 'f',
  lockShop: 'l',
  openSearch: 'k',
  openGuide: '?',
  openAccess: 'a',
};

export const DEFAULT_NOTIFICATION_CATEGORIES: Record<NotificationCategory, boolean> = {
  levelUp: true,
  xpGain: true,
  itemDrop: true,
  rareDrop: true,
  questProgress: true,
  questComplete: true,
  achievement: true,
  crafting: true,
  forging: true,
  saveConfirm: true,
  connection: true,
};

export const DEFAULT_PREFERENCES: PlayerPreferences = {
  colorMode: 'default',
  combatSpeed: 0.75,
  showBoardGuides: true,
  showTooltips: true,
  reducedMotion: false,
  fontScale: 'normal',
  onboardingDone: false,
  dismissedHints: [],
  visual: {
    uiScale: 1,
    highContrastText: false,
    brightness: 1,
    colorIntensity: 1,
    uiOpacity: 0.94,
    reducedShake: false,
    reducedFlash: false,
    simplifiedCombat: false,
    largeTargets: false,
    nonColorMarkers: true,
    customPalette: 'slate-gold',
  },
  audio: {
    muted: false,
    sfxVolume: 0.75,
    musicVolume: 0.34,
    ambientVolume: 0.24,
    notifyVolume: 0.65,
    captions: false,
    notifySounds: true,
    musicVibe: 'auto',
  },
  motor: {
    interactionMode: 'click',
    hoverDelayMs: 0,
    pointerSensitivity: 1,
    keybinds: { ...DEFAULT_KEYBINDS },
  },
  cognitive: {
    beginnerMode: true,
    simplifiedUi: false,
    reducedClutter: false,
  },
  notifications: {
    frequency: 'all',
    categories: { ...DEFAULT_NOTIFICATION_CATEGORIES },
  },
  qol: {
    favoriteItems: [],
    lockedItems: [],
    favoriteRecipes: [],
    presets: [],
    armory: {
      blade: 3,
      mail: 3,
      bow: 2,
      rod: 2,
      aegis: 2,
      sunblade: 1,
      titan_plate: 1,
      lifedrinker: 1,
      starlight_lance: 1,
    },
    pantry: {
      honey: 2,
      garlic: 2,
      meat: 2,
      chili: 1,
      melon: 1,
      war_horn: 1,
      iron_pike: 1,
    },
    targetItemId: null,
    forgeHistory: [],
    unitMastery: {},
    favoriteUnitItems: {},
    loadoutPresets: [],
    ladderClearedTier: 0,
    defeatedArchetypes: [],
    synergyUses: {},
    relicUses: {},
    formationStats: {},
    playtimeSeconds: 0,
    profilePrivacy: 'private',
    claimedChallenges: [],
    challengeCounters: {},
    activeTitle: null,
    unlockedCosmetics: [...STARTER_COSMETIC_IDS],
    equippedCosmetics: { ...DEFAULT_EQUIPPED_COSMETICS },
  },
};

const PREFS_KEY = 'twinforge_prefs_v1';

export const COLOR_MODE_OPTIONS: {
  id: ColorMode;
  label: string;
  desc: string;
  allySwatch: string;
  enemySwatch: string;
  accentSwatch: string;
}[] = [
  {
    id: 'default',
    label: 'Standard',
    desc: 'Emerald allies, coral enemies, gold accents',
    allySwatch: '#36D399',
    enemySwatch: '#F2645D',
    accentSwatch: '#F5B742',
  },
  {
    id: 'deuteranopia',
    label: 'Deuteranopia',
    desc: 'Red-green friendly · Sky-blue allies vs Amber-orange enemies',
    allySwatch: '#3B9EFF',
    enemySwatch: '#F59E0B',
    accentSwatch: '#FDE047',
  },
  {
    id: 'protanopia',
    label: 'Protanopia',
    desc: 'Red-weak friendly · Cyan allies vs Warm-gold enemies',
    allySwatch: '#22D3EE',
    enemySwatch: '#FBBF24',
    accentSwatch: '#E879F9',
  },
  {
    id: 'tritanopia',
    label: 'Tritanopia',
    desc: 'Blue-yellow friendly · Teal allies vs Crimson-rose enemies',
    allySwatch: '#14B8A6',
    enemySwatch: '#FB7185',
    accentSwatch: '#F9FAFB',
  },
  {
    id: 'high-contrast',
    label: 'High Contrast',
    desc: 'Maximum luminance borders, patterns, and bold shapes',
    allySwatch: '#00F5A0',
    enemySwatch: '#FF4D6D',
    accentSwatch: '#FFD60A',
  },
  {
    id: 'custom',
    label: 'Custom Palette',
    desc: 'Pick your own high-clarity theme palette below',
    allySwatch: '#38BDF8',
    enemySwatch: '#FB923C',
    accentSwatch: '#A78BFA',
  },
];

export const CUSTOM_PALETTE_OPTIONS: {
  id: CustomPaletteId;
  label: string;
  ally: string;
  enemy: string;
  accent: string;
}[] = [
  { id: 'slate-gold', label: 'Slate & Gold', ally: '#38BDF8', enemy: '#F97316', accent: '#FACC15' },
  { id: 'ocean-amber', label: 'Ocean & Amber', ally: '#06B6D4', enemy: '#F59E0B', accent: '#FDE68A' },
  { id: 'violet-mint', label: 'Mint & Violet', ally: '#34D399', enemy: '#C084FC', accent: '#F472B6' },
  { id: 'crimson-ivory', label: 'Azure & Rose', ally: '#60A5FA', enemy: '#F43F5E', accent: '#FAF5FF' },
];

export const RARITY_MARKERS: Record<
  'component' | 'forged' | 'relic',
  { shape: string; label: string; color: string; ilvl: number }
> = {
  component: { shape: '◆', label: 'Component', color: '#9BA8C7', ilvl: 15 },
  forged: { shape: '▲', label: 'Forged Gear', color: '#5BA4F5', ilvl: 35 },
  relic: { shape: '★', label: 'Vault Relic', color: '#F5B742', ilvl: 60 },
};

function clamp(num: unknown, min: number, max: number, fallback: number): number {
  if (typeof num !== 'number' || !Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

export function normalizePreferences(raw: unknown): PlayerPreferences {
  const p = (raw && typeof raw === 'object' ? raw : {}) as Partial<PlayerPreferences>;
  const validColorModes: ColorMode[] = [
    'default',
    'deuteranopia',
    'protanopia',
    'tritanopia',
    'high-contrast',
    'custom',
  ];
  const validPalettes: CustomPaletteId[] = [
    'slate-gold',
    'ocean-amber',
    'violet-mint',
    'crimson-ivory',
  ];
  const validSpeeds: PlayerPreferences['combatSpeed'][] = [0.5, 0.75, 1, 1.5, 2];
  const validScales: FontScale[] = ['normal', 'large', 'xlarge', 'xxlarge'];
  const validUiScales: UiScale[] = [0.9, 1, 1.1, 1.2];
  const validFreq: NotificationFrequency[] = ['all', 'important', 'minimal'];
  const validDelay: MotorSettings['hoverDelayMs'][] = [0, 180, 350];
  const validSens: MotorSettings['pointerSensitivity'][] = [0.7, 1, 1.3];

  const rv = (p.visual ?? {}) as Partial<VisualExtraSettings>;
  const ra = (p.audio ?? {}) as Partial<AudioSettings>;
  const rm = (p.motor ?? {}) as Partial<MotorSettings>;
  const rk = (rm.keybinds ?? {}) as Partial<KeybindSettings>;
  const rc = (p.cognitive ?? {}) as Partial<CognitiveSettings>;
  const rn = (p.notifications ?? {}) as Partial<NotificationSettings>;
  const rnc = (rn.categories ?? {}) as Partial<Record<NotificationCategory, boolean>>;
  const rq = (p.qol ?? {}) as Partial<QolCollections>;

  const categories = { ...DEFAULT_NOTIFICATION_CATEGORIES };
  for (const key of Object.keys(DEFAULT_NOTIFICATION_CATEGORIES) as NotificationCategory[]) {
    if (typeof rnc[key] === 'boolean') categories[key] = rnc[key]!;
  }

  return {
    colorMode: validColorModes.includes(p.colorMode as ColorMode) ? (p.colorMode as ColorMode) : 'default',
    combatSpeed: validSpeeds.includes(p.combatSpeed as PlayerPreferences['combatSpeed'])
      ? (p.combatSpeed as PlayerPreferences['combatSpeed'])
      : 0.75,
    showBoardGuides: p.showBoardGuides !== false,
    showTooltips: p.showTooltips !== false,
    reducedMotion: p.reducedMotion === true,
    fontScale: validScales.includes(p.fontScale as FontScale) ? (p.fontScale as FontScale) : 'normal',
    onboardingDone: p.onboardingDone === true,
    dismissedHints: Array.isArray(p.dismissedHints)
      ? p.dismissedHints.filter((x): x is string => typeof x === 'string').slice(0, 30)
      : [],
    visual: {
      uiScale: validUiScales.includes(rv.uiScale as UiScale) ? (rv.uiScale as UiScale) : 1,
      highContrastText: rv.highContrastText === true,
      brightness: clamp(rv.brightness, 0.75, 1.25, 1),
      colorIntensity: clamp(rv.colorIntensity, 0.6, 1.4, 1),
      uiOpacity: clamp(rv.uiOpacity, 0.72, 1, 0.94),
      reducedShake: rv.reducedShake === true,
      reducedFlash: rv.reducedFlash === true,
      simplifiedCombat: rv.simplifiedCombat === true,
      largeTargets: rv.largeTargets === true,
      nonColorMarkers: rv.nonColorMarkers !== false,
      customPalette: validPalettes.includes(rv.customPalette as CustomPaletteId)
        ? (rv.customPalette as CustomPaletteId)
        : 'slate-gold',
    },
    audio: {
      muted: ra.muted === true,
      sfxVolume: clamp(ra.sfxVolume, 0, 1, 0.75),
      musicVolume: clamp(ra.musicVolume, 0, 1, 0.34),
      ambientVolume: clamp(ra.ambientVolume, 0, 1, 0.24),
      notifyVolume: clamp(ra.notifyVolume, 0, 1, 0.65),
      captions: ra.captions === true,
      notifySounds: ra.notifySounds !== false,
      musicVibe:
        ra.musicVibe === 'hearth' ||
        ra.musicVibe === 'prep' ||
        ra.musicVibe === 'combat' ||
        ra.musicVibe === 'boss'
          ? ra.musicVibe
          : 'auto',
    },
    motor: {
      interactionMode: rm.interactionMode === 'toggle' ? 'toggle' : 'click',
      hoverDelayMs: validDelay.includes(rm.hoverDelayMs as MotorSettings['hoverDelayMs'])
        ? (rm.hoverDelayMs as MotorSettings['hoverDelayMs'])
        : 0,
      pointerSensitivity: validSens.includes(rm.pointerSensitivity as MotorSettings['pointerSensitivity'])
        ? (rm.pointerSensitivity as MotorSettings['pointerSensitivity'])
        : 1,
      keybinds: {
        roll: typeof rk.roll === 'string' && rk.roll.length === 1 ? rk.roll.toLowerCase() : DEFAULT_KEYBINDS.roll,
        pause: typeof rk.pause === 'string' && rk.pause.length === 1 ? rk.pause : DEFAULT_KEYBINDS.pause,
        buyXp: typeof rk.buyXp === 'string' && rk.buyXp.length === 1 ? rk.buyXp.toLowerCase() : DEFAULT_KEYBINDS.buyXp,
        lockShop: typeof rk.lockShop === 'string' && rk.lockShop.length === 1 ? rk.lockShop.toLowerCase() : DEFAULT_KEYBINDS.lockShop,
        openSearch: typeof rk.openSearch === 'string' && rk.openSearch.length === 1 ? rk.openSearch.toLowerCase() : DEFAULT_KEYBINDS.openSearch,
        openGuide: typeof rk.openGuide === 'string' && rk.openGuide.length === 1 ? rk.openGuide : DEFAULT_KEYBINDS.openGuide,
        openAccess: typeof rk.openAccess === 'string' && rk.openAccess.length === 1 ? rk.openAccess.toLowerCase() : DEFAULT_KEYBINDS.openAccess,
      },
    },
    cognitive: {
      beginnerMode: rc.beginnerMode !== false,
      simplifiedUi: rc.simplifiedUi === true,
      reducedClutter: rc.reducedClutter === true,
    },
    notifications: {
      frequency: validFreq.includes(rn.frequency as NotificationFrequency)
        ? (rn.frequency as NotificationFrequency)
        : 'all',
      categories,
    },
    qol: {
      favoriteItems: Array.isArray(rq.favoriteItems)
        ? rq.favoriteItems.filter((x): x is string => typeof x === 'string').slice(0, 40)
        : [],
      lockedItems: Array.isArray(rq.lockedItems)
        ? rq.lockedItems.filter((x): x is string => typeof x === 'string').slice(0, 40)
        : [],
      favoriteRecipes: Array.isArray(rq.favoriteRecipes)
        ? rq.favoriteRecipes.filter((x): x is string => typeof x === 'string').slice(0, 40)
        : [],
      presets: Array.isArray(rq.presets)
        ? rq.presets
            .filter(
              (x): x is EquipmentPresetSummary =>
                Boolean(x && typeof x.id === 'string' && typeof x.name === 'string')
            )
            .slice(0, 12)
        : [],
      armory: (() => {
        const out: Record<string, number> = {};
        const legacyAliases: Record<string, string> = {
          wand: 'rod',
          bloodthirst: 'lifedrinker',
        };
        const legacyDropped = new Set(['health_potion', 'iron_shield']);
        if (rq.armory && typeof rq.armory === 'object') {
          for (const [rawKey, v] of Object.entries(rq.armory)) {
            if (typeof rawKey !== 'string' || typeof v !== 'number' || !Number.isFinite(v) || v <= 0) continue;
            if (legacyDropped.has(rawKey)) continue;
            const mapped = (legacyAliases[rawKey] ?? rawKey).slice(0, 32);
            out[mapped] = Math.min(99, (out[mapped] ?? 0) + Math.floor(v));
          }
        }
        return out;
      })(),
      pantry: (() => {
        const out: Record<string, number> = {};
        const validFoods = new Set([
          'apple',
          'honey',
          'garlic',
          'meat',
          'pear',
          'chili',
          'melon',
          'biscuit',
          'tonic',
          'war_horn',
          'iron_pike',
          'elixir',
        ]);
        const rawPantry = (rq as { pantry?: unknown }).pantry;
        if (rawPantry && typeof rawPantry === 'object') {
          for (const [k, v] of Object.entries(rawPantry as Record<string, unknown>)) {
            if (validFoods.has(k) && typeof v === 'number' && Number.isFinite(v) && v > 0) {
              out[k] = Math.min(99, Math.floor(v));
            }
          }
        } else {
          // Seed starter provisions once for existing profiles missing the pantry field
          out.honey = 2;
          out.garlic = 2;
          out.meat = 2;
          out.chili = 1;
          out.melon = 1;
          out.war_horn = 1;
          out.iron_pike = 1;
        }
        return out;
      })(),
      targetItemId: typeof rq.targetItemId === 'string' ? rq.targetItemId.slice(0, 32) : null,
      forgeHistory: Array.isArray(rq.forgeHistory)
        ? rq.forgeHistory
            .filter(
              (h): h is ForgeHistoryEntry =>
                Boolean(h && typeof h.itemId === 'string' && typeof h.at === 'string')
            )
            .slice(0, 20)
        : [],
      unitMastery: (() => {
        const out: QolCollections['unitMastery'] = {};
        if (rq.unitMastery && typeof rq.unitMastery === 'object') {
          for (const [k, v] of Object.entries(rq.unitMastery).slice(0, 28)) {
            if (!v || typeof v !== 'object') continue;
            const rawMs = Number(v.maxStar);
            const ms: 1 | 2 | 3 | 4 | 5 = rawMs >= 5 ? 5 : rawMs === 4 ? 4 : rawMs === 3 ? 3 : rawMs === 2 ? 2 : 1;
            out[k.slice(0, 32)] = {
              uses: Math.max(0, Math.floor(Number(v.uses) || 0)),
              wins: Math.max(0, Math.floor(Number(v.wins) || 0)),
              damageDealt: Math.max(0, Math.floor(Number(v.damageDealt) || 0)),
              healingDone: Math.max(0, Math.floor(Number(v.healingDone) || 0)),
              shieldsGranted: Math.max(0, Math.floor(Number(v.shieldsGranted) || 0)),
              kills: Math.max(0, Math.floor(Number(v.kills) || 0)),
              maxStar: ms,
            };
          }
        }
        return out;
      })(),
      favoriteUnitItems: (() => {
        const out: Record<string, string[]> = {};
        if (rq.favoriteUnitItems && typeof rq.favoriteUnitItems === 'object') {
          for (const [k, v] of Object.entries(rq.favoriteUnitItems).slice(0, 28)) {
            if (Array.isArray(v)) {
              out[k.slice(0, 32)] = v.filter((x): x is string => typeof x === 'string').slice(0, 8);
            }
          }
        }
        return out;
      })(),
      loadoutPresets: Array.isArray(rq.loadoutPresets)
        ? rq.loadoutPresets
            .filter((p) => Boolean(p && typeof p.id === 'string' && typeof p.name === 'string'))
            .slice(0, 12)
            .map((p) => ({
              id: p.id.slice(0, 32),
              name: p.name.slice(0, 32),
              strategy:
                p.strategy === 'crit-carry' || p.strategy === 'spell-burst' || p.strategy === 'sustain'
                  ? p.strategy
                  : 'frontline',
              items: Array.isArray(p.items)
                ? p.items.filter((x): x is string => typeof x === 'string').slice(0, 3)
                : [],
              unitDefId: typeof p.unitDefId === 'string' ? p.unitDefId.slice(0, 32) : undefined,
            }))
        : [],
      ladderClearedTier: clamp(rq.ladderClearedTier, 0, 6, 0),
      defeatedArchetypes: Array.isArray(rq.defeatedArchetypes)
        ? rq.defeatedArchetypes.filter((x): x is string => typeof x === 'string').slice(0, 10)
        : [],
      synergyUses: (() => {
        const out: Record<string, number> = {};
        if (rq.synergyUses && typeof rq.synergyUses === 'object') {
          for (const [k, v] of Object.entries(rq.synergyUses).slice(0, 12)) {
            if (typeof v === 'number' && Number.isFinite(v) && v > 0) out[k.slice(0, 24)] = Math.floor(v);
          }
        }
        return out;
      })(),
      relicUses: (() => {
        const out: Record<string, number> = {};
        if (rq.relicUses && typeof rq.relicUses === 'object') {
          for (const [k, v] of Object.entries(rq.relicUses).slice(0, 12)) {
            if (typeof v === 'number' && Number.isFinite(v) && v > 0) out[k.slice(0, 32)] = Math.floor(v);
          }
        }
        return out;
      })(),
      formationStats: (() => {
        const out: Record<string, { wins: number; games: number }> = {};
        if (rq.formationStats && typeof rq.formationStats === 'object') {
          for (const [k, v] of Object.entries(rq.formationStats).slice(0, 10)) {
            if (v && typeof v === 'object') {
              out[k.slice(0, 32)] = {
                wins: Math.max(0, Math.floor(Number(v.wins) || 0)),
                games: Math.max(0, Math.floor(Number(v.games) || 0)),
              };
            }
          }
        }
        return out;
      })(),
      playtimeSeconds: Math.max(0, Math.floor(Number(rq.playtimeSeconds) || 0)),
      profilePrivacy: rq.profilePrivacy === 'public' ? 'public' : 'private',
      claimedChallenges: Array.isArray(rq.claimedChallenges)
        ? rq.claimedChallenges.filter((x): x is string => typeof x === 'string').slice(0, 24)
        : [],
      challengeCounters: (() => {
        const out: Record<string, number> = {};
        if (rq.challengeCounters && typeof rq.challengeCounters === 'object') {
          for (const [k, v] of Object.entries(rq.challengeCounters).slice(0, 20)) {
            if (typeof v === 'number' && Number.isFinite(v) && v > 0) out[k.slice(0, 32)] = Math.floor(v);
          }
        }
        return out;
      })(),
      activeTitle: typeof rq.activeTitle === 'string' ? rq.activeTitle.slice(0, 40) : null,
      unlockedCosmetics: (() => {
        return normalizeUnlockedCosmetics(rq.unlockedCosmetics);
      })(),
      equippedCosmetics: normalizeEquippedCosmetics(
        rq.equippedCosmetics,
        normalizeUnlockedCosmetics(rq.unlockedCosmetics)
      ),
    },
  };
}

export function loadPreferences(): PlayerPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return normalizePreferences(DEFAULT_PREFERENCES);
    return normalizePreferences(JSON.parse(raw));
  } catch {
    return normalizePreferences(DEFAULT_PREFERENCES);
  }
}

export function savePreferences(patch: Partial<PlayerPreferences>): PlayerPreferences {
  const cur = loadPreferences();
  const merged = normalizePreferences({
    ...cur,
    ...patch,
    visual: { ...cur.visual, ...(patch.visual ?? {}) },
    audio: { ...cur.audio, ...(patch.audio ?? {}) },
    motor: {
      ...cur.motor,
      ...(patch.motor ?? {}),
      keybinds: { ...cur.motor.keybinds, ...(patch.motor?.keybinds ?? {}) },
    },
    cognitive: { ...cur.cognitive, ...(patch.cognitive ?? {}) },
    notifications: {
      ...cur.notifications,
      ...(patch.notifications ?? {}),
      categories: {
        ...cur.notifications.categories,
        ...(patch.notifications?.categories ?? {}),
      },
    },
    qol: { ...cur.qol, ...(patch.qol ?? {}) },
  });
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(merged));
  } catch {
    // ignore quota errors
  }
  applyPreferencesToDom(merged);
  return merged;
}

export function resetPreferencesToDefault(preserveOnboarding = true): PlayerPreferences {
  const cur = loadPreferences();
  const next = normalizePreferences({
    ...DEFAULT_PREFERENCES,
    onboardingDone: preserveOnboarding ? cur.onboardingDone : false,
    qol: {
      ...DEFAULT_PREFERENCES.qol,
      unlockedCosmetics: cur.qol.unlockedCosmetics,
      equippedCosmetics: cur.qol.equippedCosmetics,
    },
  });
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  applyPreferencesToDom(next);
  return next;
}

export function applyPreferencesToDom(prefs: PlayerPreferences): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-color-mode', prefs.colorMode);
  root.setAttribute('data-custom-palette', prefs.visual.customPalette);
  root.setAttribute('data-font-scale', prefs.fontScale);
  root.setAttribute('data-reduced-motion', prefs.reducedMotion ? 'true' : 'false');
  root.setAttribute('data-reduced-shake', prefs.visual.reducedShake ? 'true' : 'false');
  root.setAttribute('data-reduced-flash', prefs.visual.reducedFlash ? 'true' : 'false');
  root.setAttribute('data-high-contrast-text', prefs.visual.highContrastText ? 'true' : 'false');
  root.setAttribute('data-large-targets', prefs.visual.largeTargets ? 'true' : 'false');
  root.setAttribute('data-simplified-combat', prefs.visual.simplifiedCombat ? 'true' : 'false');
  root.setAttribute('data-simplified-ui', prefs.cognitive.simplifiedUi ? 'true' : 'false');
  root.setAttribute('data-non-color-markers', prefs.visual.nonColorMarkers ? 'true' : 'false');

  root.style.setProperty('--ui-brightness', String(prefs.visual.brightness));
  root.style.setProperty('--ui-color-intensity', String(prefs.visual.colorIntensity));
  root.style.setProperty('--ui-opacity', String(prefs.visual.uiOpacity));
  root.style.setProperty('--ui-scale', String(prefs.visual.uiScale));
  root.style.setProperty('--pointer-sens', String(prefs.motor.pointerSensitivity));

  // Scale root font smoothly combining fontScale + uiScale without breaking viewport widths
  const baseFont =
    prefs.fontScale === 'xxlarge'
      ? 20
      : prefs.fontScale === 'xlarge'
        ? 18.5
        : prefs.fontScale === 'large'
          ? 17
          : 16;
  const scaledFont = Math.round(baseFont * (0.95 + (prefs.visual.uiScale - 1) * 0.45) * 10) / 10;
  root.style.fontSize = `${Math.max(14, Math.min(22, scaledFont))}px`;
}

export function getTeamColorVar(side: 'ally' | 'enemy'): string {
  return side === 'ally' ? 'var(--color-team-ally)' : 'var(--color-team-enemy)';
}

export function formatKeyLabel(key: string): string {
  if (key === ' ') return 'Space';
  if (key === '?') return '?';
  return key.toUpperCase();
}
