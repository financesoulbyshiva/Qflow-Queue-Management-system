import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";

function loadEnvLocal() {
  const envPath = resolve(process.cwd(), ".env.local");
  if (!existsSync(envPath)) return false;

  const content = readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    const val = line.slice(eqIndex + 1).trim().replace(/^["']|["']$/g, "");
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
  return true;
}

async function main() {
  const hasEnvFile = loadEnvLocal();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey || url.includes("your-project-ref")) {
    console.log(
      JSON.stringify(
        {
          ok: false,
          status: "NOT_CONFIGURED",
          hasEnvFile,
          message:
            "Supabase credentials are not configured in .env.local. Copy .env.example to .env.local and add NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY.",
        },
        null,
        2
      )
    );
    process.exitCode = 1;
    return;
  }

  // Verify anon key rejects unauthenticated reads on protected table (RLS check)
  const anonClient = createClient(url, anonKey);
  const { data: anonData, error: anonError } = await anonClient
    .from("organizations")
    .select("id")
    .limit(1);

  const rlsBlockingAnon = Boolean(anonError) || (anonData?.length ?? 0) === 0;

  if (!serviceKey || serviceKey.includes("your-supabase-service-role-key")) {
    console.log(
      JSON.stringify(
        {
          ok: false,
          status: "PARTIAL_CONFIG",
          rlsBlockingAnon,
          message:
            "Anon client connected, but SUPABASE_SERVICE_ROLE_KEY is missing in .env.local for server CRUD verification.",
        },
        null,
        2
      )
    );
    process.exitCode = 1;
    return;
  }

  // Verify service_role CRUD roundtrip on organizations (creates & deletes a temporary test row)
  const adminClient = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const testSlug = `qflow-healthcheck-${Date.now()}`;
  const { data: created, error: createErr } = await adminClient
    .from("organizations")
    .insert({
      name: "QFLOW Connectivity Check",
      slug: testSlug,
      org_type: "other",
    })
    .select("id, slug")
    .single();

  if (createErr || !created) {
    console.error("Database INSERT failed:", createErr?.message ?? "Unknown error");
    process.exitCode = 1;
    return;
  }

  const { data: fetched, error: readErr } = await adminClient
    .from("organizations")
    .select("id, slug")
    .eq("id", created.id)
    .single();

  const { error: deleteErr } = await adminClient
    .from("organizations")
    .delete()
    .eq("id", created.id);

  if (readErr || deleteErr || !fetched) {
    console.error("Database READ/DELETE failed:", readErr?.message || deleteErr?.message);
    process.exitCode = 1;
    return;
  }

  console.log(
    JSON.stringify(
      {
        ok: true,
        status: "VERIFIED",
        rlsBlockingAnon,
        crudRoundtrip: "INSERT -> SELECT -> DELETE succeeded",
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
