const BASE = import.meta.env.PUBLIC_API_URL ?? "http://localhost:8787";

export type ActivityType = "linkedin" | "testimonial" | "referral";
export type ActivityStatus = "pending" | "approved" | "converted" | "published";

export type Activity = {
  id: string;
  user_id: string;
  type: ActivityType;
  title: string;
  content: string | null;
  url: string | null;
  person_name: string | null;
  status: ActivityStatus;
  created_at: string;
};

export type Stats = {
  totals: { type: ActivityType; status: ActivityStatus; count: number }[];
  monthly: { month: string; type: ActivityType; count: number }[];
};

// Small fetch helper: sends the login cookie and turns errors into exceptions
export async function api<T = unknown>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `Request failed (${res.status})`);
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}
