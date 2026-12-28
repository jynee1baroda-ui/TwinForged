import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  User,
  auth,
  onAuthStateChanged,
  signInWithGoogle,
  signOutAccount,
  testConnection,
} from '../lib/firebase';
import {
  CloudBackupEntry,
  CloudSyncState,
  getCloudSyncSnapshot,
  loadCloudBackups,
  loadCloudSavesIntoLocal,
  migrateAllLocalSavesToCloud,
  queueCloudBackup,
  queueCloudDeleteSlot,
  queueCloudMatchRecord,
  queueCloudProfileSave,
  queueCloudSaveSlot,
  subscribeCloudSync,
  syncOrBootstrapCloudProfile,
} from '../lib/cloudSaves';
import {
  DEFAULT_PROGRESSION,
  MaterialId,
  PlayerProgression,
  applyDirectRecipeBuild,
  applyForgeAttempt,
  applyXpGain,
  calculateMatchRewards,
  cloneProgression,
  exchangeMaterial,
  getQuestMetricValue,
  LEVEL_MILESTONES,
  loadProgression,
  QUESTS,
  saveProgressionLocal,
} from '../lib/progression';
import {
  EquipmentPresetSummary,
  ForgeHistoryEntry,
  NotificationCategory,
  PlayerPreferences,
  applyPreferencesToDom,
  loadPreferences,
  normalizePreferences,
  resetPreferencesToDefault,
  savePreferences,
} from '../lib/preferences';
import { ITEMS, RELIC_ITEMS } from '../games/crownHex/data';
import { sfx } from '../lib/audio';
import { MatchRecord, SaveSlotEntry, clearLocalPlayerCache, loadStats } from '../lib/storage';
import { ItemId, StarRank } from '../games/crownHex/types';
import {
  ACHIEVEMENT_DEFS,
  AI_ARCHETYPE_BY_ID,
  AiArchetypeId,
  STRATEGIC_CHALLENGES,
  StrategyLoadoutPreset,
  computeCollectionBreakdown,
  getUnitMasteryInfo,
} from '../lib/packageSystems';
import {
  AnyCosmeticId,
  COSMETIC_BY_ID,
  CosmeticCategory,
  normalizeUnlockedCosmetics,
} from '../lib/cosmetics';

const ACTIVE_UID_KEY = 'twinforge_active_uid_v1';

const IMPORTANT_CATEGORIES = new Set<NotificationCategory>([
  'levelUp',
  'rareDrop',
  'questComplete',
  'achievement',
  'connection',
]);

const MINIMAL_CATEGORIES = new Set<NotificationCategory>(['levelUp', 'connection']);

interface SyncSnapshot {
  state: CloudSyncState;
  queuedCount: number;
  lastSyncTime: string | null;
  lastSyncError: string | null;
}

interface PlayerContextValue {
  authReady: boolean;
  user: User | null;
  isNewAccount: boolean;
  sync: SyncSnapshot;
  progression: PlayerProgression;
  preferences: PlayerPreferences;
  statusBanner: string | null;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  updatePreferences: (patch: Partial<PlayerPreferences>) => void;
  resetPreferences: () => void;
  notify: (category: NotificationCategory, message: string, playSound?: boolean) => void;
  toggleFavoriteItem: (itemId: string) => void;
  toggleLockItem: (itemId: string) => void;
  toggleFavoriteRecipe: (recipeId: string) => void;
  savePresetSummary: (preset: Omit<EquipmentPresetSummary, 'id' | 'savedAt'>) => void;
  deletePresetSummary: (presetId: string) => void;
  recordMatchOutcome: (
    record: Omit<MatchRecord, 'id' | 'date'>,
    discoveredUnitIds?: string[],
    discoveredItemIds?: string[]
  ) => { xp: number; shards: number; leveledUp: boolean; newLevel: number };
  recordDiscovery: (kind: 'unit' | 'item', id: string) => boolean;
  forgeItem: (
    cost: Partial<Record<MaterialId, number>>,
    relicMode: boolean,
    count?: number
  ) => {
    ok: boolean;
    error?: string;
    forgedItemId?: ItemId;
    forgedItemIds?: ItemId[];
    wasRelic: boolean;
    usedPity: boolean;
  };
  buildRecipeItem: (itemId: ItemId) => { ok: boolean; error?: string };
  consumeArmoryItem: (itemId: ItemId) => boolean;
  refundArmoryItem: (itemId: ItemId) => void;
  consumePantryItem: (foodId: string) => boolean;
  refundPantryItem: (foodId: string) => void;
  buyPantryItem: (foodId: string, shardCost?: number) => { ok: boolean; error?: string };
  retryCloudSync: () => void;
  grantBonusShards: (amount: number, reason?: string) => void;
  setTargetItemId: (itemId: string | null) => void;
  tradeMaterial: (mode: 'buy' | 'sell', materialId: MaterialId, qty?: number) => {
    ok: boolean;
    error?: string;
    traded: number;
  };
  claimQuest: (questId: string) => { ok: boolean; rewardText?: string };
  claimMilestone: (level: number) => { ok: boolean; rewardText?: string };
  recordCombatMastery: (payload: {
    won: boolean;
    units: {
      defId: string;
      star: StarRank;
      damageDealt: number;
      healingDone: number;
      shieldsGranted: number;
      kills: number;
      items: ItemId[];
    }[];
    activeTraits: string[];
    archetypeId?: AiArchetypeId | null;
    totalBoardItems?: number;
  }) => void;
  completeLadderArchetype: (archetypeId: AiArchetypeId) => void;
  incrementChallengeCounter: (counterKey: string, delta?: number) => void;
  claimStrategicChallenge: (challengeId: string) => { ok: boolean; rewardText?: string };
  saveStrategyLoadout: (preset: Omit<StrategyLoadoutPreset, 'id'>) => void;
  deleteStrategyLoadout: (presetId: string) => void;
  toggleFavoriteUnitItem: (defId: string, itemId: ItemId) => void;
  recordFormationPerformance: (name: string, won: boolean) => void;
  setProfilePrivacy: (mode: 'private' | 'public') => void;
  setActiveTitle: (title: string | null) => void;
  unlockCosmetic: (cosmeticId: string) => { ok: boolean; error?: string };
  equipCosmetic: (category: CosmeticCategory, cosmeticId: AnyCosmeticId) => { ok: boolean; error?: string };
  syncAchievements: () => void;
  syncSaveSlot: (entry: SaveSlotEntry) => void;
  backupSaveSlot: (entry: SaveSlotEntry, reason: 'new-game' | 'overwrite' | 'manual' | 'migration') => void;
  deleteCloudSlot: (slotId: string) => void;
  fetchBackups: () => Promise<CloudBackupEntry[]>;
  migrateLocalSaves: () => number;
  refreshCloudSaves: () => Promise<Record<string, SaveSlotEntry> | null>;
  clearStatusBanner: () => void;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);

