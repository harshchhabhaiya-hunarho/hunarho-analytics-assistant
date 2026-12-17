import {
  type ConversationChannel,
  buildAnalyticsPrompt,
  buildCombinedPrompt,
  buildMetaAdsPrompt,
  getAISystemPrompt,
  getCombinedSystemPrompt,
  getMetaAdsSystemPrompt,
} from "./aiContext";
import type { AnalyticsSnapshot } from "./ga4";
import type { MetaAdsSnapshot } from "./metaAds";

const PREFERRED_GROQ_MODELS = [
  "openai/gpt-oss-120b",
  "qwen/qwen3.8-27b",
  "llama-3.3-70b-versatile",
  "openai/gpt-oss-20b",
  "llama-3.1-8b-instant",
  "meta-llama/llama-4-scout-17b-16e-instruct",
  "meta-llama/llama-4-maverick-17b-128e-instruct",
  "qwen/qwen3-32b",
  "minimaxai/minimax-m2.7",
  "meta-models/muse-spark-open",
  "groq/compound",
  "groq/compound-mini",
];

let cachedWorkingModel: string | null = null;

function cleanModelOutput(raw: string | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  return cleaned || null;
}

async function requestGroqCompletion(
  apiKey: string,
  model: string,
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>,
  maxTokens: number
): Promise<{ text: string | null; retryAnotherModel: boolean }> {
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.4,
      max_tokens: maxTokens,
    }),
  });

  if (res.ok) {
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    return {
      text: cleanModelOutput(data.choices?.[0]?.message?.content),
      retryAnotherModel: false,
    };
  }

  const errText = await res.text().catch(() => "");
  const isModelOrQuotaError =
    res.status === 404 ||
    res.status === 429 ||
    res.status === 400 ||
    errText.includes("model_not_found") ||
    errText.includes("does not exist") ||
    errText.includes("do not have access") ||
    errText.includes("model_decommissioned");

  if (!isModelOrQuotaError) {
    console.error(`Groq analytics error (${model}):`, res.status, errText.slice(0, 300));
  }
  return { text: null, retryAnotherModel: isModelOrQuotaError };
}

async function discoverGroqChatModels(apiKey: string): Promise<string[]> {
  try {
    const res = await fetch("https://api.groq.com/openai/v1/models", {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { data?: Array<{ id?: string; active?: boolean }> };
    return (data.data ?? [])
      .filter((m) => m.id && m.active !== false)
      .map((m) => m.id!)
      .filter(
        (id) =>
          !/whisper|tts|guard|safeguard|prompt-guard|allam|orpheus|playai/i.test(id)
      );
  } catch {
    return [];
  }
}

async function runGroqChat(
  systemPrompt: string,
  userPrompt: string,
  history: Array<{ query: string; answer: string }> = [],
  channel: ConversationChannel = "chat"
): Promise<string | null> {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) return null;

  const maxTokens = channel === "live" ? 240 : 480;

  const historyMessages = history
    .filter((h) => h.query && h.answer)
    .slice(-8)
    .flatMap((h) => [
      { role: "user" as const, content: h.query },
      { role: "assistant" as const, content: h.answer },
    ]);

  const messages = [
    { role: "system" as const, content: systemPrompt },
    ...historyMessages,
    { role: "user" as const, content: userPrompt },
  ];

  const envModel = process.env.GROQ_MODEL?.trim();
  const initialCandidates = Array.from(
    new Set([envModel, cachedWorkingModel, ...PREFERRED_GROQ_MODELS].filter(Boolean))
  ) as string[];

  try {
    let shouldDiscover = false;
    for (const model of initialCandidates) {
      const result = await requestGroqCompletion(apiKey, model, messages, maxTokens);
      if (result.text) {
        cachedWorkingModel = model;
        return result.text;
      }
      if (!result.retryAnotherModel) return null;
      shouldDiscover = true;
    }

    if (shouldDiscover) {
      const discovered = (await discoverGroqChatModels(apiKey)).filter(
        (m) => !initialCandidates.includes(m)
      );
      for (const model of discovered.slice(0, 10)) {
        const result = await requestGroqCompletion(apiKey, model, messages, maxTokens);
        if (result.text) {
          cachedWorkingModel = model;
          return result.text;
        }
        if (!result.retryAnotherModel) return null;
      }
      console.error("No accessible Groq chat model found for this API key.");
    }

    return null;
  } catch (err) {
    console.error("Groq request failed:", err);
    return null;
  }
}

export async function askGroqAnalytics(
  query: string,
  snapshot: AnalyticsSnapshot,
  history: Array<{ query: string; answer: string }> = [],
  dateRangeLabel = "Today",
  channel: ConversationChannel = "chat"
): Promise<string | null> {
  return runGroqChat(
    getAISystemPrompt(channel),
    buildAnalyticsPrompt(query, snapshot, dateRangeLabel),
    history,
    channel
  );
}

export async function askGroqMetaAds(
  query: string,
  snapshot: MetaAdsSnapshot,
  history: Array<{ query: string; answer: string }> = [],
  dateRangeLabel = "Today",
  channel: ConversationChannel = "chat"
): Promise<string | null> {
  return runGroqChat(
    getMetaAdsSystemPrompt(channel),
    buildMetaAdsPrompt(query, snapshot, dateRangeLabel),
    history,
    channel
  );
}

export async function askGroqCombined(
  query: string,
  gaSnapshot: AnalyticsSnapshot,
  metaSnapshot: MetaAdsSnapshot,
  history: Array<{ query: string; answer: string }> = [],
  dateRangeLabel = "Today",
  channel: ConversationChannel = "chat"
): Promise<string | null> {
  return runGroqChat(
    getCombinedSystemPrompt(channel),
    buildCombinedPrompt(query, gaSnapshot, metaSnapshot, dateRangeLabel),
    history,
    channel
  );
}
