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

const PREFERRED_GEMINI_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-4-hydrogen",
  "gemini-2.5-pro",
];

let cachedWorkingGeminiModel: string | null = null;

async function requestGeminiCompletion(
  apiKey: string,
  model: string,
  prompt: string,
  maxOutputTokens: number,
  useThinkingConfig = true
): Promise<{ text: string | null; retryAnotherModel: boolean }> {
  const generationConfig: Record<string, unknown> = {
    temperature: 0.4,
    maxOutputTokens,
  };
  if (useThinkingConfig) {
    generationConfig.thinkingConfig = { thinkingBudget: 0 };
  }

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig,
      }),
    }
  );

  if (res.ok) {
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || null;
    return { text, retryAnotherModel: !text };
  }

  const errText = await res.text().catch(() => "");
  // Retry without thinkingConfig if this specific Gemini model does not support it
  if (useThinkingConfig && res.status === 400 && errText.includes("thinking")) {
    return requestGeminiCompletion(apiKey, model, prompt, maxOutputTokens, false);
  }

  const retryAnotherModel = res.status === 404 || res.status === 429 || res.status === 400;
  if (!retryAnotherModel) {
    console.error(`Gemini analytics error (${model}):`, res.status, errText.slice(0, 300));
  }
  return { text: null, retryAnotherModel };
}

async function runGeminiChat(
  systemPrompt: string,
  userPrompt: string,
  history: Array<{ query: string; answer: string }> = [],
  channel: ConversationChannel = "chat"
): Promise<string | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  const validHistory = history.filter((h) => h.query && h.answer).slice(-8);
  const historyText =
    validHistory.length > 0
      ? `\nRecent Conversation:\n${validHistory
          .map((h) => `User: ${h.query}\nAssistant: ${h.answer}`)
          .join("\n")}\n`
      : "";

  const prompt = `${systemPrompt}\n${historyText}\n${userPrompt}`;
  const maxOutputTokens = channel === "live" ? 260 : 500;

  const envModel = process.env.GEMINI_MODEL?.trim();
  const candidates = Array.from(
    new Set([envModel, cachedWorkingGeminiModel, ...PREFERRED_GEMINI_MODELS].filter(Boolean))
  ) as string[];

  try {
    for (const model of candidates) {
      const result = await requestGeminiCompletion(apiKey, model, prompt, maxOutputTokens);
      if (result.text) {
        cachedWorkingGeminiModel = model;
        return result.text;
      }
      if (!result.retryAnotherModel) return null;
    }
    return null;
  } catch (err) {
    console.error("Gemini request failed:", err);
    return null;
  }
}

export async function askGeminiAnalytics(
  query: string,
  snapshot: AnalyticsSnapshot,
  history: Array<{ query: string; answer: string }> = [],
  dateRangeLabel = "Today",
  channel: ConversationChannel = "chat"
): Promise<string | null> {
  return runGeminiChat(
    getAISystemPrompt(channel),
    buildAnalyticsPrompt(query, snapshot, dateRangeLabel),
    history,
    channel
  );
}

export async function askGeminiMetaAds(
  query: string,
  snapshot: MetaAdsSnapshot,
  history: Array<{ query: string; answer: string }> = [],
  dateRangeLabel = "Today",
  channel: ConversationChannel = "chat"
): Promise<string | null> {
  return runGeminiChat(
    getMetaAdsSystemPrompt(channel),
    buildMetaAdsPrompt(query, snapshot, dateRangeLabel),
    history,
    channel
  );
}

export async function askGeminiCombined(
  query: string,
  gaSnapshot: AnalyticsSnapshot,
  metaSnapshot: MetaAdsSnapshot,
  history: Array<{ query: string; answer: string }> = [],
  dateRangeLabel = "Today",
  channel: ConversationChannel = "chat"
): Promise<string | null> {
  return runGeminiChat(
    getCombinedSystemPrompt(channel),
    buildCombinedPrompt(query, gaSnapshot, metaSnapshot, dateRangeLabel),
    history,
    channel
  );
}
