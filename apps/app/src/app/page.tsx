import { headers } from "next/headers";
import { Dashboard } from "./dashboard";

// Reading request headers makes this page render on the server for every request.
export default async function Home() {
  const h = await headers();
  const country = h.get("cf-ipcountry");

  return (
    <main>
      <h1>Zenv Tracker</h1>
      <p style={{ color: "GrayText" }}>
        Share your experience and track the status of your testimonials
        {country ? ` · visiting from ${country}` : ""}.
      </p>
      <Dashboard />
    </main>
  );
}
