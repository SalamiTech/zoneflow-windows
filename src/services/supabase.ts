import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "../lib/constants";

// The tray popover is a second webview sharing the same storage; only the main
// window refreshes tokens so two refresh loops don't race on the refresh token.
export const isTrayWindow = new URLSearchParams(window.location.search).get("tray") === "1";

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { autoRefreshToken: !isTrayWindow },
});
