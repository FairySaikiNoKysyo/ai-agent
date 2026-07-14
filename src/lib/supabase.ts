import { createClient } from "@supabase/supabase-js";

// Service-role client. BYPASSES RLS — server-side only (route handlers).
// The browser never talks to Supabase directly in this project; all DB access
// goes through the agent's tools on the server, scoped by session_id.
export function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
