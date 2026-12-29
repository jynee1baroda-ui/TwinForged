import React, { useMemo, useState } from 'react';
import { Archive, Cloud, FolderOpen, Plus, Save, ShieldCheck, Trash2, Users, X } from 'lucide-react';
import {
  BannerClashSaveData,
  CrownHexSaveData,
  SaveSlotEntry,
  createManualSave,
  deleteSaveSlot,
  loadAllSaveSlots,
  sortSaveSlots,
  writeSaveSlotSafe,
} from '../lib/storage';
import {
  CloudCoopRoomSummary,
  deleteCoopRoomFromCloud,
  listMySavedCoopRooms,
} from '../lib/coopPersistence';
import { sfx } from '../lib/audio';
import { usePlayer } from '../context/PlayerContext';

interface SaveLoadModalProps {
  mode: 'save' | 'load' | 'both';
  currentGameData?: CrownHexSaveData | BannerClashSaveData | null;
  onLoadSlot: (entry: SaveSlotEntry) => void;
  onResumeCoopRoom?: (room: CloudCoopRoomSummary) => void;
  onClose: () => void;
}

type Filter = 'all' | 'crown-hex' | 'banner-clash' | 'coop-double' | 'archive';

export const SaveLoadModal: React.FC<SaveLoadModalProps> = ({
  mode,
  currentGameData,
  onLoadSlot,
  onResumeCoopRoom,
  onClose,
}) => {
  const { user, syncSaveSlot, backupSaveSlot, deleteCloudSlot, refreshCloudSaves } = usePlayer();
  const [slots, setSlots] = useState<Record<string, SaveSlotEntry>>(() => loadAllSaveSlots());
  const [coopRooms, setCoopRooms] = useState<CloudCoopRoomSummary[]>([]);
  const [loadingCoop, setLoadingCoop] = useState(false);
  const [newSaveName, setNewSaveName] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [confirmOverwriteId, setConfirmOverwriteId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  React.useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [onClose]);

  React.useEffect(() => {
    if (!user) return;
    refreshCloudSaves()
      .then((merged) => {
        if (merged) setSlots({ ...merged });
      })
      .catch(() => {
        // keep local saves visible
      });
    setLoadingCoop(true);
    listMySavedCoopRooms()
      .then((rooms) => setCoopRooms(rooms))
      .catch(() => setCoopRooms([]))
      .finally(() => setLoadingCoop(false));
  }, [refreshCloudSaves, user]);

  const canSaveNew = (mode === 'save' || mode === 'both') && !!currentGameData;

  const flash = (kind: 'ok' | 'err', text: string) => {
    setFeedback({ kind, text });
    window.setTimeout(() => setFeedback(null), 2800);
  };

  const orderedSaves = useMemo(() => {
    if (filter === 'coop-double') return [];
    const sorted = sortSaveSlots(slots);
    return sorted.filter((entry) => {
      if (filter === 'crown-hex') return entry.game === 'crown-hex';
      if (filter === 'banner-clash') return entry.game === 'banner-clash';
      if (filter === 'archive') return !!entry.isArchive;
      return true;
    });
  }, [filter, slots]);

  const counts = useMemo(() => {
    const all = Object.values(slots);
    return {
      total: all.length,
      manual: all.filter((e) => !e.isAutosave && !e.isArchive).length,
      autos: all.filter((e) => !!e.isAutosave).length,
      archived: all.filter((e) => !!e.isArchive).length,
    };
  }, [slots]);

  const handleCreateNewSave = () => {
    if (!currentGameData) return;
    const res = createManualSave(newSaveName.trim(), currentGameData);
    if (!res.ok) {
      sfx.error();
      flash('err', res.error ?? 'Could not save right now.');
      return;
    }
    sfx.buy();
    setSlots({ ...res.slots });
    const createdEntry = res.slots[res.slotId];
    if (createdEntry) {
      syncSaveSlot(createdEntry);
      backupSaveSlot(createdEntry, 'manual');
    }
    setNewSaveName('');
    setConfirmOverwriteId(null);
    setConfirmDeleteId(null);
    flash(
      'ok',
      user
        ? `Saved "${res.label}" permanently to your cloud account.`
        : `Created local save "${res.label}". Sign in with Google to sync across devices.`
    );
  };

  const handleOverwrite = (entry: SaveSlotEntry) => {
    if (!currentGameData) return;
    if (confirmOverwriteId !== entry.slotId) {
      sfx.click();
      setConfirmOverwriteId(entry.slotId);
      setConfirmDeleteId(null);
      return;
    }
    const previousEntry = slots[entry.slotId];
    if (previousEntry) {
      backupSaveSlot(previousEntry, 'overwrite');
    }
    const res = writeSaveSlotSafe(entry.slotId, entry.label, currentGameData, {
      isAutosave: false,
      isArchive: false,
    });
    setConfirmOverwriteId(null);
    if (!res.ok) {
      sfx.error();
      flash('err', res.error ?? 'Could not update save.');
      return;
    }
    const nextEntry = res.slots[entry.slotId];
    if (nextEntry) syncSaveSlot(nextEntry);
    sfx.buy();
    setSlots({ ...res.slots });
    flash('ok', `Updated "${entry.label}" (previous copy backed up).`);
  };

  const handleDelete = (entry: SaveSlotEntry) => {
    if (confirmDeleteId !== entry.slotId) {
      sfx.click();
      setConfirmDeleteId(entry.slotId);
      setConfirmOverwriteId(null);
      return;
    }
    sfx.click();
    const updated = deleteSaveSlot(entry.slotId);
    deleteCloudSlot(entry.slotId);
    setSlots({ ...updated });
    setConfirmDeleteId(null);
    flash('ok', `Removed "${entry.label}".`);
  };

  const handleLoad = (entry: SaveSlotEntry) => {
    sfx.merge();
    onLoadSlot(entry);
    onClose();
  };

  const formatTimestamp = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const showCoopRooms = filter === 'all' || filter === 'coop-double';
  const visibleCoopRooms = showCoopRooms ? coopRooms : [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Save & Load"
      onClick={onClose}
      className="fixed inset-0 z-50 overlay-scrim flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl modal-frame rounded-2xl p-6 space-y-4 anim-toast-in max-h-[88vh] flex flex-col"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 shrink-0">
          <div>
            <div className="text-xs font-medium text-[#F5B742] mb-0.5 flex items-center gap-1.5">
              <ShieldCheck size={13} className="text-[#36D399]" />
              Protected Save Vault · {counts.total + coopRooms.length} saved
            </div>
            <h2 className="font-display text-3xl font-semibold text-[#F2EEE4] leading-none">
              {mode === 'save' ? 'Save Match' : mode === 'load' ? 'Load Match' : 'Save & Load'}
            </h2>
            <p className="text-xs text-[#9BA8C7] mt-1">
              Unlimited manual saves. Solo &amp; 2v2 Co-op rooms autosave automatically every round and archive previous solo runs.
            </p>
          </div>
          <button
            onClick={() => { sfx.click(); onClose(); }}
            className="p-2 rounded-lg bg-[#141A2E] border border-[#2C375E] text-[#9BA8C7] hover:text-[#F2EEE4] hover:border-[#F5B742]/50 transition-colors cursor-pointer shrink-0"
            aria-label="Close save modal"
          >
            <X size={16} />
          </button>
        </div>

        {/* New Manual Save Bar */}
        {canSaveNew && (
          <div className="panel-surface rounded-xl p-3.5 flex flex-col sm:flex-row gap-2.5 shrink-0">
            <input
              type="text"
              value={newSaveName}
              onChange={(e) => setNewSaveName(e.target.value)}
              maxLength={20}
              placeholder="Optional save name (e.g. Boss Build)..."
              className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#0B0E1A] border border-white/12 text-xs text-[#F2EEE4] placeholder:text-[#5F6E8E] focus:outline-none focus:border-[#F5B742]"
            />
            <button
              onClick={handleCreateNewSave}
              className="px-4 py-2 rounded-lg retro-cta text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus size={14} />
              Save as New Slot
            </button>
          </div>
        )}

        {feedback && (
          <div
            className={`text-xs font-medium rounded-lg px-3 py-2 border shrink-0 ${
              feedback.kind === 'ok'
                ? 'text-[#7CECC2] bg-[#36D399]/10 border-[#36D399]/35'
                : 'text-[#FFA8A4] bg-[#F2645D]/12 border-[#F2645D]/40'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-1 p-1 panel-surface rounded-lg text-xs">
            {(
              [
                { id: 'all', label: `All (${counts.total + coopRooms.length})` },
                { id: 'crown-hex', label: 'Crown Hex' },
                { id: 'banner-clash', label: 'Banner Clash' },
                { id: 'coop-double', label: `2v2 Co-op (${coopRooms.length})` },
                { id: 'archive', label: `Archived (${counts.archived})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                onClick={() => { sfx.click(); setFilter(f.id); }}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  filter === f.id
                    ? 'bg-[#F5B742] text-[#11141B]'
                    : 'text-[#9BA8C7] hover:text-[#F2EEE4]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <div className="text-[11px] font-mono text-[#7D8BA8] tabular-nums">
            {counts.autos} Auto · {counts.manual} Manual · {coopRooms.length} Co-op
          </div>
        </div>

        {/* Save List */}
        <div className="space-y-2 overflow-y-auto pr-1 flex-1 min-h-[160px]">
          {/* Cloud-Saved 2v2 Co-op Rooms */}
          {loadingCoop && showCoopRooms && (
            <div className="text-xs text-[#9BA8C7] px-3 py-2 flex items-center gap-2">
              <Cloud size={13} className="text-[#7CE8FF]" />
              Checking saved 2v2 Co-op cloud rooms...
            </div>
          )}
          {visibleCoopRooms.map((room) => {
            const isHost = user?.uid === room.hostId;
            const coopKey = `coop_${room.roomCode}`;
            const isConfirmDelete = confirmDeleteId === coopKey;
            const partnerText = isHost
              ? room.guestName
                ? `with ${room.guestName}`
                : room.isAiPartner
                ? 'with AI Partner'
                : 'waiting for friend'
              : `with ${room.hostName}`;
            const updatedIso = new Date(room.updatedAtMs).toISOString();

            return (
              <div
                key={coopKey}
                className="card-surface rounded-xl p-3.5 border border-[#7CE8FF]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[#F2EEE4] inline-flex items-center gap-1.5">
                      <Users size={13} className="text-[#7CE8FF] shrink-0" />
                      <span className="font-mono text-[#F5B742]">{room.roomCode}</span>
                    </span>
                    <span className="text-[11px] font-medium text-[#7CE8FF] shrink-0">
                      2v2 Co-op
                    </span>
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-[#36D399] inline-flex items-center gap-1 shrink-0">
                      <Cloud size={10} />
                      Cloud Auto
                    </span>
                  </div>
                  <div className="text-xs font-mono text-[#9BA8C7] tabular-nums mt-0.5 truncate">
                    Round {room.round} · {room.teamHp}/{room.maxTeamHp} HP · {room.wins}W–{room.losses}L · {partnerText} · {formatTimestamp(updatedIso)}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {onResumeCoopRoom && (
                    <button
                      type="button"
                      onClick={() => {
                        sfx.merge();
                        onResumeCoopRoom(room);
                        onClose();
                      }}
                      className="px-3 py-1.5 rounded-lg retro-cta text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <FolderOpen size={12} />
                      Resume
                    </button>
                  )}
                  {isHost && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!isConfirmDelete) {
                          sfx.click();
                          setConfirmDeleteId(coopKey);
                          setConfirmOverwriteId(null);
                          return;
                        }
                        sfx.click();
                        void deleteCoopRoomFromCloud(room.roomCode)
                          .then(() => {
                            setCoopRooms((prev) => prev.filter((r) => r.roomCode !== room.roomCode));
                            setConfirmDeleteId(null);
                            flash('ok', `Deleted saved room ${room.roomCode}.`);
                          })
                          .catch(() => flash('err', 'Could not delete saved co-op room right now.'));
                      }}
                      className={`px-2 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer ${
                        isConfirmDelete
                          ? 'bg-[#F2645D] border-[#F2645D] text-white'
                          : 'bg-[#141A2E] border-[#2C375E] text-[#9BA8C7] hover:text-[#F2645D] hover:border-[#F2645D]/50'
                      }`}
                      title={isConfirmDelete ? 'Click again to delete permanently' : `Delete room ${room.roomCode}`}
                    >
                      <Trash2 size={13} />
                      {isConfirmDelete ? 'Confirm' : null}
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {orderedSaves.length === 0 && visibleCoopRooms.length === 0 ? (
            <div className="card-surface rounded-xl p-6 text-center space-y-1">
              <div className="text-sm font-semibold text-[#D2D8E4]">No saves in this view yet</div>
              <div className="text-xs text-[#7D8BA8]">
                {filter === 'coop-double'
                  ? user
                    ? 'Host or join a Live 2v2 Double Board game and your progress will autosave here every round.'
                    : 'Sign in with Google and start a Live 2v2 Co-op room to save progress across sessions.'
                  : canSaveNew
                  ? 'Click "Save as New Slot" above to store your current run permanently.'
                  : 'Start playing any arena and your progress will autosave automatically.'}
              </div>
            </div>
          ) : (
            orderedSaves.map((entry) => {
              const canOverwrite = canSaveNew && !entry.isAutosave;
              const isConfirmOverwrite = confirmOverwriteId === entry.slotId;
              const isConfirmDelete = confirmDeleteId === entry.slotId;

              return (
                <div
                  key={entry.slotId}
                  className="card-surface rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-[#F2EEE4] truncate">
                        {entry.label}
                      </span>
                      <span className="text-[11px] font-medium text-[#F5B742] shrink-0">
                        {entry.game === 'crown-hex' ? 'Crown Hex' : 'Banner Clash'}
                      </span>
                      {entry.isAutosave && (
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-[#36D399] shrink-0">
                          Auto
                        </span>
                      )}
                      {entry.isArchive && (
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-[#9BA8C7] inline-flex items-center gap-1 shrink-0">
                          <Archive size={10} />
                          Archived
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-mono text-[#9BA8C7] tabular-nums mt-0.5 truncate">
                      {entry.summary} · {formatTimestamp(entry.savedAt)}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {canOverwrite && (
                      <button
                        onClick={() => handleOverwrite(entry)}
                        className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                          isConfirmOverwrite
                            ? 'bg-[#F5B742] border-[#F5B742] text-[#11141B]'
                            : 'bg-[#F5B742]/15 hover:bg-[#F5B742]/25 border-[#F5B742]/50 text-[#FFCB63]'
                        }`}
                      >
                        <Save size={12} />
                        {isConfirmOverwrite ? 'Confirm' : 'Replace'}
                      </button>
                    )}
                    <button
                      onClick={() => handleLoad(entry)}
                      className="px-3 py-1.5 rounded-lg retro-cta text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <FolderOpen size={12} />
                      Load
                    </button>
                    <button
                      onClick={() => handleDelete(entry)}
                      className={`px-2 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer ${
                        isConfirmDelete
                          ? 'bg-[#F2645D] border-[#F2645D] text-white'
                          : 'bg-[#141A2E] border-[#2C375E] text-[#9BA8C7] hover:text-[#F2645D] hover:border-[#F2645D]/50'
                      }`}
                      title={isConfirmDelete ? 'Click again to delete permanently' : `Delete ${entry.label}`}
                    >
                      <Trash2 size={13} />
                      {isConfirmDelete ? 'Confirm' : null}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
