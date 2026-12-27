import { create } from "zustand";
import { isAuthRetryableFetchError, type User } from "@supabase/supabase-js";
import type { Profile } from "../types";
import { supabase } from "../services/supabase";
import { SUPABASE_URL } from "../lib/constants";

/** supabase-js's default storage key; read only when the network is down at launch. */
const AUTH_STORAGE_KEY = `sb-${new URL(SUPABASE_URL).hostname.split(".")[0]}-auth-token`;

function storedSessionUser(): User | null {
  try {
    return (JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) ?? "null")?.user as User) ?? null;
  } catch {
    return null;
  }
}

interface AuthState {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  initialized: boolean;

  initialize: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string, displayName: string) => Promise<{ error: string | null }>;
  requestPasswordReset: (email: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  fetchProfile: () => Promise<void>;
  updateProfile: (updates: Partial<Profile>) => Promise<void>;
}

// initialize() may be called twice (React StrictMode, tray window); share one run
// and one auth listener.
let initPromise: Promise<void> | null = null;
let authSubscription: { unsubscribe: () => void } | null = null;

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  profile: null,
  loading: false,
  initialized: false,

  initialize: () => {
    initPromise ??= (async () => {
      const { data: { session }, error } = await supabase.auth.getSession();
      // An expired token that can't refresh because we're offline is not a sign-out:
      // supabase-js keeps the session and retries, so keep showing the user.
      const user =
        session?.user ?? (error && isAuthRetryableFetchError(error) ? storedSessionUser() : null);
      if (user) {
        set({ user });
        await get().fetchProfile();
      }
      set({ initialized: true });

      authSubscription?.unsubscribe();
      // Only SIGNED_OUT (emitted when the session is definitively gone) clears the user;
      // a null INITIAL_SESSION from a failed offline refresh is ignored.
      authSubscription = supabase.auth.onAuthStateChange((event, session) => {
        if (event === "SIGNED_OUT") {
          set({ user: null, profile: null });
        } else if (session?.user) {
          set({ user: session.user });
          // Defer: calling Supabase inside this callback can deadlock the auth lock.
          setTimeout(() => get().fetchProfile(), 0);
        }
      }).data.subscription;
    })();
    return initPromise;
  },

  signIn: async (email, password) => {
    set({ loading: true });
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    set({ loading: false });
    return { error: error?.message ?? null };
  },

  signUp: async (email, password, displayName) => {
    set({ loading: true });
    // The profile row (with display_name) is created by a DB trigger from user metadata.
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: "https://zoneflow.co/",
        data: { display_name: displayName },
      },
    });
    set({ loading: false });
    return { error: error?.message ?? null };
  },

  requestPasswordReset: async (email) => {
    set({ loading: true });
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: "https://zoneflow.co/auth/reset-password",
    });
    set({ loading: false });
    return { error: error?.message ?? null };
  },

  signOut: async () => {
    await supabase.auth.signOut();
    set({ user: null, profile: null });
  },

  fetchProfile: async () => {
    const { user } = get();
    if (!user) return;
    const { data } = await supabase.from("profiles").select("*").eq("id", user.id).single();
    if (!data) return;
    // daily_stats dates are bucketed server-side using profiles.timezone.
    if (!data.timezone) {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const { error } = await supabase.from("profiles").update({ timezone }).eq("id", user.id);
      if (!error) data.timezone = timezone;
    }
    set({ profile: data as Profile });
  },

  updateProfile: async (updates) => {
    const { user } = get();
    if (!user) return;
    await supabase.from("profiles").update(updates).eq("id", user.id);
    await get().fetchProfile();
  },
}));
