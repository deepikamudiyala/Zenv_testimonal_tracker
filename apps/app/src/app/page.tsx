import { headers } from "next/headers";
import { AuthPanel } from "./auth-panel";

// Reading request headers makes this page render on the server for every request.
export default async function Home() {
  const h = await headers();
  const country = h.get("cf-ipcountry") ?? "unknown";

  return (
    <main>
      <h1>Turbo Stack App</h1>
      <p>Server-rendered on Cloudflare Workers for a visitor from: {country}</p>
      <AuthPanel />
    </main>
  );
}
