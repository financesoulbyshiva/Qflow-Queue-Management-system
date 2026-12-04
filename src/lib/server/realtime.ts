import "server-only";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export interface SanitizedQueueBroadcast {
  eventType: string;
  serviceId?: string;
  counterId?: string | null;
  tokenNumber?: string;
  status?: string;
  updatedAt: string;
}

async function sendBroadcast(
  admin: NonNullable<ReturnType<typeof createAdminSupabaseClient>>,
  channelName: string,
  event: string,
  payload: Record<string, unknown>
): Promise<void> {
  const ch = admin.channel(channelName);
  try {
    await ch.httpSend(event, payload);
  } finally {
    await admin.removeChannel(ch);
  }
}

/**
 * Emits strictly non-PII Supabase Realtime Broadcast signals so public trackers
 * and waiting-room displays refresh without exposing raw queue_tokens rows.
 */
export async function broadcastQueueUpdate(
  orgId: string,
  tokenId: string | null,
  payload: SanitizedQueueBroadcast
): Promise<void> {
  const admin = createAdminSupabaseClient();
  if (!admin) return;

  const sends: Array<Promise<void>> = [
    sendBroadcast(admin, `org:${orgId}:display`, "queue:changed", { ...payload }),
    sendBroadcast(admin, `org:${orgId}:staff`, "staff:sync", { ...payload }),
  ];

  if (tokenId) {
    sends.push(
      sendBroadcast(admin, `token:${tokenId}`, "token:updated", {
        tokenId,
        status: payload.status,
        updatedAt: payload.updatedAt,
      })
    );
  }

  await Promise.allSettled(sends);
}
