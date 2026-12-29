import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Cloud,
  Copy,
  Download,
  Link2,
  RefreshCw,
  Shield,
  Swords,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { CoopLaunchConfig } from '../games/crownHex/CoopDoubleBoardGame';
import { usePlayer } from '../context/PlayerContext';
import {
  CloudCoopRoomSummary,
  deleteCoopRoomFromCloud,
  listMySavedCoopRooms,
  loadCoopRoomFromCloud,
} from '../lib/coopPersistence';
import { sfx } from '../lib/audio';
import {
  CoopPartnerMode,
  CoopRoomState,
  generateRoomCode,
  loadCoopRoom,
  saveCoopRoom,
} from '../lib/coop';
import {
  containsUnsafeText,
  isValidRoomCode,
  loadPlayerProfile,
  sanitizeDisplayName,
  savePlayerProfile,
} from '../lib/integrity';

interface ServerRoomSnapshot {
  code: string;
  hostName: string;
  guestName: string | null;
  game: 'crown-hex' | 'banner-clash';
  squadAuthor: string | null;
  guestSquadAuthor: string | null;
  isLive2v2?: boolean;
  hostToken?: string;
}

const ROOM_TOKENS_KEY = 'twinforge_room_tokens_v1';

function getStoredRoomToken(code: string): string {
  try {
    const raw = sessionStorage.getItem(ROOM_TOKENS_KEY);
    if (!raw) return '';
    const map = JSON.parse(raw) as Record<string, string>;
    return typeof map[code] === 'string' ? map[code] : '';
  } catch {
    return '';
  }
}

