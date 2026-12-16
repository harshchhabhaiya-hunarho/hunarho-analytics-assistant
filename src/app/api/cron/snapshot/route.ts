import { NextRequest, NextResponse } from "next/server";
import { detectAnomalies } from "@/lib/alerts";
import { fetchAnalyticsSnapshot } from "@/lib/ga4";
import { saveSnapshotIfDue } from "@/lib/mongodb";
import { getConfiguredSites } from "@/lib/sites";

export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (cronSecret) {
    const auth = req.headers.get("authorization");
    if (auth !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  try {
    const sites = getConfiguredSites();
    const targetIds = sites.map((s) => s.id);
    if (sites.length > 1) {
      targetIds.push("all");
    }
    if (targetIds.length === 0) {
      return NextResponse.json(
        { ok: true, saved: 0, message: "No GA4 sites configured" },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    const snapshots = await Promise.all(
      targetIds.map((id) =>
        fetchAnalyticsSnapshot(id, { startDate: "today", endDate: "today" })
      )
    );

    await Promise.all(snapshots.map((snap) => saveSnapshotIfDue(snap)));

    const alerts = snapshots
      .filter((s) => s.siteId !== "all")
      .flatMap((s) => detectAnomalies(s));

    const webhookUrl = process.env.ALERT_WEBHOOK_URL?.trim();
    let webhookSent = false;
    if (webhookUrl && alerts.length > 0) {
      try {
        const lines = alerts.map((a) => `• *${a.title}*: ${a.detail}`).join("\n");
        const text = `Hunarho Analytics Alert:\n${lines}`;
        const webhookRes = await fetch(webhookUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, content: text, alerts }),
        });
        webhookSent = webhookRes.ok;
      } catch (err) {
        console.error("Alert webhook failed:", err);
      }
    }

    return NextResponse.json(
      {
        ok: true,
        timestamp: new Date().toISOString(),
        sitesProcessed: snapshots.length,
        alerts,
        webhookSent,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("Cron snapshot error:", err);
    return NextResponse.json(
      { error: "Failed to run scheduled snapshot" },
      { status: 500 }
    );
  }
}
