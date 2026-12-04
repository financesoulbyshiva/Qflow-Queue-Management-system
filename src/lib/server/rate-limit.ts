import "server-only";
import { createHash } from "node:crypto";
import type { NextRequest } from "next/server";

interface BucketEntry {
  timestamps: number[];
}

const memoryBuckets = new Map<string, BucketEntry>();

export function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return request.headers.get("x-real-ip") ?? "unknown";
}

export function hashIp(ip: string): string {
  const salt = process.env.AUDIT_IP_SALT || "qflow-default-dev-salt";
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 24);
}

/**
 * Lightweight sliding-window limiter for public token routes.
 * Note: Per-instance fallback in serverless environments; production distributed store tracked in OPEN-004.
 */
export function checkSlidingRateLimit(
  key: string,
  maxRequests: number = 8,
  windowMs: number = 5 * 60 * 1000
): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const cutoff = now - windowMs;
  const existing = memoryBuckets.get(key)?.timestamps ?? [];
  const valid = existing.filter((ts) => ts > cutoff);

  if (valid.length >= maxRequests) {
    const oldest = valid[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    memoryBuckets.set(key, { timestamps: valid });
    return { allowed: false, retryAfterSeconds };
  }

  valid.push(now);
  memoryBuckets.set(key, { timestamps: valid });
  return { allowed: true, retryAfterSeconds: 0 };
}
