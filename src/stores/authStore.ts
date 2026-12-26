import { create } from "zustand";
import type { User } from "@supabase/supabase-js";
import type { Profile } from "../types";
import { supabase } from "../services/supabase";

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
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        set({ user: session.user });
        await get().fetchProfile();
      }
      set({ initialized: true });

      authSubscription?.unsubscribe();
      authSubscription = supabase.auth.onAuthStateChange((_event, session) => {
        set({ user: session?.user ?? null });
        if (session?.user) {
          // Defer: calling Supabase inside this callback can deadlock the auth lock.
          setTimeout(() => get().fetchProfile(), 0);
        } else {
          set({ profile: null });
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
