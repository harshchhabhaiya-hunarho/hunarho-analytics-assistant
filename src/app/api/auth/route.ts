import { NextRequest, NextResponse } from "next/server";
import {
  AUTH_COOKIE_NAME,
  authenticatePasscode,
  createSessionToken,
  isAuthEnabled,
  verifyAndReadSession,
} from "@/lib/auth";

export async function GET(req: NextRequest) {
  const protectedMode = isAuthEnabled();
  const token = req.cookies.get(AUTH_COOKIE_NAME)?.value;
  const user = await verifyAndReadSession(token);
  const authenticated = protectedMode ? user !== null : true;
  return NextResponse.json(
    {
      protected: protectedMode,
      authenticated,
      user: user ?? null,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(req: NextRequest) {
  if (!isAuthEnabled()) {
    return NextResponse.json(
      { error: "Passcode login is not configured (set DASHBOARD_PASSCODE or DASHBOARD_PASSCODES)." },
      { status: 400 }
    );
  }

  try {
    const body = (await req.json()) as { passcode?: string; name?: string };
    const user = authenticatePasscode(body.passcode ?? "", body.name);

    if (!user) {
      return NextResponse.json(
        { error: "Invalid passcode. Please check your personal passcode and try again." },
        { status: 401 }
      );
    }

    const token = await createSessionToken(user);
    const res = NextResponse.json({ ok: true, protected: true, user });
    res.cookies.set(AUTH_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch {
    return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(AUTH_COOKIE_NAME);
  return res;
}
