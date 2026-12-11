import { createAuthClient } from "better-auth/client";
import { emailOTPClient, inferAdditionalFields } from "better-auth/client/plugins";

export const authClient = createAuthClient({
  baseURL: import.meta.env.PUBLIC_API_URL ?? "http://localhost:8787",
  plugins: [
    emailOTPClient(),
    inferAdditionalFields({
      user: {
        college: { type: "string", required: false },
        branch: { type: "string", required: false },
        place: { type: "string", required: false },
        referralLink: { type: "string", required: false },
      },
    }),
  ],
});
