export interface DailyModifier {
  id: 'golden-age' | 'relic-forge' | 'ironfront' | 'hyperdraft' | 'thornbound';
  name: string;
  tagline: string;
  description: string;
  accent: string;
  bonusGold: number;
  bonusHp: number;
  freeRelic: boolean;
  rerollCost: number;
  bonusShards: number;
}

export interface DailyChallengeInfo {
  dateKey: string;
  displayDate: string;
  seed: number;
  modifier: DailyModifier;
}

export const DAILY_MODIFIERS: DailyModifier[] = [
  {
    id: 'golden-age',
    name: 'Golden Age',
    tagline: '+10 Starting Gold',
    description: 'Begin with extra coffers so you can hit early synergy spikes and faster level-ups.',
    accent: '#F5C758',
    bonusGold: 10,
    bonusHp: 0,
    freeRelic: false,
    rerollCost: 2,
    bonusShards: 35,
  },
  {
    id: 'relic-forge',
    name: 'Relic Awakening',
    tagline: 'Free Starter Vault Relic',
    description: 'Start the run with a Mythic Vault Relic already forged in your stash.',
    accent: '#7CE8FF',
    bonusGold: 0,
    bonusHp: 0,
    freeRelic: true,
    rerollCost: 2,
    bonusShards: 40,
  },
  {
    id: 'ironfront',
    name: 'Ironfront Vow',
    tagline: '+25 Commander HP',
    description: 'A fortified citadel lets you pivot greedily and survive early losses.',
    accent: '#36D399',
    bonusGold: 0,
    bonusHp: 25,
    freeRelic: false,
    rerollCost: 2,
    bonusShards: 35,
  },
  {
    id: 'hyperdraft',
    name: 'Hyperdraft Market',
    tagline: '1g Shop Rerolls',
    description: 'Refresh the guildhall shop for half price all run to chase ★3–★5 ascensions.',
    accent: '#E59457',
    bonusGold: 4,
    bonusHp: 0,
    freeRelic: false,
    rerollCost: 1,
    bonusShards: 45,
  },
  {
    id: 'thornbound',
    name: 'High Stakes Run',
    tagline: '+60 Bonus Shards',
    description: 'Start slightly leaner with a huge shard bounty for clearing rounds today.',
    accent: '#F2645D',
    bonusGold: 0,
    bonusHp: -10,
    freeRelic: true,
    rerollCost: 2,
    bonusShards: 60,
  },
];

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

export function getTodayDailyChallenge(now = new Date()): DailyChallengeInfo {
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  const dateKey = `${year}-${month}-${day}`;
  const seed = hashString(`twinforge-daily-${dateKey}`);
  const modifier = DAILY_MODIFIERS[seed % DAILY_MODIFIERS.length];
  const displayDate = now.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  return { dateKey, displayDate, seed, modifier };
}

const DAILY_DONE_KEY = 'twinforge_daily_done_v1';

export function isDailyChallengeCompleted(dateKey: string): boolean {
  try {
    const raw = localStorage.getItem(DAILY_DONE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) && parsed.includes(dateKey);
  } catch {
    return false;
  }
}

export function markDailyChallengeCompleted(dateKey: string): void {
  try {
    const raw = localStorage.getItem(DAILY_DONE_KEY);
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    const safeList = Array.isArray(list)
      ? list.filter((x): x is string => typeof x === 'string')
      : [];
    if (!safeList.includes(dateKey)) {
      const next = [dateKey, ...safeList].slice(0, 30);
      localStorage.setItem(DAILY_DONE_KEY, JSON.stringify(next));
    }
  } catch {
    // ignore storage errors
  }
}

export function getTimeUntilNextDailyReset(now = new Date()): string {
  const nextUtc = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1,
    0,
    0,
    0
  );
  const diffMs = Math.max(0, nextUtc - now.getTime());
  const totalMins = Math.floor(diffMs / 60_000);
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return `${hours}h ${mins}m`;
}

