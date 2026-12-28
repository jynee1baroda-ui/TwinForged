export type CosmeticCategory = 'boardTheme' | 'pedestalSeal' | 'victoryStamp';

export type BoardThemeId =
  | 'oaken_classic'
  | 'mossy_glade'
  | 'ember_hearth'
  | 'frost_runewood'
  | 'royal_gilded'
  | 'abyssal_tide'
  | 'astral_amethyst'
  | 'bloodmoon_citadel'
  | 'jade_courtyard';

export type PedestalSealId =
  | 'carved_amber'
  | 'emerald_ivy'
  | 'ember_crest'
  | 'runic_frost'
  | 'sovereign_crown';

export type VictoryStampId =
  | 'wax_classic'
  | 'sunforged_seal'
  | 'emerald_laurel'
  | 'crimson_banner'
  | 'sovereign_crest';

export type AnyCosmeticId = BoardThemeId | PedestalSealId | VictoryStampId;

export interface EquippedCosmetics {
  boardTheme: BoardThemeId;
  pedestalSeal: PedestalSealId;
  victoryStamp: VictoryStampId;
}

export interface CosmeticDef {
  id: AnyCosmeticId;
  category: CosmeticCategory;
  name: string;
  subtitle: string;
  description: string;
  shardCost: number;
  isStarter?: boolean;
  primaryColor: string;
  secondaryColor: string;
  frameClass: string;
  allyTileClass: string;
  enemyTileClass: string;
  boardBgUrl?: string;
  ambientKind?: 'hearth' | 'glade' | 'ember' | 'frost' | 'gilded';
  pedestalClass?: string;
  sealArtUrl?: string;
  stampLabel?: string;
  stampClass?: string;
}

export const DEFAULT_EQUIPPED_COSMETICS: EquippedCosmetics = {
  boardTheme: 'oaken_classic',
  pedestalSeal: 'carved_amber',
  victoryStamp: 'wax_classic',
};

