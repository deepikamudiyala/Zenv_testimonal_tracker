import { createClient } from "@repo/auth/client";

export const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8787";
export const authClient = createClient(apiUrl);
