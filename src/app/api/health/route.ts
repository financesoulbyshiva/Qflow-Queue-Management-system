import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/env";

export async function GET() {
  return NextResponse.json({
    data: {
      status: "ok",
      service: "qflow",
      supabaseConfigured: isSupabaseConfigured(),
    },
    meta: {
      timestamp: new Date().toISOString(),
    },
  });
}
