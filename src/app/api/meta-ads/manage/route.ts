import { NextRequest, NextResponse } from "next/server";
import { getMetaAccessToken, getMetaApiVersion, isMetaConfigured } from "@/lib/metaAccounts";

function isManagementEnabled(): boolean {
  return process.env.META_ENABLE_MANAGEMENT?.trim().toLowerCase() === "true";
}

export async function GET() {
  return NextResponse.json(
    {
      managementEnabled: isManagementEnabled(),
      configured: isMetaConfigured(),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(req: NextRequest) {
  try {
    if (!isManagementEnabled()) {
      return NextResponse.json(
        {
          error:
            "Campaign management is disabled (read-only mode). Set META_ENABLE_MANAGEMENT=true with an ads_management token to enable Pause/Resume and budget updates.",
        },
        { status: 403 }
      );
    }

    const token = getMetaAccessToken();
    if (!token || !isMetaConfigured()) {
      return NextResponse.json(
        { error: "Meta Ads credentials are not configured." },
        { status: 400 }
      );
    }

    const body = (await req.json()) as {
      campaignId?: string;
      action?: "status" | "budget";
      status?: "ACTIVE" | "PAUSED";
      dailyBudget?: number;
    };

    const campaignId = body.campaignId?.trim();
    if (!campaignId || campaignId.includes("-camp-")) {
      return NextResponse.json(
        { error: "Live Meta campaign ID is required (demo campaigns cannot be mutated)." },
        { status: 400 }
      );
    }

    const form = new URLSearchParams();
    form.set("access_token", token);

    if (body.action === "status") {
      if (body.status !== "ACTIVE" && body.status !== "PAUSED") {
        return NextResponse.json(
          { error: "status must be ACTIVE or PAUSED" },
          { status: 400 }
        );
      }
      form.set("status", body.status);
    } else if (body.action === "budget") {
      const budget = Number(body.dailyBudget);
      if (!Number.isFinite(budget) || budget <= 0) {
        return NextResponse.json(
          { error: "dailyBudget must be a positive number" },
          { status: 400 }
        );
      }
      // Meta Marketing API expects daily_budget in minor currency units (paise/cents)
      form.set("daily_budget", String(Math.round(budget * 100)));
    } else {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }

    const version = getMetaApiVersion();
    const res = await fetch(`https://graph.facebook.com/${version}/${encodeURIComponent(campaignId)}`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form.toString(),
      signal: AbortSignal.timeout(15000),
    });

    const json = (await res.json()) as { success?: boolean; error?: { message?: string } };
    if (!res.ok || json.error) {
      return NextResponse.json(
        {
          error:
            json.error?.message ||
            `Meta Graph API returned HTTP ${res.status} (ensure token has ads_management permission).`,
        },
        { status: res.status >= 400 ? res.status : 400 }
      );
    }

    return NextResponse.json({
      success: Boolean(json.success ?? true),
      campaignId,
      action: body.action,
    });
  } catch (error) {
    console.error("POST /api/meta-ads/manage error:", error);
    return NextResponse.json(
      { error: "Failed to update Meta Ads campaign" },
      { status: 500 }
    );
  }
}
