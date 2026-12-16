import type { NextRequest } from "next/server";

export const AUTH_COOKIE_NAME = "hunarho_auth";

export interface AuthUser {
  userId: string;
  userName: string;
}

interface PasscodeEntry {
  userId: string;
  userName: string;
  passcode: string;
}

export function normalizeUserId(name: string): string {
  return (
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "team"
  );
}

/**
 * Parses configured user passcodes from:
 * - DASHBOARD_PASSCODES: JSON object {"Harsh":"1234"}, JSON array [{name,passcode}], or "Harsh:1234,Priya:5678"
 * - DASHBOARD_PASSCODE: single shared team passcode
 */
function getPasscodeEntries(): PasscodeEntry[] {
  const entries: PasscodeEntry[] = [];
  const rawMulti = process.env.DASHBOARD_PASSCODES?.trim();

  if (rawMulti) {
    if (rawMulti.startsWith("{") || rawMulti.startsWith("[")) {
      try {
        const parsed = JSON.parse(rawMulti) as unknown;
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            if (item && typeof item === "object") {
              const rec = item as { id?: string; name?: string; passcode?: string };
              const passcode = String(rec.passcode ?? "").trim();
              const userName = String(rec.name ?? rec.id ?? "").trim();
              if (passcode && userName) {
                entries.push({
                  userId: normalizeUserId(rec.id || userName),
                  userName,
                  passcode,
                });
              }
            }
          }
        } else if (parsed && typeof parsed === "object") {
          for (const [name, code] of Object.entries(parsed as Record<string, unknown>)) {
            const passcode = String(code ?? "").trim();
            const userName = name.trim();
            if (passcode && userName) {
              entries.push({
                userId: normalizeUserId(userName),
                userName,
                passcode,
              });
            }
          }
        }
      } catch {
        // Fallback to comma-separated format below
      }
    }

    if (entries.length === 0) {
      for (const pair of rawMulti.split(",")) {
        const sepIdx = pair.indexOf(":");
        if (sepIdx <= 0) continue;
        const userName = pair.slice(0, sepIdx).trim();
        const passcode = pair.slice(sepIdx + 1).trim();
        if (userName && passcode) {
          entries.push({
            userId: normalizeUserId(userName),
            userName,
            passcode,
          });
        }
      }
    }
  }

  return entries;
}

export function isAuthEnabled(): boolean {
  return (
    Boolean(process.env.DASHBOARD_PASSCODE?.trim()) ||
    getPasscodeEntries().length > 0
  );
}

export function authenticatePasscode(
  passcode: string,
  requestedName?: string
): AuthUser | null {
  const code = passcode.trim();
  if (!code) return null;

  const multi = getPasscodeEntries();
  if (multi.length > 0) {
    const matches = multi.filter((e) => e.passcode === code);
    if (matches.length > 0) {
      const cleanReq = requestedName?.trim().toLowerCase();
      if (cleanReq) {
        const namedMatch = matches.find(
          (m) =>
            m.userName.toLowerCase() === cleanReq ||
            m.userId === normalizeUserId(cleanReq)
        );
        if (namedMatch) {
          return { userId: namedMatch.userId, userName: namedMatch.userName };
        }
      }
      return { userId: matches[0].userId, userName: matches[0].userName };
    }
  }

  const single = process.env.DASHBOARD_PASSCODE?.trim();
  if (single && code === single) {
    const cleanName = requestedName?.trim();
    if (cleanName) {
      return { userId: normalizeUserId(cleanName), userName: cleanName };
    }
    return { userId: "team", userName: "Team Member" };
  }

  return null;
}

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(b64: string): string | null {
  try {
    const padded = b64.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((b64.length + 3) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

async function signString(payload: string): Promise<string> {
  const secret =
    process.env.AUTH_SECRET?.trim() ||
    process.env.DASHBOARD_PASSCODE?.trim() ||
    process.env.DASHBOARD_PASSCODES?.trim() ||
    "hunarho-analytics-session-key";
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(payload));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function createSessionToken(user: AuthUser): Promise<string> {
  const payload = toBase64Url(
    JSON.stringify({ userId: user.userId, userName: user.userName, v: 1 })
  );
  const sig = await signString(payload);
  return `${payload}.${sig}`;
}

export async function verifyAndReadSession(
  cookieVal?: string | null
): Promise<AuthUser | null> {
  if (!cookieVal) return null;
  const dotIdx = cookieVal.indexOf(".");
  if (dotIdx <= 0) return null;

  const payload = cookieVal.slice(0, dotIdx);
  const sig = cookieVal.slice(dotIdx + 1);
  const expected = await signString(payload);
  if (sig.length !== expected.length) return null;

  let diff = 0;
  for (let i = 0; i < expected.length; i++) {
    diff |= sig.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  if (diff !== 0) return null;

  const decoded = fromBase64Url(payload);
  if (!decoded) return null;

  try {
    const parsed = JSON.parse(decoded) as { userId?: string; userName?: string };
    if (!parsed.userId || !parsed.userName) return null;
    return { userId: parsed.userId, userName: parsed.userName };
  } catch {
    return null;
  }
}

export async function verifySessionCookie(
  cookieVal?: string | null
): Promise<boolean> {
  if (!isAuthEnabled()) return true;
  const user = await verifyAndReadSession(cookieVal);
  return user !== null;
}

export async function getRequestUser(
  req: NextRequest
): Promise<AuthUser | null> {
  const token = req.cookies.get(AUTH_COOKIE_NAME)?.value;
  return verifyAndReadSession(token);
}