export const PlayerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isNewAccount, setIsNewAccount] = useState(false);
  const [progression, setProgression] = useState<PlayerProgression>(() => loadProgression());
  const [preferences, setPreferences] = useState<PlayerPreferences>(() => {
    const prefs = loadPreferences();
    applyPreferencesToDom(prefs);
    sfx.syncSettings(prefs.audio);
    return prefs;
  });
  const [sync, setSync] = useState<SyncSnapshot>(() => getCloudSyncSnapshot());
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const progressionRef = React.useRef<PlayerProgression>(progression);
  const preferencesRef = React.useRef<PlayerPreferences>(preferences);

  // Keep DOM tokens, refs, and Web Audio buses synchronized whenever state changes
  useEffect(() => {
    progressionRef.current = progression;
  }, [progression]);

  useEffect(() => {
    preferencesRef.current = preferences;
    applyPreferencesToDom(preferences);
    sfx.syncSettings(preferences.audio);
  }, [preferences]);

  const showBanner = useCallback((msg: string) => {
    setStatusBanner(msg);
    window.setTimeout(() => {
      setStatusBanner((cur) => (cur === msg ? null : cur));
    }, 3800);
  }, []);

  const notify = useCallback(
    (category: NotificationCategory, message: string, playSound = true) => {
      const catEnabled = preferences.notifications.categories[category] !== false;
      if (!catEnabled) return;
      if (preferences.cognitive.reducedClutter && !IMPORTANT_CATEGORIES.has(category)) return;
      if (preferences.notifications.frequency === 'important' && !IMPORTANT_CATEGORIES.has(category)) {
        return;
      }
      if (preferences.notifications.frequency === 'minimal' && !MINIMAL_CATEGORIES.has(category)) {
        return;
      }
      showBanner(message);
      if (playSound && preferences.audio.notifySounds) {
        sfx.notify(message);
      }
    },
    [preferences.audio.notifySounds, preferences.cognitive.reducedClutter, preferences.notifications, showBanner]
  );

  // Real online/offline connection alerts
  useEffect(() => {
    const onOffline = () => notify('connection', 'Connection interrupted — saves are queued locally.');
    const onOnline = () => notify('connection', 'Connection restored — syncing queued cloud saves.');
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, [notify]);

  useEffect(() => {
    void testConnection();
    const unsubSync = subscribeCloudSync(() => {
      setSync(getCloudSyncSnapshot());
    });
    const unsubAuth = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        try {
          const lastUid = localStorage.getItem(ACTIVE_UID_KEY);
          const switchingAccounts = Boolean(lastUid && lastUid !== nextUser.uid);
          if (switchingAccounts) {
            clearLocalPlayerCache();
          }
          const allowLocalSeed = !switchingAccounts && (!lastUid || lastUid === nextUser.uid);
          const { profile, isNewAccount: created } = await syncOrBootstrapCloudProfile(
            nextUser,
            allowLocalSeed
          );
          localStorage.setItem(ACTIVE_UID_KEY, nextUser.uid);
          const cleanPrefs = normalizePreferences(profile.preferences);
          setProgression(profile);
          setPreferences(cleanPrefs);
          savePreferences(cleanPrefs);
          applyPreferencesToDom(cleanPrefs);
          sfx.syncSettings(cleanPrefs.audio);
          setIsNewAccount(created);
          await loadCloudSavesIntoLocal(nextUser);
          showBanner(
            created
              ? `Welcome, ${profile.displayName}! Cloud account & saves ready.`
              : `Welcome back, ${profile.displayName}! Progress & accessibility settings restored.`
          );
        } catch {
          showBanner('Signed in, running with local cache until connection returns.');
        }
      } else {
        setIsNewAccount(false);
      }
      setAuthReady(true);
    });
    return () => {
      unsubSync();
      unsubAuth();
    };
  }, [showBanner]);

  const commitProgression = useCallback(
    (next: PlayerProgression) => {
      progressionRef.current = next;
      setProgression(next);
      queueCloudProfileSave(user, next);
    },
    [user]
  );

  const retryCloudSync = useCallback(() => {
    if (!user) {
      showBanner('Sign in with Google to sync your cloud vault.');
      return;
    }
    queueCloudProfileSave(user, progressionRef.current);
    showBanner('Retrying cloud sync...');
  }, [showBanner, user]);

  const grantBonusShards = useCallback(
    (amount: number, reason?: string) => {
      const safeAmount = Math.max(0, Math.min(500, Math.floor(amount)));
      if (safeAmount <= 0) return;
      const next = cloneProgression(progressionRef.current);
      next.shards += safeAmount;
      next.saveVersion += 1;
      const withAch = evaluateAchievementsRef.current
        ? evaluateAchievementsRef.current(next, preferencesRef.current.qol)
        : next;
      commitProgression(withAch);
      notify('xpGain', reason ? `${reason} (+${safeAmount} Shards)` : `+${safeAmount} Bonus Shards!`);
    },
    [commitProgression, notify]
  );

  const signIn = useCallback(async () => {
    try {
      await signInWithGoogle();
    } catch (error) {
      console.error('Google sign-in failed:', error);
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code: unknown }).code)
          : '';
      showBanner(
        code
          ? `Sign-in failed (${code}). Check the error message and retry.`
          : 'Sign-in was cancelled or blocked. You can retry anytime.'
      );
      throw error;
    }
  }, [showBanner]);

  const signOut = useCallback(async () => {
    await signOutAccount();
    setUser(null);
    showBanner('Signed out. Preferences remain cached on this browser.');
  }, [showBanner]);

  const updatePreferences = useCallback(
    (patch: Partial<PlayerPreferences>) => {
      const prev = preferencesRef.current;
      const merged = savePreferences({
        ...prev,
        ...patch,
        visual: { ...prev.visual, ...(patch.visual ?? {}) },
        audio: { ...prev.audio, ...(patch.audio ?? {}) },
        motor: {
          ...prev.motor,
          ...(patch.motor ?? {}),
          keybinds: { ...prev.motor.keybinds, ...(patch.motor?.keybinds ?? {}) },
        },
        cognitive: { ...prev.cognitive, ...(patch.cognitive ?? {}) },
        notifications: {
          ...prev.notifications,
          ...(patch.notifications ?? {}),
          categories: {
            ...prev.notifications.categories,
            ...(patch.notifications?.categories ?? {}),
          },
        },
        qol: { ...prev.qol, ...(patch.qol ?? {}) },
      });
      preferencesRef.current = merged;
      setPreferences(merged);
      const nextProg = cloneProgression(progressionRef.current);
      nextProg.preferences = merged;
      nextProg.saveVersion += 1;
      commitProgression(nextProg);
    },
    [commitProgression]
  );

  const resetPreferences = useCallback(() => {
    const nextPrefs = resetPreferencesToDefault(true);
    setPreferences(nextPrefs);
    setProgression((cur) => {
      const next = cloneProgression(cur);
      next.preferences = nextPrefs;
      next.saveVersion += 1;
      queueCloudProfileSave(user, next);
      return next;
    });
    showBanner('Accessibility & comfort settings reset to defaults.');
  }, [showBanner, user]);

  const toggleFavoriteItem = useCallback(
    (itemId: string) => {
      const list = preferences.qol.favoriteItems;
      const next = list.includes(itemId) ? list.filter((x) => x !== itemId) : [...list, itemId].slice(0, 40);
      updatePreferences({ qol: { ...preferences.qol, favoriteItems: next } });
    },
    [preferences.qol, updatePreferences]
  );

  const toggleLockItem = useCallback(
    (itemId: string) => {
      const list = preferences.qol.lockedItems;
      const next = list.includes(itemId) ? list.filter((x) => x !== itemId) : [...list, itemId].slice(0, 40);
      updatePreferences({ qol: { ...preferences.qol, lockedItems: next } });
    },
    [preferences.qol, updatePreferences]
  );

  const toggleFavoriteRecipe = useCallback(
    (recipeId: string) => {
      const list = preferences.qol.favoriteRecipes;
      const next = list.includes(recipeId) ? list.filter((x) => x !== recipeId) : [...list, recipeId].slice(0, 40);
      updatePreferences({ qol: { ...preferences.qol, favoriteRecipes: next } });
    },
    [preferences.qol, updatePreferences]
  );

  const savePresetSummary = useCallback(
    (preset: Omit<EquipmentPresetSummary, 'id' | 'savedAt'>) => {
      const entry: EquipmentPresetSummary = {
        ...preset,
        id: `pr_${Date.now().toString(36)}`,
        savedAt: new Date().toISOString(),
      };
      const next = [entry, ...preferences.qol.presets].slice(0, 12);
      updatePreferences({ qol: { ...preferences.qol, presets: next } });
      notify('saveConfirm', `Saved loadout preset "${preset.name}".`, false);
    },
    [notify, preferences.qol, updatePreferences]
  );

  const deletePresetSummary = useCallback(
    (presetId: string) => {
      const next = preferences.qol.presets.filter((p) => p.id !== presetId);
      updatePreferences({ qol: { ...preferences.qol, presets: next } });
    },
    [preferences.qol, updatePreferences]
  );

  const recordDiscovery = useCallback(
    (kind: 'unit' | 'item', id: string): boolean => {
      let newlyDiscovered = false;
      setProgression((cur) => {
        const list = kind === 'unit' ? cur.discoveredUnits : cur.discoveredItems;
        if (list.includes(id)) return cur;
        newlyDiscovered = true;
        const next = cloneProgression(cur);
        if (kind === 'unit') next.discoveredUnits = [...next.discoveredUnits, id].slice(0, 80);
        else next.discoveredItems = [...next.discoveredItems, id].slice(0, 60);
        next.shards += 15;
        const xpRes = applyXpGain(next, 25);
        queueCloudProfileSave(user, xpRes.next);
        return xpRes.next;
      });
      if (newlyDiscovered) notify('achievement', `New discovery unlocked! +25 XP · +15 Shards`);
      return newlyDiscovered;
    },
    [notify, user]
  );

  const evaluateAchievements = useCallback(
    (curProg: PlayerProgression, qolState: PlayerPreferences['qol']): PlayerProgression => {
      const next = cloneProgression(curProg);
      const earnedIds = new Set(next.achievements);
      const totalWins = next.stats.crownHexWins + next.stats.bannerClashWins;
      const masteredCount = Object.values(qolState.unitMastery).filter(
        (m) => getUnitMasteryInfo(m).tier >= 2
      ).length;
      const hasStar3 = Object.values(qolState.unitMastery).some((m) => m.maxStar >= 3);
      const colSummary = computeCollectionBreakdown({
        discoveredUnits: next.discoveredUnits,
        discoveredItems: next.discoveredItems,
        unitMastery: qolState.unitMastery,
        defeatedArchetypes: qolState.defeatedArchetypes,
        synergyUses: qolState.synergyUses,
        relicUses: qolState.relicUses,
        savedFormationsCount: qolState.presets.length,
        achievements: next.achievements,
      });

      const localStats = loadStats();
      const checks: Record<string, boolean> = {
        ach_first_win: totalWins >= 1 || qolState.defeatedArchetypes.length >= 1,
        ach_synergy_4: (qolState.challengeCounters.maxSynergies ?? 0) >= 3,
        ach_crown_5: next.stats.crownHexWins >= 5,
        ach_banner_3: next.stats.bannerClashWins >= 3,
        ach_blitz_clear: localStats.relicBlitzClears >= 1,
        ach_blitz_endless: localStats.relicBlitzBestWave >= 8,
        ach_wins_10: totalWins >= 10,
        ach_wins_25: totalWins >= 25,
        ach_siege_5: next.stats.totalBossesDefeated >= 5,
        ach_archetype_3: qolState.defeatedArchetypes.length >= 3,
        ach_archetype_6: qolState.defeatedArchetypes.length >= 6,
        ach_mastery_3: masteredCount >= 3,
        ach_mastery_star3: hasStar3,
        ach_quests_10: next.completedQuests.length >= 10,
        ach_dmg_30k: next.stats.totalDamageDealt >= 30000,
        ach_forge_relic: colSummary.unlockedRelics >= 2,
        ach_forge_20: next.stats.totalItemsForged >= 20,
        ach_forge_lv5: next.forgeLevel >= 5,
        ach_collection_60: colSummary.overallPct >= 60,
        ach_collection_80: colSummary.overallPct >= 80,
      };

      let awardedAny = false;
      let rewardProg = next;
      for (const ach of ACHIEVEMENT_DEFS) {
        if (!earnedIds.has(ach.id) && checks[ach.id]) {
          if (rewardProg.achievements.length < 60) {
            rewardProg.achievements.push(ach.id);
          }
          rewardProg.shards += ach.rewardShards;
          if (ach.rewardTitle && !rewardProg.unlockedTitles.includes(ach.rewardTitle) && rewardProg.unlockedTitles.length < 40) {
            rewardProg.unlockedTitles.push(ach.rewardTitle);
          }
          rewardProg = applyXpGain(rewardProg, ach.rewardXp).next;
          awardedAny = true;
          notify('achievement', `Achievement Unlocked: ${ach.title}! (+${ach.rewardShards} Shards)`);
        }
      }
      return awardedAny ? rewardProg : curProg;
    },
    [notify]
  );

  const evaluateAchievementsRef = React.useRef<typeof evaluateAchievements | null>(null);
  useEffect(() => {
    evaluateAchievementsRef.current = evaluateAchievements;
  }, [evaluateAchievements]);

  const syncAchievements = useCallback(() => {
    const cur = progressionRef.current;
    const evaluated = evaluateAchievements(cur, preferencesRef.current.qol);
    if (evaluated !== cur) {
      commitProgression(evaluated);
    }
  }, [commitProgression, evaluateAchievements]);

  const achAutoSyncedKeyRef = React.useRef<string | null>(null);
  useEffect(() => {
    if (!authReady) return;
    const key = user?.uid ?? 'local';
    if (achAutoSyncedKeyRef.current === key) return;
    achAutoSyncedKeyRef.current = key;
    const cur = progressionRef.current;
    const evaluated = evaluateAchievements(cur, preferencesRef.current.qol);
    if (evaluated !== cur) {
      commitProgression(evaluated);
    }
  }, [authReady, commitProgression, evaluateAchievements, user?.uid]);

  const recordMatchOutcome = useCallback(
    (
      record: Omit<MatchRecord, 'id' | 'date'>,
      discoveredUnitIds: string[] = [],
      discoveredItemIds: string[] = []
    ) => {
      const won = record.result === 'win' || record.result === 'p1-win';
      const rewards = calculateMatchRewards({
        game: record.game,
        mode: record.mode,
        won,
        roundReached: record.roundReached,
        damageDealt: record.damageDealtTotal ?? 0,
        playerLevel: progression.level,
      });

      const working = cloneProgression(progression);
      if (record.game === 'crown-hex') {
        working.stats.crownHexGames += 1;
        if (won) working.stats.crownHexWins += 1;
        if (record.roundReached > working.stats.crownHexBestRound) {
          working.stats.crownHexBestRound = record.roundReached;
        }
      } else {
        working.stats.bannerClashGames += 1;
        if (won) working.stats.bannerClashWins += 1;
        if ((record.trophies ?? 0) > working.stats.bannerClashBestTrophies) {
          working.stats.bannerClashBestTrophies = record.trophies ?? 0;
        }
      }
      working.stats.totalDamageDealt += Math.max(0, Math.round(record.damageDealtTotal ?? 0));
      working.stats.totalBossesDefeated += rewards.bossCredit;
      working.shards += rewards.shards;
      for (const [mat, qty] of Object.entries(rewards.drops)) {
        const key = mat as MaterialId;
        working.materials[key] = (working.materials[key] ?? 0) + (qty ?? 0);
      }

      let bonusXp = 0;
      for (const uid of discoveredUnitIds) {
        if (!working.discoveredUnits.includes(uid)) {
          working.discoveredUnits.push(uid);
          bonusXp += 20;
          working.shards += 10;
        }
      }
      for (const iid of discoveredItemIds) {
        if (!working.discoveredItems.includes(iid)) {
          working.discoveredItems.push(iid);
          bonusXp += 20;
          working.shards += 10;
        }
      }

      const xpRes = applyXpGain(working, rewards.xp + bonusXp);
      const withAchievements = evaluateAchievements(xpRes.next, preferences.qol);
      commitProgression(withAchievements);

      if (user) {
        queueCloudMatchRecord(
          user,
          {
            ...record,
            id: `m_${Date.now()}`,
            date: new Date().toISOString(),
          },
          rewards.xp + bonusXp
        );
      }

      if (xpRes.leveledUp) {
        notify('levelUp', `Level Up! Reached Account Level ${xpRes.newLevel}!`);
      } else {
        notify('xpGain', `+${rewards.xp + bonusXp} XP · +${rewards.shards} Shards earned!`);
      }
      return {
        xp: rewards.xp + bonusXp,
        shards: rewards.shards,
        leveledUp: xpRes.leveledUp,
        newLevel: xpRes.newLevel,
      };
    },
    [commitProgression, evaluateAchievements, notify, preferences.qol, progression, user]
  );

  const forgeItem = useCallback(
    (cost: Partial<Record<MaterialId, number>>, relicMode: boolean, count = 1) => {
      const iterations = Math.max(1, Math.min(10, Math.floor(count)));
      let cur = progression;
      const forgedItemIds: ItemId[] = [];
      let anyRelic = false;
      let anyPity = false;
      let lastError: string | undefined;

      for (let i = 0; i < iterations; i++) {
        const res = applyForgeAttempt(cur, cost, relicMode);
        if (!res.ok || !res.forgedItemId) {
          lastError = res.error;
          break;
        }
        cur = res.next;
        forgedItemIds.push(res.forgedItemId);
        if (res.wasRelic) anyRelic = true;
        if (res.usedPity) anyPity = true;
      }

      if (forgedItemIds.length === 0) {
        return {
          ok: false,
          error: lastError,
          forgedItemId: undefined,
          forgedItemIds: [],
          wasRelic: false,
          usedPity: false,
        };
      }

      const nextArmory = { ...preferences.qol.armory };
      const newHistEntries: ForgeHistoryEntry[] = [];
      const nowIso = new Date().toISOString();
      for (const fid of forgedItemIds) {
        nextArmory[fid] = Math.min(99, (nextArmory[fid] ?? 0) + 1);
        newHistEntries.unshift({
          itemId: fid,
          at: nowIso,
          isRelic: RELIC_ITEMS.includes(fid),
          source: relicMode ? 'relic-forge' : 'anvil',
        });
      }
      const nextHistory = [...newHistEntries, ...preferences.qol.forgeHistory].slice(0, 20);
      const nextCounters = {
        ...preferences.qol.challengeCounters,
        dailyForges: (preferences.qol.challengeCounters.dailyForges ?? 0) + forgedItemIds.length,
      };
      const mergedPrefs = savePreferences({
        qol: {
          ...preferences.qol,
          armory: nextArmory,
          forgeHistory: nextHistory,
          challengeCounters: nextCounters,
        },
      });
      setPreferences(mergedPrefs);
      let committed = cloneProgression(cur);
      for (const fid of forgedItemIds) {
        if (!committed.discoveredItems.includes(fid) && committed.discoveredItems.length < 60) {
          committed.discoveredItems.push(fid);
        }
      }
      committed.preferences = mergedPrefs;
      committed = evaluateAchievements(committed, mergedPrefs.qol);
      commitProgression(committed);

      const latestId = forgedItemIds[forgedItemIds.length - 1];
      if (anyPity) {
        notify('rareDrop', 'Pity Triggered: Vault Relic added to your Forge Armory!');
      } else if (anyRelic) {
        notify('rareDrop', 'Rare Vault Relic forged & stored in Forge Armory!');
      } else {
        notify('forging', `${forgedItemIds.length > 1 ? `${forgedItemIds.length}× gear` : ITEMS[latestId]?.name ?? 'Gear'} forged & added to Forge Armory!`);
      }

      return {
        ok: true,
        forgedItemId: latestId,
        forgedItemIds,
        wasRelic: anyRelic,
        usedPity: anyPity,
      };
    },
    [commitProgression, evaluateAchievements, notify, preferences.qol, progression]
  );

  const buildRecipeItem = useCallback(
    (itemId: ItemId) => {
      const def = ITEMS[itemId];
      if (!def?.recipe) {
        return { ok: false, error: 'Only recipe items can be built directly.' };
      }
      const res = applyDirectRecipeBuild(
        progression,
        def.recipe as [MaterialId, MaterialId],
        itemId
      );
      if (!res.ok) return { ok: false, error: res.error };

      const nextArmory = { ...preferences.qol.armory };
      nextArmory[itemId] = Math.min(99, (nextArmory[itemId] ?? 0) + 1);
      const newEntry: ForgeHistoryEntry = {
        itemId,
        at: new Date().toISOString(),
        isRelic: false,
        source: 'recipe',
      };
      const nextHistory: ForgeHistoryEntry[] = [
        newEntry,
        ...preferences.qol.forgeHistory,
      ].slice(0, 20);

      const nextCounters = {
        ...preferences.qol.challengeCounters,
        dailyForges: (preferences.qol.challengeCounters.dailyForges ?? 0) + 1,
      };
      const mergedPrefs = savePreferences({
        qol: {
          ...preferences.qol,
          armory: nextArmory,
          forgeHistory: nextHistory,
          challengeCounters: nextCounters,
        },
      });
      setPreferences(mergedPrefs);
      let committed = cloneProgression(res.next);
      if (!committed.discoveredItems.includes(itemId) && committed.discoveredItems.length < 60) {
        committed.discoveredItems.push(itemId);
      }
      committed.preferences = mergedPrefs;
      committed = evaluateAchievements(committed, mergedPrefs.qol);
      commitProgression(committed);
      notify('forging', `Built ${def.name} — ready in Battle Armory!`);
      return { ok: true };
    },
    [commitProgression, evaluateAchievements, notify, preferences.qol, progression]
  );

  const consumeArmoryItem = useCallback(
    (itemId: ItemId): boolean => {
      const latestQol = preferencesRef.current.qol;
      const curCount = latestQol.armory[itemId] ?? 0;
      if (curCount <= 0) return false;
      const nextArmory = { ...latestQol.armory };
      if (curCount <= 1) delete nextArmory[itemId];
      else nextArmory[itemId] = curCount - 1;
      const nextQol = { ...latestQol, armory: nextArmory };
      preferencesRef.current = { ...preferencesRef.current, qol: nextQol };
      updatePreferences({ qol: nextQol });
      return true;
    },
    [updatePreferences]
  );

  const refundArmoryItem = useCallback(
    (itemId: ItemId) => {
      const latestQol = preferencesRef.current.qol;
      const nextArmory = { ...latestQol.armory };
      nextArmory[itemId] = Math.min(99, (nextArmory[itemId] ?? 0) + 1);
      const nextQol = { ...latestQol, armory: nextArmory };
      preferencesRef.current = { ...preferencesRef.current, qol: nextQol };
      updatePreferences({ qol: nextQol });
    },
    [updatePreferences]
  );

  const consumePantryItem = useCallback(
    (foodId: string): boolean => {
      const latestQol = preferencesRef.current.qol;
      const curCount = latestQol.pantry[foodId] ?? 0;
      if (curCount <= 0) return false;
      const nextPantry = { ...latestQol.pantry };
      if (curCount <= 1) delete nextPantry[foodId];
      else nextPantry[foodId] = curCount - 1;
      const nextQol = { ...latestQol, pantry: nextPantry };
      preferencesRef.current = { ...preferencesRef.current, qol: nextQol };
      updatePreferences({ qol: nextQol });
      return true;
    },
    [updatePreferences]
  );

  const refundPantryItem = useCallback(
    (foodId: string) => {
      const latestQol = preferencesRef.current.qol;
      const nextPantry = { ...latestQol.pantry };
      nextPantry[foodId] = Math.min(99, (nextPantry[foodId] ?? 0) + 1);
      const nextQol = { ...latestQol, pantry: nextPantry };
      preferencesRef.current = { ...preferencesRef.current, qol: nextQol };
      updatePreferences({ qol: nextQol });
    },
    [updatePreferences]
  );

  const buyPantryItem = useCallback(
    (foodId: string, shardCost = 15): { ok: boolean; error?: string } => {
      const curProg = progressionRef.current;
      if (curProg.shards < shardCost) {
        return { ok: false, error: `Need ${shardCost} Shards to stock this provision.` };
      }
      const latestQol = preferencesRef.current.qol;
      const nextPantry = { ...latestQol.pantry };
      nextPantry[foodId] = Math.min(99, (nextPantry[foodId] ?? 0) + 1);
      const mergedPrefs = savePreferences({
        qol: { ...latestQol, pantry: nextPantry },
      });
      preferencesRef.current = mergedPrefs;
      setPreferences(mergedPrefs);
      const nextProg = cloneProgression(curProg);
      nextProg.shards -= shardCost;
      nextProg.preferences = mergedPrefs;
      commitProgression(nextProg);
      notify('crafting', `Provision stocked in your Banner Clash Pantry (-${shardCost} Shards).`);
      return { ok: true };
    },
    [commitProgression, notify]
  );

  const setTargetItemId = useCallback(
    (itemId: string | null) => {
      const latestQol = preferencesRef.current.qol;
      updatePreferences({ qol: { ...latestQol, targetItemId: itemId } });
    },
    [updatePreferences]
  );

  const tradeMaterial = useCallback(
    (mode: 'buy' | 'sell', materialId: MaterialId, qty = 1) => {
      let cur = progression;
      let traded = 0;
      let lastError: string | undefined;
      const count = Math.max(1, Math.min(20, Math.floor(qty)));
      for (let i = 0; i < count; i++) {
        const res = exchangeMaterial(cur, mode, materialId);
        if (!res.ok) {
          lastError = res.error;
          break;
        }
        cur = res.next;
        traded += 1;
      }
      if (traded > 0) {
        commitProgression(cur);
        notify('crafting', `${mode === 'buy' ? 'Bought' : 'Sold'} ${traded}× ${materialId}.`, false);
        return { ok: true, traded };
      }
      return { ok: false, error: lastError, traded: 0 };
    },
    [commitProgression, notify, progression]
  );

  const claimQuest = useCallback(
    (questId: string) => {
      const q = QUESTS.find((x) => x.id === questId);
      if (!q || progression.completedQuests.includes(questId)) return { ok: false };
      if (getQuestMetricValue(progression, q.metric) < q.goal) return { ok: false };
      const next = cloneProgression(progression);
      next.completedQuests = [...next.completedQuests, questId];
      next.shards += q.shardReward;
      next.materials.essence += q.essenceReward;
      const xpRes = applyXpGain(next, q.xpReward);
      const withAch = evaluateAchievements(xpRes.next, preferences.qol);
      commitProgression(withAch);
      const rewardText = `+${q.xpReward} XP, +${q.shardReward} Shards, +${q.essenceReward} Essence`;
      notify('questComplete', `Quest complete: ${q.title} (${rewardText})`);
      return { ok: true, rewardText };
    },
    [commitProgression, evaluateAchievements, notify, preferences.qol, progression]
  );

  const claimMilestone = useCallback(
    (level: number) => {
      const ms = LEVEL_MILESTONES.find((m) => m.level === level);
      const key = `lv_${level}`;
      if (!ms || progression.level < level || progression.claimedMilestones.includes(key)) {
        return { ok: false };
      }
      const next = cloneProgression(progression);
      next.claimedMilestones = [...next.claimedMilestones, key];
      next.shards += ms.shards;
      next.materials.essence += ms.essence;
      if (ms.unlockTitle && !next.unlockedTitles.includes(ms.unlockTitle) && next.unlockedTitles.length < 40) {
        next.unlockedTitles = [...next.unlockedTitles, ms.unlockTitle];
      }
      next.saveVersion += 1;
      const withAch = evaluateAchievements(next, preferences.qol);
      commitProgression(withAch);
      const rewardText = `+${ms.shards} Shards, +${ms.essence} Essence${ms.unlockTitle ? ` · Title "${ms.unlockTitle}"` : ''}`;
      notify('achievement', `Milestone claimed: ${ms.title}`);
      return { ok: true, rewardText };
    },
    [commitProgression, evaluateAchievements, notify, preferences.qol, progression]
  );

  // Track cumulative active playtime cleanly every 60s without spamming cloud writes
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      setPreferences((prev) =>
        savePreferences({
          qol: { ...prev.qol, playtimeSeconds: (prev.qol.playtimeSeconds ?? 0) + 60 },
        })
      );
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const recordCombatMastery = useCallback(
    (payload: {
      won: boolean;
      units: {
        defId: string;
        star: StarRank;
        damageDealt: number;
        healingDone: number;
        shieldsGranted: number;
        kills: number;
        items: ItemId[];
      }[];
      activeTraits: string[];
      archetypeId?: AiArchetypeId | null;
      totalBoardItems?: number;
    }) => {
      const nextMastery = { ...preferences.qol.unitMastery };
      const nextRelics = { ...preferences.qol.relicUses };
      const nextSynergies = { ...preferences.qol.synergyUses };
      const nextCounters = { ...preferences.qol.challengeCounters };

      for (const u of payload.units) {
        const prev = nextMastery[u.defId] ?? {
          uses: 0,
          wins: 0,
          damageDealt: 0,
          healingDone: 0,
          shieldsGranted: 0,
          kills: 0,
          maxStar: 1 as const,
        };
        const maxStar = Math.max(prev.maxStar, u.star) as StarRank;
        nextMastery[u.defId] = {
          uses: prev.uses + 1,
          wins: prev.wins + (payload.won ? 1 : 0),
          damageDealt: prev.damageDealt + Math.max(0, Math.round(u.damageDealt)),
          healingDone: prev.healingDone + Math.max(0, Math.round(u.healingDone)),
          shieldsGranted: prev.shieldsGranted + Math.max(0, Math.round(u.shieldsGranted)),
          kills: prev.kills + Math.max(0, Math.round(u.kills)),
          maxStar,
        };
        for (const it of u.items) {
          if (RELIC_ITEMS.includes(it)) {
            nextRelics[it] = (nextRelics[it] ?? 0) + 1;
          }
        }
      }

      for (const tr of payload.activeTraits) {
        nextSynergies[tr] = (nextSynergies[tr] ?? 0) + 1;
      }
      nextCounters.maxSynergies = Math.max(nextCounters.maxSynergies ?? 0, payload.activeTraits.length);
      if (payload.won && payload.activeTraits.length >= 3) {
        nextCounters.multiSynergyWins = (nextCounters.multiSynergyWins ?? 0) + 1;
      }
      if (payload.won && (payload.totalBoardItems ?? 0) <= 2) {
        nextCounters.limitedGearWins = (nextCounters.limitedGearWins ?? 0) + 1;
      }
      if (payload.won && payload.archetypeId) {
        nextCounters.ladderRoundWins = (nextCounters.ladderRoundWins ?? 0) + 1;
      }

      const nextQol: PlayerPreferences['qol'] = {
        ...preferences.qol,
        unitMastery: nextMastery,
        relicUses: nextRelics,
        synergyUses: nextSynergies,
        challengeCounters: nextCounters,
      };
      const mergedPrefs = savePreferences({ qol: nextQol });
      setPreferences(mergedPrefs);
      const withDisc = cloneProgression(progression);
      for (const u of payload.units) {
        if (!withDisc.discoveredUnits.includes(u.defId) && withDisc.discoveredUnits.length < 80) {
          withDisc.discoveredUnits.push(u.defId);
        }
        for (const it of u.items) {
          if (!withDisc.discoveredItems.includes(it) && withDisc.discoveredItems.length < 60) {
            withDisc.discoveredItems.push(it);
          }
        }
      }
      withDisc.preferences = mergedPrefs;
      const achChecked = evaluateAchievements(withDisc, mergedPrefs.qol);
      commitProgression(achChecked);
    },
    [commitProgression, evaluateAchievements, preferences.qol, progression]
  );

  const completeLadderArchetype = useCallback(
    (archetypeId: AiArchetypeId) => {
      const arch = AI_ARCHETYPE_BY_ID[archetypeId];
      if (!arch) return;
      const already = preferences.qol.defeatedArchetypes.includes(archetypeId);
      const nextDefeated = already
        ? preferences.qol.defeatedArchetypes
        : [...preferences.qol.defeatedArchetypes, archetypeId].slice(0, 10);
      const nextTier = Math.max(preferences.qol.ladderClearedTier, arch.tier);
      const nextCounters = {
        ...preferences.qol.challengeCounters,
        weeklyAscensions: (preferences.qol.challengeCounters.weeklyAscensions ?? 0) + 1,
      };
      const nextQol: PlayerPreferences['qol'] = {
        ...preferences.qol,
        defeatedArchetypes: nextDefeated,
        ladderClearedTier: nextTier,
        challengeCounters: nextCounters,
      };
      const mergedPrefs = savePreferences({ qol: nextQol });
      setPreferences(mergedPrefs);

      let working = cloneProgression(progression);
      if (!already) {
        working.shards += arch.rewardShards;
        if (!working.unlockedTitles.includes(arch.rewardBadge) && working.unlockedTitles.length < 40) {
          working.unlockedTitles.push(arch.rewardBadge);
        }
        working = applyXpGain(working, arch.rewardXp).next;
        notify('achievement', `Defeated ${arch.name}! Unlocked "${arch.rewardBadge}" (+${arch.rewardShards} Shards)`);
      }
      working.preferences = mergedPrefs;
      working = evaluateAchievements(working, mergedPrefs.qol);
      commitProgression(working);
    },
    [commitProgression, evaluateAchievements, notify, preferences.qol, progression]
  );

  const incrementChallengeCounter = useCallback(
    (counterKey: string, delta = 1) => {
      const nextCounters = {
        ...preferences.qol.challengeCounters,
        [counterKey]: Math.max(0, (preferences.qol.challengeCounters[counterKey] ?? 0) + delta),
      };
      updatePreferences({ qol: { ...preferences.qol, challengeCounters: nextCounters } });
    },
    [preferences.qol, updatePreferences]
  );

  const claimStrategicChallenge = useCallback(
    (challengeId: string) => {
      const ch = STRATEGIC_CHALLENGES.find((c) => c.id === challengeId);
      if (!ch || preferences.qol.claimedChallenges.includes(challengeId)) return { ok: false };
      const curVal = preferences.qol.challengeCounters[ch.counterKey] ?? 0;
      if (curVal < ch.goal) return { ok: false };

      const nextClaimed = [...preferences.qol.claimedChallenges, challengeId].slice(0, 24);
      const mergedPrefs = savePreferences({
        qol: { ...preferences.qol, claimedChallenges: nextClaimed },
      });
      setPreferences(mergedPrefs);

      const working = cloneProgression(progression);
      working.shards += ch.rewardShards;
      working.materials.essence += ch.rewardEssence;
      const xpRes = applyXpGain(working, ch.rewardXp);
      xpRes.next.preferences = mergedPrefs;
      const withAch = evaluateAchievements(xpRes.next, mergedPrefs.qol);
      commitProgression(withAch);
      const rewardText = `+${ch.rewardXp} XP, +${ch.rewardShards} Shards, +${ch.rewardEssence} Essence`;
      notify('questComplete', `Challenge complete: ${ch.title} (${rewardText})`);
      return { ok: true, rewardText };
    },
    [commitProgression, evaluateAchievements, notify, preferences.qol, progression]
  );

  const saveStrategyLoadout = useCallback(
    (preset: Omit<StrategyLoadoutPreset, 'id'>) => {
      const entry: StrategyLoadoutPreset = {
        ...preset,
        id: `ld_${Date.now().toString(36)}`,
      };
      const next = [entry, ...preferences.qol.loadoutPresets].slice(0, 12);
      updatePreferences({ qol: { ...preferences.qol, loadoutPresets: next } });
      notify('saveConfirm', `Saved loadout preset "${preset.name}".`, false);
    },
    [notify, preferences.qol, updatePreferences]
  );

  const deleteStrategyLoadout = useCallback(
    (presetId: string) => {
      const next = preferences.qol.loadoutPresets.filter((p) => p.id !== presetId);
      updatePreferences({ qol: { ...preferences.qol, loadoutPresets: next } });
    },
    [preferences.qol, updatePreferences]
  );

  const toggleFavoriteUnitItem = useCallback(
    (defId: string, itemId: ItemId) => {
      const cur = preferences.qol.favoriteUnitItems[defId] ?? [];
      const nextList = cur.includes(itemId)
        ? cur.filter((x) => x !== itemId)
        : [...cur, itemId].slice(0, 3);
      updatePreferences({
        qol: {
          ...preferences.qol,
          favoriteUnitItems: { ...preferences.qol.favoriteUnitItems, [defId]: nextList },
        },
      });
    },
    [preferences.qol, updatePreferences]
  );

  const recordFormationPerformance = useCallback(
    (name: string, won: boolean) => {
      const key = name.slice(0, 32);
      const cur = preferences.qol.formationStats[key] ?? { wins: 0, games: 0 };
      updatePreferences({
        qol: {
          ...preferences.qol,
          formationStats: {
            ...preferences.qol.formationStats,
            [key]: { wins: cur.wins + (won ? 1 : 0), games: cur.games + 1 },
          },
        },
      });
    },
    [preferences.qol, updatePreferences]
  );

  const setProfilePrivacy = useCallback(
    (mode: 'private' | 'public') => {
      updatePreferences({ qol: { ...preferences.qol, profilePrivacy: mode } });
      notify('saveConfirm', `Profile visibility set to ${mode === 'public' ? 'Public Ready' : 'Private'}.`, false);
    },
    [notify, preferences.qol, updatePreferences]
  );

  const setActiveTitle = useCallback(
    (title: string | null) => {
      updatePreferences({ qol: { ...preferences.qol, activeTitle: title } });
    },
    [preferences.qol, updatePreferences]
  );

  const unlockCosmetic = useCallback(
    (cosmeticId: string): { ok: boolean; error?: string } => {
      const item = COSMETIC_BY_ID[cosmeticId];
      if (!item) {
        return { ok: false, error: 'Cosmetic item not found.' };
      }
      const curProg = progressionRef.current;
      const latestQol = preferencesRef.current.qol;
      const unlocked = normalizeUnlockedCosmetics(latestQol.unlockedCosmetics);
      if (unlocked.includes(item.id)) {
        return { ok: false, error: `${item.name} is already unlocked.` };
      }
      if (curProg.shards < item.shardCost) {
        return { ok: false, error: `Need ${item.shardCost} Shards to unlock ${item.name}.` };
      }

      const nextUnlocked = normalizeUnlockedCosmetics([...unlocked, item.id]);
      const nextEquipped = {
        ...latestQol.equippedCosmetics,
        [item.category]: item.id,
      };
      const mergedPrefs = savePreferences({
        qol: {
          ...latestQol,
          unlockedCosmetics: nextUnlocked,
          equippedCosmetics: nextEquipped,
        },
      });
      preferencesRef.current = mergedPrefs;
      setPreferences(mergedPrefs);

      const nextProg = cloneProgression(curProg);
      nextProg.shards -= item.shardCost;
      nextProg.preferences = mergedPrefs;
      nextProg.saveVersion += 1;
      commitProgression(nextProg);
      notify('forging', `Unlocked & equipped ${item.name} (-${item.shardCost} Shards)!`);
      return { ok: true };
    },
    [commitProgression, notify]
  );

  const equipCosmetic = useCallback(
    (category: CosmeticCategory, cosmeticId: AnyCosmeticId): { ok: boolean; error?: string } => {
      const item = COSMETIC_BY_ID[cosmeticId];
      if (!item || item.category !== category) {
        return { ok: false, error: 'Invalid cosmetic selection.' };
      }
      const latestQol = preferencesRef.current.qol;
      const unlocked = normalizeUnlockedCosmetics(latestQol.unlockedCosmetics);
      if (!unlocked.includes(item.id)) {
        return { ok: false, error: `Unlock ${item.name} first (${item.shardCost} Shards).` };
      }
      const nextEquipped = {
        ...latestQol.equippedCosmetics,
        [category]: item.id,
      };
      updatePreferences({
        qol: {
          ...latestQol,
          unlockedCosmetics: unlocked,
          equippedCosmetics: nextEquipped,
        },
      });
      notify('saveConfirm', `Equipped ${item.name}.`, false);
      return { ok: true };
    },
    [notify, updatePreferences]
  );

  const syncSaveSlot = useCallback(
    (entry: SaveSlotEntry) => {
      queueCloudSaveSlot(user, entry);
    },
    [user]
  );

  const backupSaveSlot = useCallback(
    (entry: SaveSlotEntry, reason: 'new-game' | 'overwrite' | 'manual' | 'migration') => {
      queueCloudBackup(user, entry, reason);
      notify('saveConfirm', `Backup saved (${reason}).`, false);
    },
    [notify, user]
  );

  const deleteCloudSlot = useCallback(
    (slotId: string) => {
      queueCloudDeleteSlot(user, slotId);
    },
    [user]
  );

  const fetchBackups = useCallback(async () => {
    if (!user) return [];
    return loadCloudBackups(user);
  }, [user]);

  const migrateLocalSaves = useCallback(() => {
    if (!user) return 0;
    const count = migrateAllLocalSavesToCloud(user);
    if (count > 0) notify('saveConfirm', `Migrating ${count} local save(s) to your cloud vault...`);
    return count;
  }, [notify, user]);

  const refreshCloudSaves = useCallback(async () => {
    if (!user) return null;
    return loadCloudSavesIntoLocal(user);
  }, [user]);

  useEffect(() => {
    saveProgressionLocal(progression);
  }, [progression]);

  const value = useMemo<PlayerContextValue>(
    () => ({
      authReady,
      user,
      isNewAccount,
      sync,
      progression: progression ?? DEFAULT_PROGRESSION,
      preferences,
      statusBanner,
      signIn,
      signOut,
      updatePreferences,
      resetPreferences,
      notify,
      toggleFavoriteItem,
      toggleLockItem,
      toggleFavoriteRecipe,
      savePresetSummary,
      deletePresetSummary,
      recordMatchOutcome,
      recordDiscovery,
      forgeItem,
      buildRecipeItem,
      consumeArmoryItem,
      refundArmoryItem,
      consumePantryItem,
      refundPantryItem,
      buyPantryItem,
      retryCloudSync,
      grantBonusShards,
      setTargetItemId,
      tradeMaterial,
      claimQuest,
      claimMilestone,
      recordCombatMastery,
      completeLadderArchetype,
      incrementChallengeCounter,
      claimStrategicChallenge,
      saveStrategyLoadout,
      deleteStrategyLoadout,
      toggleFavoriteUnitItem,
      recordFormationPerformance,
      setProfilePrivacy,
      setActiveTitle,
      unlockCosmetic,
      equipCosmetic,
      syncAchievements,
      syncSaveSlot,
      backupSaveSlot,
      deleteCloudSlot,
      fetchBackups,
      migrateLocalSaves,
      refreshCloudSaves,
      clearStatusBanner: () => setStatusBanner(null),
    }),
    [
      authReady,
      backupSaveSlot,
      buildRecipeItem,
      buyPantryItem,
      claimMilestone,
      claimQuest,
      claimStrategicChallenge,
      completeLadderArchetype,
      consumeArmoryItem,
      consumePantryItem,
      deleteCloudSlot,
      deletePresetSummary,
      deleteStrategyLoadout,
      equipCosmetic,
      fetchBackups,
      forgeItem,
      grantBonusShards,
      incrementChallengeCounter,
      isNewAccount,
      migrateLocalSaves,
      notify,
      preferences,
      progression,
      recordCombatMastery,
      recordDiscovery,
      recordFormationPerformance,
      recordMatchOutcome,
      refreshCloudSaves,
      refundArmoryItem,
      refundPantryItem,
      resetPreferences,
      retryCloudSync,
      savePresetSummary,
      saveStrategyLoadout,
      setActiveTitle,
      setProfilePrivacy,
      setTargetItemId,
      signIn,
      signOut,
      statusBanner,
      sync,
      syncAchievements,
      syncSaveSlot,
      toggleFavoriteItem,
      toggleFavoriteRecipe,
      toggleFavoriteUnitItem,
      toggleLockItem,
      tradeMaterial,
      unlockCosmetic,
      updatePreferences,
      user,
    ]
  );

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
};

export function usePlayer(): PlayerContextValue {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer must be used inside PlayerProvider');
  return ctx;
}
