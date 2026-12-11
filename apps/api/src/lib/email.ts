// Sends emails through Brevo (https://www.brevo.com) using a plain fetch call,
// so it works on Cloudflare Workers without extra packages.

export type EmailEnv = {
  BREVO_API_KEY?: string; // from Brevo → SMTP & API → API Keys
  EMAIL_FROM?: string; // a sender email you verified in Brevo (e.g. your Gmail)
  EMAIL_FROM_NAME?: string; // name shown in the inbox, e.g. "ZenCube"
};

type OtpType = "sign-in" | "email-verification" | "forget-password" | (string & {});

const SUBJECTS: Record<string, string> = {
  "email-verification": "Verify your email",
  "sign-in": "Your sign-in code",
  "forget-password": "Reset your password",
};

function otpEmailHtml(otp: string, heading: string) {
  return `<!doctype html>
<html>
  <body style="margin:0;padding:0;background:#f4f5fb;font-family:Arial,Helvetica,sans-serif;">
    <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px;">
      <tr><td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:14px;overflow:hidden;">
          <tr><td style="background:#4f46e5;padding:22px 28px;color:#ffffff;font-size:22px;font-weight:bold;">ZenCube</td></tr>
          <tr><td style="padding:28px;">
            <h1 style="margin:0 0 10px;font-size:22px;color:#0f172a;">${heading}</h1>
            <p style="margin:0 0 22px;color:#475569;font-size:15px;line-height:1.5;">
              Use this code to continue. It expires in <b>5 minutes</b>.
            </p>
            <div style="font-size:34px;font-weight:bold;letter-spacing:10px;color:#4f46e5;background:#eef2ff;border-radius:10px;padding:16px;text-align:center;">
              ${otp}
            </div>
            <p style="margin:22px 0 0;color:#94a3b8;font-size:13px;line-height:1.5;">
              If you didn't request this, you can safely ignore this email. Never share this code with anyone.
            </p>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;
}

export async function sendOtpEmail(env: EmailEnv, to: string, otp: string, type: OtpType) {
  // No email settings yet → fall back to printing the code in the terminal (local dev)
  if (!env.BREVO_API_KEY || !env.EMAIL_FROM) {
    console.log(`📧 [email not configured] OTP for ${to} [${type}]: ${otp}`);
    return;
  }

  const subject = `${SUBJECTS[type] ?? "Your code"}: ${otp}`;

  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "api-key": env.BREVO_API_KEY,
      "content-type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify({
      sender: { name: env.EMAIL_FROM_NAME ?? "ZenCube", email: env.EMAIL_FROM },
      to: [{ email: to }],
      subject,
      htmlContent: otpEmailHtml(otp, SUBJECTS[type] ?? "Your verification code"),
      textContent: `Your ZenCube code is ${otp}. It expires in 5 minutes.`,
    }),
  });

  if (!res.ok) {
    console.error(`❌ Brevo email failed (${res.status}):`, await res.text());
    throw new Error("Could not send the verification email. Please try again.");
  }
  console.log(`📧 OTP email sent to ${to}`);
}