function storeRoomToken(code: string, token?: string | null) {
  if (!token) return;
  try {
    const raw = sessionStorage.getItem(ROOM_TOKENS_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    map[code] = token;
    sessionStorage.setItem(ROOM_TOKENS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage limits
  }
}

interface CoopModalProps {
  defaultGame?: 'crown-hex' | 'banner-clash';
  exportSquadCode?: string | null;
  onImportSquadCode?: (code: string) => { ok: boolean; message: string };
  onLaunchCoopGame?: (game: 'crown-hex' | 'banner-clash', partnerMode: CoopPartnerMode) => void;
  onLaunchLiveCoop?: (config: CoopLaunchConfig) => void;
  onClose: () => void;
}

export const CoopModal: React.FC<CoopModalProps> = ({
  defaultGame = 'crown-hex',
  exportSquadCode,
  onImportSquadCode,
  onLaunchCoopGame,
  onLaunchLiveCoop,
  onClose,
}) => {
  const [tab, setTab] = useState<'room' | 'code'>(exportSquadCode ? 'code' : 'room');
  const [room, setRoom] = useState<CoopRoomState>(() => {
    const profile = loadPlayerProfile();
    const existing = loadCoopRoom();
    if (existing) {
      return {
        ...existing,
        hostName: sanitizeDisplayName(existing.hostName, profile.displayName),
      };
    }
    return saveCoopRoom({
      roomCode: generateRoomCode(),
      hostName: profile.displayName,
      game: defaultGame,
      partnerMode: 'ai-ally',
      ready: false,
      createdAt: new Date().toISOString(),
    });
  });

  const [role, setRole] = useState<'host' | 'guest'>('host');
  const [serverRoom, setServerRoom] = useState<ServerRoomSnapshot | null>(null);
  const [apiStatus, setApiStatus] = useState<'checking' | 'live' | 'offline'>('checking');
  const [busy, setBusy] = useState<boolean>(false);

  const { user } = usePlayer();
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [importInput, setImportInput] = useState('');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [savedRooms, setSavedRooms] = useState<CloudCoopRoomSummary[]>([]);
  const [loadingSavedRooms, setLoadingSavedRooms] = useState(false);

  useEffect(() => {
    if (!user) return;
    let active = true;
    setLoadingSavedRooms(true);
    listMySavedCoopRooms()
      .then((list) => {
        if (active) setSavedRooms(list);
      })
      .catch(() => {
        if (active) setSavedRooms([]);
      })
      .finally(() => {
        if (active) setLoadingSavedRooms(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [onClose]);

  const flashFeedback = useCallback((kind: 'ok' | 'err', text: string) => {
    setFeedback({ kind, text });
    window.setTimeout(() => setFeedback(null), 3200);
  }, []);

  const updateRoom = useCallback((patch: Partial<CoopRoomState>) => {
    setRoom((prev) => saveCoopRoom({ ...prev, ...patch }));
  }, []);

  const createLiveRoom = useCallback(
    async (game: 'crown-hex' | 'banner-clash', partnerMode: CoopPartnerMode, hostName: string, notify = false) => {
      setBusy(true);
      try {
        const resp = await fetch('/api/rooms', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ game, partnerMode, hostName }),
        });
        if (!resp.ok) throw new Error('create_failed');
        const created = (await resp.json()) as ServerRoomSnapshot;
        storeRoomToken(created.code, created.hostToken);
        setServerRoom(created);
        setRole('host');
        setApiStatus('live');
        updateRoom({ roomCode: created.code, game: created.game, ready: true });
        if (notify) {
          flashFeedback('ok', `New room ${created.code} is live and ready to share.`);
        }
      } catch {
        setApiStatus('offline');
        if (notify) {
          flashFeedback('err', 'Could not reach the room server. You can still share Squad Codes directly.');
        }
      } finally {
        setBusy(false);
      }
    },
    [flashFeedback, updateRoom]
  );

  // On open, verify the saved room actually exists on the server; if not, create a real one automatically.
  useEffect(() => {
    let active = true;
    const ensureLiveRoom = async () => {
      try {
        const check = await fetch(`/api/rooms/${encodeURIComponent(room.roomCode)}`);
        if (!active) return;
        if (check.ok) {
          const data = (await check.json()) as ServerRoomSnapshot;
          setServerRoom(data);
          setApiStatus('live');
          const cleanName = sanitizeDisplayName(room.hostName, '').toLowerCase();
          if (data.guestName && cleanName && data.guestName.toLowerCase() === cleanName && data.hostName.toLowerCase() !== cleanName) {
            setRole('guest');
          }
          return;
        }
        // Saved code isn't on the server yet (or expired) — auto-register preserving code if valid.
        const resp = await fetch('/api/rooms', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            game: room.game,
            partnerMode: room.partnerMode,
            hostName: room.hostName,
            preferredCode: room.roomCode,
          }),
        });
        if (!active) return;
        if (!resp.ok) throw new Error('offline');
        const created = (await resp.json()) as ServerRoomSnapshot;
        storeRoomToken(created.code, created.hostToken);
        setServerRoom(created);
        setRole('host');
        setApiStatus('live');
        updateRoom({ roomCode: created.code, ready: true });
      } catch {
        if (active) setApiStatus('offline');
      }
    };
    ensureLiveRoom();
    return () => {
      active = false;
    };
    // Only run once when modal mounts
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refreshRoomStatus = async () => {
    sfx.click();
    setBusy(true);
    try {
      const [resp, cloudRoom] = await Promise.all([
        fetch(`/api/rooms/${encodeURIComponent(room.roomCode)}`).catch(() => null),
        loadCoopRoomFromCloud(room.roomCode).catch(() => null),
      ]);
      if (resp && resp.ok) {
        const data = (await resp.json()) as ServerRoomSnapshot;
        setServerRoom({
          ...data,
          guestName: data.guestName || cloudRoom?.guestName || null,
        });
        setApiStatus('live');
        const guest = data.guestName || cloudRoom?.guestName;
        flashFeedback(
          'ok',
          guest
            ? `Connected: ${data.hostName} & ${guest}.`
            : `Room ${data.code} is live — waiting for a friend to join.`
        );
        return;
      }
      if (cloudRoom) {
        setServerRoom({
          code: cloudRoom.roomCode,
          hostName: cloudRoom.hostName,
          guestName: cloudRoom.guestName || null,
          game: 'crown-hex',
          squadAuthor: null,
          guestSquadAuthor: null,
          isLive2v2: true,
        });
        setApiStatus('live');
        flashFeedback(
          'ok',
          cloudRoom.guestName
            ? `Cloud Live: ${cloudRoom.hostName} & ${cloudRoom.guestName}.`
            : `Room ${cloudRoom.roomCode} is Cloud Live — waiting for a friend.`
        );
        return;
      }
      throw new Error('not_found');
    } catch {
      flashFeedback('err', `Room ${room.roomCode} expired or wasn't found. Tap New Code to create one.`);
    } finally {
      setBusy(false);
    }
  };

  const handleJoinRoom = async () => {
    const cleaned = joinCodeInput.trim().toUpperCase();
    if (!isValidRoomCode(cleaned)) {
      sfx.error();
      flashFeedback('err', 'Enter your friend’s Room Code first (like TF-4K9A7M2Q).');
      return;
    }
    sfx.click();
    setBusy(true);
    try {
      // Check both live server room & cross-link Firestore room so Dev and Shared links seamlessly find each other
      const [apiResp, cloudRoom] = await Promise.all([
        fetch(`/api/rooms/${encodeURIComponent(cleaned)}`).catch(() => null),
        loadCoopRoomFromCloud(cleaned).catch(() => null),
      ]);
      const apiData =
        apiResp && apiResp.ok ? ((await apiResp.json().catch(() => null)) as ServerRoomSnapshot | null) : null;

      // Primary flow from Lobby: launch straight into Live 2v2 Double Board if room is live on WS or Cloud
      if (onLaunchLiveCoop && (apiData?.isLive2v2 || cloudRoom)) {
        sfx.buy();
        onLaunchLiveCoop({
          kind: 'join',
          code: cleaned,
          name: sanitizeDisplayName(room.hostName, 'Friend'),
        });
        onClose();
        return;
      }

      // Host created code in CoopModal but hasn't entered Host Live 2v2 arena yet
      if (onLaunchLiveCoop && apiData && !apiData.isLive2v2 && !cloudRoom) {
        if (room.partnerMode === 'online-pending') {
          // Allow Squad-Swap HTTP join if user explicitly chose Swap Friend Squad
        } else {
          sfx.buy();
          // Try live launch — CoopDoubleBoardGame will check live WS & Cloud cleanly
          onLaunchLiveCoop({
            kind: 'join',
            code: cleaned,
            name: sanitizeDisplayName(room.hostName, 'Friend'),
          });
          onClose();
          return;
        }
      }

      const resp = await fetch(`/api/rooms/${encodeURIComponent(cleaned)}/join`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(getStoredRoomToken(cleaned) ? { 'x-room-token': getStoredRoomToken(cleaned) } : {}),
        },
        body: JSON.stringify({ guestName: room.hostName }),
      });
      if (!resp.ok) {
        const body = (await resp.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || `Room ${cleaned} not found or expired.`);
      }
      const data = (await resp.json()) as {
        code: string;
        hostName: string;
        guestName: string;
        game: 'crown-hex' | 'banner-clash';
        isLive2v2?: boolean;
        guestToken?: string;
      };
      storeRoomToken(data.code, data.guestToken);
      if (onLaunchLiveCoop && data.isLive2v2) {
        sfx.buy();
        onLaunchLiveCoop({
          kind: 'join',
          code: data.code,
          name: sanitizeDisplayName(room.hostName, 'Friend'),
        });
        onClose();
        return;
      }
      const snapResp = await fetch(`/api/rooms/${encodeURIComponent(data.code)}`);
      if (snapResp.ok) {
        setServerRoom((await snapResp.json()) as ServerRoomSnapshot);
      } else {
        setServerRoom({
          code: data.code,
          hostName: data.hostName,
          guestName: data.guestName,
          game: data.game,
          squadAuthor: null,
          guestSquadAuthor: null,
        });
      }
      setRole('guest');
      setApiStatus('live');
      updateRoom({ roomCode: data.code, game: data.game, ready: true, partnerMode: 'online-pending' });
      setJoinCodeInput('');
      sfx.merge();
      flashFeedback(
        'ok',
        `Joined ${data.hostName}'s room (${data.code}) for ${data.game === 'crown-hex' ? 'Crown Hex' : 'Banner Clash'}!`
      );
    } catch (err) {
      sfx.error();
      flashFeedback(
        'err',
        err instanceof Error
          ? `${err.message} Ask your friend to click "Host Live 2v2" first and share their code or Invite Link.`
          : 'Could not join that room. Double-check the code and try again.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handlePostSquadToRoom = async () => {
    if (!exportSquadCode) return;
    sfx.click();
    setBusy(true);
    try {
      const endpoint =
        role === 'guest'
          ? `/api/rooms/${encodeURIComponent(room.roomCode)}/guest-squad`
          : `/api/rooms/${encodeURIComponent(room.roomCode)}/squad`;
      const token = getStoredRoomToken(room.roomCode);
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'x-room-token': token } : {}),
        },
        body: JSON.stringify({ squadCode: exportSquadCode, author: room.hostName }),
      });
      if (!resp.ok) {
        const body = (await resp.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Could not post squad.');
      }
      const snapResp = await fetch(`/api/rooms/${encodeURIComponent(room.roomCode)}`);
      if (snapResp.ok) setServerRoom((await snapResp.json()) as ServerRoomSnapshot);
      sfx.buy();
      flashFeedback('ok', `Sent your squad to room ${room.roomCode}!`);
    } catch (err) {
      sfx.error();
      flashFeedback(
        'err',
        err instanceof Error ? err.message : 'Room expired — tap New Code or paste your Squad Code directly.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handlePullSquadFromRoom = async () => {
    if (!onImportSquadCode) return;
    sfx.click();
    setBusy(true);
    try {
      const resp = await fetch(
        `/api/rooms/${encodeURIComponent(room.roomCode)}/squad?role=${encodeURIComponent(role)}`
      );
      if (!resp.ok) {
        const body = (await resp.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || `No friend squad in ${room.roomCode} yet.`);
      }
      const data = (await resp.json()) as { squadCode: string; author?: string };
      const result = onImportSquadCode(data.squadCode);
      if (result.ok) {
        sfx.merge();
        flashFeedback('ok', `Loaded ${data.author ?? 'your friend'}'s squad as your next opponent!`);
      } else {
        sfx.error();
        flashFeedback('err', result.message);
      }
    } catch (err) {
      sfx.error();
      flashFeedback('err', err instanceof Error ? err.message : `No squad posted in ${room.roomCode} yet.`);
    } finally {
      setBusy(false);
    }
  };

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      sfx.buy();
      setCopiedCode(label);
      flashFeedback('ok', `${label} copied!`);
      window.setTimeout(() => setCopiedCode(null), 1800);
    } catch {
      flashFeedback('err', 'Copy blocked — select the code manually.');
    }
  };

  const handleHostNameChange = (value: string) => {
    const nextRaw = value.slice(0, 20);
    if (containsUnsafeText(nextRaw)) {
      flashFeedback('err', 'Special symbols and unsafe terms are filtered from player names.');
      return;
    }
    const clean = sanitizeDisplayName(nextRaw, room.hostName);
    updateRoom({ hostName: nextRaw });
    if (clean.trim().length >= 2) {
      savePlayerProfile({ displayName: clean });
    }
  };

  const handleImport = () => {
    if (!onImportSquadCode) return;
    const res = onImportSquadCode(importInput.trim());
    if (res.ok) {
      sfx.merge();
      setImportInput('');
      flashFeedback('ok', res.message);
    } else {
      sfx.error();
      flashFeedback('err', res.message);
    }
  };

  const gameLabel = room.game === 'crown-hex' ? 'Crown Hex' : 'Banner Clash';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Play With a Friend"
      onClick={onClose}
      className="fixed inset-0 z-50 overlay-scrim flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl modal-frame rounded-2xl overflow-hidden anim-toast-in"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#F5B742]/15 border border-[#F5B742]/40 flex items-center justify-center text-[#F5B742]">
              <Users size={19} />
            </div>
            <div>
              <h2 className="font-display text-2xl font-bold text-[#F2EEE4] leading-none">
                Play With a Friend
              </h2>
              <p className="text-xs text-[#94A1BE] mt-1">
                Host a live 2v2 double board, play with an AI ally, or swap squads with a Room Code.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-white/10 text-[#94A1BE] hover:text-[#F2EEE4] transition-colors cursor-pointer"
            aria-label="Close Co-op Hub"
          >
            <X size={18} />
          </button>
        </div>

        {/* Simple 2-Tab Bar */}
        <div className="px-6 pt-3 flex items-center gap-4 border-b border-white/8 text-xs font-semibold">
          {(
            [
              { id: 'room', label: 'Room & Modes', icon: Users },
              { id: 'code', label: 'Share Squad', icon: Download },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => {
                  sfx.click();
                  setTab(t.id);
                }}
                className={`pb-2.5 px-1 border-b-2 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  tab === t.id
                    ? 'border-[#F5B742] text-[#F5B742]'
                    : 'border-transparent text-[#94A1BE] hover:text-[#F2EEE4]'
                }`}
              >
                <Icon size={13} />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Feedback Banner */}
        {feedback && (
          <div
            className={`mx-6 mt-4 px-3.5 py-2 rounded-lg text-xs font-medium border ${
              feedback.kind === 'ok'
                ? 'bg-[#36D399]/12 border-[#36D399]/40 text-[#7CECC2]'
                : 'bg-[#F2645D]/12 border-[#F2645D]/40 text-[#FFA8A4]'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Body */}
        <div className="p-6 space-y-5">
          {tab === 'room' && (
            <>
              {onLaunchLiveCoop && (
                <div className="rounded-xl p-4 coop-dual-glow space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-[#F5B742] inline-flex items-center gap-1.5">
                        <Swords size={14} />
                        Live 2v2 Double Board (Crown Hex)
                      </div>
                      <p className="text-[11px] text-[#CBD4E6] mt-0.5">
                        Build side-by-side live on one 12×6 arena and battle two AI armies together.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        sfx.buy();
                        onLaunchLiveCoop({
                          kind: 'create',
                          name: sanitizeDisplayName(room.hostName, 'Host'),
                          code: room.roomCode,
                        });
                        onClose();
                      }}
                      className="flex-1 min-w-[160px] py-2.5 px-3 rounded-xl retro-cta font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Swords size={14} />
                      Host Live 2v2 ({room.roomCode})
                    </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleJoinRoom()}
                        className="py-2.5 px-4 rounded-xl bg-[#5BA4F5]/18 hover:bg-[#5BA4F5]/28 border border-[#5BA4F5]/50 font-semibold text-xs text-[#9ED0FF] cursor-pointer disabled:opacity-45"
                      >
                        Join Live 2v2
                      </button>
                  </div>

                  {/* Cloud-saved active rooms */}
                  {(loadingSavedRooms || savedRooms.length > 0) && (
                    <div className="pt-2.5 border-t border-white/10 space-y-1.5">
                      <div className="text-[11px] font-semibold text-[#9ED0FF] inline-flex items-center gap-1">
                        <Cloud size={12} />
                        Saved Cloud Rooms (survive restarts)
                      </div>
                      {loadingSavedRooms ? (
                        <div className="text-[11px] text-[#94A1BE]">Loading your saved rooms...</div>
                      ) : (
                        <div className="space-y-1.5 max-h-36 overflow-y-auto pr-0.5">
                          {savedRooms.slice(0, 6).map((sr) => {
                            const isHost = user?.uid === sr.hostId;
                            return (
                              <div
                                key={sr.roomCode}
                                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#0C101C]/85 border border-white/10 text-[11px]"
                              >
                                <div className="min-w-0 truncate">
                                  <span className="font-mono font-bold text-[#F5B742] mr-1.5">
                                    {sr.roomCode}
                                  </span>
                                  <span className="text-[#CBD4E6]">
                                    R{sr.round} · {sr.teamHp}/{sr.maxTeamHp} HP
                                  </span>
                                  <span className="text-[#7D8BA8] ml-1.5">
                                    {isHost
                                      ? sr.guestName
                                        ? `with ${sr.guestName}`
                                        : 'solo'
                                      : `with ${sr.hostName}`}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      sfx.buy();
                                      onLaunchLiveCoop({
                                        kind: 'restore',
                                        name: sanitizeDisplayName(room.hostName, isHost ? sr.hostName : sr.guestName || 'Friend'),
                                        code: sr.roomCode,
                                        room: sr,
                                      });
                                      onClose();
                                    }}
                                    className="px-2.5 py-1 rounded-md bg-[#36D399]/16 hover:bg-[#36D399]/28 border border-[#36D399]/45 text-[10px] font-bold text-[#7CECC2] cursor-pointer"
                                  >
                                    Resume
                                  </button>
                                  {isHost && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        void deleteCoopRoomFromCloud(sr.roomCode).then(() => {
                                          setSavedRooms((prev) =>
                                            prev.filter((x) => x.roomCode !== sr.roomCode)
                                          );
                                          flashFeedback('ok', `Deleted saved room ${sr.roomCode}.`);
                                        });
                                      }}
                                      className="p-1 rounded-md hover:bg-[#F2645D]/20 text-[#94A1BE] hover:text-[#FFA8A4] cursor-pointer"
                                      title="Delete saved room"
                                    >
                                      <Trash2 size={11} />
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-3">
                {/* Active Room Code Card */}
                <div className="panel-surface rounded-xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between text-[11px] font-medium text-[#94A1BE]">
                    <span>Your Room Code</span>
                    <button
                      type="button"
                      disabled={busy || apiStatus === 'offline'}
                      onClick={refreshRoomStatus}
                      className="text-[10px] text-[#7CE8FF] hover:underline cursor-pointer disabled:opacity-45"
                    >
                      Check status
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xl font-bold tracking-wider text-[#F5B742]">
                      {room.roomCode}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => copyText(room.roomCode, 'Room Code')}
                        className="p-1.5 rounded-lg bg-[#1D2542] hover:bg-[#273259] border border-white/10 text-[#F2EEE4] cursor-pointer"
                        title="Copy Room Code"
                      >
                        {copiedCode === 'Room Code' ? <Check size={14} className="text-[#36D399]" /> : <Copy size={14} />}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          copyText(
                            `${window.location.origin}${window.location.pathname}?room=${room.roomCode}`,
                            'Invite Link'
                          )
                        }
                        className="p-1.5 rounded-lg bg-[#5BA4F5]/14 hover:bg-[#5BA4F5]/24 border border-[#5BA4F5]/35 text-[#9ED0FF] cursor-pointer"
                        title="Copy one-click Invite Link"
                      >
                        {copiedCode === 'Invite Link' ? <Check size={14} className="text-[#36D399]" /> : <Link2 size={14} />}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => createLiveRoom(room.game, room.partnerMode, room.hostName, true)}
                        className="p-1.5 rounded-lg bg-[#1D2542] hover:bg-[#273259] border border-white/10 text-[#F2EEE4] cursor-pointer disabled:opacity-45"
                        title="Create New Live Room Code"
                      >
                        <RefreshCw size={14} className={busy ? 'animate-spin' : ''} />
                      </button>
                    </div>
                  </div>
                  <div className="text-[11px] leading-snug">
                    {apiStatus === 'checking' && (
                      <span className="text-[#94A1BE]">Connecting room...</span>
                    )}
                    {apiStatus === 'offline' && (
                      <span className="text-[#FFA8A4]">Room server offline — use Share Squad tab instead.</span>
                    )}
                    {apiStatus === 'live' && serverRoom?.guestName ? (
                      <span className="text-[#7CECC2] font-medium">
                        {serverRoom.hostName} &amp; {serverRoom.guestName} joined!
                      </span>
                    ) : apiStatus === 'live' ? (
                      <span className="text-[#7CECC2]">
                        Live &amp; ready — share this code with your friend.
                      </span>
                    ) : null}
                  </div>
                  <div className="pt-2 border-t border-white/8 flex items-center gap-2">
                    <span className="text-[11px] text-[#94A1BE] shrink-0">Your Name</span>
                    <input
                      value={room.hostName}
                      onChange={(e) => handleHostNameChange(e.target.value)}
                      maxLength={20}
                      placeholder="Display name..."
                      className="flex-1 min-w-0 px-2 py-1 rounded-md bg-[#0B0E1A] border border-white/12 text-[11px] text-[#F2EEE4] placeholder:text-[#5F6E8E]"
                    />
                  </div>
                </div>

                {/* Game Picker + Join Friend */}
                <div className="panel-surface rounded-xl p-4 space-y-2.5">
                  <div className="text-[11px] font-medium text-[#94A1BE]">Game</div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => { sfx.click(); updateRoom({ game: 'crown-hex' }); }}
                      className={`py-2 px-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                        room.game === 'crown-hex'
                          ? 'border-[#F5B742] bg-[#F5B742]/12 text-[#F5B742]'
                          : 'border-white/10 bg-[#141A2E] text-[#94A1BE]'
                      }`}
                    >
                      Crown Hex
                    </button>
                    <button
                      type="button"
                      onClick={() => { sfx.click(); updateRoom({ game: 'banner-clash' }); }}
                      className={`py-2 px-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                        room.game === 'banner-clash'
                          ? 'border-[#F5B742] bg-[#F5B742]/12 text-[#F5B742]'
                          : 'border-white/10 bg-[#141A2E] text-[#94A1BE]'
                      }`}
                    >
                      Banner Clash
                    </button>
                  </div>
                  <div className="pt-2 border-t border-white/8 space-y-1.5">
                    <div className="text-[11px] text-[#94A1BE]">Join a Friend&apos;s Room</div>
                    <div className="flex gap-1.5">
                      <input
                        value={joinCodeInput}
                        onChange={(e) => setJoinCodeInput(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && void handleJoinRoom()}
                        placeholder="TF-XXXXXXXX"
                        className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#0B0E1A] border border-white/12 text-xs font-mono text-[#F2EEE4] placeholder:text-[#5F6E8E]"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleJoinRoom()}
                        className="px-3 py-1.5 rounded-lg bg-[#5BA4F5]/20 hover:bg-[#5BA4F5]/32 border border-[#5BA4F5]/45 text-xs font-semibold text-[#9ED0FF] cursor-pointer whitespace-nowrap disabled:opacity-45"
                      >
                        {onLaunchLiveCoop ? 'Join 2v2' : 'Join'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Simple Partner Mode Selector */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#F2EEE4]">How do you want to play?</div>
                <div className="grid sm:grid-cols-3 gap-2.5">
                  {(
                    [
                      {
                        id: 'ai-ally',
                        title: 'Solo + AI Ally',
                        desc: 'Gifts & backup during your run',
                      },
                      {
                        id: 'local-friend',
                        title: 'Same-Screen 2P',
                        desc: 'Take turns on one device',
                      },
                      {
                        id: 'online-pending',
                        title: 'Swap Friend Squad',
                        desc: 'Battle a friend’s saved team via code',
                      },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        sfx.click();
                        updateRoom({ partnerMode: opt.id });
                      }}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                        room.partnerMode === opt.id
                          ? 'border-[#36D399] bg-[#36D399]/10'
                          : 'border-white/10 bg-[#141A2E] hover:border-white/25'
                      }`}
                    >
                      <div className="text-xs font-semibold text-[#F2EEE4]">{opt.title}</div>
                      <div className="text-[11px] text-[#94A1BE] mt-0.5 leading-snug">{opt.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              {onLaunchCoopGame ? (
                <button
                  type="button"
                  onClick={() => {
                    sfx.buy();
                    onLaunchCoopGame(room.game, room.partnerMode);
                    onClose();
                  }}
                  className="w-full py-3.5 rounded-xl retro-cta font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Shield size={16} />
                  {room.partnerMode === 'local-friend'
                    ? `Start ${gameLabel} 2P Duel`
                    : room.partnerMode === 'online-pending'
                    ? `Open ${gameLabel} to Battle Friend Squad`
                    : `Start ${gameLabel} with AI Ally`}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    sfx.click();
                    setTab('code');
                  }}
                  className="w-full py-3 rounded-xl retro-cta font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download size={15} />
                  Send or Load a Squad in Room {room.roomCode}
                </button>
              )}

              <p className="text-[11px] text-center text-[#7D8BA8]">
                To play live 2v2 against 2 AI armies: host taps <strong className="text-[#F5B742]">Host Live 2v2</strong> first, then friend enters the Room Code (or Invite Link) and clicks <strong className="text-[#9ED0FF]">Join 2v2</strong>. Works across different app links too!
              </p>
            </>
          )}

          {tab === 'code' && (
            <div className="space-y-4">
              {exportSquadCode && (
                <div className="panel-surface rounded-xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#F2EEE4]">Share Your Current Squad</span>
                    <button
                      type="button"
                      onClick={() => copyText(exportSquadCode, 'Squad Code')}
                      className="px-3 py-1 rounded-lg bg-[#F5B742]/15 hover:bg-[#F5B742]/25 border border-[#F5B742]/45 text-[11px] font-semibold text-[#F5B742] inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedCode === 'Squad Code' ? <Check size={12} /> : <Copy size={12} />}
                      Copy Code
                    </button>
                  </div>
                  <div className="px-3 py-2 rounded-lg bg-[#0B0E1A] border border-white/10 font-mono text-[11px] text-[#9BA8C7] break-all max-h-20 overflow-y-auto">
                    {exportSquadCode}
                  </div>
                  <p className="text-[11px] text-[#7D8BA8]">
                    Send this directly to your friend, or share it through Room <strong className="text-[#F5B742]">{room.roomCode}</strong>.
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      disabled={busy || apiStatus !== 'live'}
                      onClick={handlePostSquadToRoom}
                      className="px-3 py-1.5 rounded-lg bg-[#1D2542] hover:bg-[#273259] border border-white/12 text-[11px] font-semibold text-[#F2EEE4] cursor-pointer disabled:opacity-45"
                    >
                      Send to {room.roomCode}
                    </button>
                    {onImportSquadCode && (
                      <button
                        type="button"
                        disabled={busy || apiStatus !== 'live'}
                        onClick={handlePullSquadFromRoom}
                        className="px-3 py-1.5 rounded-lg bg-[#36D399]/14 hover:bg-[#36D399]/24 border border-[#36D399]/40 text-[11px] font-semibold text-[#7CECC2] cursor-pointer disabled:opacity-45"
                      >
                        Load Friend’s Squad from {room.roomCode}
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div className="panel-surface rounded-xl p-4 space-y-2.5">
                <div className="text-xs font-semibold text-[#F2EEE4]">
                  Paste a Friend&apos;s Squad Code
                </div>
                <textarea
                  value={importInput}
                  onChange={(e) => setImportInput(e.target.value)}
                  rows={3}
                  placeholder="Paste a CH1:... (Crown Hex) or BC1:... (Banner Clash) code here..."
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0E1A] border border-white/12 font-mono text-xs text-[#F2EEE4] placeholder:text-[#5F6E8E] resize-none"
                />
                {onImportSquadCode ? (
                  <button
                    type="button"
                    onClick={handleImport}
                    className="w-full py-2.5 rounded-xl retro-cta text-xs font-semibold cursor-pointer"
                  >
                    Battle This Squad Next
                  </button>
                ) : (
                  <div className="text-[11px] text-[#94A1BE]">
                    Start a match in Crown Hex or Banner Clash to send or battle a friend&apos;s squad.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
