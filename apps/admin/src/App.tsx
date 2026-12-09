import type {
  AdminTestimonial,
  CrmSyncStatus,
  TestimonialStats,
  TestimonialStatus,
} from "@repo/db/types";
import { useCallback, useEffect, useState, type CSSProperties, type FormEvent } from "react";
import { api, ApiError, authClient } from "./api";

type Tab = TestimonialStatus | "all";
const tabs: Tab[] = ["pending", "approved", "rejected", "all"];

export function App() {
  const { data: session, isPending } = authClient.useSession();

  if (isPending) return <p style={styles.page}>Loading…</p>;
  if (!session) return <SignIn />;

  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <h1 style={{ margin: 0 }}>Zenv Tracker · Admin</h1>
        <span>
          {session.user.email}{" "}
          <button type="button" onClick={() => authClient.signOut()}>
            Sign out
          </button>
        </span>
      </header>
      <Moderation />
    </div>
  );
}

function Moderation() {
  const [tab, setTab] = useState<Tab>("pending");
  const [items, setItems] = useState<AdminTestimonial[] | null>(null);
  const [stats, setStats] = useState<TestimonialStats | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    const query = tab === "all" ? "" : `?status=${tab}`;
    Promise.all([
      api<{ testimonials: AdminTestimonial[] }>(`/api/admin/testimonials${query}`),
      api<TestimonialStats>("/api/admin/stats"),
    ])
      .then(([list, s]) => {
        setItems(list.testimonials);
        setStats(s);
        setError(null);
      })
      .catch((e: Error) =>
        setError(
          e instanceof ApiError && e.status === 403
            ? "Your account is not an admin. Set role = 'admin' on your user row."
            : e.message,
        ),
      );
  }, [tab]);

  useEffect(load, [load]);

  async function update(id: string, patch: { status?: TestimonialStatus; featured?: boolean }) {
    await api(`/api/admin/testimonials/${id}`, { method: "PATCH", body: JSON.stringify(patch) });
    load();
  }

  async function remove(id: string) {
    if (!confirm("Delete this testimonial permanently?")) return;
    await api(`/api/admin/testimonials/${id}`, { method: "DELETE" });
    load();
  }

  async function resync(id: string) {
    await api(`/api/admin/testimonials/${id}/resync`, { method: "POST" });
    load();
  }

  if (error) return <p role="alert">{error}</p>;

  return (
    <>
      {stats && (
        <section style={styles.stats}>
          <Stat label="Pending review" value={stats.counts.pending} />
          <Stat label="Approved" value={stats.counts.approved} />
          <Stat label="Rejected" value={stats.counts.rejected} />
          <Stat label="Featured" value={stats.featured} />
          <Stat label="Avg rating (approved)" value={stats.averageRating?.toFixed(2) ?? "–"} />
        </section>
      )}

      <div role="tablist" style={{ display: "flex", gap: 8, margin: "16px 0" }}>
        {tabs.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            style={{ ...styles.tab, ...(tab === t ? styles.tabActive : {}) }}
          >
            {t}
            {t !== "all" && stats ? ` (${stats.counts[t]})` : ""}
          </button>
        ))}
      </div>

      {!items && <p>Loading…</p>}
      {items?.length === 0 && <p>Nothing here.</p>}
      {items?.map((t) => (
        <article key={t.id} style={{ ...styles.card, ...(t.featured ? styles.featured : {}) }}>
          <div style={styles.row}>
            <div>
              <strong>{t.authorName}</strong>
              <span style={styles.muted}>
                {" "}
                {[t.authorRole, t.company].filter(Boolean).join(" · ")}
              </span>
              <div style={styles.muted}>
                {t.authorEmail} · {new Date(t.createdAt).toLocaleString()}
                {t.userId ? " · signed-in user" : " · public form"}
              </div>
            </div>
            <span style={{ color: "#f5a524", whiteSpace: "nowrap" }}>
              {"★".repeat(t.rating)}
              {"☆".repeat(5 - t.rating)}
            </span>
          </div>

          <p style={{ whiteSpace: "pre-line" }}>{t.message}</p>

          <div style={styles.row}>
            <span>
              <Badge text={t.status} color={statusColor[t.status]} />{" "}
              <Badge
                text={`Zoho: ${t.crmSyncStatus}`}
                color={crmColor[t.crmSyncStatus]}
                title={t.crmSyncError ?? t.zohoId ?? undefined}
              />
            </span>
            <span style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {t.status !== "approved" && (
                <button type="button" onClick={() => update(t.id, { status: "approved" })}>
                  Approve
                </button>
              )}
              {t.status !== "rejected" && (
                <button type="button" onClick={() => update(t.id, { status: "rejected" })}>
                  Reject
                </button>
              )}
              {t.status === "approved" && (
                <button type="button" onClick={() => update(t.id, { featured: !t.featured })}>
                  {t.featured ? "Unfeature" : "Feature"}
                </button>
              )}
              {t.crmSyncStatus === "failed" && (
                <button type="button" onClick={() => resync(t.id)}>
                  Retry Zoho
                </button>
              )}
              <button type="button" onClick={() => remove(t.id)}>
                Delete
              </button>
            </span>
          </div>
        </article>
      ))}
    </>
  );
}

function SignIn() {
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const result = await authClient.signIn.email({
      email: String(form.get("email")),
      password: String(form.get("password")),
    });
    setError(result.error?.message ?? null);
  }

  return (
    <form onSubmit={onSubmit} style={{ ...styles.page, display: "grid", gap: 8, maxWidth: 320 }}>
      <h1>Admin sign in</h1>
      <input name="email" type="email" placeholder="Email" required />
      <input name="password" type="password" placeholder="Password" required />
      <button type="submit">Sign in</button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div style={styles.stat}>
      <div style={{ fontSize: 28, fontWeight: 700 }}>{value}</div>
      <div style={styles.muted}>{label}</div>
    </div>
  );
}

function Badge({ text, color, title }: { text: string; color: string; title?: string }) {
  return (
    <span title={title} style={{ ...styles.badge, background: color }}>
      {text}
    </span>
  );
}

const statusColor: Record<TestimonialStatus, string> = {
  pending: "#6b7280",
  approved: "#16a34a",
  rejected: "#dc2626",
};

const crmColor: Record<CrmSyncStatus, string> = {
  pending: "#6b7280",
  synced: "#2563eb",
  failed: "#dc2626",
  skipped: "#9ca3af",
};

const border = "1px solid color-mix(in srgb, currentColor 15%, transparent)";

const styles = {
  page: {
    fontFamily: "system-ui, sans-serif",
    maxWidth: 960,
    margin: "2rem auto",
    padding: "0 1rem",
  },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 },
  stats: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
    gap: 12,
    marginTop: 24,
  },
  stat: { border, borderRadius: 12, padding: 16 },
  tab: {
    textTransform: "capitalize",
    padding: "6px 14px",
    borderRadius: 999,
    border,
    background: "none",
    color: "inherit",
    cursor: "pointer",
  },
  tabActive: { background: "CanvasText", color: "Canvas" },
  card: { border, borderRadius: 12, padding: 16, marginBottom: 12 },
  featured: { borderColor: "#f5a524", borderWidth: 2 },
  row: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
    flexWrap: "wrap",
  },
  muted: { color: "GrayText", fontSize: 14 },
  badge: {
    color: "white",
    borderRadius: 999,
    padding: "2px 10px",
    fontSize: 12,
    textTransform: "capitalize",
  },
} satisfies Record<string, CSSProperties>;
