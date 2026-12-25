export type BcPackId = 'woodland' | 'ironhaven';

export type BcFoodId =
  | 'apple'
  | 'honey'
  | 'garlic'
  | 'meat'
  | 'melon'
  | 'chili'
  | 'pear'
  | 'biscuit'
  | 'tonic'
  | 'war_horn'
  | 'iron_pike'
  | 'elixir';

export type BcPerk = 'none' | 'honey' | 'garlic' | 'meat' | 'melon' | 'chili' | 'horn' | 'pike';

export interface BcUnitDef {
  id: string;
  name: string;
  tier: 1 | 2 | 3 | 4;
  pack: BcPackId | 'both' | 'token';
  atk: number;
  hp: number;
  trigger: string;
  abilityDesc: string;
  accent: string;
}

export interface BcFoodDef {
  id: BcFoodId;
  name: string;
  cost: number;
  minTier: number;
  description: string;
  perk?: BcPerk;
  color: string;
}

export interface BcTeamUnit {
  uid: string;
  defId: string;
  atk: number;
  hp: number;
  xp: number; // 0..5 (0-1 = Lv1, 2-4 = Lv2, 5 = Lv3)
  perk: BcPerk;
  melonCharges: number;
  tempAtk: number;
  tempHp: number;
}

export interface BcBattleUnit {
  uid: string;
  defId: string;
  name: string;
  team: 'a' | 'b';
  atk: number;
  hp: number;
  maxHp: number;
  level: 1 | 2 | 3;
  perk: BcPerk;
  melonCharges: number;
  accent: string;
  alive: boolean;
}

export interface BcBattleFrame {
  id: number;
  kind:
    | 'start'
    | 'ability'
    | 'clash'
    | 'snipe'
    | 'faint'
    | 'summon'
    | 'buff'
    | 'end';
  message: string;
  teamA: BcBattleUnit[];
  teamB: BcBattleUnit[];
  actingUid?: string;
  targetUids?: string[];
  floats: { uid: string; text: string; color: string }[];
  projectile?: { fromTeam: 'a' | 'b'; fromIdx: number; toTeam: 'a' | 'b'; toIdx: number; color: string };
  winner?: 'a' | 'b' | 'draw' | null;
}

export interface BcShopSlot {
  uid: string;
  kind: 'unit' | 'food';
  refId: string;
  cost: number;
  frozen: boolean;
  bonusTier?: boolean;
}

export interface BcPlayerState {
  id: string;
  name: string;
  hearts: number;
  maxHearts: number;
  hp: number;
  maxHp: number;
  trophies: number;
  gold: number;
  team: (BcTeamUnit | null)[]; // index 0 = frontline (rightmost visually for P1 facing right!)
  shopUnits: (BcShopSlot | null)[];
  shopFoods: (BcShopSlot | null)[];
}

export function getBcLevel(xp: number): 1 | 2 | 3 {
  if (xp >= 5) return 3;
  if (xp >= 2) return 2;
  return 1;
}

export function getBcXpBar(xp: number): { current: number; max: number } {
  if (xp >= 5) return { current: 3, max: 3 };
  if (xp >= 2) return { current: xp - 2, max: 3 };
  return { current: xp, max: 2 };
}
