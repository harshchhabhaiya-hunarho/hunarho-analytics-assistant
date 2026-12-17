"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  Mic,
  MicOff,
  Plus,
  Send,
  Volume2,
} from "lucide-react";
import { AuroraBackground } from "@/components/ui/aurora-background";
import { useVoiceAssistant } from "@/hooks/useVoiceAssistant";

interface Message {
  id: string;
  query: string;
  answer: string;
  followUps?: string[];
  dateRangeLabel?: string;
}

const STARTER_PROMPTS = [
  "Give me a summary of the last 7 days",
  "How did we perform in the last 1 month?",
  "Which pages and cities bring the most users?",
  "Compare desktop vs mobile traffic",
];

const META_STARTER_PROMPTS = [
  "How much did we spend on Meta Ads?",
  "Which campaign has the lowest cost per result?",
  "Compare Facebook vs Instagram performance",
  "Are there any ad fatigue or budget alerts?",
];

const COMBINED_STARTER_PROMPTS = [
  "Give me an overview of GA4 traffic and Meta Ads this week",
  "How much did we spend on Meta Ads and how many inquiries came?",
  "Which website pages and cities bring the most visitors?",
  "How well do Meta link clicks convert into GA4 sessions?",
];

function ChatContent() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") ?? "";
  const urlSessionId = searchParams.get("sessionId") ?? "";
  const rawSource = searchParams.get("source");
  const initialSource: "ga4" | "meta" | "combined" =
    rawSource === "meta" ? "meta" : rawSource === "ga4" ? "ga4" : "combined";
  const site = searchParams.get("site") ?? "avgc-hunarho";
  const account = searchParams.get("account") ?? "all";
  const preset = searchParams.get("preset") ?? "last_7_days";
  const startDate = searchParams.get("startDate") ?? "";
  const endDate = searchParams.get("endDate") ?? "";

  const [source, setSource] = useState<"ga4" | "meta" | "combined">(initialSource);
  const [sessionId, setSessionId] = useState(() => urlSessionId || `sess_${Date.now()}`);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const initialSentRef = useRef(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const {
    supported: voiceSupported,
    isListening,
    startListening,
    stopListening,
    speak,
  } = useVoiceAssistant((transcript) => {
    setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
  });

  const sendMessage = useCallback(
    async (
      text: string,
      currentMessages: Message[],
      activeSessionId: string,
      activeSource: "ga4" | "meta" | "combined" = source
    ) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      const msgId = `${Date.now()}`;
      setMessages((prev) => [...prev, { id: msgId, query: trimmed, answer: "" }]);
      setLoading(true);

      try {
        const endpoint =
          activeSource === "meta"
            ? "/api/meta-ads"
            : activeSource === "combined"
              ? "/api/meta-ads/combined"
              : "/api/analytics";
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            query: trimmed,
            ...(activeSource === "meta"
              ? { account }
              : activeSource === "combined"
                ? { site, account }
                : { site }),
            preset,
            startDate: startDate || undefined,
            endDate: endDate || undefined,
            channel: "chat",
            sessionId: activeSessionId,
            history: currentMessages
              .filter((m) => Boolean(m.answer))
              .slice(-8)
              .map(({ query, answer }) => ({ query, answer })),
          }),
        });
        const data = (await res.json()) as {
          answer?: string;
          error?: string;
          followUps?: string[];
          dateRangeLabel?: string;
        };
        const answer = data.answer ?? data.error ?? "Sorry, I couldn't fetch that data.";
        setMessages((prev) =>
          prev.map((m) =>
            m.id === msgId
              ? {
                  ...m,
                  answer,
                  followUps: Array.isArray(data.followUps) ? data.followUps : undefined,
                  dateRangeLabel: data.dateRangeLabel,
                }
              : m
          )
        );
      } catch {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === msgId ? { ...m, answer: "Error reaching analytics server." } : m
          )
        );
      } finally {
        setLoading(false);
      }
    },
    [source, account, site, preset, startDate, endDate]
  );

  useEffect(() => {
    if (urlSessionId) {
      setSessionId(urlSessionId);
      fetch(`/api/chats?sessionId=${encodeURIComponent(urlSessionId)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data: { chats?: Array<{ _id?: string; query: string; answer: string }> } | null) => {
          if (data?.chats && data.chats.length > 0) {
            setMessages(
              data.chats.map((c, idx) => ({
                id: c._id ?? `${idx}`,
                query: c.query,
                answer: c.answer,
              }))
            );
          }
        })
        .catch(() => {});
      return;
    }

    if (initialQuery && !initialSentRef.current) {
      initialSentRef.current = true;
      void sendMessage(initialQuery, [], sessionId);
    }
  }, [urlSessionId, initialQuery, sendMessage, sessionId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading) return;
    const text = input;
    setInput("");
    void sendMessage(text, messages, sessionId);
  };

  const startNewChat = () => {
    setMessages([]);
    setSessionId(`sess_${Date.now()}`);
  };

  const exportTranscript = () => {
    if (messages.length === 0) return;
    const lines = [
      `# Hunarho Analytics Chat Transcript`,
      `Site: ${site}`,
      `Exported: ${new Date().toLocaleString()}`,
      ``,
      ...messages.flatMap((m, i) => [
        `## Turn ${i + 1}${m.dateRangeLabel ? ` (${m.dateRangeLabel})` : ""}`,
        `**You:** ${m.query}`,
        ``,
        `**Hunarho AI:** ${m.answer || "(pending)"}`,
        ``,
      ]),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hunarho-chat-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AuroraBackground className="overflow-x-hidden">
      <header className="sticky top-3 z-20 px-3 sm:px-6">
        <div className="glass-panel mx-auto flex max-w-4xl items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-gradient-to-r from-[#cdd4fb]/35 via-white/85 to-[#ffc53a]/15 dark:from-transparent dark:via-transparent dark:to-transparent px-4 py-2.5 shadow-lg">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <Link
              href={source === "meta" ? "/ads" : "/"}
              className="hover-pill inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-border-subtle bg-bg-surface/80 px-2.5 py-1.5 text-xs font-semibold hover:border-brand-primary cursor-pointer sm:px-3"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{source === "meta" ? "Meta Ads" : "Dashboard"}</span>
              <span className="sm:hidden">Back</span>
            </Link>
            <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
              <h1 className="truncate text-sm font-semibold sm:text-base">
                {source === "meta"
                  ? "Hunarho Ads AI Chat"
                  : source === "combined"
                    ? "Hunarho Growth AI (GA4 + Meta)"
                    : "Hunarho Analytics Chat"}
              </h1>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <div className="inline-flex rounded-xl border border-border-subtle bg-bg-surface/80 p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setSource("combined")}
                className={`rounded-lg px-2.5 py-1 transition cursor-pointer ${
                  source === "combined" ? "bg-brand-primary text-white" : "text-text-muted"
                }`}
              >
                GA4 + Ads
              </button>
              <button
                type="button"
                onClick={() => setSource("ga4")}
                className={`rounded-lg px-2.5 py-1 transition cursor-pointer ${
                  source === "ga4" ? "bg-brand-primary text-white" : "text-text-muted"
                }`}
              >
                GA4
              </button>
              <button
                type="button"
                onClick={() => setSource("meta")}
                className={`rounded-lg px-2.5 py-1 transition cursor-pointer ${
                  source === "meta" ? "bg-brand-primary text-white" : "text-text-muted"
                }`}
              >
                Meta Ads
              </button>
            </div>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={exportTranscript}
                title="Export chat transcript"
                className="hover-pill inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-border-subtle bg-bg-surface/80 px-2.5 py-1.5 text-xs font-semibold hover:border-brand-primary cursor-pointer sm:px-3"
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Export</span>
              </button>
            )}
            <button
              type="button"
              onClick={startNewChat}
              className="hover-pill inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl bg-brand-primary px-2.5 py-1.5 text-xs font-semibold text-white hover:opacity-95 cursor-pointer sm:gap-1.5 sm:px-3"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">New Chat</span>
              <span className="sm:hidden">New</span>
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-4xl flex-1 flex-col px-3 py-6 sm:px-6">
        <div className="flex-1 space-y-5 overflow-y-auto pb-6">
          {messages.length === 0 && !loading && (
            <div className="flex min-h-72 flex-col items-center justify-center px-2 text-center">
              <p className="text-lg font-medium text-text-primary">
                {source === "meta"
                  ? "Ask anything about your Meta Ads performance"
                  : source === "combined"
                    ? "Ask across both GA4 & Meta Ads together"
                    : "Ask anything about your website analytics"}
              </p>
              <p className="mt-1 max-w-md text-xs text-text-muted">
                Ask follow-up questions naturally, switch date ranges like &ldquo;last 1 month&rdquo;, or tap a prompt below to start.
              </p>
              <div className="mt-5 flex max-w-xl flex-wrap items-center justify-center gap-2">
                {(source === "meta"
                  ? META_STARTER_PROMPTS
                  : source === "combined"
                    ? COMBINED_STARTER_PROMPTS
                    : STARTER_PROMPTS
                ).map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage(prompt, messages, sessionId)}
                    className="glass-panel hover-pill rounded-full border border-brand-primary/20 bg-white/85 px-3.5 py-2 text-xs font-medium text-brand-primary/90 hover:border-brand-primary hover:bg-bg-accent-soft/45 dark:border-border-subtle dark:bg-transparent dark:font-normal dark:text-text-primary cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m, idx) => {
            const isLatest = idx === messages.length - 1;
            return (
              <div key={m.id} className="animate-fade-up space-y-3">
                <div className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-brand-primary px-4 py-2.5 text-sm text-white shadow-sm">
                    {m.query}
                  </div>
                </div>
                {m.answer ? (
                  <div className="space-y-2">
                    <div className="flex justify-start">
                      <div className="glass-panel hover-card max-w-[88%] rounded-2xl rounded-bl-sm border border-border-subtle border-l-2 border-l-brand-primary/70 dark:border-l-border-subtle px-4 py-3 text-sm leading-relaxed text-text-primary">
                        {m.dateRangeLabel && (
                          <div className="mb-1.5 inline-flex items-center rounded-full bg-bg-primary/70 px-2.5 py-0.5 text-[10px] font-semibold text-text-muted">
                            {m.dateRangeLabel}
                          </div>
                        )}
                        <p className="whitespace-pre-line">{m.answer}</p>
                        <div className="mt-2.5 flex items-center gap-4 border-t border-border-subtle/60 pt-2">
                          <button
                            type="button"
                            onClick={() => speak(m.answer.replace(/[*_`#]/g, ""))}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-primary hover:underline dark:text-brand-highlight cursor-pointer"
                          >
                            <Volume2 className="h-3.5 w-3.5" />
                            Listen
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard?.writeText(m.answer);
                              setCopiedId(m.id);
                              setTimeout(() => setCopiedId((cur) => (cur === m.id ? null : cur)), 1500);
                            }}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-text-muted hover:text-text-primary cursor-pointer"
                          >
                            {copiedId === m.id ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-status-live" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" />
                                Copy
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>

                    {isLatest && !loading && m.followUps && m.followUps.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 pl-1">
                        {m.followUps.map((q) => (
                          <button
                            key={q}
                            type="button"
                            onClick={() => void sendMessage(q, messages, sessionId)}
                            className="hover-pill rounded-full border border-border-subtle bg-bg-surface/70 px-3 py-1.5 text-[11px] font-medium text-text-muted hover:border-brand-primary hover:text-text-primary cursor-pointer"
                          >
                            {q}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex justify-start">
                    <div className="glass-panel inline-flex items-center gap-2 rounded-2xl rounded-bl-sm border border-border-subtle px-4 py-2.5 text-xs text-text-muted">
                      <span className="flex items-center gap-1">
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-primary [animation-delay:-0.2s] dark:bg-brand-highlight" />
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-primary [animation-delay:-0.1s] dark:bg-brand-highlight" />
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-primary dark:bg-brand-highlight" />
                      </span>
                      {source === "meta"
                        ? "Analyzing Meta Ads data..."
                        : source === "combined"
                          ? "Analyzing GA4 + Meta Ads data..."
                          : "Analyzing GA4 data..."}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
          <div ref={bottomRef} />
        </div>

        <form
          onSubmit={handleSubmit}
          className="glass-panel sticky bottom-4 flex items-center gap-2 rounded-2xl border border-brand-primary/25 bg-white/90 dark:border-border-subtle dark:bg-transparent p-2.5 shadow-xl"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              isListening
                ? "Listening... tap mic to stop"
                : source === "combined"
                  ? "Ask anything about GA4 traffic or Meta Ads..."
                  : source === "meta"
                    ? "Ask a question about Meta Ads..."
                    : "Ask a question about your website analytics..."
            }
            className="min-w-0 flex-1 rounded-xl bg-transparent px-3 py-2 text-base outline-none sm:text-sm"
          />
          {voiceSupported && (
            <button
              type="button"
              onClick={() => {
                if (isListening) {
                  stopListening();
                } else {
                  void startListening(false);
                }
              }}
              disabled={loading}
              title={isListening ? "Stop dictation" : "Voice input"}
              aria-label={isListening ? "Stop dictation" : "Voice input"}
              className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition cursor-pointer ${
                isListening
                  ? "bg-brand-highlight text-[#414042] animate-pulse"
                  : "border border-border-subtle bg-bg-surface/80 text-text-muted hover:border-brand-primary hover:text-text-primary"
              } disabled:opacity-50`}
            >
              {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
          )}
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-4 py-2 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-50 transition cursor-pointer"
          >
            <Send className="h-4 w-4" />
            Send
          </button>
        </form>
      </main>
    </AuroraBackground>
  );
}

export default function ChatPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-bg-primary" />}>
      <ChatContent />
    </Suspense>
  );
}
