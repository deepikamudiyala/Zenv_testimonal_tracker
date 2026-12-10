import { createAuthClient } from "better-auth/client";
import { emailOTPClient } from "better-auth/client/plugins";

export const authClient = createAuthClient({
  baseURL: import.meta.env.PUBLIC_API_URL ?? "http://localhost:8787",
  plugins: [emailOTPClient()],
});