export const BOARD_THEMES: CosmeticDef[] = [
  {
    id: 'oaken_classic',
    category: 'boardTheme',
    name: 'Classic Oaken Hearth',
    subtitle: 'Starter Board Theme',
    description: 'Warm candlelit walnut framing with dark basalt-inlaid war table tiles.',
    shardCost: 0,
    isStarter: true,
    primaryColor: '#E7B04B',
    secondaryColor: '#34A87F',
    frameClass: 'board-theme-oaken_classic',
    allyTileClass: 'board-tile-ally-oaken_classic',
    enemyTileClass: 'board-tile-enemy-oaken_classic',
    boardBgUrl: '/src/assets/images/oaken_crown_board_1798323339069.jpg',
    ambientKind: 'hearth',
  },
  {
    id: 'mossy_glade',
    category: 'boardTheme',
    name: 'Mossy Glade',
    subtitle: 'Sylvan Elderwood',
    description: 'Verdant moss-stained elderwood borders with living emerald runes and drifting forest fireflies.',
    shardCost: 90,
    primaryColor: '#36D399',
    secondaryColor: '#A7F3D0',
    frameClass: 'board-theme-mossy_glade',
    allyTileClass: 'board-tile-ally-mossy_glade',
    enemyTileClass: 'board-tile-enemy-mossy_glade',
    boardBgUrl: '/src/assets/images/board_mossy_glade_1798433520222.jpg',
    ambientKind: 'glade',
  },
  {
    id: 'ember_hearth',
    category: 'boardTheme',
    name: 'Ember Hearthstone',
    subtitle: 'Crucible Forge Frame',
    description: 'Charred ironwood rim glowing with molten copper fissures, hammered rivets, and rising forge sparks.',
    shardCost: 140,
    primaryColor: '#F58549',
    secondaryColor: '#FFCB63',
    frameClass: 'board-theme-ember_hearth',
    allyTileClass: 'board-tile-ally-ember_hearth',
    enemyTileClass: 'board-tile-enemy-ember_hearth',
    boardBgUrl: '/src/assets/images/board_ember_hearth_1798433520698.jpg',
    ambientKind: 'ember',
  },
  {
    id: 'frost_runewood',
    category: 'boardTheme',
    name: 'Frost Runewood',
    subtitle: 'Winter Ash Timber',
    description: 'Bleached winter-ash timber inlaid with sapphire Nordic runes and drifting frost crystals.',
    shardCost: 190,
    primaryColor: '#7CE8FF',
    secondaryColor: '#60A5FA',
    frameClass: 'board-theme-frost_runewood',
    allyTileClass: 'board-tile-ally-frost_runewood',
    enemyTileClass: 'board-tile-enemy-frost_runewood',
    boardBgUrl: '/src/assets/images/board_frost_runewood_1798433520414.jpg',
    ambientKind: 'frost',
  },
  {
    id: 'royal_gilded',
    category: 'boardTheme',
    name: 'Sovereign Gilded Oak',
    subtitle: 'Imperial Crown Table',
    description: 'Hand-engraved gold leaf oak frame with crimson velvet trim and luminous sovereign filigree.',
    shardCost: 280,
    primaryColor: '#F6CF77',
    secondaryColor: '#FFEBA8',
    frameClass: 'board-theme-royal_gilded',
    allyTileClass: 'board-tile-ally-royal_gilded',
    enemyTileClass: 'board-tile-enemy-royal_gilded',
    boardBgUrl: '/src/assets/images/board_royal_gilded_1798433520916.jpg',
    ambientKind: 'gilded',
  },
  {
    id: 'abyssal_tide',
    category: 'boardTheme',
    name: 'Abyssal Tide',
    subtitle: 'Deep Sea Glass & Bronze',
    description: 'Barnacle-encrusted bronze frame with deep sea-glass slate tiles and glowing bioluminescent teal runes.',
    shardCost: 320,
    primaryColor: '#2DD4BF',
    secondaryColor: '#5EEAD4',
    frameClass: 'board-theme-abyssal_tide',
    allyTileClass: 'board-tile-ally-abyssal_tide',
    enemyTileClass: 'board-tile-enemy-abyssal_tide',
    boardBgUrl: '/src/assets/images/board_abyssal_tide_1798434174661.jpg',
    ambientKind: 'frost',
  },
  {
    id: 'astral_amethyst',
    category: 'boardTheme',
    name: 'Astral Amethyst',
    subtitle: 'Midnight Constellation Table',
    description: 'Midnight star-metal framing inlaid with carved astrolabe brass and glowing violet amethyst constellation runes.',
    shardCost: 360,
    primaryColor: '#C084FC',
    secondaryColor: '#E879F9',
    frameClass: 'board-theme-astral_amethyst',
    allyTileClass: 'board-tile-ally-astral_amethyst',
    enemyTileClass: 'board-tile-enemy-astral_amethyst',
    boardBgUrl: '/src/assets/images/board_astral_amethyst_1798434175152.jpg',
    ambientKind: 'gilded',
  },
  {
    id: 'bloodmoon_citadel',
    category: 'boardTheme',
    name: 'Bloodmoon Citadel',
    subtitle: 'Volcanic Basalt & Ruby',
    description: 'Forged crimson-iron borders and volcanic black basalt tiles glowing with ruby eclipse runes and forge sparks.',
    shardCost: 400,
    primaryColor: '#F87171',
    secondaryColor: '#FCA5A5',
    frameClass: 'board-theme-bloodmoon_citadel',
    allyTileClass: 'board-tile-ally-bloodmoon_citadel',
    enemyTileClass: 'board-tile-enemy-bloodmoon_citadel',
    boardBgUrl: '/src/assets/images/board_bloodmoon_citadel_1798434176987.jpg',
    ambientKind: 'ember',
  },
  {
    id: 'jade_courtyard',
    category: 'boardTheme',
    name: 'Jade Courtyard',
    subtitle: 'Honey Cedar & Celadon',
    description: 'Warm honey cedarwood frame with delicate golden lantern filigree, celadon jade tiles, and soft cherry blossom petals.',
    shardCost: 450,
    primaryColor: '#34D399',
    secondaryColor: '#6EE7B7',
    frameClass: 'board-theme-jade_courtyard',
    allyTileClass: 'board-tile-ally-jade_courtyard',
    enemyTileClass: 'board-tile-enemy-jade_courtyard',
    boardBgUrl: '/src/assets/images/board_jade_courtyard_1798434175684.jpg',
    ambientKind: 'glade',
  },
];

