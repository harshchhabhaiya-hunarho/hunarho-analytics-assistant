import { AnalyticsSnapshot } from "./ga4";

export async function askGroqAnalytics(
  query: string,
  snapshot: AnalyticsSnapshot,
  history: Array<{ query: string; answer: string }> = [],
  dateRangeLabel = "Today"
): Promise<string | null> {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) return null;

  const systemPrompt = `You are Hunarho Analytics AI, a helpful voice assistant for website analytics.
Answer the user's question in 1-2 clear, natural spoken sentences using ONLY the provided live GA4 data.
Do not invent numbers. If a metric is not in the data, say so briefly.`;

  const userPrompt = `Selected Date Range: ${dateRangeLabel}\nLive GA4 Data (already filtered for ${dateRangeLabel}):\n${JSON.stringify(snapshot, null, 2)}\n\nUser Question: "${query}"`;

  const historyMessages = history
    .slice(0, 3)
    .reverse()
    .flatMap((h) => [
      { role: "user" as const, content: h.query },
      { role: "assistant" as const, content: h.answer },
    ]);

  try {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
        messages: [
          { role: "system", content: systemPrompt },
          ...historyMessages,
          { role: "user", content: userPrompt },
        ],
        temperature: 0.3,
        max_tokens: 180,
      }),
    });

    if (!res.ok) return null;
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = data.choices?.[0]?.message?.content?.trim();
    return text || null;
  } catch {
    return null;
  }
}
