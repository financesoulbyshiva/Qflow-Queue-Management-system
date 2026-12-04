import { z } from "zod";
import { apiError, apiOk } from "@/lib/server/http";
import { getPublicTokenStatus } from "@/lib/server/queue-queries";

export async function GET(
  _request: Request,
  context: { params: Promise<{ tokenId: string }> }
) {
  const { tokenId } = await context.params;
  if (!z.string().uuid().safeParse(tokenId).success) {
    return apiError(422, "VALIDATION_ERROR", "Invalid token ID format.");
  }

  const result = await getPublicTokenStatus(tokenId);
  if (!result.configured) {
    return apiError(503, "SUPABASE_NOT_CONFIGURED", "Database service is not configured.");
  }
  if (!result.found) {
    return apiError(404, "NOT_FOUND", "Queue token not found.");
  }

  return apiOk(result.token);
}
