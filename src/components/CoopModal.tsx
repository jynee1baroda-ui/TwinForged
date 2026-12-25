import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Globe,
  RefreshCw,
  Shield,
  Users,
  X,
} from 'lucide-react';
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

interface CoopModalProps {
  defaultGame?: 'crown-hex' | 'banner-clash';
  exportSquadCode?: string | null;
  onImportSquadCode?: (code: string) => { ok: boolean; message: string };
  onLaunchCoopGame?: (game: 'crown-hex' | 'banner-clash', partnerMode: CoopPartnerMode) => void;
  onClose: () => void;
}

export const CoopModal: React.FC<CoopModalProps> = ({
  defaultGame = 'crown-hex',
  exportSquadCode,
  onImportSquadCode,
  onLaunchCoopGame,
  onClose,
}) => {
  const [tab, setTab] = useState<'room' | 'code' | 'network'>(
    exportSquadCode ? 'code' : 'room'
  );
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

  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [importInput, setImportInput] = useState('');
  const [apiStatus, setApiStatus] = useState<'checking' | 'live' | 'local'>('checking');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  React.useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [onClose]);

  React.useEffect(() => {
    let active = true;
    fetch('/api/health')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('offline'))))
      .then(() => {
        if (active) setApiStatus('live');
      })
      .catch(() => {
        if (active) setApiStatus('local');
      });
    return () => {
      active = false;
    };
  }, []);

  const flashFeedback = (kind: 'ok' | 'err', text: string) => {
    setFeedback({ kind, text });
    window.setTimeout(() => setFeedback(null), 2600);
  };

  const updateRoom = (patch: Partial<CoopRoomState>) => {
    const next = saveCoopRoom({ ...room, ...patch });
    setRoom(next);
  };

  const handleCreateServerRoom = async () => {
    sfx.click();
    try {
      const resp = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          game: room.game,
          partnerMode: room.partnerMode,
          hostName: room.hostName,
        }),
      });
      if (!resp.ok) throw new Error('server');
      const created = (await resp.json()) as { code: string };
      updateRoom({ roomCode: created.code, ready: true });
      setApiStatus('live');
      flashFeedback('ok', `Created room ${created.code} on the arena server.`);
    } catch {
      const fallbackCode = generateRoomCode();
      updateRoom({ roomCode: fallbackCode });
      setApiStatus('local');
      flashFeedback('ok', `Created local room ${fallbackCode}.`);
    }
  };

  const handlePostSquadToRoom = async () => {
    if (!exportSquadCode) return;
    sfx.click();
    try {
      const resp = await fetch(`/api/rooms/${encodeURIComponent(room.roomCode)}/squad`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ squadCode: exportSquadCode, author: room.hostName }),
      });
      if (!resp.ok) throw new Error('missing');
      flashFeedback('ok', `Posted your squad to room ${room.roomCode}!`);
    } catch {
      flashFeedback('err', 'Create a server room first, or share the code manually.');
    }
  };

  const handlePullSquadFromRoom = async () => {
    if (!onImportSquadCode) return;
    sfx.click();
    try {
      const resp = await fetch(`/api/rooms/${encodeURIComponent(room.roomCode)}/squad`);
      if (!resp.ok) throw new Error('none');
      const data = (await resp.json()) as { squadCode: string; author?: string };
      const result = onImportSquadCode(data.squadCode);
      if (result.ok) {
        sfx.merge();
        flashFeedback('ok', `Loaded ${data.author ?? 'challenger'}'s squad from ${room.roomCode}!`);
      } else {
        flashFeedback('err', result.message);
      }
    } catch {
      flashFeedback('err', `No squad posted in ${room.roomCode} yet.`);
    }
  };

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      sfx.buy();
      setCopiedCode(label);
      flashFeedback('ok', `${label} copied to clipboard.`);
      window.setTimeout(() => setCopiedCode(null), 1800);
    } catch {
      flashFeedback('err', 'Copy blocked — select the code manually.');
    }
  };

  const handleJoinRoom = async () => {
    const cleaned = joinCodeInput.trim().toUpperCase();
    if (!isValidRoomCode(cleaned)) {
      sfx.error();
      flashFeedback('err', 'Enter a valid room code in the format TF-4K9A.');
      return;
    }
    sfx.click();
    try {
      const resp = await fetch(`/api/rooms/${encodeURIComponent(cleaned)}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ guestName: room.hostName }),
      });
      if (!resp.ok) throw new Error('room_not_found');
      const data = (await resp.json()) as { code: string; hostName: string; game: 'crown-hex' | 'banner-clash' };
      updateRoom({ roomCode: data.code, game: data.game, ready: true, partnerMode: 'online-pending' });
      setJoinCodeInput('');
      sfx.merge();
      flashFeedback('ok', `Joined room ${data.code} hosted by ${data.hostName}! (${data.game === 'crown-hex' ? 'Crown Hex' : 'Banner Clash'})`);
    } catch {
      updateRoom({ roomCode: cleaned, ready: true });
      setJoinCodeInput('');
      flashFeedback('ok', `Joined local room ${cleaned}. (Offline/Local sync mode)`);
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

  return (
    <div className="fixed inset-0 z-50 overlay-scrim flex items-center justify-center p-4">
      <div className="w-full max-w-xl modal-frame rounded-2xl overflow-hidden anim-toast-in">
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#F5B742]/15 border border-[#F5B742]/40 flex items-center justify-center text-[#F5B742]">
              <Users size={19} />
            </div>
            <div>
              <h2 className="font-display text-2xl font-bold text-[#F2EEE4] leading-none">
                Co-op &amp; Challenge Hub
              </h2>
              <p className="text-xs text-[#94A1BE] mt-1">
                Play Co-op Ally now, share Squad Codes, or stage rooms for online sync.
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

        {/* Tabs */}
        <div className="px-6 pt-3 flex items-center gap-2 border-b border-white/8 text-xs font-semibold">
          {(
            [
              { id: 'room', label: 'Co-op Room', icon: Users },
              { id: 'code', label: 'Squad Codes', icon: Download },
              { id: 'network', label: 'Online Sync Prep', icon: Globe },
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
                className={`pb-2.5 px-2 border-b-2 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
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
              <div className="grid sm:grid-cols-2 gap-3">
                <div className="panel-surface rounded-xl p-4 space-y-2">
                  <div className="text-[11px] font-medium text-[#94A1BE]">Room Code</div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xl font-bold tracking-wider text-[#F5B742]">
                      {room.roomCode}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => copyText(room.roomCode, 'Room Code')}
                        className="p-1.5 rounded-lg bg-[#1D2542] hover:bg-[#273259] border border-white/10 text-[#F2EEE4] cursor-pointer"
                        title="Copy Room Code"
                      >
                        {copiedCode === 'Room Code' ? <Check size={14} className="text-[#36D399]" /> : <Copy size={14} />}
                      </button>
                      <button
                        onClick={handleCreateServerRoom}
                        className="p-1.5 rounded-lg bg-[#1D2542] hover:bg-[#273259] border border-white/10 text-[#F2EEE4] cursor-pointer"
                        title="Create New Room"
                      >
                        <RefreshCw size={14} />
                      </button>
                    </div>
                  </div>
                  <div className="text-[11px] text-[#7D8BA8]">
                    {apiStatus === 'live'
                      ? 'Arena room server connected · Verified TF format'
                      : 'Local mode ready · Verified TF format saved on device'}
                  </div>
                  <div className="pt-1.5 border-t border-white/8 flex items-center gap-2">
                    <span className="text-[11px] text-[#94A1BE] shrink-0">Player</span>
                    <input
                      value={room.hostName}
                      onChange={(e) => handleHostNameChange(e.target.value)}
                      maxLength={20}
                      placeholder="Safe display name..."
                      className="flex-1 min-w-0 px-2 py-1 rounded-md bg-[#0B0E1A] border border-white/12 text-[11px] text-[#F2EEE4] placeholder:text-[#5F6E8E]"
                    />
                  </div>
                </div>

                <div className="panel-surface rounded-xl p-4 space-y-2">
                  <div className="text-[11px] font-medium text-[#94A1BE]">Arena Game</div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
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
                  <div className="flex gap-1.5 pt-1">
                    <input
                      value={joinCodeInput}
                      onChange={(e) => setJoinCodeInput(e.target.value)}
                      placeholder="Stage code..."
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#0B0E1A] border border-white/12 text-xs font-mono text-[#F2EEE4] placeholder:text-[#5F6E8E]"
                    />
                    <button
                      onClick={handleJoinRoom}
                      className="px-2.5 py-1.5 rounded-lg bg-[#1D2542] hover:bg-[#273259] border border-white/12 text-xs font-semibold text-[#F2EEE4] cursor-pointer whitespace-nowrap"
                    >
                      Stage
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#F2EEE4]">Partner Slot</div>
                <div className="grid sm:grid-cols-3 gap-2.5">
                  {(
                    [
                      {
                        id: 'ai-ally',
                        title: 'AI Co-op Ally',
                        desc: 'Playable now · Gifts & wave backup',
                      },
                      {
                        id: 'local-friend',
                        title: 'Local 2P Friend',
                        desc: 'Playable now · Same-screen duel',
                      },
                      {
                        id: 'online-pending',
                        title: 'Online Friend',
                        desc: 'Staged · Needs live network',
                      },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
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

              {onLaunchCoopGame && (
                <button
                  onClick={() => {
                    sfx.buy();
                    onLaunchCoopGame(room.game, room.partnerMode);
                    onClose();
                  }}
                  className="w-full py-3.5 rounded-xl retro-cta font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Shield size={16} />
                  {room.partnerMode === 'local-friend'
                    ? `Launch ${room.game === 'crown-hex' ? 'Crown Hex' : 'Banner Clash'} 2P Duel`
                    : `Launch ${room.game === 'crown-hex' ? 'Crown Hex' : 'Banner Clash'} with Co-op Ally`}
                </button>
              )}
            </>
          )}

          {tab === 'code' && (
            <div className="space-y-4">
              {exportSquadCode && (
                <div className="panel-surface rounded-xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#F2EEE4]">Share Your Current Squad</span>
                    <button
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
                    Send this code to a friend or post it to your room ({room.roomCode}) so they can battle your exact formation.
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      onClick={handlePostSquadToRoom}
                      className="px-3 py-1.5 rounded-lg bg-[#1D2542] hover:bg-[#273259] border border-white/12 text-[11px] font-semibold text-[#F2EEE4] cursor-pointer"
                    >
                      Post to {room.roomCode}
                    </button>
                    {onImportSquadCode && (
                      <button
                        onClick={handlePullSquadFromRoom}
                        className="px-3 py-1.5 rounded-lg bg-[#36D399]/14 hover:bg-[#36D399]/24 border border-[#36D399]/40 text-[11px] font-semibold text-[#7CECC2] cursor-pointer"
                      >
                        Fetch from {room.roomCode}
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div className="panel-surface rounded-xl p-4 space-y-2.5">
                <div className="text-xs font-semibold text-[#F2EEE4]">
                  Challenge a Friend&apos;s Squad Code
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
                    onClick={handleImport}
                    className="w-full py-2.5 rounded-xl retro-cta text-xs font-semibold cursor-pointer"
                  >
                    Load as Next Opponent
                  </button>
                ) : (
                  <div className="text-[11px] text-[#94A1BE]">
                    Start a match in Crown Hex or Banner Clash to import a friend&apos;s squad as your next battle opponent.
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'network' && (
            <div className="space-y-3 text-xs">
              <div className="panel-surface rounded-xl p-4 space-y-2.5">
                <div className="font-semibold text-[#36D399]">Already Built &amp; Playable Offline</div>
                <ul className="space-y-1.5 text-[#C5CEE3]">
                  <li>• Room code generator, ready states &amp; saved room configuration.</li>
                  <li>• Playable Co-op Ally mode with supply gifts and battle reinforcements.</li>
                  <li>• Cross-device Squad Code export &amp; import (battle friends via copy/paste).</li>
                  <li>• Local event transport adapter ready for drop-in real-time sync.</li>
                </ul>
              </div>
              <div className="panel-surface rounded-xl p-4 space-y-2">
                <div className="font-semibold text-[#F5B742]">When You Activate Online Sync Later</div>
                <ul className="space-y-1.5 text-[#9BA8C7]">
                  <li>• Plug a live database or WebSocket endpoint into the transport adapter.</li>
                  <li>• Enable live room lookup, shared co-op boss HP bars, and real-time trade gifts.</li>
                  <li>• Sync save slots and trophy leaderboards across devices automatically.</li>
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
