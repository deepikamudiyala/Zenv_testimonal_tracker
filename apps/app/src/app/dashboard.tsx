"use client";

import type { MyTestimonial, TestimonialStatus } from "@repo/db/types";
import { useCallback, useEffect, useState, type CSSProperties, type FormEvent } from "react";
import { api } from "@/lib/api";
import { authClient } from "@/lib/auth-client";

export function Dashboard() {
  const { data: session, isPending } = authClient.useSession();

  if (isPending) return <p>Loading…</p>;
  if (!session) return <AuthForm />;

  return (
    <>
      <p>
        Signed in as <strong>{session.user.email}</strong>{" "}
        <button type="button" onClick={() => authClient.signOut()}>
          Sign out
        </button>
      </p>
      <MyTestimonials defaultName={session.user.name} />
    </>
  );
}

function MyTestimonials({ defaultName }: { defaultName: string }) {
  const [items, setItems] = useState<MyTestimonial[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    api<{ testimonials: MyTestimonial[] }>("/api/testimonials/mine")
      .then((d) => setItems(d.testimonials))
      .catch((e: Error) => setError(e.message));
  }, []);

  useEffect(load, [load]);

  async function withdraw(id: string) {
    if (!confirm("Withdraw this testimonial?")) return;
    await api(`/api/testimonials/mine/${id}`, { method: "DELETE" });
    load();
  }

  return (
    <>
      <SubmitForm defaultName={defaultName} onSubmitted={load} />
      <h2>My testimonials</h2>
      {error && <p role="alert">{error}</p>}
      {!items && !error && <p>Loading…</p>}
      {items?.length === 0 && <p>You haven&apos;t submitted any testimonials yet.</p>}
      {items?.map((t) => (
        <article key={t.id} style={card}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
            <Stars rating={t.rating} />
            <span>
              {t.featured && <span style={badge("#f5a524")}>Featured</span>}{" "}
              <span style={badge(statusColor[t.status])}>{t.status}</span>
            </span>
          </div>
          <p style={{ whiteSpace: "pre-line" }}>{t.message}</p>
          <small style={{ color: "GrayText" }}>
            Submitted {new Date(t.createdAt).toLocaleDateString()}
            {t.reviewedAt && ` · reviewed ${new Date(t.reviewedAt).toLocaleDateString()}`}
          </small>{" "}
          <button type="button" onClick={() => withdraw(t.id)}>
            Withdraw
          </button>
        </article>
      ))}
    </>
  );
}

function SubmitForm({
  defaultName,
  onSubmitted,
}: {
  defaultName: string;
  onSubmitted: () => void;
}) {
  const [rating, setRating] = useState(5);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const data = Object.fromEntries(new FormData(formEl));
    setBusy(true);
    setStatus(null);
    try {
      await api("/api/testimonials", {
        method: "POST",
        body: JSON.stringify({ ...data, rating }),
      });
      formEl.reset();
      setRating(5);
      setStatus("Thanks! Your testimonial is pending review.");
      onSubmitted();
    } catch (err) {
      setStatus((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} style={{ ...card, display: "grid", gap: 8 }}>
      <h2 style={{ margin: 0 }}>Share your experience</h2>
      <input name="authorName" defaultValue={defaultName} placeholder="Name" required />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        <input name="authorRole" placeholder="Role (e.g. Student)" />
        <input name="company" placeholder="Company / college" />
      </div>
      <input name="avatarUrl" type="url" placeholder="Photo URL (https://…)" />
      <fieldset style={{ border: "none", padding: 0, margin: 0 }}>
        <legend>Rating</legend>
        {[1, 2, 3, 4, 5].map((n) => (
          <label
            key={n}
            title={`${n} star${n > 1 ? "s" : ""}`}
            style={{ fontSize: 24, cursor: "pointer", color: n <= rating ? "#f5a524" : "GrayText" }}
          >
            <input
              type="radio"
              name="rating"
              value={n}
              checked={rating === n}
              onChange={() => setRating(n)}
              style={{ position: "absolute", opacity: 0 }}
            />
            ★
          </label>
        ))}
      </fieldset>
      <textarea
        name="message"
        placeholder="What was your experience like?"
        required
        minLength={10}
        maxLength={1000}
        rows={5}
      />
      <button type="submit" disabled={busy}>
        {busy ? "Submitting…" : "Submit"}
      </button>
      {status && <output>{status}</output>}
    </form>
  );
}

function AuthForm() {
  const [mode, setMode] = useState<"sign-in" | "sign-up">("sign-in");
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email"));
    const password = String(form.get("password"));
    const result =
      mode === "sign-up"
        ? await authClient.signUp.email({ email, password, name: String(form.get("name")) })
        : await authClient.signIn.email({ email, password });
    if (result.error) setError(result.error.message ?? "Something went wrong");
  }

  return (
    <form onSubmit={onSubmit} style={{ display: "grid", gap: 8, maxWidth: 320 }}>
      <h2>{mode === "sign-in" ? "Sign in" : "Create account"}</h2>
      {mode === "sign-up" && <input name="name" placeholder="Name" required />}
      <input name="email" type="email" placeholder="Email" required />
      <input name="password" type="password" placeholder="Password" minLength={8} required />
      <button type="submit">{mode === "sign-in" ? "Sign in" : "Sign up"}</button>
      <button type="button" onClick={() => setMode(mode === "sign-in" ? "sign-up" : "sign-in")}>
        {mode === "sign-in" ? "Need an account?" : "Have an account?"}
      </button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}

function Stars({ rating }: { rating: number }) {
  return (
    <span style={{ color: "#f5a524" }} aria-label={`${rating} out of 5`}>
      {"★".repeat(rating)}
      {"☆".repeat(5 - rating)}
    </span>
  );
}

const statusColor: Record<TestimonialStatus, string> = {
  pending: "#6b7280",
  approved: "#16a34a",
  rejected: "#dc2626",
};

const card: CSSProperties = {
  border: "1px solid color-mix(in srgb, currentColor 15%, transparent)",
  borderRadius: 12,
  padding: 16,
  margin: "16px 0",
};

const badge = (color: string): CSSProperties => ({
  background: color,
  color: "white",
  borderRadius: 999,
  padding: "2px 10px",
  fontSize: 12,
  textTransform: "capitalize",
});
