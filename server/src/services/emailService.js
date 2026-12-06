const nodemailer = require("nodemailer");
const env = require("../config/env");
const Notification = require("../models/Notification");

let transporter;

function getTransporter() {
  if (!env.smtp.host || !env.smtp.user || !env.smtp.pass) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.secure,
      auth: { user: env.smtp.user, pass: env.smtp.pass }
    });
  }
  return transporter;
}

async function sendEmail({ to, subject, text, html, type, relatedVisit }) {
  const record = await Notification.create({
    recipientEmail: to,
    type,
    subject,
    relatedVisit: relatedVisit || null
  });
  const mailer = getTransporter();
  try {
    if (mailer) {
      await mailer.sendMail({ from: env.mailFrom, to, subject, text, html });
    } else if (env.nodeEnv === "production") {
      throw new Error("SMTP is not configured; email delivery is unavailable.");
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
