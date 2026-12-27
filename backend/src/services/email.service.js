import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

const PLACEHOLDER_RE = /^(your[-_]|replace[-_]|example|change[-_]|placeholder)|your-gmail@gmail\.com|app[-_]?password/i;

const isRealValue = (value) => {
  const clean = String(value || '').trim();
  return Boolean(clean) && !PLACEHOLDER_RE.test(clean);
};

export const isEmailConfigured = () =>
  isRealValue(env.smtpHost) &&
  isRealValue(env.smtpUser) &&
  isRealValue(env.smtpPass);

let cachedTransporter = null;

const getTransporter = () => {
  if (cachedTransporter) return cachedTransporter;
  const port = Number(env.smtpPort) || 587;
  // Strip spaces in case a 16-character Gmail App Password is pasted in 4-char groups.
  const pass = env.smtpPass.replace(/\s+/g, '');
  cachedTransporter = nodemailer.createTransport({
    host: env.smtpHost,
    port,
    secure: port === 465,
    auth: {
      user: env.smtpUser,
      pass,
    },
  });
  return cachedTransporter;
};

export const sendPasswordResetEmail = async ({ to, name, resetUrl }) => {
  if (!isEmailConfigured()) {
    return { sent: false, reason: 'SMTP not configured' };
  }

  const transporter = getTransporter();
  const from = env.smtpFrom || `Krikbuzz Live <${env.smtpUser}>`;
  const safeName = String(name || 'Fan').trim();

  await transporter.sendMail({
    from,
    to,
    subject: 'Reset your Krikbuzz Live password',
    text: [
      `Hi ${safeName},`,
      '',
      'We received a request to reset your Krikbuzz Live password.',
      `Open this link within 15 minutes to set a new password:`,
      resetUrl,
      '',
      'If you did not request this, you can safely ignore this email.',
    ].join('\n'),
    html: `
      <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#0b110e;color:#e8efe9;border-radius:14px;">
        <h2 style="margin:0 0 12px;color:#4ade80;font-size:22px;">krikbuzz live</h2>
        <p style="margin:0 0 12px;font-size:14px;">Hi ${safeName},</p>
        <p style="margin:0 0 20px;font-size:14px;line-height:1.5;color:#b7c9be;">
          We received a request to reset your password. Click the button below within <strong>15 minutes</strong> to choose a new password.
        </p>
        <a href="${resetUrl}" style="display:inline-block;padding:12px 22px;background:#1f9d5a;color:#ffffff;text-decoration:none;border-radius:10px;font-weight:700;font-size:14px;">
          Reset Password
        </a>
        <p style="margin:20px 0 0;font-size:12px;color:#768a7e;line-height:1.5;">
          If the button does not open, copy this link into your browser:<br />
          <a href="${resetUrl}" style="color:#6ee7a8;word-break:break-all;">${resetUrl}</a>
        </p>
        <p style="margin:16px 0 0;font-size:11px;color:#768a7e;">
          If you didn't request this, you can safely ignore this email.
        </p>
      </div>
    `,
  });

  return { sent: true };
};
