import { PlayerPreferences } from './preferences';
import { loadAllSaveSlots, runStorageIntegrityCheck } from './storage';

export const APP_VERSION = '1.0.0';
export const RELEASE_CHANNEL = 'Live Release';
export const RELEASE_DATE = '2026-12-28';

export interface ChangelogEntry {
  version: string;
  date: string;
  title: string;
  highlights: string[];
}

export const CHANGELOG_ENTRIES: ChangelogEntry[] = [
  {
    version: '1.0.0',
    date: '2026-12-28',
    title: 'Publication Readiness & First-Match Coach',
    highlights: [
      'Added an interactive Turn-1 First-Match Coach bar inside Crown Hex guiding recruiting, frontline/backline placement, gearing, and starting combat.',
      'Added sell confirmations for upgraded (★2+) or equipped heroes in Crown Hex and leveled/relic-bearing companions in Banner Clash.',
      'Added Release Changelog, Known Issues, Asset/OSS Credits, Bug/Exploit Reporting, and one-click Non-PII Diagnostic JSON export.',
      'Hardened dynamic arena loading and pre-bundled core dependencies so switching modes stays instant and resilient.',
    ],
  },
  {
    version: '0.9.5',
    date: '2026-12-27',
    title: 'Heradic Celebrations & Unified Arena Plaques',
    highlights: [
      'Unified Crown Hex, Banner Clash, Relic Blitz, 2v2 Co-op, and Shard Armory with matching carved oaken header plaques and mode crests.',
      'Upgraded Pedestal Seals with bespoke painterly medallion art and added dynamic 3D banner unfurling and confetti celebrations.',
      'Fixed in-game cosmetic palette overlay layering and tightened post-match victory modals to fit cleanly inside any viewport.',
    ],
  },
  {
    version: '0.9.0',
    date: '2026-12-26',
    title: 'Relic Blitz, 2v2 Co-op & Cloud Vault',
    highlights: [
      'Launched Relic Blitz 5-wave Forge-Draft Gauntlet with Endless Boss Rush.',
      'Launched live 12×6 2v2 Double-Board Co-op with WebSocket + Cloud Co-op fallback.',
      'Added Codex, Match History Replays, Formation Laboratory, Accessibility & Colorblind suite, and Firestore backup restoration.',
    ],
  },
];

export const KNOWN_ISSUES: string[] = [
  'Web audio synthesizes after your first pointer or keyboard interaction due to browser autoplay policies.',
  '2v2 live co-op rooms and matchmaking queues run best on stable connections; refreshes automatically resync from your last saved round checkpoint.',
  'Very narrow mobile screens stack side panels vertically below the tactical board to prevent horizontal scrolling.',
];

export const OPEN_SOURCE_CREDITS: { name: string; role: string; license: string }[] = [
  { name: 'React & React DOM', role: 'UI rendering engine', license: 'MIT' },
  { name: 'Vite & Tailwind CSS', role: 'Build tooling and styling system', license: 'MIT' },
  { name: 'Lucide Icons', role: 'Vector iconography', license: 'ISC' },
  { name: 'Firebase Web SDK', role: 'Authentication & Firestore cloud saves', license: 'Apache-2.0' },
  { name: 'Express & ws', role: 'API server & 2v2 WebSocket relay', license: 'MIT' },
  { name: 'Cinzel, Plus Jakarta Sans & JetBrains Mono', role: 'Typography via Google Fonts', license: 'SIL OFL 1.1' },
  { name: 'Twinforge Arena Artworks', role: 'Original generated crests, boards & seals', license: 'Project Owned' },
];

export interface NonPiiDiagnosticReport {
  app: 'twinforge-arena';
  version: string;
  channel: string;
  generatedAt: string;
  environment: {
    viewport: string;
    devicePixelRatio: number;
    online: boolean;
    language: string;
    platform: string;
  };
  accountStatus: {
    signedIn: boolean;
    cloudSyncState: string;
    queuedSyncOps: number;
  };
  storageHealth: {
    saveSlotsCount: number;
    verifiedSlots: number;
    corruptedKeysCount: number;
    recordsValid: boolean;
  };
  accessibilityProfile: {
    colorMode: string;
    uiScale: number;
    fontScale: string;
    reducedMotion: boolean;
    simplifiedUi: boolean;
  };
}

/**
 * Generates a strictly non-PII diagnostic snapshot safe to paste into bug reports.
 * Never includes email addresses, Firebase UIDs, auth tokens, or personal data.
 */
export function buildDiagnosticReport(params: {
  signedIn: boolean;
  syncState: string;
  queuedCount: number;
  preferences: PlayerPreferences;
}): NonPiiDiagnosticReport {
  const integrity = runStorageIntegrityCheck();
  const slots = loadAllSaveSlots();
  const hasWindow = typeof window !== 'undefined';
  const hasNav = typeof navigator !== 'undefined';

  return {
    app: 'twinforge-arena',
    version: APP_VERSION,
    channel: RELEASE_CHANNEL,
    generatedAt: new Date().toISOString(),
    environment: {
      viewport: hasWindow ? `${window.innerWidth}x${window.innerHeight}` : 'unknown',
      devicePixelRatio: hasWindow ? Number((window.devicePixelRatio || 1).toFixed(2)) : 1,
      online: hasNav ? navigator.onLine : true,
      language: hasNav ? navigator.language || 'en' : 'en',
      platform: hasNav ? (navigator.platform || 'web').slice(0, 32) : 'web',
    },
    accountStatus: {
      signedIn: params.signedIn,
      cloudSyncState: params.syncState,
      queuedSyncOps: params.queuedCount,
    },
    storageHealth: {
      saveSlotsCount: Object.keys(slots).length,
      verifiedSlots: integrity.verifiedSlots,
      corruptedKeysCount: integrity.corruptedKeys.length,
      recordsValid: integrity.recordsValid,
    },
    accessibilityProfile: {
      colorMode: params.preferences.colorMode,
      uiScale: params.preferences.visual.uiScale,
      fontScale: params.preferences.fontScale,
      reducedMotion: params.preferences.reducedMotion,
      simplifiedUi: params.preferences.cognitive.simplifiedUi,
    },
  };
}
