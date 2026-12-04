"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Megaphone } from "lucide-react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { Badge } from "@/components/ui/Badge";

export interface DisplayBoardSnapshot {
  organization: { id: string; name: string; slug: string };
  sessionStatus: string;
  currentlyServing: Array<{
    counterId: string;
    counterName: string;
    counterCode: string;
    tokenNumber: string;
    status: string;
    priorityClass: string;
    serviceName: string;
  }>;
  upNext: Array<{
    tokenNumber: string;
    serviceName: string;
    priorityClass: string;
    estimatedWaitMinutes: number | null;
  }>;
  recentlyCompleted: Array<{
    tokenNumber: string;
    counterCode: string;
  }>;
}

export function PublicDisplayClient({
  initialBoard,
}: {
  initialBoard: DisplayBoardSnapshot;
}) {
  const [board, setBoard] = useState<DisplayBoardSnapshot>(initialBoard);
  const [clock, setClock] = useState<string>("");

  const refreshBoard = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/public/display/${board.organization.slug}`,
        { cache: "no-store" }
      );
      if (!res.ok) return;
      const json = await res.json();
      if (json?.data) {
        setBoard(json.data);
      }
    } catch {
      // Retain last valid display board
    }
  }, [board.organization.slug]);

  useEffect(() => {
    const updateClock = () => {
      setClock(
        new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        })
      );
    };
    updateClock();
    const clockTimer = setInterval(updateClock, 15000);
    return () => clearInterval(clockTimer);
  }, []);

  useEffect(() => {
    const supabase = createBrowserSupabaseClient();
    const channel = supabase
      ?.channel(`org:${board.organization.id}:display`)
      .on("broadcast", { event: "queue:changed" }, () => {
        void refreshBoard();
      })
      .subscribe();

    const poll = setInterval(() => {
      void refreshBoard();
    }, 15000);

    return () => {
      clearInterval(poll);
      if (channel && supabase) {
        void supabase.removeChannel(channel);
      }
    };
  }, [board.organization.id, refreshBoard]);

  const primaryCall = board.currentlyServing[0] ?? null;
  const secondaryCalls = board.currentlyServing.slice(1);

  return (
    <div className="min-h-screen flex flex-col justify-between bg-surface text-on-surface">
      {/* High-Contrast TV Top Header */}
      <header className="bg-surface-container-lowest border-b border-outline-variant px-4 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div
            className="w-12 h-12 rounded-lg bg-primary text-on-primary flex items-center justify-center font-headline text-headline-md"
            aria-hidden="true"
          >
            {board.organization.name.slice(0, 2).toUpperCase()}
          </div>
          <div>
            <h1 className="font-headline text-headline-md sm:text-headline-lg text-on-surface leading-tight">
              {board.organization.name}
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">
              Main Waiting Hall · Live Queue Board
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <Badge variant="success" dotColor="success">
            Live
          </Badge>
          {clock ? (
            <span className="font-mono text-mono-lg text-on-surface tabular-nums">
              {clock}
            </span>
          ) : null}
        </div>
      </header>

      {/* Main Display Grid */}
      <main className="flex-1 p-4 sm:p-8 max-w-[1440px] w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Now Serving */}
        <section
          aria-label="Now serving"
          className="lg:col-span-7 flex flex-col gap-5"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-headline-md text-on-surface">
              Now Serving
            </h2>
            <span className="font-mono text-mono-sm text-on-surface-variant">
              PROCEED TO COUNTER
            </span>
          </div>

          {board.currentlyServing.length === 0 ? (
            <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-8 flex-1 flex flex-col items-center justify-center text-center gap-2">
              <p className="font-headline text-headline-md text-on-surface">
                {board.sessionStatus === "active"
                  ? "Ready to Serve"
                  : `Session ${board.sessionStatus}`}
              </p>
              <p className="font-body text-body-lg text-on-surface-variant">
                No tokens are currently active at counters.
              </p>
            </div>
          ) : (
            <>
              {primaryCall ? (
                <article className="bg-primary text-on-primary rounded-xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                  <div className="flex flex-col gap-2">
                    <span className="font-label text-label-lg text-primary-container">
                      {primaryCall.serviceName}
                      {primaryCall.priorityClass !== "standard"
                        ? ` · ${primaryCall.priorityClass.toUpperCase()}`
                        : ""}
                    </span>
                    <p className="font-mono text-mono-display-mobile sm:text-mono-display tabular-nums leading-none">
                      {primaryCall.tokenNumber}
                    </p>
                  </div>
                  <div className="sm:text-right flex flex-col gap-1 sm:border-l sm:border-primary-container/30 sm:pl-8">
                    <span className="font-label text-label-md text-primary-container">
                      Proceed To
                    </span>
                    <p className="font-headline text-display-md-mobile sm:text-display-md text-on-primary tabular-nums">
                      {primaryCall.counterName}
                    </p>
                    <span className="font-body text-body-md text-primary-container capitalize">
                      {primaryCall.status}
                    </span>
                  </div>
                </article>
              ) : null}

              {secondaryCalls.map((call) => {
                const isPriority =
                  call.priorityClass === "priority" ||
                  call.priorityClass === "emergency";
                return (
                  <article
                    key={`${call.counterId}-${call.tokenNumber}`}
                    className={`bg-surface-container-lowest rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                      isPriority
                        ? "border-2 border-warning"
                        : "border border-outline-variant"
                    }`}
                  >
                    <div className="flex flex-col gap-2">
                      {isPriority ? (
                        <div className="inline-flex items-center gap-1.5 self-start px-3 py-1 rounded-full bg-warning-container text-on-warning-container font-label text-label-md">
                          <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                          <span className="capitalize">
                            {call.priorityClass} Call
                          </span>
                        </div>
                      ) : (
                        <span className="font-label text-label-md text-on-surface-variant">
                          {call.serviceName}
                        </span>
                      )}
                      <p className="font-mono text-mono-display-mobile sm:text-mono-lg text-on-surface tabular-nums">
                        {call.tokenNumber}
                      </p>
                    </div>
                    <div className="sm:text-right">
                      <span className="font-label text-label-md text-on-surface-variant">
                        {call.serviceName}
                      </span>
                      <p className="font-headline text-headline-lg text-on-surface tabular-nums">
                        {call.counterName}
                      </p>
                    </div>
                  </article>
                );
              })}
            </>
          )}
        </section>

        {/* Right: Up Next & Recently Completed */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          <section
            aria-label="Up next"
            className="bg-surface-container-lowest border border-outline-variant rounded-xl p-6 flex-1 flex flex-col gap-4"
          >
            <div className="flex items-center justify-between border-b border-outline-variant pb-3">
              <h2 className="font-headline text-headline-md text-on-surface">
                Up Next
              </h2>
              <span className="font-mono text-mono-sm text-on-surface-variant">
                PREPARE
              </span>
            </div>

            {board.upNext.length === 0 ? (
              <div className="flex-1 flex items-center justify-center py-8 text-center">
                <p className="font-body text-body-md text-on-surface-variant">
                  No tokens waiting in line right now.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-outline-variant flex-1 flex flex-col justify-start">
                {board.upNext.map((item) => (
                  <div
                    key={item.tokenNumber}
                    className="py-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-mono-lg text-on-surface tabular-nums">
                        {item.tokenNumber}
                      </span>
                      {item.priorityClass !== "standard" ? (
                        <Badge
                          variant={
                            item.priorityClass === "emergency"
                              ? "error"
                              : "warning"
                          }
                        >
                          <span className="capitalize">
                            {item.priorityClass}
                          </span>
                        </Badge>
                      ) : null}
                    </div>
                    <span className="font-body text-body-md text-on-surface-variant">
                      {item.serviceName}
                      {item.estimatedWaitMinutes !== null
                        ? ` · ~${item.estimatedWaitMinutes} min`
                        : ""}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section
            aria-label="Recently completed"
            className="bg-surface-container-low border border-outline-variant rounded-xl p-5 flex flex-col gap-3"
          >
            <h2 className="font-headline text-headline-sm text-on-surface">
              Recently Completed
            </h2>
            {board.recentlyCompleted.length === 0 ? (
              <p className="font-body text-body-sm text-on-surface-variant">
                Completed tokens will appear here.
              </p>
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                {board.recentlyCompleted.map((item) => (
                  <span
                    key={`${item.tokenNumber}-${item.counterCode}`}
                    className="px-3 py-1.5 rounded bg-surface-container-lowest border border-outline-variant font-mono text-mono-md text-on-surface-variant tabular-nums"
                  >
                    {item.tokenNumber} · {item.counterCode}
                  </span>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>

      <footer className="bg-surface-container-low border-t border-outline-variant px-4 sm:px-8 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Megaphone
            className="w-5 h-5 text-primary shrink-0"
            aria-hidden="true"
          />
          <p className="font-body text-body-lg text-on-surface">
            Please keep your token ready and proceed to your assigned counter
            when called.
          </p>
        </div>
        <span className="font-mono text-mono-sm text-on-surface-variant shrink-0">
          QFLOW Display
        </span>
      </footer>
    </div>
  );
}
