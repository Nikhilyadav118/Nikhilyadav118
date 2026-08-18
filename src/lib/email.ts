import nodemailer from "nodemailer";

export async function sendMail(input: { to: string; subject: string; text: string; html?: string }) {
  if (!input.to) return;
  if (!process.env.SMTP_HOST) {
    console.info(`[email] to=${input.to} subject=${input.subject}\n${input.text}`);
    return;
  }
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    auth:
      process.env.SMTP_USER && process.env.SMTP_PASS
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
  });
  await transport.sendMail({
    from: process.env.SMTP_FROM || "Rentify PG <noreply@localhost>",
    to: input.to,
    subject: input.subject,
    text: input.text,
    html: input.html,
  });
}
