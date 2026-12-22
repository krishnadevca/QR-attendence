import { createHmac, timingSafeEqual } from "node:crypto";

// Server-only helpers for the admin passcode gate. The cookie value is an
// HMAC of a fixed label keyed by the admin passcode, so a visitor cannot just
// type "admin=1" into their cookies - they would need the passcode itself.
//
// This is a *basic* access mechanism, as the project brief asks for. It keeps
// casual visitors out of /admin, but anyone who can read the JavaScript
// bundle or the Supabase anon key can still query the tables directly,
// because schema.sql currently allows everyone. Real access control means
// Supabase Auth + tighter RLS policies - see the note at the bottom of
// supabase/schema.sql.

export const ADMIN_COOKIE = "qa_admin_session";
export const ADMIN_COOKIE_MAX_AGE = 60 * 60 * 8; // 8 hours

function passcode(): string {
  // The fallback keeps the demo runnable before .env.local exists. Change it
  // in production by setting ADMIN_PASSCODE.
  return process.env.ADMIN_PASSCODE ?? "admin123";
}

function sign(value: string): string {
  return createHmac("sha256", passcode())
    .update(`qr-attendance:${value}`)
    .digest("hex");
}

export function issueSessionToken(): string {
  return sign("session");
}

export function isValidSessionToken(value: string | undefined): boolean {
  if (!value) return false;

  const expected = sign("session");
  const a = Buffer.from(value);
  const b = Buffer.from(expected);

  // timingSafeEqual throws on different lengths, so guard first.
  return a.length === b.length && timingSafeEqual(a, b);
}
