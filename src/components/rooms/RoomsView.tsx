import { useState, useEffect } from "react";
import { useRoomStore } from "../../stores/roomStore";
import { useAuthStore } from "../../stores/authStore";
import { useSettingsStore } from "../../stores/settingsStore";
import { TimerRing } from "../timer/TimerRing";
import { RoomSpotifyPanel } from "./RoomSpotifyPanel";
import { modeColor, modeLabel } from "../../lib/theme";
import {
  Plus,
  LogIn,
  LogOut,
  Trash2,
  Play,
  Pause,
  SkipForward,
  RotateCcw,
  Copy,
  Check,
  X,
  SlidersHorizontal,
  Users,
  Clock3,
  Flame,
} from "lucide-react";
import type { TimerMode } from "../../types";

export function RoomsView() {
  const {
    currentRoom,
    myRooms,
    members,
    loading,
    createRoom,
    joinRoom,
    leaveRoom,
    deleteRoom,
    startRoomTimer,
    pauseRoomTimer,
    skipRoomTimer,
    resetRoomTimer,
    fetchMyRooms,
    rejoinMyRoom,
    deleteMyRoom,
  } =
    useRoomStore();
  const user = useAuthStore((s) => s.user);
  const spotifyEnabled = useSettingsStore((s) => s.settings.spotifyEnabled);
  const [view, setView] = useState<"lobby" | "room">("lobby");
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createPreset, setCreatePreset] = useState<"classic" | "deep" | "sprint" | "custom">("classic");
  const [roomName, setRoomName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [customFocusMinutes, setCustomFocusMinutes] = useState(25);
  const [customBreakMinutes, setCustomBreakMinutes] = useState(5);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (currentRoom) setView("room");
    else setView("lobby");
  }, [currentRoom]);

  useEffect(() => {
    if (user) fetchMyRooms();
  }, [user, fetchMyRooms]);

  if (!user) {
    return (
      <div className="flex items-center justify-center h-full text-zf-text-secondary">
        Sign in to use Focus Rooms
      </div>
    );
  }

  const isHost = currentRoom?.host_id === user.id;

  const handleCreate = async () => {
    if (!roomName.trim()) return;
    const presets = {
      classic: { focus: 25, break: 5 },
      deep: { focus: 50, break: 10 },
      sprint: { focus: 15, break: 3 },
      custom: { focus: customFocusMinutes, break: customBreakMinutes },
    };
    const selected = presets[createPreset];
    const code = await createRoom(
      roomName.trim(),
      selected.focus * 60,
      selected.break * 60
    );
    if (code) {
      setCreateModalOpen(false);
      setView("room");
    }
  };

  const handleJoin = async () => {
    if (!joinCode.trim()) return;
    setError("");
    const result = await joinRoom(joinCode.trim());
    if (result.error) setError(result.error);
  };

  const handleCopyCode = () => {
    if (currentRoom) {
      navigator.clipboard.writeText(currentRoom.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (view === "room" && currentRoom) {
    const mode = currentRoom.current_mode as TimerMode;
    const color = modeColor(mode);
    const isActive = currentRoom.status === "active" && currentRoom.timer_started_at;

    // Calculate remaining time for room
    let timeRemaining = currentRoom.focus_duration;
    if (currentRoom.timer_remaining != null) {
      timeRemaining = currentRoom.timer_remaining;
    } else if (currentRoom.timer_started_at) {
      const elapsed = Math.floor((Date.now() - new Date(currentRoom.timer_started_at).getTime()) / 1000);
      const total = mode === "focus" ? currentRoom.focus_duration : currentRoom.break_duration;
      timeRemaining = Math.max(0, total - elapsed);
    }

    const total = mode === "focus" ? currentRoom.focus_duration : currentRoom.break_duration;
    const progress = total > 0 ? 1 - timeRemaining / total : 0;
    const mm = Math.floor(timeRemaining / 60).toString().padStart(2, "0");
    const ss = (timeRemaining % 60).toString().padStart(2, "0");
    const groupSessions = members.reduce(
      (sum, member) => sum + (member.profile?.total_sessions ?? 0),
      0
    );
    const groupFocusMinutes = members.reduce(
      (sum, member) => sum + (member.profile?.total_focus_minutes ?? 0),
      0
    );

    return (
      <div className="flex h-full">
        <div className="flex-1 flex flex-col items-center justify-center gap-6 p-6">
          <div className="text-[10px] font-bold tracking-[0.3em] font-mono uppercase" style={{ color }}>
            {modeLabel(mode)}
          </div>

          <TimerRing progress={progress} mode={mode} size={180}>
            <span className="text-4xl font-light font-mono tabular-nums" style={{ color }}>
              {mm}:{ss}
            </span>
          </TimerRing>

          {isHost && (
            <div className="flex items-center gap-3">
              <button onClick={resetRoomTimer} className="p-3 rounded-full text-zf-text-secondary hover:text-white hover:bg-zf-surface-light">
                <RotateCcw size={20} />
              </button>
              <button onClick={skipRoomTimer} className="p-3 rounded-full text-zf-text-secondary hover:text-white hover:bg-zf-surface-light">
                <SkipForward size={20} />
              </button>
              <button
                onClick={isActive ? pauseRoomTimer : startRoomTimer}
                className="p-4 rounded-full"
                style={{ backgroundColor: color, color: "#07090F" }}
              >
                {isActive ? <Pause size={24} /> : <Play size={24} />}
              </button>
            </div>
          )}

          <div className="flex items-center gap-2">
            <button onClick={leaveRoom} className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm text-zf-text-secondary hover:text-white hover:bg-zf-surface-light">
              <LogOut size={16} /> Leave
            </button>
            {isHost && (
              <button onClick={deleteRoom} className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm text-zf-danger hover:bg-zf-surface-light">
                <Trash2 size={16} /> End Room
              </button>
            )}
          </div>
        </div>

        {/* Members panel */}
        <div className="w-[260px] bg-zf-surface border-l border-zf-divider p-6 overflow-y-auto">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-medium">{currentRoom.name}</h3>
            <button
              onClick={handleCopyCode}
              className="flex items-center gap-1.5 px-2 py-1 rounded text-xs bg-zf-surface-light text-zf-text-secondary hover:text-white"
            >
              {copied ? <Check size={12} /> : <Copy size={12} />}
              {currentRoom.code}
            </button>
          </div>

          <h4 className="text-[10px] font-bold tracking-widest text-zf-text-secondary mb-2">
            GROUP STATS
          </h4>
          <div className="grid grid-cols-3 gap-2 mb-4">
            <RoomStatCard icon={<Users size={12} />} label="Members" value={`${members.length}`} />
            <RoomStatCard icon={<Flame size={12} />} label="Sessions" value={`${groupSessions}`} />
            <RoomStatCard icon={<Clock3 size={12} />} label="Focus" value={`${groupFocusMinutes}m`} />
          </div>

          <h4 className="text-[10px] font-bold tracking-widest text-zf-text-secondary mb-3">
            MEMBERS ({members.length})
          </h4>
          <div className="space-y-2">
            {members.map((m) => (
              <div key={m.id} className="flex items-center gap-2 text-sm bg-zf-surface-light rounded-lg px-2 py-1.5">
                <div className="w-8 h-8 rounded-full bg-zf-bg border border-zf-divider flex items-center justify-center text-[11px] font-semibold">
                  {getInitials(m.profile?.display_name || "User")}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="truncate">{m.profile?.display_name || "User"}</div>
                  <div className="text-[10px] text-zf-text-secondary">
                    Score {m.profile?.focus_score ?? 0}
                  </div>
                </div>
                <span className="w-2 h-2 rounded-full bg-zf-break" />
                {m.user_id === currentRoom.host_id && (
                  <span className="text-[10px] text-zf-accent">Host</span>
                )}
              </div>
            ))}
          </div>

          <div className="mt-4">
            <h4 className="text-[10px] font-bold tracking-widest text-zf-text-secondary mb-2">
              NOW LISTENING
            </h4>
            {spotifyEnabled ? (
              <RoomSpotifyPanel isHost={Boolean(isHost)} />
            ) : (
              <div className="text-xs text-zf-text-secondary bg-zf-surface-light rounded-lg px-3 py-2">
                Enable Spotify in Settings to share a room soundtrack.
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Lobby view
  return (
    <div className="p-6 h-full overflow-y-auto">
      <div className="max-w-md mx-auto">
        <h1 className="text-xl font-bold mb-6">Focus Rooms</h1>

        {/* My rooms */}
        {myRooms.length > 0 && (
          <div className="bg-zf-surface rounded-xl p-6 mb-4">
            <h3 className="text-sm font-medium mb-3">My Rooms</h3>
            <div className="space-y-2">
              {myRooms.map((room) => (
                <div key={room.id} className="bg-zf-surface-light rounded-lg px-3 py-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-sm font-medium">{room.name}</div>
                      <div className="text-[10px] text-zf-text-secondary uppercase tracking-wider">
                        {room.status} • {room.code}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => rejoinMyRoom(room)}
                        className="text-xs text-zf-accent"
                      >
                        Rejoin
                      </button>
                      <button
                        onClick={() => deleteMyRoom(room.id)}
                        className="text-xs text-zf-danger"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Create room */}
        <div className="bg-zf-surface rounded-xl p-6 mb-4">
          <h3 className="text-sm font-medium mb-3 flex items-center gap-2">
            <Plus size={16} className="text-zf-accent" />
            Create a Room
          </h3>
          <button
            onClick={() => setCreateModalOpen(true)}
            disabled={loading}
            className="w-full py-2.5 rounded-lg bg-zf-accent text-zf-bg text-sm font-medium disabled:opacity-30 transition-opacity"
          >
            {loading ? "Creating..." : "Open Room Builder"}
          </button>
        </div>

        {/* Join room */}
        <div className="bg-zf-surface rounded-xl p-6">
          <h3 className="text-sm font-medium mb-3 flex items-center gap-2">
            <LogIn size={16} className="text-zf-break" />
            Join a Room
          </h3>
          <input
            type="text"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            placeholder="Enter room code (e.g., FF-TIGER-42)"
            className="w-full bg-zf-bg border border-zf-divider rounded-lg px-4 py-2.5 text-sm text-white outline-none focus:border-zf-accent/50 mb-3 font-mono"
          />
          {error && <p className="text-xs text-zf-danger mb-2">{error}</p>}
          <button
            onClick={handleJoin}
            disabled={!joinCode.trim() || loading}
            className="w-full py-2.5 rounded-lg bg-zf-break text-zf-bg text-sm font-medium disabled:opacity-30 transition-opacity"
          >
            {loading ? "Joining..." : "Join Room"}
          </button>
        </div>

        <div className="bg-zf-surface rounded-xl p-6 mt-4">
          <h3 className="text-sm font-medium mb-3">How it works</h3>
          <ol className="space-y-2 text-xs text-zf-text-secondary">
            <li>1. Create a room and share the code with your team.</li>
            <li>2. Start the session timer when everyone is ready.</li>
            <li>3. Rejoin later from My Rooms and keep momentum.</li>
          </ol>
        </div>
      </div>

      {createModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-6">
          <div className="w-full max-w-md bg-zf-surface border border-zf-divider rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold">Create Room</h3>
              <button onClick={() => setCreateModalOpen(false)} className="text-zf-text-secondary hover:text-white">
                <X size={16} />
              </button>
            </div>

            <input
              type="text"
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              placeholder="Room name..."
              className="w-full bg-zf-bg border border-zf-divider rounded-lg px-4 py-2.5 text-sm text-white outline-none focus:border-zf-accent/50 mb-3"
            />

            <div className="grid grid-cols-2 gap-2 mb-3">
              {[
                { id: "classic", label: "Classic", detail: "25 / 5" },
                { id: "deep", label: "Deep Work", detail: "50 / 10" },
                { id: "sprint", label: "Sprint", detail: "15 / 3" },
                { id: "custom", label: "Custom", detail: "Set manually" },
              ].map((preset) => (
                <button
                  key={preset.id}
                  onClick={() => setCreatePreset(preset.id as typeof createPreset)}
                  className={`rounded-lg border px-3 py-2 text-left ${
                    createPreset === preset.id
                      ? "border-zf-accent/60 bg-zf-accent/10 text-zf-accent"
                      : "border-zf-divider bg-zf-surface-light text-zf-text-secondary"
                  }`}
                >
                  <div className="text-sm font-medium">{preset.label}</div>
                  <div className="text-[10px]">{preset.detail}</div>
                </button>
              ))}
            </div>

            {createPreset === "custom" && (
              <div className="grid grid-cols-2 gap-2 mb-3">
                <label className="text-xs">
                  <span className="block mb-1 text-zf-text-secondary">Focus (min)</span>
                  <input
                    type="number"
                    min={5}
                    max={180}
                    value={customFocusMinutes}
                    onChange={(e) => setCustomFocusMinutes(Number(e.target.value))}
                    className="w-full bg-zf-bg border border-zf-divider rounded-lg px-3 py-2 text-sm text-white outline-none"
                  />
                </label>
                <label className="text-xs">
                  <span className="block mb-1 text-zf-text-secondary">Break (min)</span>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={customBreakMinutes}
                    onChange={(e) => setCustomBreakMinutes(Number(e.target.value))}
                    className="w-full bg-zf-bg border border-zf-divider rounded-lg px-3 py-2 text-sm text-white outline-none"
                  />
                </label>
              </div>
            )}

            <button
              onClick={handleCreate}
              disabled={!roomName.trim() || loading}
              className="w-full py-2.5 rounded-lg bg-zf-accent text-zf-bg text-sm font-medium disabled:opacity-30 transition-opacity flex items-center justify-center gap-2"
            >
              <SlidersHorizontal size={14} />
              {loading ? "Creating..." : "Create Room"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return `${parts[0].slice(0, 1)}${parts[1].slice(0, 1)}`.toUpperCase();
}

function RoomStatCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-lg bg-zf-surface-light px-2 py-2 text-center">
      <div className="flex items-center justify-center text-zf-accent mb-1">{icon}</div>
      <div className="text-[9px] text-zf-text-secondary">{label}</div>
      <div className="text-xs font-mono font-semibold">{value}</div>
    </div>
  );
}
