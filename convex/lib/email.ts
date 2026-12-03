// Sends transactional email (verification, password reset) through Resend's
// HTTP API. Configure on each Convex deployment:
//   npx convex env set RESEND_API_KEY re_...
//   npx convex env set EMAIL_FROM "OrderGo <no-reply@yourdomain.com>"
// Without RESEND_API_KEY the email is not sent; the link is written to the
// Convex logs instead, which is enough for local testing only.

type Email = { to: string; subject: string; heading: string; body: string; actionLabel: string; actionUrl: string };

export function isEmailConfigured() {
  return !!process.env.RESEND_API_KEY;
}

function escapeHtml(text: string) {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

function renderHtml({ heading, body, actionLabel, actionUrl }: Email) {
  const url = escapeHtml(actionUrl);
  return `<!doctype html><html><body style="margin:0;background:#f6f6f6;font-family:Arial,Helvetica,sans-serif;color:#1c1917">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:12px;padding:32px">
<tr><td style="font-size:20px;font-weight:bold;color:#ea580c;padding-bottom:16px">OrderGo</td></tr>
<tr><td style="font-size:18px;font-weight:bold;padding-bottom:8px">${escapeHtml(heading)}</td></tr>
<tr><td style="font-size:15px;line-height:22px;padding-bottom:24px">${escapeHtml(body)}</td></tr>
<tr><td><a href="${url}" style="display:inline-block;background:#ea580c;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 20px;border-radius:8px">${escapeHtml(actionLabel)}</a></td></tr>
<tr><td style="font-size:12px;color:#78716c;padding-top:24px">If the button does not work, open this link:<br><a href="${url}" style="color:#78716c;word-break:break-all">${url}</a></td></tr>
<tr><td style="font-size:12px;color:#78716c;padding-top:16px">If you did not ask for this, you can ignore this email.</td></tr>
</table></td></tr></table></body></html>`;
}

export async function sendEmail(email: Email) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.warn(`[email not configured] ${email.subject} for ${email.to}: ${email.actionUrl}`);
    return;
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM ?? "OrderGo <onboarding@resend.dev>",
      to: [email.to],
      subject: email.subject,
      html: renderHtml(email),
      text: `${email.heading}\n\n${email.body}\n\n${email.actionLabel}: ${email.actionUrl}`,
    }),
  });
  if (!response.ok) {
    console.error(`Email to ${email.to} failed: ${response.status} ${await response.text()}`);
    throw new Error("Could not send email. Please try again later.");
  }
}
