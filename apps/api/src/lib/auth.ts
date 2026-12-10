import { betterAuth, type BetterAuthOptions } from "better-auth";
import { emailOTP } from "better-auth/plugins";
import type { Pool } from "@neondatabase/serverless";

type AuthEnv = { BETTER_AUTH_SECRET: string; BETTER_AUTH_URL: string };

export const trustedOrigins = ["http://localhost:4321", "http://localhost:5173"];

export function createAuth(env: AuthEnv, pool: Pool | BetterAuthOptions["database"]) {
  return betterAuth({
    // Accepts a pg Pool or a Neon Pool. Neon's Pool is pg-compatible at runtime, but its
    // Client.connect() is typed as Promise<void> where Kysely's PostgresPool expects Promise<PostgresClient>.
    database: pool as unknown as BetterAuthOptions["database"],
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    trustedOrigins,
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
    },
    plugins: [
      emailOTP({
        otpLength: 6,
        expiresIn: 300,
        sendVerificationOnSignUp: true,
        overrideDefaultEmailVerification: true,
        async sendVerificationOTP({ email, otp, type }) {
          console.log(`📧 OTP for ${email} [${type}]: ${otp}`); // dev only
        },
      }),
    ],
  });
}