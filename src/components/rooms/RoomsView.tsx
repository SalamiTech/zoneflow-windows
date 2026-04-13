import { useState, useEffect } from "react";
import { useRoomStore } from "../../stores/roomStore";
import { useAuthStore } from "../../stores/authStore";
import { TimerRing } from "../timer/TimerRing";
import { modeColor, modeLabel } from "../../lib/theme";
import {
  Plus,
  LogIn,
  LogOut,
  Trash2,
  Play,
  Pause,
  RotateCcw,
  Copy,
  Check,
} from "lucide-react";
import type { TimerMode } from "../../types";

export function RoomsView() {
  const { currentRoom, members, loading, createRoom, joinRoom, leaveRoom, deleteRoom, startRoomTimer, pauseRoomTimer, resetRoomTimer } =
    useRoomStore();
  const user = useAuthStore((s) => s.user);
  const [view, setView] = useState<"lobby" | "room">("lobby");
  const [roomName, setRoomName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (currentRoom) setView("room");
    else setView("lobby");
  }, [currentRoom]);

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
    const code = await createRoom(roomName.trim(), 25 * 60, 5 * 60);
    if (code) setView("room");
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
        <div className="w-[260px] bg-zf-surface border-l border-zf-divider p-6">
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

          <h4 className="text-[10px] font-bold tracking-widest text-zf-text-secondary mb-3">
            MEMBERS ({members.length})
          </h4>
          <div className="space-y-2">
            {members.map((m) => (
              <div key={m.id} className="flex items-center gap-2 text-sm">
                <div className="w-2 h-2 rounded-full bg-zf-break" />
                <span>{m.profile?.display_name || "User"}</span>
                {m.user_id === currentRoom.host_id && (
                  <span className="text-[10px] text-zf-accent ml-auto">Host</span>
                )}
              </div>
            ))}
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

        {/* Create room */}
        <div className="bg-zf-surface rounded-xl p-6 mb-4">
          <h3 className="text-sm font-medium mb-3 flex items-center gap-2">
            <Plus size={16} className="text-zf-accent" />
            Create a Room
          </h3>
          <input
            type="text"
            value={roomName}
            onChange={(e) => setRoomName(e.target.value)}
            placeholder="Room name..."
            className="w-full bg-zf-bg border border-zf-divider rounded-lg px-4 py-2.5 text-sm text-white outline-none focus:border-zf-accent/50 mb-3"
          />
          <button
            onClick={handleCreate}
            disabled={!roomName.trim() || loading}
            className="w-full py-2.5 rounded-lg bg-zf-accent text-zf-bg text-sm font-medium disabled:opacity-30 transition-opacity"
          >
            {loading ? "Creating..." : "Create Room"}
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
      </div>
    </div>
  );
}
