import { config } from "../cloudflare/server";
import { messages } from "../../shared/i18n/translations";

type MailProvider = "resend" | "sendgrid" | "brevo";
type MailConfig = {
  provider: MailProvider;
  key: string;
  from: string;
  sender: { email: string; name?: string };
};

// Keep credentials server-side and fail closed for incomplete or unknown providers.
function mailConfig(): MailConfig | null {
  const values = config();
  const provider = values.EMAIL_PROVIDER ?? "resend";
  const key = values.MAIL_API_KEY;
  const from = values.MAIL_FROM;
  if (
    !["resend", "sendgrid", "brevo"].includes(provider) ||
    typeof key !== "string" || !key || /\s/.test(key) ||
    typeof from !== "string" || !from.trim() || /[\r\n]/.test(from)
  ) return null;
  const address = from.trim();
  const display = address.match(/^([^<>]+)\s*<([^<>]+)>$/u);
  const email = (display?.[2] ?? address).trim();
  if (email.length > 254 || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/u.test(email)) return null;
  const name = display?.[1].trim();
  if (display && (!name || name.length > 128)) return null;
  return { provider, key, from: address, sender: { email, ...(name ? { name } : {}) } };
}

export const accountMailReady = () => mailConfig() !== null;

export async function sendAccountEmail(email: string, title: string, text: string, hash: string) {
  const mail = mailConfig();
  if (!mail) throw Error(messages.emailDeliveryIsNotConfiguredConnectAn);
  const options = { method: "POST", redirect: "error" as const };
  try {
    switch (mail.provider) {
      case "brevo":
        return await fetch("https://api.brevo.com/v3/smtp/email", {
          ...options,
          headers: {
            "api-key": mail.key,
            Accept: "application/json",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            sender: { name: "Aghsan", ...mail.sender },
            to: [{ email }],
            subject: title,
            textContent: text,
          }),
        });
      case "sendgrid":
        return await fetch("https://api.sendgrid.com/v3/mail/send", {
          ...options,
          headers: {
            Authorization: "Bearer " + mail.key,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            personalizations: [{ to: [{ email }] }],
            from: mail.sender,
            subject: title,
            content: [{ type: "text/plain", value: text }],
          }),
        });
      case "resend":
        return await fetch("https://api.resend.com/emails", {
          ...options,
          headers: {
            Authorization: "Bearer " + mail.key,
            "Content-Type": "application/json",
            "Idempotency-Key": hash,
          },
          body: JSON.stringify({ from: mail.from, to: [email], subject: title, text }),
        });
    }
  } catch {
    // Network failures must not reveal credentials or the token-bearing message.
    throw Error(messages.emailSendFailed);
  }
}
