import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("server-only", () => ({}));

const mockAuthorizeOrgStaff = vi.fn();
const mockCreateAdminSupabaseClient = vi.fn();
const mockBroadcastQueueUpdate = vi.fn().mockResolvedValue(undefined);
const mockGetStaffDashboardSnapshot = vi.fn();

vi.mock("@/lib/server/auth", () => ({
  authorizeOrgStaff: mockAuthorizeOrgStaff,
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminSupabaseClient: mockCreateAdminSupabaseClient,
}));

vi.mock("@/lib/server/realtime", () => ({
  broadcastQueueUpdate: mockBroadcastQueueUpdate,
}));

vi.mock("@/lib/server/queue-queries", () => ({
  getStaffDashboardSnapshot: mockGetStaffDashboardSnapshot,
  getPublicOrgOverview: vi.fn(),
  getPublicTokenStatus: vi.fn(),
  getPublicDisplayBoard: vi.fn(),
}));

const ORG_A_ID = "11111111-1111-4111-8111-111111111111";
const ORG_B_ID = "22222222-2222-4222-8222-222222222222";
const COUNTER_1_ID = "33333333-3333-4333-8333-333333333301";
const COUNTER_2_ID = "33333333-3333-4333-8333-333333333302";
const TOKEN_ID = "44444444-4444-4444-8444-444444444401";
const SERVICE_ID = "55555555-5555-4555-8555-555555555501";