export const PEDESTAL_SEALS: CosmeticDef[] = [
  {
    id: 'carved_amber',
    category: 'pedestalSeal',
    name: 'Carved Timber',
    subtitle: 'Starter Pedestal Seal',
    description: 'Clean hand-turned walnut bezel grounding every allied hero in battle.',
    shardCost: 0,
    isStarter: true,
    primaryColor: '#D8A24A',
    secondaryColor: '#6F4B28',
    frameClass: '',
    allyTileClass: '',
    enemyTileClass: '',
    pedestalClass: 'pedestal-seal-carved_amber',
    sealArtUrl: '/src/assets/images/seal_carved_amber_1798437207682.jpg',
  },
  {
    id: 'emerald_ivy',
    category: 'pedestalSeal',
    name: 'Emerald Ivy Ring',
    subtitle: 'Botanical Halo',
    description: 'Woven jade runic ring casting a gentle verdant aura beneath your champions.',
    shardCost: 75,
    primaryColor: '#52E5B0',
    secondaryColor: '#1B6B50',
    frameClass: '',
    allyTileClass: '',
    enemyTileClass: '',
    pedestalClass: 'pedestal-seal-emerald_ivy',
    sealArtUrl: '/src/assets/images/seal_emerald_ivy_1798437208843.jpg',
  },
  {
    id: 'ember_crest',
    category: 'pedestalSeal',
    name: 'Blazing Ember Crest',
    subtitle: 'Forged Heat Ring',
    description: 'Glowing forge-copper sigil circling each champion medallion in combat.',
    shardCost: 120,
    primaryColor: '#FF8D4D',
    secondaryColor: '#B8391E',
    frameClass: '',
    allyTileClass: '',
    enemyTileClass: '',
    pedestalClass: 'pedestal-seal-ember_crest',
    sealArtUrl: '/src/assets/images/seal_ember_crest_1798437207491.jpg',
  },
  {
    id: 'runic_frost',
    category: 'pedestalSeal',
    name: 'Runic Frost Seal',
    subtitle: 'Glacial Sigil Halo',
    description: 'Crystalline frost ring etched with arcane chevrons around allied pieces.',
    shardCost: 165,
    primaryColor: '#7CE8FF',
    secondaryColor: '#3B82F6',
    frameClass: '',
    allyTileClass: '',
    enemyTileClass: '',
    pedestalClass: 'pedestal-seal-runic_frost',
    sealArtUrl: '/src/assets/images/seal_runic_frost_1798437208873.jpg',
  },
  {
    id: 'sovereign_crown',
    category: 'pedestalSeal',
    name: 'Twinforge Sovereign Seal',
    subtitle: 'Mythic Gold Halo',
    description: 'Double-notched imperial gold ring studded with radiant forge stars.',
    shardCost: 250,
    primaryColor: '#FFE082',
    secondaryColor: '#DA9424',
    frameClass: '',
    allyTileClass: '',
    enemyTileClass: '',
    pedestalClass: 'pedestal-seal-sovereign_crown',
    sealArtUrl: '/src/assets/images/seal_sovereign_crown_1798437207378.jpg',
  },
];

export const VICTORY_STAMPS: CosmeticDef[] = [
  {
    id: 'wax_classic',
    category: 'victoryStamp',
    name: 'Crimson Wax Seal',
    subtitle: 'Starter Victory Stamp',
    description: 'Traditional guildhall scarlet wax impression stamped onto victory scrolls.',
    shardCost: 0,
    isStarter: true,
    primaryColor: '#E86A54',
    secondaryColor: '#8C2F1E',
    frameClass: '',
    allyTileClass: '',
    enemyTileClass: '',
    stampLabel: 'GUILD VICTORY',
    stampClass: 'victory-stamp-wax_classic',
  },
  {
    id: 'sunforged_seal',
    category: 'victoryStamp',
    name: 'Sunforged Gold Stamp',
    subtitle: 'Radiant Brass Crest',
    description: 'Burnished golden sun-crest pressed with crisp metallic glint upon triumph.',
    shardCost: 85,
    primaryColor: '#F6CF77',
    secondaryColor: '#B87318',
    frameClass: '',
    allyTileClass: '',
    enemyTileClass: '',
    stampLabel: 'SUNFORGED TRIUMPH',
    stampClass: 'victory-stamp-sunforged_seal',
  },
  {
    id: 'emerald_laurel',
    category: 'victoryStamp',
    name: 'Emerald Laurel Crest',
    subtitle: 'Sylvan Champion Seal',
    description: 'Twin-wreath emerald triumph mark honoring crisp tactical positioning.',
    shardCost: 130,
    primaryColor: '#58E0AC',
    secondaryColor: '#196B4F',
    frameClass: '',
    allyTileClass: '',
    enemyTileClass: '',
    stampLabel: 'SYLVAN CHAMPION',
    stampClass: 'victory-stamp-emerald_laurel',
  },
  {
    id: 'crimson_banner',
    category: 'victoryStamp',
    name: 'Warlord Herald Stamp',
    subtitle: 'Forged Iron & Scarlet',
    description: 'Crossed-blades crimson war-seal forged for decisive arena conquests.',
    shardCost: 180,
    primaryColor: '#FF7D73',
    secondaryColor: '#7C1E26',
    frameClass: '',
    allyTileClass: '',
    enemyTileClass: '',
    stampLabel: 'WARLORD CONQUEST',
    stampClass: 'victory-stamp-crimson_banner',
  },
  {
    id: 'sovereign_crest',
    category: 'victoryStamp',
    name: 'Twinforge Sovereign Stamp',
    subtitle: 'Grand Imperial Seal',
    description: 'Crowned twin-ring imperial gold wax stamp reserved for master commanders.',
    shardCost: 270,
    primaryColor: '#FFE8A3',
    secondaryColor: '#B57B14',
    frameClass: '',
    allyTileClass: '',
    enemyTileClass: '',
    stampLabel: 'SOVEREIGN VICTOR',
    stampClass: 'victory-stamp-sovereign_crest',
  },
];

