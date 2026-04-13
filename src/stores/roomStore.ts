import { create } from "zustand";
import type { FocusRoom, RoomMember, RoomSpotifySignal, SpotifyTrack } from "../types";
import { supabase } from "../services/supabase";
import { useAuthStore } from "./authStore";
import type { RealtimeChannel } from "@supabase/supabase-js";

interface RoomStoreState {
  currentRoom: FocusRoom | null;
  myRooms: FocusRoom[];
  members: RoomMember[];
  channel: RealtimeChannel | null;
  sharedSpotifyTrack: SpotifyTrack | null;
  lastSpotifySignal: RoomSpotifySignal | null;
  loading: boolean;

  createRoom: (name: string, focusDuration: number, breakDuration: number) => Promise<string | null>;
  joinRoom: (code: string) => Promise<{ error: string | null }>;
  leaveRoom: () => Promise<void>;
  deleteRoom: () => Promise<void>;
  startRoomTimer: () => Promise<void>;
  pauseRoomTimer: () => Promise<void>;
  skipRoomTimer: () => Promise<void>;
  resetRoomTimer: () => Promise<void>;
  fetchMyRooms: () => Promise<void>;
  rejoinMyRoom: (room: FocusRoom) => Promise<void>;
  deleteMyRoom: (roomId: string) => Promise<void>;
  subscribeToRoom: (roomId: string) => void;
  unsubscribe: () => void;
  fetchMembers: (roomId: string) => Promise<void>;
  setSharedSpotifyTrack: (track: SpotifyTrack | null) => void;
  broadcastSpotifySignal: (
    signal: Omit<RoomSpotifySignal, "sentAt" | "nonce">
  ) => Promise<void>;
  clearSharedSpotify: () => void;
}

