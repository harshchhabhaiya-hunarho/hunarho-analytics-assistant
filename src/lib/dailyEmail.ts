import { detectAnomalies } from "./alerts";
import { DATE_PRESETS, resolveDateRange } from "./dateRange";
import { buildDeterministicBrief } from "./executiveSummary";
import { fetchAnalyticsSnapshot, type AnalyticsSnapshot } from "./ga4";
import { askGeminiAnalytics } from "./gemini";
import { askGroqAnalytics } from "./groq";
import { getConfiguredSites } from "./sites";

export interface DailyEmailResult {
  ok: boolean;
  provider?: "resend" | "brevo";
  recipients: string[];
  rangeLabel: string;
  subject: string;
  error?: string;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatDuration(sec: number): string {
  if (!sec || sec <= 0) return "0s";
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

function calcPct(cur: number, prev?: number): string {
  if (prev === undefined) return "0%";
  if (prev === 0) return cur > 0 ? "+100%" : "0%";
  const pct = Math.round(((cur - prev) / prev) * 100);
  return `${pct >= 0 ? "+" : ""}${pct}%`;
}

async function generateSummaryBullets(
  snapshot: AnalyticsSnapshot,
  rangeLabel: string
): Promise<string[]> {
  const prompt = `Create a crisp 3-bullet executive summary for yesterday's full-day GA4 report (${rangeLabel}). Mention visitors vs previous day, pageviews, top page, top country, and engagement. Start each line with "- " and do not include SUGGESTIONS:.`;
  const aiRaw =
    (await askGroqAnalytics(prompt, snapshot, [], rangeLabel, "chat")) ??
    (await askGeminiAnalytics(prompt, snapshot, [], rangeLabel, "chat"));

  if (aiRaw) {
    const parsed = aiRaw
      .split(/\r?\n/)
      .map((l) => l.replace(/^[-*•\d.)\s]+/, "").trim())
      .filter((l) => l.length > 8 && !/^SUGGESTIONS:/i.test(l))
      .slice(0, 4);
    if (parsed.length > 0) return parsed;
  }

  return buildDeterministicBrief(snapshot, rangeLabel);
}

export function buildYesterdayHtmlReport(
  snapshot: AnalyticsSnapshot,
  dateLabel: string,
  bullets: string[]
): { subject: string; html: string; text: string } {
  const visitorsDelta = calcPct(snapshot.todayVisitors, snapshot.prevVisitors);
  const viewsDelta = calcPct(snapshot.todayPageViews, snapshot.prevPageViews);
  const ppv =
    snapshot.todayVisitors > 0
      ? (snapshot.todayPageViews / snapshot.todayVisitors).toFixed(1)
      : "0.0";
  const engPct = ((snapshot.engagementRate ?? 0) * 100).toFixed(1);
  const bouncePct = ((snapshot.bounceRate ?? 0) * 100).toFixed(1);
  const avgDuration = formatDuration(snapshot.avgSessionSeconds ?? 0);
  const keyEvents = snapshot.totalKeyEvents ?? 0;
  const alerts = detectAnomalies(snapshot);

  const subject = `Hunarho Daily GA4 Report (${dateLabel}) — ${snapshot.todayVisitors.toLocaleString()} Visitors, ${snapshot.todayPageViews.toLocaleString()} Views`;

  const topPagesRows = (snapshot.topPages ?? [])
    .slice(0, 6)
    .map(
      (p) => `
      <tr>
        <td style="padding:8px 0;border-bottom:1px solid #e6e9f8;font-size:13px;color:#414042;">
          <div style="font-weight:600;">${escapeHtml(p.page)}</div>
          ${p.path ? `<div style="font-size:11px;color:#6b6a6e;font-family:monospace;">${escapeHtml(p.path)}</div>` : ""}
        </td>
        <td style="padding:8px 0;border-bottom:1px solid #e6e9f8;text-align:right;font-weight:700;color:#36348E;font-size:13px;">
          ${p.activeUsers.toLocaleString()}
        </td>
      </tr>`
    )
    .join("");

  const topCountriesText = (snapshot.topCountries ?? [])
    .slice(0, 5)
    .map((c) => `${escapeHtml(c.country)} (${c.activeUsers})`)
    .join(" • ") || "No country data";

  const topCitiesText = (snapshot.topCities ?? [])
    .slice(0, 5)
    .map((c) => `${escapeHtml(c.city)} (${c.activeUsers})`)
    .join(" • ") || "No city data";

  const topSourcesText = (snapshot.topSources ?? [])
    .slice(0, 5)
    .map((s) => `${escapeHtml(s.source)} (${s.sessions})`)
    .join(" • ") || "No source data";

  const devicesText = (snapshot.devices ?? [])
    .map((d) => `${escapeHtml(d.device)}: ${d.activeUsers}`)
    .join(" • ") || "No device data";

  const siteRows = (snapshot.siteBreakdown ?? [])
    .map(
      (s) => `
      <tr>
        <td style="padding:8px 0;border-bottom:1px solid #e6e9f8;font-weight:600;color:#414042;">${escapeHtml(s.name)}</td>
        <td style="padding:8px 0;border-bottom:1px solid #e6e9f8;text-align:right;color:#414042;">${s.todayVisitors.toLocaleString()}</td>
        <td style="padding:8px 0;border-bottom:1px solid #e6e9f8;text-align:right;color:#36348E;font-weight:600;">${(s.todayPageViews ?? 0).toLocaleString()}</td>
        <td style="padding:8px 0;border-bottom:1px solid #e6e9f8;text-align:right;color:#297757;font-weight:600;">${((s.engagementRate ?? 0) * 100).toFixed(1)}%</td>
      </tr>`
    )
    .join("");

  const html = `<!DOCTYPE html>
<html>
<body style="margin:0;padding:24px;background-color:#eef1fc;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#414042;">
  <div style="max-width:640px;margin:0 auto;background:#ffffff;border-radius:20px;border:1px solid #d6dcf8;overflow:hidden;">
    <div style="background:linear-gradient(135deg,#36348E 0%,#5b59c7 100%);padding:24px 28px;color:#ffffff;">
      <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#CDD4FB;">
        Hunarho Analytics AI • Daily Report
      </div>
      <h1 style="margin:6px 0 4px;font-size:22px;font-weight:700;">
        Yesterday Full-Day Report
      </h1>
      <p style="margin:0;font-size:13px;color:#CDD4FB;">
        ${escapeHtml(snapshot.siteName)} • ${escapeHtml(dateLabel)}
      </p>
    </div>

    <div style="padding:24px 28px;">
      <!-- KPI Strip -->
      <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;border-spacing:8px;margin:0 -8px 18px;">
        <tr>
          <td width="25%" style="background:#f5f7fe;border:1px solid #d6dcf8;border-top:3px solid #36348E;border-radius:12px;padding:12px;">
            <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#6b6a6e;">Visitors</div>
            <div style="font-size:22px;font-weight:700;color:#414042;margin-top:4px;">${snapshot.todayVisitors.toLocaleString()}</div>
            <div style="font-size:11px;font-weight:600;color:${visitorsDelta.startsWith("-") ? "#dc2626" : "#297757"};margin-top:2px;">${visitorsDelta} vs prev</div>
          </td>
          <td width="25%" style="background:#f5f7fe;border:1px solid #d6dcf8;border-top:3px solid #5b59c7;border-radius:12px;padding:12px;">
            <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#6b6a6e;">Pageviews</div>
            <div style="font-size:22px;font-weight:700;color:#414042;margin-top:4px;">${snapshot.todayPageViews.toLocaleString()}</div>
            <div style="font-size:11px;font-weight:600;color:${viewsDelta.startsWith("-") ? "#dc2626" : "#297757"};margin-top:2px;">${viewsDelta} vs prev</div>
          </td>
          <td width="25%" style="background:#f5f7fe;border:1px solid #d6dcf8;border-top:3px solid #ffc53a;border-radius:12px;padding:12px;">
            <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#6b6a6e;">Pages/Visit</div>
            <div style="font-size:22px;font-weight:700;color:#414042;margin-top:4px;">${ppv}</div>
            <div style="font-size:11px;color:#6b6a6e;margin-top:2px;">${(snapshot.sessions ?? 0).toLocaleString()} sessions</div>
          </td>
          <td width="25%" style="background:#f5f7fe;border:1px solid #d6dcf8;border-top:3px solid #297757;border-radius:12px;padding:12px;">
            <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#6b6a6e;">Engagement</div>
            <div style="font-size:22px;font-weight:700;color:#297757;margin-top:4px;">${engPct}%</div>
            <div style="font-size:11px;color:#6b6a6e;margin-top:2px;">Avg ${avgDuration}</div>
          </td>
        </tr>
      </table>

      <p style="margin:0 0 18px;font-size:12px;color:#6b6a6e;">
        <strong>Bounce Rate:</strong> ${bouncePct}% &nbsp;•&nbsp;
        <strong>New / Returning:</strong> ${(snapshot.newUsers ?? 0).toLocaleString()} / ${(snapshot.returningUsers ?? 0).toLocaleString()} &nbsp;•&nbsp;
        <strong>GA4 Key Events:</strong> ${keyEvents.toLocaleString()}
      </p>

      ${alerts.length > 0 ? `
      <div style="background:#fffbeb;border:1px solid #ffc53a;border-radius:12px;padding:12px 16px;margin-bottom:18px;">
        <div style="font-size:12px;font-weight:700;color:#414042;margin-bottom:4px;">Alerts &amp; Highlights</div>
        ${alerts.map((a) => `<div style="font-size:12px;color:#414042;margin-top:3px;">• <strong>${escapeHtml(a.title)}:</strong> ${escapeHtml(a.detail)}</div>`).join("")}
      </div>` : ""}

      <!-- Executive AI Summary -->
      <div style="background:#f5f7fe;border:1px solid #d6dcf8;border-radius:14px;padding:16px;margin-bottom:20px;">
        <h2 style="margin:0 0 8px;font-size:14px;color:#36348E;">Executive Summary</h2>
        <ul style="margin:0;padding-left:18px;font-size:13px;line-height:1.55;color:#414042;">
          ${bullets.map((b) => `<li style="margin-bottom:4px;">${escapeHtml(b)}</li>`).join("")}
        </ul>
      </div>

      ${siteRows ? `
      <h2 style="margin:0 0 8px;font-size:14px;color:#36348E;">Website Breakdown</h2>
      <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:12px;margin-bottom:20px;">
        <thead>
          <tr style="border-bottom:2px solid #d6dcf8;color:#6b6a6e;font-size:10px;text-transform:uppercase;">
            <th align="left" style="padding:6px 0;">Property</th>
            <th align="right" style="padding:6px 0;">Visitors</th>
            <th align="right" style="padding:6px 0;">Views</th>
            <th align="right" style="padding:6px 0;">Engagement</th>
          </tr>
        </thead>
        <tbody>${siteRows}</tbody>
      </table>` : ""}

      <!-- Top Pages -->
      <h2 style="margin:0 0 8px;font-size:14px;color:#36348E;">Top Pages</h2>
      <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-bottom:20px;">
        <tbody>${topPagesRows || `<tr><td style="padding:8px 0;font-size:12px;color:#6b6a6e;">No page views recorded.</td></tr>`}</tbody>
      </table>

      <!-- Audience & Traffic Details -->
      <div style="font-size:12px;line-height:1.65;color:#414042;border-top:1px solid #e6e9f8;padding-top:14px;">
        <div><strong>Top Countries:</strong> ${topCountriesText}</div>
        <div><strong>Top Cities:</strong> ${topCitiesText}</div>
        <div><strong>Top Sources:</strong> ${topSourcesText}</div>
        <div><strong>Devices:</strong> ${devicesText}</div>
      </div>
    </div>

    <div style="background:#f5f7fe;padding:14px 28px;font-size:11px;color:#6b6a6e;text-align:center;border-top:1px solid #d6dcf8;">
      Sent automatically by Hunarho Analytics AI (10:00 AM IST Daily Digest)
    </div>
  </div>
</body>
</html>`;

  const text = [
    `Hunarho Daily GA4 Report (${dateLabel}) - ${snapshot.siteName}`,
    `Visitors: ${snapshot.todayVisitors} (${visitorsDelta}) | Pageviews: ${snapshot.todayPageViews} (${viewsDelta}) | Pages/Visitor: ${ppv} | Engagement: ${engPct}% | Bounce: ${bouncePct}%`,
    "",
    "Executive Summary:",
    ...bullets.map((b) => `- ${b}`),
    "",
    `Top Countries: ${topCountriesText}`,
    `Top Sources: ${topSourcesText}`,
  ].join("\n");

  return { subject, html, text };
}

export async function sendDailyYesterdayEmail(): Promise<DailyEmailResult> {
  const recipients = (process.env.DAILY_REPORT_EMAIL ?? "")
    .split(",")
    .map((e) => e.trim())
    .filter(Boolean);

  const range = resolveDateRange("yesterday");
  const presetLabel = DATE_PRESETS.find((p) => p.value === "yesterday")?.label ?? "Yesterday";
  const rangeLabel = `${presetLabel} (${range.startDate})`;

  if (recipients.length === 0) {
    return {
      ok: false,
      recipients: [],
      rangeLabel,
      subject: `Hunarho Daily GA4 Report (${rangeLabel})`,
      error: "DAILY_REPORT_EMAIL is not configured in environment variables.",
    };
  }

  const sites = getConfiguredSites();
  const targetSite = sites.length > 1 ? "all" : sites[0]?.id;
  const snapshot = await fetchAnalyticsSnapshot(targetSite, range);
  const bullets = await generateSummaryBullets(snapshot, rangeLabel);
  const { subject, html, text } = buildYesterdayHtmlReport(snapshot, rangeLabel, bullets);

  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (resendKey) {
    const from = process.env.EMAIL_FROM?.trim() || "Hunarho Analytics <onboarding@resend.dev>";
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from, to: recipients, subject, html, text }),
    });
    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      return {
        ok: false,
        provider: "resend",
        recipients,
        rangeLabel,
        subject,
        error: `Resend API error (${res.status}): ${errBody}`,
      };
    }
    return { ok: true, provider: "resend", recipients, rangeLabel, subject };
  }

  const brevoKey = process.env.BREVO_API_KEY?.trim();
  if (brevoKey) {
    const fromEmail = process.env.EMAIL_FROM?.trim() || recipients[0];
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": brevoKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        sender: { name: "Hunarho Analytics AI", email: fromEmail },
        to: recipients.map((email) => ({ email })),
        subject,
        htmlContent: html,
        textContent: text,
      }),
    });
    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      return {
        ok: false,
        provider: "brevo",
        recipients,
        rangeLabel,
        subject,
        error: `Brevo API error (${res.status}): ${errBody}`,
      };
    }
    return { ok: true, provider: "brevo", recipients, rangeLabel, subject };
  }

  return {
    ok: false,
    recipients,
    rangeLabel,
    subject,
    error: "No email provider key configured (set RESEND_API_KEY or BREVO_API_KEY).",
  };
}
