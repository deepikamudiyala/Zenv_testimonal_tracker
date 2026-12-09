import { createAuthClient } from "better-auth/react";

/** Shared React auth client for the Next.js app and the Vite admin panel. */
export function createClient(apiUrl: string) {
  return createAuthClient({
    baseURL: apiUrl,
    basePath: "/api/auth",
    fetchOptions: { credentials: "include" },
  });
}

export type AuthClient = ReturnType<typeof createClient>;
