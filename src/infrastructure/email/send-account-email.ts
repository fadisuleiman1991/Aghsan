import { config } from "../cloudflare/server";

export async function sendAccountEmail(email: string, title: string, text: string, hash: string) {
  const provider = config().EMAIL_PROVIDER || "resend";
  return provider === "sendgrid"
    ? await fetch("https://api.sendgrid.com/v3/mail/send", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + config().MAIL_API_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          personalizations: [{ to: [{ email: email }] }],
          from: { email: config().MAIL_FROM },
          subject: title,
          content: [{ type: "text/plain", value: text }],
        }),
      })
    : await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + config().MAIL_API_KEY,
          "Content-Type": "application/json",
          "Idempotency-Key": hash,
        },
        body: JSON.stringify({ from: config().MAIL_FROM, to: [email], subject: title, text }),
      });
}
