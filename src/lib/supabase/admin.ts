import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getPublicEnv, isSupabaseConfigured } from "@/lib/env";

export function createAdminSupabaseClient() {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (
    !isSupabaseConfigured() ||
    !serviceRoleKey ||
    serviceRoleKey.includes("your-supabase-service-role-key")
  ) {
    return null;
  }

  const { supabaseUrl } = getPublicEnv();
  return createClient(supabaseUrl!, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
