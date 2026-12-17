"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Pause, Play, X } from "lucide-react";
import { AuroraBackground } from "@/components/ui/aurora-background";
import { useVoiceAssistant } from "@/hooks/useVoiceAssistant";

function LiveContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const source = searchParams.get("source") === "meta" ? "meta" : "ga4";
  const site = searchParams.get("site") ?? "avgc-hunarho";
  const account = searchParams.get("account") ?? "all";
  const preset = searchParams.get("preset") ?? "last_7_days";
  const startDate = searchParams.get("startDate") ?? "";
  const endDate = searchParams.get("endDate") ?? "";

  const [sessionId] = useState(() => `live_${Date.now()}`);
  const [turns, setTurns] = useState<Array<{ id: string; query: string; answer: string }>>([]);
  const [loading, setLoading] = useState(false);
  const startedRef = useRef(false);
  const endedRef = useRef(false);
  const turnsRef = useRef(turns);

  useEffect(() => {
    turnsRef.current = turns;
  }, [turns]);

  const askLive = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      setLoading(true);
      try {
        const endpoint = source === "meta" ? "/api/meta-ads" : "/api/analytics";
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            query: trimmed,
            ...(source === "meta" ? { account } : { site }),
            preset,
            startDate: startDate || undefined,
            endDate: endDate || undefined,
            channel: "live",
            sessionId,
            history: turnsRef.current.slice(-8).map(({ query, answer }) => ({ query, answer })),
          }),
        });
        const data = (await res.json()) as { answer?: string; error?: string };
        if (endedRef.current) return;
        const answer = data.answer ?? data.error ?? "Sorry, I couldn't fetch that data.";
        setTurns((prev) => [...prev, { id: `${Date.now()}`, query: trimmed, answer }]);
        void speak(answer);
      } catch {
        const errMsg = "Sorry, I couldn't reach the analytics server.";
        setTurns((prev) => [...prev, { id: `${Date.now()}`, query: trimmed, answer: errMsg }]);
      } finally {
        setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [source, account, site, preset, startDate, endDate, sessionId]
  );

  const { isListening, isSpeaking, startListening, stopListening, speak } =
    useVoiceAssistant((transcript) => {
      void askLive(transcript);
    });

  useEffect(() => {
    if (!startedRef.current) {
      startedRef.current = true;
      void startListening(true);
    }
    return () => {
      endedRef.current = true;
      stopListening(true);
    };
  }, [startListening, stopListening]);

  const currentTurn = turns[turns.length - 1];

  return (
    <AuroraBackground className="h-dvh min-h-0 overflow-hidden justify-between">
      {/* Bottom Ambient Blue Glow */}
      <div
        className={`animate-gemini-glow pointer-events-none absolute inset-x-0 bottom-0 h-72 bg-gradient-to-t from-brand-primary/35 via-[#1d4ed8]/20 to-transparent blur-2xl transition-opacity duration-500 dark:from-[#1d4ed8]/65 dark:via-[#36348E]/40 ${
          isListening || isSpeaking ? "opacity-100" : "opacity-60"
        }`}
      />

      {/* Top Live Header */}
      <div className="relative z-10 flex items-center justify-center pt-6">
        <span className="glass-panel inline-flex items-center gap-2 rounded-full border border-status-live/35 bg-gradient-to-r from-[#cdd4fb]/45 via-white/85 to-[#297757]/15 dark:border-border-subtle dark:from-transparent dark:via-transparent dark:to-transparent px-4 py-1.5 text-xs font-semibold tracking-wide">
          <span
            className={`h-2 w-2 rounded-full bg-status-live ${
              isListening ? "animate-pulse" : ""
            }`}
          />
          {isListening
            ? "Live • Listening..."
            : isSpeaking
            ? "Live • Speaking..."
            : loading
            ? "Live • Thinking..."
            : "Live"}
        </span>
      </div>

      {/* Center Current Request & Response */}
      <div className="relative z-10 mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-6 px-6 text-center">
        {!currentTurn ? (
          <p className="text-base text-text-muted">
            {loading
              ? source === "meta"
                ? "Analyzing Meta Ads data..."
                : "Analyzing GA4 data..."
              : source === "meta"
                ? "Speak your Meta Ads question..."
                : "Speak your analytics question..."}
          </p>
        ) : (
          <div className="w-full space-y-6">
            {turns.length > 1 && (
              <div className="space-y-2 opacity-50">
                {turns.slice(-3, -1).map((t) => (
                  <div key={t.id} className="text-xs text-text-muted">
                    <span className="font-medium">You:</span> {t.query}
                  </div>
                ))}
              </div>
            )}
            <div key={currentTurn.id} className="animate-fade-up space-y-5">
              <p className="text-sm font-medium text-text-muted">“{currentTurn.query}”</p>
              <p className="text-xl font-normal leading-relaxed text-text-primary sm:text-2xl">
                {currentTurn.answer}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Controls: Hold/Pause & End */}
      <div className="relative z-10 flex items-center justify-center gap-8 pb-10 pt-4">
        <button
          type="button"
          onClick={() => {
            if (isListening) {
              stopListening();
            } else {
              void startListening(true);
            }
          }}
          className="flex flex-col items-center gap-2 cursor-pointer group"
        >
          <span className="glass-panel hover-pill flex h-14 w-14 items-center justify-center rounded-full border border-brand-primary/25 bg-white/85 text-brand-primary dark:border-border-subtle dark:bg-transparent dark:text-text-primary group-hover:border-brand-primary">
            {isListening ? <Pause className="h-6 w-6" /> : <Play className="h-6 w-6" />}
          </span>
          <span className="text-xs text-text-muted">{isListening ? "Hold" : "Resume"}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            endedRef.current = true;
            stopListening(true);
            router.push(source === "meta" ? "/ads" : "/");
          }}
          className="flex flex-col items-center gap-2 cursor-pointer group"
        >
          <span className="hover-pill flex h-14 w-14 items-center justify-center rounded-full bg-red-600 text-white shadow-lg group-hover:bg-red-500">
            <X className="h-6 w-6" />
          </span>
          <span className="text-xs text-text-muted">End</span>
        </button>
      </div>
    </AuroraBackground>
  );
}

export default function LivePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-bg-primary" />}>
      <LiveContent />
    </Suspense>
  );
}
