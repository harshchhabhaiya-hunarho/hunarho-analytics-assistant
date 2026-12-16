import { NextResponse } from "next/server";
import { getOAuthClient } from "@/lib/ga4";
import { checkMongoHealth } from "@/lib/mongodb";
import { getConfiguredSites } from "@/lib/sites";
import { isAuthEnabled } from "@/lib/auth";

export async function GET() {
  const sites = getConfiguredSites();
  const gaClient = getOAuthClient();
  let gaConnected = false;
  let gaError: string | undefined;

  if (gaClient && sites.length > 0 && sites[0].propertyId) {
    try {
      await gaClient.runRealtimeReport({
        property: `properties/${sites[0].propertyId}`,
        metrics: [{ name: "activeUsers" }],
      });
      gaConnected = true;
    } catch (err) {
      gaError = err instanceof Error ? err.message : "GA4 realtime check failed";
    }
  } else if (sites.length === 0) {
    gaError = "No GA4 properties configured";
  } else {
    gaError = "Google OAuth credentials missing";
  }

  const mongo = await checkMongoHealth();
  const groqConfigured = Boolean(process.env.GROQ_API_KEY?.trim());
  const geminiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
  const cronConfigured = Boolean(process.env.CRON_SECRET?.trim());
  const webhookConfigured = Boolean(process.env.ALERT_WEBHOOK_URL?.trim());
  const dailyEmailConfigured = Boolean(
    process.env.DAILY_REPORT_EMAIL?.trim() &&
      (process.env.RESEND_API_KEY?.trim() || process.env.BREVO_API_KEY?.trim())
  );
  const authProtected = isAuthEnabled();

  const ok = gaConnected && (mongo.configured ? mongo.connected : true);

  return NextResponse.json(
    {
      ok,
      timestamp: new Date().toISOString(),
      checks: {
        ga4: {
          connected: gaConnected,
          sitesCount: sites.length,
          sites: sites.map((s) => ({ id: s.id, name: s.name })),
          ...(gaError ? { error: gaError } : {}),
        },
        mongodb: mongo,
        ai: {
          groq: groqConfigured,
          gemini: geminiConfigured,
          rulesFallback: true,
        },
        security: {
          passcodeProtected: authProtected,
          cronSecretConfigured: cronConfigured,
          webhookAlertsConfigured: webhookConfigured,
          dailyEmailConfigured,
        },
      },
    },
    { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } }
  );
}