export const ALL_COSMETICS: CosmeticDef[] = [
  ...BOARD_THEMES,
  ...PEDESTAL_SEALS,
  ...VICTORY_STAMPS,
];

export const COSMETIC_BY_ID: Record<string, CosmeticDef> = Object.fromEntries(
  ALL_COSMETICS.map((c) => [c.id, c])
);

export const STARTER_COSMETIC_IDS: AnyCosmeticId[] = ALL_COSMETICS.filter((c) => c.isStarter).map(
  (c) => c.id
);

export function getBoardTheme(id?: string | null): CosmeticDef {
  const found = id ? COSMETIC_BY_ID[id] : undefined;
  if (found && found.category === 'boardTheme') return found;
  return BOARD_THEMES[0];
}

export function getPedestalSeal(id?: string | null): CosmeticDef {
  const found = id ? COSMETIC_BY_ID[id] : undefined;
  if (found && found.category === 'pedestalSeal') return found;
  return PEDESTAL_SEALS[0];
}

export function getVictoryStamp(id?: string | null): CosmeticDef {
  const found = id ? COSMETIC_BY_ID[id] : undefined;
  if (found && found.category === 'victoryStamp') return found;
  return VICTORY_STAMPS[0];
}

export function normalizeEquippedCosmetics(
  raw: unknown,
  unlockedIds: string[]
): EquippedCosmetics {
  const unlockedSet = new Set([...STARTER_COSMETIC_IDS, ...unlockedIds]);
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<EquippedCosmetics>;
  const bt =
    typeof r.boardTheme === 'string' &&
    unlockedSet.has(r.boardTheme) &&
    COSMETIC_BY_ID[r.boardTheme]?.category === 'boardTheme'
      ? (r.boardTheme as BoardThemeId)
      : DEFAULT_EQUIPPED_COSMETICS.boardTheme;
  const ps =
    typeof r.pedestalSeal === 'string' &&
    unlockedSet.has(r.pedestalSeal) &&
    COSMETIC_BY_ID[r.pedestalSeal]?.category === 'pedestalSeal'
      ? (r.pedestalSeal as PedestalSealId)
      : DEFAULT_EQUIPPED_COSMETICS.pedestalSeal;
  const vs =
    typeof r.victoryStamp === 'string' &&
    unlockedSet.has(r.victoryStamp) &&
    COSMETIC_BY_ID[r.victoryStamp]?.category === 'victoryStamp'
      ? (r.victoryStamp as VictoryStampId)
      : DEFAULT_EQUIPPED_COSMETICS.victoryStamp;
  return { boardTheme: bt, pedestalSeal: ps, victoryStamp: vs };
}

export function normalizeUnlockedCosmetics(raw: unknown): AnyCosmeticId[] {
  const set = new Set<AnyCosmeticId>(STARTER_COSMETIC_IDS);
  if (Array.isArray(raw)) {
    for (const id of raw) {
      if (typeof id === 'string' && COSMETIC_BY_ID[id]) {
        set.add(id as AnyCosmeticId);
      }
    }
  }
  return Array.from(set).slice(0, 40);
}
