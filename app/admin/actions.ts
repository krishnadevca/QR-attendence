"use server";

// Server Actions for the /admin passcode gate. They run on the server, so the
// passcode comparison never ships to the browser - only the result does.

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import {
  ADMIN_COOKIE,
  ADMIN_COOKIE_MAX_AGE,
  issueSessionToken,
} from "@/lib/admin-session";

export type LoginResult = { ok: boolean; error?: string };

export async function loginAction(passcode: string): Promise<LoginResult> {
  // Trim so a stray space at the end of a paste does not lock the admin out.
  const expected = process.env.ADMIN_PASSCODE ?? "admin123";

  if (!passcode.trim() || passcode.trim() !== expected) {
    // Deliberately vague: do not tell the visitor which part was wrong.
    return { ok: false, error: "Incorrect passcode." };
  }

  const store = await cookies();
  store.set(ADMIN_COOKIE, issueSessionToken(), {
    httpOnly: true, // JavaScript cannot read it, which blocks XSS theft
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ADMIN_COOKIE_MAX_AGE,
  });

  revalidatePath("/admin");
  return { ok: true };
}

export async function logoutAction(): Promise<void> {
  const store = await cookies();
  store.delete(ADMIN_COOKIE);
  revalidatePath("/admin");
}
