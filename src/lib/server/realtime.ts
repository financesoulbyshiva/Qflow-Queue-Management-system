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

  const sends: Array<Promise<unknown>> = [
    admin.channel(`org:${orgId}:display`).send({
      type: "broadcast",
      event: "queue:changed",
      payload,
    }),
    admin.channel(`org:${orgId}:staff`).send({
      type: "broadcast",
      event: "staff:sync",
      payload,
    }),
  ];

  if (tokenId) {
    sends.push(
      admin.channel(`token:${tokenId}`).send({
        type: "broadcast",
        event: "token:updated",
        payload: {
          tokenId,
          status: payload.status,
          updatedAt: payload.updatedAt,
        },
      })
    );
  }

  await Promise.allSettled(sends);
}