describe("API Security, Cross-Organization Isolation & Concurrency Handling", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("blocks unauthenticated requests to staff dashboard and call-next with 401", async () => {
    mockAuthorizeOrgStaff.mockResolvedValue({
      ok: false,
      status: 401,
      code: "UNAUTHORIZED",
      message: "Authentication required.",
    });

    const { GET: getDashboard } = await import(
      "@/app/api/staff/dashboard/route"
    );
    const dashRes = await getDashboard(
      new NextRequest(`http://localhost:3000/api/staff/dashboard?organizationId=${ORG_A_ID}`)
    );
    expect(dashRes.status).toBe(401);

    const { POST: callNext } = await import(
      "@/app/api/staff/counters/[counterId]/call-next/route"
    );
    const callRes = await callNext(
      new NextRequest(`http://localhost:3000/api/staff/counters/${COUNTER_1_ID}/call-next`, {
        method: "POST",
        body: JSON.stringify({ organizationId: ORG_A_ID }),
      }),
      { params: Promise.resolve({ counterId: COUNTER_1_ID }) }
    );
    expect(callRes.status).toBe(401);
  });

  it("blocks unauthorized cross-organization access with 403 FORBIDDEN", async () => {
    // Authenticated member of Org A attempting to access Org B
    mockAuthorizeOrgStaff.mockImplementation(async (requestedOrgId?: string) => {
      if (requestedOrgId === ORG_B_ID) {
        return {
          ok: false,
          status: 403,
          code: "FORBIDDEN",
          message: "You do not have access to this organization.",
        };
      }
      return {
        ok: true,
        userId: "user-org-a",
        userEmail: "staff@orga.org",
        organizationId: ORG_A_ID,
        role: "staff",
      };
    });

    const { GET: getDashboard } = await import(
      "@/app/api/staff/dashboard/route"
    );
    const dashRes = await getDashboard(
      new NextRequest(`http://localhost:3000/api/staff/dashboard?organizationId=${ORG_B_ID}`)
    );
    expect(dashRes.status).toBe(403);

    const { POST: transitionToken } = await import(
      "@/app/api/staff/tokens/[tokenId]/transition/route"
    );
    const transRes = await transitionToken(
      new NextRequest(`http://localhost:3000/api/staff/tokens/${TOKEN_ID}/transition`, {
        method: "POST",
        body: JSON.stringify({
          organizationId: ORG_B_ID,
          action: "complete",
        }),
      }),
      { params: Promise.resolve({ tokenId: TOKEN_ID }) }
    );
    expect(transRes.status).toBe(403);
    expect(mockCreateAdminSupabaseClient).not.toHaveBeenCalled();
  });

  it("handles concurrent Call Next requests cleanly without double-assigning a single token", async () => {
    mockAuthorizeOrgStaff.mockResolvedValue({
      ok: true,
      userId: "staff-1",
      userEmail: "staff@orga.org",
      organizationId: ORG_A_ID,
      role: "staff",
    });

    // Simulate atomic RPC: Counter 1 locks & claims the sole waiting token;
    // Counter 2 sees no unlocked waiting token (SKIP LOCKED) and returns empty.
    let tokenClaimed = false;
    const mockRpc = vi.fn(async (_fnName: string, params: { p_counter_id: string }) => {
      if (!tokenClaimed && params.p_counter_id === COUNTER_1_ID) {
        tokenClaimed = true;
        return {
          data: [
            {
              token_id: TOKEN_ID,
              session_id: "sess-1",
              service_id: SERVICE_ID,
              token_number: "A-001",
              priority_class: "standard",
              status: "called",
              rule_applied: "WEIGHTED_PRIORITY_SCORE",
              score: 5,
              explanation: "Selected A-001 (standard, base 0 + 5m wait = 5 pts).",
              called_at: new Date().toISOString(),
            },
          ],
          error: null,
        };
      }
      return { data: [], error: null };
    });

    mockCreateAdminSupabaseClient.mockReturnValue({ rpc: mockRpc });

    const { POST: callNext } = await import(
      "@/app/api/staff/counters/[counterId]/call-next/route"
    );

    const [res1, res2] = await Promise.all([
      callNext(
        new NextRequest(`http://localhost:3000/api/staff/counters/${COUNTER_1_ID}/call-next`, {
          method: "POST",
          body: JSON.stringify({ organizationId: ORG_A_ID }),
        }),
        { params: Promise.resolve({ counterId: COUNTER_1_ID }) }
      ),
      callNext(
        new NextRequest(`http://localhost:3000/api/staff/counters/${COUNTER_2_ID}/call-next`, {
          method: "POST",
          body: JSON.stringify({ organizationId: ORG_A_ID }),
        }),
        { params: Promise.resolve({ counterId: COUNTER_2_ID }) }
      ),
    ]);

    const json1 = await res1.json();
    const json2 = await res2.json();

    expect(res1.status).toBe(200);
    expect(res2.status).toBe(200);
    expect(json1.data.token?.tokenNumber).toBe("A-001");
    expect(json2.data.token).toBeNull();
  });

  it("maps COUNTER_BUSY and INVALID_STATE_TRANSITION RPC errors to HTTP 409", async () => {
    mockAuthorizeOrgStaff.mockResolvedValue({
      ok: true,
      userId: "staff-1",
      userEmail: "staff@orga.org",
      organizationId: ORG_A_ID,
      role: "staff",
    });

    mockCreateAdminSupabaseClient.mockReturnValue({
      rpc: vi.fn(async (fnName: string) => {
        if (fnName === "call_next_token_atomic") {
          return { data: null, error: { message: "COUNTER_BUSY" } };
        }
        return { data: null, error: { message: "INVALID_STATE_TRANSITION" } };
      }),
    });

    const { POST: callNext } = await import(
      "@/app/api/staff/counters/[counterId]/call-next/route"
    );
    const busyRes = await callNext(
      new NextRequest(`http://localhost:3000/api/staff/counters/${COUNTER_1_ID}/call-next`, {
        method: "POST",
        body: JSON.stringify({ organizationId: ORG_A_ID }),
      }),
      { params: Promise.resolve({ counterId: COUNTER_1_ID }) }
    );
    expect(busyRes.status).toBe(409);

    const { POST: transitionToken } = await import(
      "@/app/api/staff/tokens/[tokenId]/transition/route"
    );
    const conflictRes = await transitionToken(
      new NextRequest(`http://localhost:3000/api/staff/tokens/${TOKEN_ID}/transition`, {
        method: "POST",
        body: JSON.stringify({
          organizationId: ORG_A_ID,
          action: "complete",
        }),
      }),
      { params: Promise.resolve({ tokenId: TOKEN_ID }) }
    );
    expect(conflictRes.status).toBe(409);
  });

  it("rejects emergency priority spoofing on public check-in endpoint with 403", async () => {
    const { POST: publicCreate } = await import("@/app/api/public/tokens/route");
    const res = await publicCreate(
      new NextRequest("http://localhost:3000/api/public/tokens", {
        method: "POST",
        body: JSON.stringify({
          orgSlug: "city-care-clinic",
          serviceId: SERVICE_ID,
          priorityRequested: "emergency",
        }),
      })
    );

    expect(res.status).toBe(403);
    const json = await res.json();
    expect(json.error.code).toBe("FORBIDDEN");
  });

  it("rejects staff emergency token creation without a reason (422)", async () => {
    const { POST: staffCreate } = await import("@/app/api/staff/tokens/route");
    const res = await staffCreate(
      new NextRequest("http://localhost:3000/api/staff/tokens", {
        method: "POST",
        body: JSON.stringify({
          organizationId: ORG_A_ID,
          serviceId: SERVICE_ID,
          priorityClass: "emergency",
        }),
      })
    );

    expect(res.status).toBe(422);
    const json = await res.json();
    expect(json.error.code).toBe("VALIDATION_ERROR");
  });

  it("rejects visitor self-cancel when token is no longer waiting (409)", async () => {
    mockCreateAdminSupabaseClient.mockReturnValue({
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: { id: TOKEN_ID, organization_id: ORG_A_ID, status: "serving" },
              error: null,
            }),
          }),
        }),
      }),
    });

    const { POST: publicCancel } = await import(
      "@/app/api/public/tokens/[tokenId]/cancel/route"
    );
    const res = await publicCancel(
      new NextRequest(`http://localhost:3000/api/public/tokens/${TOKEN_ID}/cancel`, {
        method: "POST",
      }),
      { params: Promise.resolve({ tokenId: TOKEN_ID }) }
    );

    expect(res.status).toBe(409);
    const json = await res.json();
    expect(json.error.code).toBe("INVALID_STATE_TRANSITION");
  });
});
