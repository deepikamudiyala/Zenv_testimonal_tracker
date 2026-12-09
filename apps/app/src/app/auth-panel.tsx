"use client";

import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";

export function AuthPanel() {
  const { data: session, isPending } = authClient.useSession();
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

  if (isPending) return <p>Loading session…</p>;

  if (session) {
    return (
      <section>
        <p>
          Signed in as <strong>{session.user.email}</strong>
        </p>
        <button type="button" onClick={() => authClient.signOut()}>
          Sign out
        </button>
      </section>
    );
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
