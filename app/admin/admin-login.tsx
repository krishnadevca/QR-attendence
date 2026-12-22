"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { loginAction } from "./actions";

export default function AdminLogin() {
  const router = useRouter();
  const [passcode, setPasscode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    startTransition(async () => {
      const result = await loginAction(passcode);
      if (result.ok) {
        // The server component re-reads the cookie and swaps in the dashboard.
        router.refresh();
      } else {
        setError(result.error ?? "Incorrect passcode.");
        setPasscode("");
      }
    });
  }

  return (
    <div className="mx-auto flex max-w-sm flex-col items-center gap-6 py-10 text-center">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold text-stone-900">Admin Access</h1>
        <p className="text-sm text-stone-500">
          Enter the admin passcode to view attendance records and reports.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="w-full space-y-4 rounded-xl border border-stone-200 bg-white p-6 shadow-sm"
      >
        <div className="space-y-1 text-left">
          <label
            htmlFor="passcode"
            className="block text-sm font-medium text-stone-900"
          >
            Passcode
          </label>
          <input
            id="passcode"
            type="password"
            autoComplete="current-password"
            value={passcode}
            onChange={(event) => setPasscode(event.target.value)}
            placeholder="Admin passcode"
            className="w-full rounded-md border border-stone-300 px-3 py-2 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/10"
          />
        </div>

        {error ? (
          <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={pending || !passcode}
          className="w-full rounded-md bg-teal-700 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-stone-300"
        >
          {pending ? "Checking..." : "Sign in"}
        </button>
      </form>

      <p className="text-xs text-stone-400">
        Default passcode is <code className="font-mono">admin123</code> until you
        set <code className="font-mono">ADMIN_PASSCODE</code> in{" "}
        <code className="font-mono">.env.local</code>.
      </p>
    </div>
  );
}
