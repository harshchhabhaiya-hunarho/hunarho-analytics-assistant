import { NextRequest, NextResponse } from "next/server";
import { isAuthEnabled, verifySessionCookie, AUTH_COOKIE_NAME } from "@/lib/auth";
import { sendDailyYesterdayEmail } from "@/lib/dailyEmail";

async function isAuthorized(req: NextRequest): Promise<boolean> {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = req.headers.get("authorization");
  if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
    return true;
  }

  // Allow signed-in dashboard users to trigger a manual test email from the UI
  if (!isAuthEnabled()) {
    return req.method === "POST" || !cronSecret;
  }

  const cookieVal = req.cookies.get(AUTH_COOKIE_NAME)?.value;
  return verifySessionCookie(cookieVal);
}

export async function GET(req: NextRequest) {
  if (!(await isAuthorized(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await sendDailyYesterdayEmail();
  return NextResponse.json(result, {
    status: result.ok ? 200 : 400,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(req: NextRequest) {
  if (!(await isAuthorized(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await sendDailyYesterdayEmail();
  return NextResponse.json(result, {
    status: result.ok ? 200 : 400,
    headers: { "Cache-Control": "no-store" },
  });
}
