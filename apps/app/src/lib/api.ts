import { apiUrl } from "./auth-client";

/** fetch wrapper for the Hono API that sends the better-auth session cookie. */
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${apiUrl}${path}`, {
    ...init,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...init.headers },
  });
  if (res.status === 204) return undefined as T;
  const body = (await res.json().catch(() => null)) as
    | (T & { error?: string | { fieldErrors?: Record<string, string[]> } })
    | null;
  if (!res.ok) {
    const err = body?.error;
    const message =
      typeof err === "string"
        ? err
        : err?.fieldErrors
          ? `Please check: ${Object.keys(err.fieldErrors).join(", ")}`
          : `Request failed (${res.status})`;
    throw new Error(message);
  }
  return body as T;
}
