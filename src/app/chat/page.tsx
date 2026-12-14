"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, Mic, MicOff, Plus, Send, Sparkles, Volume2 } from "lucide-react";
import { AuroraBackground } from "@/components/ui/aurora-background";
import { useVoiceAssistant } from "@/hooks/useVoiceAssistant";

interface Message {
  id: string;
  query: string;
  answer: string;
}

function ChatContent() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") ?? "";
  const urlSessionId = searchParams.get("sessionId") ?? "";
  const site = searchParams.get("site") ?? "avgc-hunarho";
  const preset = searchParams.get("preset") ?? "today";

  const [sessionId, setSessionId] = useState(() => urlSessionId || `sess_${Date.now()}`);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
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
    async (text: string, currentMessages: Message[], activeSessionId: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      const msgId = `${Date.now()}`;
      setMessages((prev) => [...prev, { id: msgId, query: trimmed, answer: "" }]);
      setLoading(true);

      try {
        const res = await fetch("/api/analytics", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            query: trimmed,
            site,
            preset,
            sessionId: activeSessionId,
            history: currentMessages.slice(-3).map(({ query, answer }) => ({ query, answer })),
          }),
        });
        const data = (await res.json()) as { answer?: string };
        const answer = data.answer ?? "Sorry, I couldn't fetch that data.";
        setMessages((prev) =>
          prev.map((m) => (m.id === msgId ? { ...m, answer } : m))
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
    [site, preset]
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

  return (
    <AuroraBackground className="overflow-x-hidden">
      <header className="sticky top-3 z-20 px-3 sm:px-6">
        <div className="glass-panel mx-auto flex max-w-4xl items-center justify-between gap-3 rounded-2xl border border-border-subtle px-4 py-2.5 shadow-lg">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <Link
              href="/"
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-border-subtle bg-bg-surface/80 px-2.5 py-1.5 text-xs font-semibold hover:border-brand-primary transition sm:px-3"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Dashboard</span>
              <span className="sm:hidden">Back</span>
            </Link>
            <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
              <Sparkles className="h-4 w-4 shrink-0 text-brand-primary dark:text-brand-highlight" />
              <h1 className="truncate text-sm font-semibold sm:text-base">Hunarho Analytics Chat</h1>
            </div>
          </div>

          <button
            type="button"
            onClick={startNewChat}
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl bg-brand-primary px-2.5 py-1.5 text-xs font-semibold text-white hover:opacity-95 transition cursor-pointer sm:gap-1.5 sm:px-3"
          >
            <Plus className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">New Chat</span>
            <span className="sm:hidden">New</span>
          </button>
        </div>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-4xl flex-1 flex-col px-3 py-6 sm:px-6">
        <div className="flex-1 space-y-5 overflow-y-auto pb-6">
          {messages.length === 0 && !loading && (
            <div className="flex h-64 flex-col items-center justify-center text-center">
              <p className="text-lg font-normal text-text-primary">
                Ask anything about your website analytics
              </p>
              <p className="mt-1 text-xs text-text-muted">
                Fresh session • Every message is saved to MongoDB
              </p>
            </div>
          )}

          {messages.map((m) => (
            <div key={m.id} className="animate-fade-up space-y-3">
              <div className="flex justify-end">
                <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-brand-primary px-4 py-2.5 text-sm text-white shadow-sm">
                  {m.query}
                </div>
              </div>
              {m.answer ? (
                <div className="flex justify-start">
                  <div className="glass-panel max-w-[85%] rounded-2xl rounded-bl-sm border border-border-subtle px-4 py-3 text-sm leading-relaxed text-text-primary">
                    <p>{m.answer}</p>
                    <button
                      type="button"
                      onClick={() => speak(m.answer)}
                      className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-brand-primary hover:underline dark:text-brand-highlight cursor-pointer"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      Listen
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex justify-start">
                  <div className="glass-panel rounded-2xl rounded-bl-sm border border-border-subtle px-4 py-2.5 text-xs text-text-muted">
                    Thinking...
                  </div>
                </div>
              )}
            </div>
          ))}
          <div ref={bottomRef} />
        </div>

        <form
          onSubmit={handleSubmit}
          className="glass-panel sticky bottom-4 flex items-center gap-2 rounded-2xl border border-border-subtle p-2.5 shadow-xl"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              isListening ? "Listening... tap mic to stop" : "Ask a question about your analytics..."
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
