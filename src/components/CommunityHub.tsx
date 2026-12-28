import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Flame,
  Loader2,
  Plus,
  RefreshCw,
  ThumbsUp,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { sfx } from '../lib/audio';
import {
  CommunityGameId,
  LeaderboardEntry,
  SharedBuildEntry,
  deleteSharedBuild,
  fetchLeaderboard,
  fetchMyVotedBuildIds,
  fetchSharedBuilds,
  publishSharedBuild,
  syncMyLeaderboardEntry,
  upvoteSharedBuild,
} from '../lib/community';
import { PersistentStats } from '../lib/storage';

interface CommunityHubProps {
  stats: PersistentStats;
}

const GAME_LABELS: Record<CommunityGameId, string> = {
  'crown-hex': 'Crown Hex',
  'banner-clash': 'Banner Clash',
  'relic-blitz': 'Relic Blitz',
};

export const CommunityHub: React.FC<CommunityHubProps> = ({ stats }) => {
  const { user, progression, preferences } = usePlayer();
  const [subTab, setSubTab] = useState<'leaderboard' | 'builds'>('leaderboard');
  const [sortField, setSortField] = useState<'ladderTier' | 'crownHexWins' | 'level'>('ladderTier');
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [builds, setBuilds] = useState<SharedBuildEntry[]>([]);
  const [votedIds, setVotedIds] = useState<Set<string>>(new Set());
  const [gameFilter, setGameFilter] = useState<'all' | CommunityGameId>('all');
  const [loading, setLoading] = useState(false);
  const [syncingRank, setSyncingRank] = useState(false);
  const [showPublish, setShowPublish] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [status, setStatus] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const [title, setTitle] = useState('');
  const [game, setGame] = useState<CommunityGameId>('crown-hex');
  const [modeTag, setModeTag] = useState('Ladder');
  const [squadCode, setSquadCode] = useState('');
  const [notes, setNotes] = useState('');
  const [publishing, setPublishing] = useState(false);

  const flash = (kind: 'ok' | 'err', text: string) => {
    setStatus({ kind, text });
    window.setTimeout(() => setStatus(null), 3200);
  };

  const loadLeaderboard = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const rows = await fetchLeaderboard(sortField);
      setLeaderboard(rows);
    } catch {
      flash('err', 'Could not load leaderboard right now.');
    } finally {
      setLoading(false);
    }
  }, [user, sortField]);

  const loadBuilds = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const rows = await fetchSharedBuilds('votes');
      setBuilds(rows);
      const voted = await fetchMyVotedBuildIds(
        user,
        rows.map((r) => r.id)
      );
      setVotedIds(voted);
    } catch {
      flash('err', 'Could not load shared builds right now.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (subTab === 'leaderboard') void loadLeaderboard();
    else void loadBuilds();
  }, [subTab, loadLeaderboard, loadBuilds]);

  const handleSyncRank = async () => {
    if (!user) return;
    setSyncingRank(true);
    try {
      await syncMyLeaderboardEntry(user, {
        displayName: progression.displayName || 'Commander',
        level: progression.level,
        ladderTier: preferences.qol.ladderClearedTier,
        crownHexWins: stats.crownHexWins,
        bannerClashWins: stats.bannerClashWins,
        relicBlitzBestWave: stats.relicBlitzBestWave,
      });
      sfx.buy();
      flash('ok', 'Your rank card is live on the Community Leaderboard!');
      await loadLeaderboard();
    } catch {
      sfx.error();
      flash('err', 'Could not publish rank card. Try again in a moment.');
    } finally {
      setSyncingRank(false);
    }
  };

  const handlePublishBuild = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!title.trim() || !squadCode.trim()) {
      sfx.error();
      flash('err', 'Please add a build title and squad code.');
      return;
    }
    setPublishing(true);
    try {
      await publishSharedBuild(user, {
        authorName: progression.displayName || 'Commander',
        title,
        game,
        modeTag,
        squadCode,
        notes,
      });
      sfx.merge();
      setTitle('');
      setSquadCode('');
      setNotes('');
      setShowPublish(false);
      flash('ok', 'Build published to the Shared Gallery!');
      await loadBuilds();
    } catch {
      sfx.error();
      flash('err', 'Could not publish build. Check fields and try again.');
    } finally {
      setPublishing(false);
    }
  };

  const handleUpvote = async (buildId: string) => {
    if (!user || votedIds.has(buildId)) return;
    try {
      await upvoteSharedBuild(user, buildId);
      sfx.readyPing();
      setVotedIds((prev) => new Set(prev).add(buildId));
      setBuilds((prev) =>
        prev.map((b) => (b.id === buildId ? { ...b, votes: b.votes + 1 } : b))
      );
    } catch {
      sfx.error();
      flash('err', 'Already upvoted or unable to record vote.');
    }
  };

  const handleDeleteBuild = async (buildId: string) => {
    try {
      await deleteSharedBuild(buildId);
      sfx.click();
      setBuilds((prev) => prev.filter((b) => b.id !== buildId));
      flash('ok', 'Build removed.');
    } catch {
      sfx.error();
      flash('err', 'Could not delete build.');
    }
  };

  const handleCopyCode = async (id: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      sfx.click();
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((c) => (c === id ? null : c)), 1800);
    } catch {
      flash('err', 'Clipboard unavailable. Select and copy the code manually.');
    }
  };

  const filteredBuilds = useMemo(
    () => builds.filter((b) => gameFilter === 'all' || b.game === gameFilter),
    [builds, gameFilter]
  );

  return (
    <div className="space-y-4">
      <div className="panel-surface rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              sfx.parchment();
              setSubTab('leaderboard');
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border transition-colors ${
              subTab === 'leaderboard'
                ? 'bg-[#F5B742] text-[#11141B] border-[#F5B742]'
                : 'bg-[#141A2E] text-[#C5CEE3] border-white/10 hover:border-[#F5B742]/50'
            }`}
          >
            <Trophy size={13} />
            Friend Leaderboards
          </button>
          <button
            type="button"
            onClick={() => {
              sfx.parchment();
              setSubTab('builds');
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border transition-colors ${
              subTab === 'builds'
                ? 'bg-[#7CE8FF] text-[#0B0E1A] border-[#7CE8FF]'
                : 'bg-[#141A2E] text-[#C5CEE3] border-white/10 hover:border-[#7CE8FF]/50'
            }`}
          >
            <Users size={13} />
            Shared Builds Gallery
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              sfx.click();
              if (subTab === 'leaderboard') void loadLeaderboard();
              else void loadBuilds();
            }}
            className="p-2 rounded-xl bg-[#141A2E] border border-white/12 text-[#C5CEE3] hover:text-[#F5F1E8] cursor-pointer"
            aria-label="Refresh community board"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
          {subTab === 'leaderboard' ? (
            <button
              type="button"
              onClick={handleSyncRank}
              disabled={syncingRank || !user}
              className="retro-cta px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {syncingRank ? <Loader2 size={13} className="animate-spin" /> : <Flame size={13} />}
              Sync My Rank
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                sfx.click();
                setShowPublish((v) => !v);
              }}
              className="retro-cta px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={13} />
              Publish Build
            </button>
          )}
        </div>
      </div>

      {status && (
        <div
          role="status"
          className={`px-4 py-2 rounded-xl text-xs font-medium border ${
            status.kind === 'ok'
              ? 'bg-[#36D399]/12 border-[#36D399]/35 text-[#7CECC2]'
              : 'bg-[#F2645D]/12 border-[#F2645D]/40 text-[#FFA8A4]'
          }`}
        >
          {status.text}
        </div>
      )}

      {subTab === 'leaderboard' ? (
        <div className="panel-surface rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#F5F1E8]">
                Guildhall Standings
              </h2>
              <p className="text-xs text-[#9BA8C7]">
                Opt-in public rank cards synced on demand (display name and game stats only — never emails).
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-xs">
              {(
                [
                  { id: 'ladderTier', label: 'AI Ladder' },
                  { id: 'crownHexWins', label: 'Crown Hex Wins' },
                  { id: 'level', label: 'Account Level' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSortField(opt.id)}
                  className={`px-2.5 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                    sortField === opt.id
                      ? 'bg-[#F5B742]/20 border-[#F5B742] text-[#F5C758]'
                      : 'bg-[#0B0E1A]/60 border-white/10 text-[#9BA8C7]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="py-10 flex items-center justify-center gap-2 text-xs text-[#9BA8C7]">
              <Loader2 size={16} className="animate-spin text-[#F5B742]" />
              Loading standings...
            </div>
          ) : leaderboard.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#9BA8C7] border border-dashed border-white/12 rounded-xl space-y-1">
              <div className="font-semibold text-[#F5F1E8]">No commanders on the board yet</div>
              <div>Click <strong>Sync My Rank</strong> above to claim the first spot!</div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-[#9BA8C7] border-b border-white/10 font-mono text-[11px]">
                    <th className="py-2 pr-3">#</th>
                    <th className="py-2 pr-3">Commander</th>
                    <th className="py-2 pr-3 text-right">Level</th>
                    <th className="py-2 pr-3 text-right">AI Ladder</th>
                    <th className="py-2 pr-3 text-right">CH Wins</th>
                    <th className="py-2 pr-3 text-right">BC Wins</th>
                    <th className="py-2 text-right">RB Wave</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/6">
                  {leaderboard.map((row, idx) => {
                    const isMe = user?.uid === row.ownerId;
                    return (
                      <tr
                        key={row.ownerId}
                        className={isMe ? 'bg-[#F5B742]/10 text-[#F5F1E8]' : 'text-[#D2D8E4]'}
                      >
                        <td className="py-2.5 pr-3 font-mono font-bold text-[#F5B742]">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 pr-3 font-semibold">
                          {row.displayName} {isMe && <span className="text-[10px] text-[#7CECC2] font-mono">(You)</span>}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono tabular-nums">
                          Lv {row.level}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-[#7CE8FF]">
                          Tier {row.ladderTier}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-[#36D399]">
                          {row.crownHexWins}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-[#F5C758]">
                          {row.bannerClashWins}
                        </td>
                        <td className="py-2.5 text-right font-mono tabular-nums text-[#B8D7FF]">
                          {row.relicBlitzBestWave > 0 ? `W${row.relicBlitzBestWave}` : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {showPublish && (
            <form
              onSubmit={handlePublishBuild}
              className="panel-surface rounded-2xl p-4 sm:p-5 space-y-3 border border-[#7CE8FF]/40"
            >
              <div className="text-sm font-bold text-[#F5F1E8]">Publish a Squad Build Code</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  maxLength={48}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Build title (e.g., Ironfront Snipers)"
                  className="px-3 py-2 rounded-xl bg-[#0B0E1A] border border-white/15 text-xs text-[#F5F1E8] placeholder:text-[#7D8BA8]"
                  required
                />
                <select
                  value={game}
                  onChange={(e) => setGame(e.target.value as CommunityGameId)}
                  className="px-3 py-2 rounded-xl bg-[#0B0E1A] border border-white/15 text-xs text-[#F5F1E8]"
                >
                  <option value="crown-hex">Crown Hex</option>
                  <option value="banner-clash">Banner Clash</option>
                  <option value="relic-blitz">Relic Blitz</option>
                </select>
                <input
                  type="text"
                  maxLength={24}
                  value={modeTag}
                  onChange={(e) => setModeTag(e.target.value)}
                  placeholder="Mode tag (Ladder, Siege, Run)"
                  className="px-3 py-2 rounded-xl bg-[#0B0E1A] border border-white/15 text-xs text-[#F5F1E8] placeholder:text-[#7D8BA8]"
                />
              </div>
              <textarea
                rows={2}
                maxLength={3600}
                value={squadCode}
                onChange={(e) => setSquadCode(e.target.value)}
                placeholder="Paste exported Squad Code or formation blueprint here..."
                className="w-full px-3 py-2 rounded-xl bg-[#0B0E1A] border border-white/15 text-xs font-mono text-[#F5F1E8] placeholder:text-[#7D8BA8]"
                required
              />
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  maxLength={280}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional tactic notes (key items, positioning tip...)"
                  className="flex-1 px-3 py-2 rounded-xl bg-[#0B0E1A] border border-white/15 text-xs text-[#F5F1E8] placeholder:text-[#7D8BA8]"
                />
                <button
                  type="submit"
                  disabled={publishing}
                  className="retro-cta px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {publishing ? 'Publishing...' : 'Share Build'}
                </button>
              </div>
            </form>
          )}

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {(['all', 'crown-hex', 'banner-clash', 'relic-blitz'] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGameFilter(g)}
                className={`px-3 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                  gameFilter === g
                    ? 'bg-[#7CE8FF]/20 border-[#7CE8FF] text-[#7CE8FF]'
                    : 'bg-[#141A2E] border-white/10 text-[#9BA8C7]'
                }`}
              >
                {g === 'all' ? 'All Modes' : GAME_LABELS[g]}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="py-10 flex items-center justify-center gap-2 text-xs text-[#9BA8C7]">
              <Loader2 size={16} className="animate-spin text-[#7CE8FF]" />
              Loading shared builds...
            </div>
          ) : filteredBuilds.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#9BA8C7] border border-dashed border-white/12 rounded-xl space-y-1">
              <div className="font-semibold text-[#F5F1E8]">No shared builds yet</div>
              <div>Export a squad from Crown Hex or Banner Clash and click <strong>Publish Build</strong>!</div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filteredBuilds.map((b) => {
                const isOwner = user?.uid === b.ownerId;
                const voted = votedIds.has(b.id);
                return (
                  <div key={b.id} className="card-surface rounded-2xl p-4 space-y-2.5 flex flex-col justify-between">
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[10px] font-mono text-[#7CE8FF]">
                            {GAME_LABELS[b.game]} · {b.modeTag} · by {b.authorName}
                          </div>
                          <h3 className="text-sm font-bold text-[#F5F1E8] truncate">{b.title}</h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleUpvote(b.id)}
                          disabled={voted}
                          className={`px-2.5 py-1 rounded-lg border text-xs font-mono font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer disabled:cursor-default ${
                            voted
                              ? 'bg-[#36D399]/18 border-[#36D399]/45 text-[#7CECC2]'
                              : 'bg-[#141A2E] border-white/12 text-[#D2D8E4] hover:border-[#F5B742]/60'
                          }`}
                        >
                          <ThumbsUp size={11} />
                          {b.votes}
                        </button>
                      </div>
                      {b.notes && (
                        <p className="text-xs text-[#B4BECE] leading-relaxed">{b.notes}</p>
                      )}
                      <div className="px-2.5 py-1.5 rounded-lg bg-[#0B0E1A]/80 border border-white/8 font-mono text-[10px] text-[#9BA8C7] truncate">
                        {b.squadCode}
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleCopyCode(b.id, b.squadCode)}
                        className="px-3 py-1.5 rounded-lg bg-[#1D2542] hover:bg-[#273259] border border-[#7CE8FF]/40 text-xs font-semibold text-[#B8F0FF] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {copiedId === b.id ? <Check size={12} /> : <Copy size={12} />}
                        {copiedId === b.id ? 'Copied!' : 'Copy Squad Code'}
                      </button>
                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => handleDeleteBuild(b.id)}
                          className="p-1.5 rounded-lg bg-[#2B191D] hover:bg-[#3A2227] border border-[#F2645D]/35 text-[#FFA8A4] cursor-pointer"
                          aria-label={`Delete ${b.title}`}
                        >
                          <Trash2 size={13} />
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
  );
};