export const useRoomStore = create<RoomStoreState>((set, get) => ({
  currentRoom: null,
  myRooms: [],
  members: [],
  channel: null,
  sharedSpotifyTrack: null,
  lastSpotifySignal: null,
  loading: false,

  createRoom: async (name, focusDuration, breakDuration) => {
    const user = useAuthStore.getState().user;
    if (!user) return null;
    set({ loading: true });

    const { data, error } = await supabase.from("focus_rooms").insert({
      host_id: user.id,
      name,
      focus_duration: focusDuration,
      break_duration: breakDuration,
      status: "waiting",
      current_mode: "focus",
    }).select().single();

    if (error || !data) {
      set({ loading: false });
      return null;
    }

    const room = data as FocusRoom;

    // Add host as member
    await supabase.from("room_members").insert({
      room_id: room.id,
      user_id: user.id,
      is_active: true,
    });

    set({ currentRoom: room, loading: false });
    await get().fetchMyRooms();
    get().subscribeToRoom(room.id);
    await get().fetchMembers(room.id);
    return room.code;
  },

  joinRoom: async (code) => {
    const user = useAuthStore.getState().user;
    if (!user) return { error: "Not signed in" };
    set({ loading: true });

    const { data: room } = await supabase
      .from("focus_rooms")
      .select("*")
      .eq("code", code.toUpperCase())
      .neq("status", "finished")
      .single();

    if (!room) {
      set({ loading: false });
      return { error: "Room not found" };
    }

    // Check if already a member
    const { data: existing } = await supabase
      .from("room_members")
      .select("id")
      .eq("room_id", room.id)
      .eq("user_id", user.id)
      .single();

    if (existing) {
      await supabase.from("room_members").update({ is_active: true, left_at: null }).eq("id", existing.id);
    } else {
      await supabase.from("room_members").insert({
        room_id: room.id,
        user_id: user.id,
        is_active: true,
      });
    }

    set({ currentRoom: room as FocusRoom, loading: false });
    get().subscribeToRoom(room.id);
    await get().fetchMembers(room.id);
    return { error: null };
  },

  leaveRoom: async () => {
    const user = useAuthStore.getState().user;
    const { currentRoom } = get();
    if (!user || !currentRoom) return;

    await supabase.from("room_members").update({
      is_active: false,
      left_at: new Date().toISOString(),
    }).eq("room_id", currentRoom.id).eq("user_id", user.id);

    get().unsubscribe();
    set({ currentRoom: null, members: [], sharedSpotifyTrack: null, lastSpotifySignal: null });
  },

  deleteRoom: async () => {
    const { currentRoom } = get();
    if (!currentRoom) return;

    await supabase.from("focus_rooms").update({
      status: "finished",
      ended_at: new Date().toISOString(),
    }).eq("id", currentRoom.id);

    get().unsubscribe();
    set({ currentRoom: null, members: [], sharedSpotifyTrack: null, lastSpotifySignal: null });
    await get().fetchMyRooms();
  },

  startRoomTimer: async () => {
    const { currentRoom } = get();
    if (!currentRoom) return;

    await supabase.from("focus_rooms").update({
      status: "active",
      timer_started_at: new Date().toISOString(),
      timer_remaining: null,
    }).eq("id", currentRoom.id);
  },

  pauseRoomTimer: async () => {
    const { currentRoom } = get();
    if (!currentRoom) return;

    // Calculate remaining time
    const startedAt = currentRoom.timer_started_at;
    if (!startedAt) return;
    const elapsed = Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000);
    const duration = currentRoom.current_mode === "focus"
      ? currentRoom.focus_duration
      : currentRoom.break_duration;
    const remaining = Math.max(0, duration - elapsed);

    await supabase.from("focus_rooms").update({
      timer_started_at: null,
      timer_remaining: remaining,
    }).eq("id", currentRoom.id);
  },

  skipRoomTimer: async () => {
    const { currentRoom } = get();
    if (!currentRoom) return;

    const nextMode = currentRoom.current_mode === "focus" ? "break" : "focus";
    const isActive = currentRoom.status === "active";

    await supabase.from("focus_rooms").update({
      current_mode: nextMode,
      status: isActive ? "active" : "waiting",
      timer_started_at: isActive ? new Date().toISOString() : null,
      timer_remaining: null,
    }).eq("id", currentRoom.id);
  },

  resetRoomTimer: async () => {
    const { currentRoom } = get();
    if (!currentRoom) return;

    await supabase.from("focus_rooms").update({
      status: "waiting",
      current_mode: "focus",
      timer_started_at: null,
      timer_remaining: null,
    }).eq("id", currentRoom.id);
  },

  fetchMyRooms: async () => {
    const user = useAuthStore.getState().user;
    if (!user) return;

    const { data } = await supabase
      .from("focus_rooms")
      .select("*")
      .eq("host_id", user.id)
      .neq("status", "finished")
      .order("created_at", { ascending: false });

    set({ myRooms: (data ?? []) as FocusRoom[] });
  },

  rejoinMyRoom: async (room) => {
    const user = useAuthStore.getState().user;
    if (!user) return;

    const { data: existing } = await supabase
      .from("room_members")
      .select("id")
      .eq("room_id", room.id)
      .eq("user_id", user.id)
      .single();

    if (existing) {
      await supabase
        .from("room_members")
        .update({ is_active: true, left_at: null })
        .eq("id", existing.id);
    } else {
      await supabase.from("room_members").insert({
        room_id: room.id,
        user_id: user.id,
        is_active: true,
      });
    }

    set({ currentRoom: room });
    get().subscribeToRoom(room.id);
    await get().fetchMembers(room.id);
  },

  deleteMyRoom: async (roomId) => {
    await supabase
      .from("focus_rooms")
      .update({ status: "finished", ended_at: new Date().toISOString() })
      .eq("id", roomId);
    set({ myRooms: get().myRooms.filter((room) => room.id !== roomId) });
  },

  subscribeToRoom: (roomId) => {
    get().unsubscribe();

    const channel = supabase
      .channel(`room:${roomId}`, {
        config: {
          broadcast: { self: false },
        },
      })
      .on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "focus_rooms",
        filter: `id=eq.${roomId}`,
      }, (payload) => {
        if (payload.new) {
          set({ currentRoom: payload.new as FocusRoom });
        }
      })
      .on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "room_members",
        filter: `room_id=eq.${roomId}`,
      }, () => {
        get().fetchMembers(roomId);
      })
      .on("broadcast", { event: "room-spotify" }, (event) => {
        const payload = event.payload as RoomSpotifySignal;
        set({
          lastSpotifySignal: payload,
          sharedSpotifyTrack: payload.track ?? get().sharedSpotifyTrack,
        });
      })
      .subscribe();

    set({ channel, sharedSpotifyTrack: null, lastSpotifySignal: null });
  },

  unsubscribe: () => {
    const { channel } = get();
    if (channel) {
      supabase.removeChannel(channel);
      set({ channel: null, sharedSpotifyTrack: null, lastSpotifySignal: null });
    }
  },

  fetchMembers: async (roomId) => {
    const { data } = await supabase
      .from("room_members")
      .select("*, profile:profiles(*)")
      .eq("room_id", roomId)
      .eq("is_active", true);

    if (data) {
      set({
        members: data.map((m: Record<string, unknown>) => ({
          ...m,
          profile: m.profile as RoomMember["profile"],
        })) as RoomMember[],
      });
    }
  },

  setSharedSpotifyTrack: (track) => {
    set({ sharedSpotifyTrack: track });
  },

  broadcastSpotifySignal: async (signal) => {
    const payload: RoomSpotifySignal = {
      ...signal,
      sentAt: new Date().toISOString(),
      nonce: Date.now() + Math.floor(Math.random() * 1000),
    };

    set({
      lastSpotifySignal: payload,
      sharedSpotifyTrack: payload.track ?? get().sharedSpotifyTrack,
    });

    const { channel } = get();
    if (!channel) return;
    await channel.send({
      type: "broadcast",
      event: "room-spotify",
      payload,
    });
  },

  clearSharedSpotify: () => {
    set({ sharedSpotifyTrack: null, lastSpotifySignal: null });
  },
}));
