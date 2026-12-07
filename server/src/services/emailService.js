const env = require("../config/env");
const Notification = require("../models/Notification");

const BREVO_EMAIL_API_URL = "https://api.brevo.com/v3/smtp/email";

function getSender() {
  const match = env.mailFrom.match(/^\s*(.*?)\s*<([^<>]+)>\s*$/);
  if (!match) return { email: env.mailFrom.trim() };

  const name = match[1].replace(/^["']|["']$/g, "").trim();
  return {
    email: match[2].trim(),
    ...(name ? { name } : {})
  };
}

async function sendWithBrevo({ to, subject, text, html }) {
  const response = await fetch(BREVO_EMAIL_API_URL, {
    method: "POST",
    headers: {
      accept: "application/json",
      "api-key": env.brevoApiKey,
      "content-type": "application/json"
    },
    body: JSON.stringify({
      sender: getSender(),
      to: [{ email: to }],
      subject,
      ...(text ? { textContent: text } : {}),
      ...(html ? { htmlContent: html } : {})
    }),
    signal: AbortSignal.timeout(15000)
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Brevo email API request failed (${response.status}): ${details || response.statusText}`);
  }
}

async function sendEmail({ to, subject, text, html, type, relatedVisit }) {
  const record = await Notification.create({
    recipientEmail: to,
    type,
    subject,
    relatedVisit: relatedVisit || null
  });
  try {
    if (env.brevoApiKey) {
      await sendWithBrevo({ to, subject, text, html });
    } else if (env.nodeEnv === "production") {
      throw new Error("BREVO_API_KEY is not configured; email delivery is unavailable.");
    } else {
      console.info(`[development email] to=${to} subject="${subject}"\n${text}`);
    }
    record.sentAt = new Date();
    await record.save();
  } catch (error) {
    record.error = error.message;
    await record.save();
    throw error;
  }
}

module.exports = { sendEmail };
