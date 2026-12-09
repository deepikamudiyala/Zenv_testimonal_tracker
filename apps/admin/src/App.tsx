import { createClient } from "@repo/auth/client";
import { useEffect, useState, type FormEvent } from "react";

const apiUrl = import.meta.env.VITE_API_URL ?? "http://localhost:8787";
const authClient = createClient(apiUrl);

interface Lead {
  id: string;
  firstName: string | null;
  lastName: string;
  email: string;
  company: string | null;
  syncStatus: "pending" | "synced" | "failed";
  createdAt: string;
}

export function App() {
  const { data: session, isPending } = authClient.useSession();

  if (isPending) return <p style={styles.page}>Loading…</p>;
  if (!session) return <SignIn />;

  return (
    <div style={styles.page}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h1>Admin</h1>
        <span>
          {session.user.email}{" "}
          <button type="button" onClick={() => authClient.signOut()}>
            Sign out
          </button>
        </span>
      </header>
      <Leads />
    </div>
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

function Leads() {
  const [leads, setLeads] = useState<Lead[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`${apiUrl}/api/admin/leads`, { credentials: "include" })
      .then(async (res) => {
        if (!res.ok)
          throw new Error(
            res.status === 403 ? "Your account is not an admin." : `HTTP ${res.status}`,
          );
        return (await res.json()) as { leads: Lead[] };
      })
      .then((d) => setLeads(d.leads))
      .catch((e: Error) => setError(e.message));
  }, []);

  if (error) return <p role="alert">{error}</p>;
  if (!leads) return <p>Loading leads…</p>;
  if (leads.length === 0) return <p>No leads yet.</p>;

  return (
    <table style={{ width: "100%", borderCollapse: "collapse" }}>
      <thead>
        <tr>
          <th align="left">Name</th>
          <th align="left">Email</th>
          <th align="left">Company</th>
          <th align="left">Zoho sync</th>
          <th align="left">Created</th>
        </tr>
      </thead>
      <tbody>
        {leads.map((l) => (
          <tr key={l.id}>
            <td>{[l.firstName, l.lastName].filter(Boolean).join(" ")}</td>
            <td>{l.email}</td>
            <td>{l.company}</td>
            <td>{l.syncStatus}</td>
            <td>{new Date(l.createdAt).toLocaleString()}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const styles = {
  page: {
    fontFamily: "system-ui, sans-serif",
    maxWidth: 960,
    margin: "2rem auto",
    padding: "0 1rem",
  },
} as const;
