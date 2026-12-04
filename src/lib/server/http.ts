import { NextResponse } from "next/server";

export function apiOk<T>(data: T, status: number = 200) {
  return NextResponse.json(
    {
      data,
      meta: { timestamp: new Date().toISOString() },
    },
    { status }
  );
}

export function apiError(
  status: number,
  code: string,
  message: string,
  details?: Array<{ field: string; issue: string }>
) {
  return NextResponse.json(
    {
      error: {
        code,
        message,
        ...(details ? { details } : {}),
      },
    },
    { status }
  );
}

export function mapRpcError(errMessage: string) {
  if (errMessage.includes("SESSION_CLOSED")) {
    return apiError(409, "SESSION_CLOSED", "Queue session is currently closed or paused.");
  }
  if (errMessage.includes("CAPACITY_REACHED")) {
    return apiError(409, "CAPACITY_REACHED", "This service queue has reached its active capacity.");
  }
  if (errMessage.includes("COUNTER_BUSY")) {
    return apiError(
      409,
      "COUNTER_BUSY",
      "Counter already has an active called or serving token. Complete or skip it first."
    );
  }
  if (errMessage.includes("COUNTER_NOT_OPEN")) {
    return apiError(409, "COUNTER_NOT_OPEN", "Counter must be open to call the next token.");
  }
  if (errMessage.includes("COUNTER_NOT_FOUND")) {
    return apiError(404, "COUNTER_NOT_FOUND", "Counter not found in this organization.");
  }
  if (errMessage.includes("SERVICE_NOT_FOUND")) {
    return apiError(404, "SERVICE_NOT_FOUND", "Active service not found in this organization.");
  }
  if (errMessage.includes("TOKEN_NOT_FOUND")) {
    return apiError(404, "TOKEN_NOT_FOUND", "Token not found in this organization.");
  }
  if (errMessage.includes("INVALID_STATE_TRANSITION")) {
    return apiError(
      409,
      "INVALID_STATE_TRANSITION",
      "Requested action is not valid for the token's current status."
    );
  }
  return apiError(500, "INTERNAL_ERROR", errMessage);
}
