import { AnalyticsSnapshot } from "./ga4";

export async function askGeminiAnalytics(
  query: string,
  snapshot: AnalyticsSnapshot,
  history: Array<{ query: string; answer: string }> = [],
  dateRangeLabel = "Today"
): Promise<string | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  const historyText =
    history.length > 0
      ? `\nRecent Conversation:\n${history
          .slice(0, 3)
          .reverse()
          .map((h) => `User: ${h.query}\nAssistant: ${h.answer}`)
          .join("\n")}\n`
      : "";

  const prompt = `You are Hunarho Analytics AI, a helpful voice assistant for website analytics.
Answer the user's question in 1-2 clear, natural spoken sentences using ONLY the live GA4 data below.
Do not invent numbers. If a metric is not in the data, say so briefly.

Selected Date Range: ${dateRangeLabel}
Live GA4 Data (already filtered for ${dateRangeLabel}):
${JSON.stringify(snapshot, null, 2)}
${historyText}
User Question: "${query}"`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 180,
          },
        }),
      }
    );

    if (!res.ok) return null;
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    return text || null;
  } catch {
    return null;
  }
}
