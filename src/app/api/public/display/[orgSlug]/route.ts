import { apiError, apiOk } from "@/lib/server/http";
import { getPublicDisplayBoard } from "@/lib/server/queue-queries";

export async function GET(
  _request: Request,
  context: { params: Promise<{ orgSlug: string }> }
) {
  const { orgSlug } = await context.params;
  const result = await getPublicDisplayBoard(orgSlug);

  if (!result.configured) {
    return apiError(503, "SUPABASE_NOT_CONFIGURED", "Database service is not configured.");
  }
  if (!result.found) {
    return apiError(404, "ORG_NOT_FOUND", "Organization not found.");
  }

  return apiOk({
    organization: result.organization,
    sessionStatus: result.sessionStatus,
    currentlyServing: result.currentlyServing,
    upNext: result.upNext,
    recentlyCompleted: result.recentlyCompleted,
  });
}
