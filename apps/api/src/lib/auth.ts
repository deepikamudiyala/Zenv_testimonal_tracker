import { betterAuth, type BetterAuthOptions } from "better-auth";
import { emailOTP } from "better-auth/plugins";
import { sendOtpEmail, type EmailEnv } from "./email";

type AuthEnv = { BETTER_AUTH_SECRET: string; BETTER_AUTH_URL: string } & EmailEnv;

export const trustedOrigins = ["http://localhost:4321", "http://localhost:5173"];

export function createAuth(env: AuthEnv, database: BetterAuthOptions["database"]) {
  return betterAuth({
    database,
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    trustedOrigins,

    // Extra profile fields (image already exists on the user table)
    user: {
      additionalFields: {
        college: { type: "string", required: false },
        branch: { type: "string", required: false },
        place: { type: "string", required: false },
        referralLink: { type: "string", required: false },
      },
    },

    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
    },

    plugins: [
      emailOTP({
        otpLength: 6,
        expiresIn: 300,
        sendVerificationOnSignUp: false, // the frontend requests the OTP itself
        overrideDefaultEmailVerification: true,
        async sendVerificationOTP({ email, otp, type }) {
          await sendOtpEmail(env, email, otp, type); // real email (falls back to terminal if not configured)
        },
      }),
    ],
  });
}
