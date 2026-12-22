import { cookies } from "next/headers";
import { ADMIN_COOKIE, isValidSessionToken } from "@/lib/admin-session";
import AdminDashboard from "./admin-dashboard";
import AdminLogin from "./admin-login";

// Server Component: it reads the session cookie and decides whether to show
// the login form or the dashboard. The check happens on the server, so the
// dashboard code is never sent to an unauthenticated visitor... well, the JS
// bundle is still public, but the data queries only run after this gate.
export default async function AdminPage() {
  const store = await cookies();
  const authed = isValidSessionToken(store.get(ADMIN_COOKIE)?.value);

  return authed ? <AdminDashboard /> : <AdminLogin />;
}
