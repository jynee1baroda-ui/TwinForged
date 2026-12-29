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
  | 'jade_courtyard'
  | 'stormforge_basalt';

export type PedestalSealId =
  | 'carved_amber'
  | 'emerald_ivy'
  | 'ember_crest'
  | 'runic_frost'
  | 'sovereign_crown'
  | 'abyssal_pearl'
  | 'astral_astrolabe'
  | 'bloodmoon_sigil'
  | 'jade_lotus'
  | 'stormforge_arc';

export type VictoryStampId =
  | 'wax_classic'
  | 'sunforged_seal'
  | 'emerald_laurel'
  | 'crimson_banner'
  | 'sovereign_crest'
  | 'abyssal_trident'
  | 'astral_oracle'
  | 'bloodmoon_eclipse'
  | 'jade_blossom'
  | 'stormforge_thunder';

export type AnyCosmeticId = BoardThemeId | PedestalSealId | VictoryStampId;

export interface EquippedCosmetics {
  boardTheme: BoardThemeId;
  pedestalSeal: PedestalSealId;
  victoryStamp: VictoryStampId;
}

export type BoardAmbientKind =
  | 'hearth'
  | 'glade'
  | 'ember'
  | 'frost'
  | 'gilded'
  | 'abyssal'
  | 'astral'
  | 'bloodmoon'
  | 'sakura'
  | 'storm';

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
  ambientKind?: BoardAmbientKind;
  pedestalClass?: string;
  sealArtUrl?: string;
  effectTag?: string;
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
    ambientKind: 'abyssal',
    effectTag: 'Bioluminescent Tide Motes · Sea-Glass Inlay',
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
    ambientKind: 'astral',
    effectTag: 'Starlight Constellation Drift · Brass Astrolabe Trim',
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
    ambientKind: 'bloodmoon',
    effectTag: 'Crimson Eclipse Cinders · Volcanic Basalt Grid',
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
    ambientKind: 'sakura',
    effectTag: 'Drifting Blossom Petals · Celadon Stone Inlay',
  },
  {
    id: 'stormforge_basalt',
    category: 'boardTheme',
    name: 'Stormforge Basalt',
    subtitle: 'Thunder Brass & Slate',
    description: 'Hexagonal slate arena veined with crackling cobalt storm arcs and hammered bronze thunder rivets.',
    shardCost: 490,
    primaryColor: '#60A5FA',
    secondaryColor: '#F6CF77',
    frameClass: 'board-theme-stormforge_basalt',
    allyTileClass: 'board-tile-ally-stormforge_basalt',
    enemyTileClass: 'board-tile-enemy-stormforge_basalt',
    boardBgUrl: '/src/assets/images/board_stormforge_basalt_1798583601778.jpg',
    ambientKind: 'storm',
    effectTag: 'Cobalt Arc Sparks · Lightning-Veined Slate',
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
    effectTag: 'Turned Walnut Rim · Brass Compass Orbit',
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
    effectTag: 'Counter-Spinning Leaf Ring · Sylvan Motes',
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
    effectTag: 'Molten Copper Orbit · Rising Forge Sparks',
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
    effectTag: 'Octagonal Ice Halo · Glacial Prism Shimmer',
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
    effectTag: 'Imperial Double Ring · Four-Star Gold Orbit',
  },
  {
    id: 'abyssal_pearl',
    category: 'pedestalSeal',
    name: 'Abyssal Pearl Medallion',
    subtitle: 'Tidal Bronze & Sea Glass',
    description: 'Polished sea-glass and bronze pearl pedestal pulsing with deep ocean bioluminescence.',
    shardCost: 210,
    primaryColor: '#2DD4BF',
    secondaryColor: '#0E7490',
    frameClass: '',
    allyTileClass: '',
    enemyTileClass: '',
    pedestalClass: 'pedestal-seal-abyssal_pearl',
    sealArtUrl: '/src/assets/images/seal_abyssal_pearl_1798583601492.jpg',
    effectTag: 'Dual Tidal Vortex · Pearl Crest Orbiters',
  },
  {
    id: 'astral_astrolabe',
    category: 'pedestalSeal',
    name: 'Astral Astrolabe',
    subtitle: 'Celestial Brass Gyro',
    description: 'Nested brass astrolabe rings and amethyst star-gems revolving in counter-motion.',
    shardCost: 290,
    primaryColor: '#C084FC',
    secondaryColor: '#5B21B6',
    frameClass: '',
    allyTileClass: '',
    enemyTileClass: '',
    pedestalClass: 'pedestal-seal-astral_astrolabe',
    sealArtUrl: '/src/assets/images/seal_astral_astrolabe_1798583603231.jpg',
    effectTag: 'Counter-Rotating Astrolabe · Star-Gem Sparks',
  },
  {
    id: 'bloodmoon_sigil',
    category: 'pedestalSeal',
    name: 'Bloodmoon Eclipse Sigil',
    subtitle: 'Obsidian & Crimson Corona',
    description: 'Dark volcanic iron ring crowned by a burning crimson eclipse halo and rune teeth.',
    shardCost: 330,
    primaryColor: '#F87171',
    secondaryColor: '#991B1B',
    frameClass: '',
    allyTileClass: '',
    enemyTileClass: '',
    pedestalClass: 'pedestal-seal-bloodmoon_sigil',
    sealArtUrl: '/src/assets/images/seal_bloodmoon_sigil_1798583603292.jpg',
    effectTag: 'Crimson Corona Pulse · Eclipse Fang Orbit',
  },
  {
    id: 'jade_lotus',
    category: 'pedestalSeal',
    name: 'Jade Lotus Pedestal',
    subtitle: 'Celadon & Gold Filigree',
    description: 'Sculpted celadon lotus plinth wrapped in warm honey-gold filigree and petal motes.',
    shardCost: 370,
    primaryColor: '#6EE7B7',
    secondaryColor: '#B45309',
    frameClass: '',
    allyTileClass: '',
    enemyTileClass: '',
    pedestalClass: 'pedestal-seal-jade_lotus',
    sealArtUrl: '/src/assets/images/seal_jade_lotus_1798583602553.jpg',
    effectTag: 'Eight-Petal Lotus Bloom · Gold Filigree Spin',
  },
  {
    id: 'stormforge_arc',
    category: 'pedestalSeal',
    name: 'Stormforge Arc Coil',
    subtitle: 'Thunder-Charged Basalt',
    description: 'Arcane storm-cobalt brass coil discharging luminous lightning motes around allied heroes.',
    shardCost: 420,
    primaryColor: '#7CE8FF',
    secondaryColor: '#EAB308',
    frameClass: '',
    allyTileClass: '',
    enemyTileClass: '',
    pedestalClass: 'pedestal-seal-stormforge_arc',
    sealArtUrl: '/src/assets/images/seal_stormforge_arc_1798583603604.jpg',
    effectTag: 'High-Voltage Arc Ring · Dual Storm Orbiters',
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
    effectTag: 'Scarlet Silk Banner · Classic Anvil Wax',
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
    effectTag: 'Gilded Velvet Cloth · Twelve-Ray Solar Crest',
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
    effectTag: 'Elderwood Pennant · Twin Laurel Shield',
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
    effectTag: 'Crimson Standard · Crossed Greatsword Crest',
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
    effectTag: 'Royal Plum Tapestry · Jeweled Crown Seal',
  },
  {
    id: 'abyssal_trident',
    category: 'victoryStamp',
    name: 'Abyssal Trident Crest',
    subtitle: 'Deep Sea Sovereign Seal',
    description: 'Bioluminescent sea-glass wax emblem engraved with a triple-pronged tidal trident.',
    shardCost: 220,
    primaryColor: '#2DD4BF',
    secondaryColor: '#0E7490',
    frameClass: '',
    allyTileClass: '',
    enemyTileClass: '',
    stampLabel: 'ABYSSAL CONQUEROR',
    stampClass: 'victory-stamp-abyssal_trident',
    effectTag: 'Deep Marine Cloth · Bioluminescent Trident',
  },
  {
    id: 'astral_oracle',
    category: 'victoryStamp',
    name: 'Astral Oracle Stamp',
    subtitle: 'Star-Chart Wax Crest',
    description: 'Amethyst celestial wax medallion inlaid with a brass crescent moon and North Star.',
    shardCost: 300,
    primaryColor: '#C084FC',
    secondaryColor: '#5B21B6',
    frameClass: '',
    allyTileClass: '',
    enemyTileClass: '',
    stampLabel: 'ASTRAL ASCENDANT',
    stampClass: 'victory-stamp-astral_oracle',
    effectTag: 'Midnight Nebula Silk · Crescent Starburst',
  },
  {
    id: 'bloodmoon_eclipse',
    category: 'victoryStamp',
    name: 'Bloodmoon Eclipse Stamp',
    subtitle: 'Volcanic Crimson Seal',
    description: 'Obsidian-rimmed ruby wax crest framing a blazing crimson eclipse corona.',
    shardCost: 340,
    primaryColor: '#F87171',
    secondaryColor: '#7F1D1D',
    frameClass: '',
    allyTileClass: '',
    enemyTileClass: '',
    stampLabel: 'ECLIPSE OVERLORD',
    stampClass: 'victory-stamp-bloodmoon_eclipse',
    effectTag: 'Charred Crimson Banner · Solar Eclipse Sigil',
  },
  {
    id: 'jade_blossom',
    category: 'victoryStamp',
    name: 'Jade Blossom Seal',
    subtitle: 'Imperial Celadon Crest',
    description: 'Carved celadon jade seal blossoming with gold-inlaid petals for master tacticians.',
    shardCost: 380,
    primaryColor: '#6EE7B7',
    secondaryColor: '#047857',
    frameClass: '',
    allyTileClass: '',
    enemyTileClass: '',
    stampLabel: 'JADE GRANDMASTER',
    stampClass: 'victory-stamp-jade_blossom',
    effectTag: 'Celadon Silk Banner · Golden Lotus Blossom',
  },
  {
    id: 'stormforge_thunder',
    category: 'victoryStamp',
    name: 'Stormforge Thunder Crest',
    subtitle: 'Arcane Tempest Emblem',
    description: 'Crackling storm-cobalt heraldic crest struck by a golden lightning bolt upon victory.',
    shardCost: 440,
    primaryColor: '#7CE8FF',
    secondaryColor: '#1D4ED8',
    frameClass: '',
    allyTileClass: '',
    enemyTileClass: '',
    stampLabel: 'STORMFORGE LEGEND',
    stampClass: 'victory-stamp-stormforge_thunder',
    effectTag: 'Tempest Slate Standard · Twin Thunderbolts',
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
  return Array.from(set).slice(0, 48);
}
