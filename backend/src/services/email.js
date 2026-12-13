// src/services/email.js — Email tokens & dispatch service
const crypto = require('crypto');
const pool = require('../db/pool');

function generateRawToken() {
  return crypto.randomBytes(32).toString('hex');
}

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function getTransporter() {
  const user = (process.env.SMTP_USER || process.env.EMAIL_FROM || '').trim();
  const pass = (process.env.SMTP_PASS || '').replace(/\s+/g, '');

  if (process.env.SMTP_SERVICE || (process.env.SMTP_HOST && user && pass)) {
    try {
      const nodemailer = require('nodemailer');

      if (process.env.SMTP_SERVICE) {
        return nodemailer.createTransport({
          service: process.env.SMTP_SERVICE,
          auth: {
            user,
            pass,
          },
        });
      }
      const port = parseInt(process.env.SMTP_PORT || '587', 10);
      const secure = process.env.SMTP_SECURE === 'true' || port === 465;
      return nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port,
        secure,
        auth: {
          user,
          pass,
        },
      });
    } catch (err) {
      console.error('[EMAIL SERVICE] Error initializing nodemailer transporter:', err.message);
      return null;
    }
  }
  return null;
}

async function sendViaBrevo(to, subject, html) {
  const sender = process.env.EMAIL_FROM || process.env.SMTP_USER;
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': process.env.BREVO_API_KEY,
      'content-type': 'application/json',
      accept: 'application/json',
    },
    body: JSON.stringify({
      sender: { name: process.env.APP_NAME || 'CampusKart', email: sender },
      to: [{ email: to }],
      subject,
      htmlContent: html,
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Brevo API ${res.status}: ${text.slice(0, 200)}`);
  }
  const data = await res.json().catch(() => ({}));
  return data.messageId || 'brevo';
}

async function sendMail(to, subject, html) {
  // Preferred: Brevo over HTTPS (works on hosts that block SMTP ports)
  if (process.env.BREVO_API_KEY) {
    try {
      const id = await sendViaBrevo(to, subject, html);
      console.log(`[EMAIL SERVICE] Email dispatched to ${to} via Brevo (${id})`);
      return true;
    } catch (err) {
      console.error('[EMAIL SERVICE] Brevo dispatch error:', err.message);
      return false;
    }
  }

  // Fallback: SMTP (fine for local development)
  const transporter = getTransporter();
  if (!transporter) {
    console.log(`[EMAIL SERVICE] No email provider configured. Email to ${to} not sent.`);
    return false;
  }
  try {
    const sender = process.env.EMAIL_FROM || process.env.SMTP_USER || 'noreply@campuskart.edu';
    const appName = process.env.APP_NAME || 'CampusKart';
    const info = await transporter.sendMail({
      from: `"${appName}" <${sender}>`,
      to,
      subject,
      html,
    });
    console.log(`[EMAIL SERVICE] Email successfully dispatched to ${to} (MessageId: ${info.messageId})`);
    return true;
  } catch (err) {
    console.error('[EMAIL SERVICE] SMTP dispatch error:', err.message);
    return false;
  }
}

async function sendVerificationEmail(user) {
  const client = await pool.connect();
  const rawToken = generateRawToken();
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

  try {
    // Clean up only expired tokens so students can use any recent link received in their inbox
    await client.query('DELETE FROM email_verification_tokens WHERE user_id = $1 AND expires_at < NOW()', [user.id]);

    await client.query(
      'INSERT INTO email_verification_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)',
      [user.id, tokenHash, expiresAt]
    );
  } finally {
    client.release();
  }

  const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:5173').split(',')[0].trim();
  const link = `${frontendUrl}/verify-email?token=${rawToken}`;

  const appName = process.env.APP_NAME || 'CampusKart';
  const sent = await sendMail(
    user.email,
    `[${appName}] Verify Your University Email`,
    `<h2>Welcome to ${appName}, ${user.full_name || user.fullName || 'Student'}!</h2>
     <p>Please click below to verify your student email address and activate your marketplace privileges:</p>
     <p><a href="${link}" style="background:#059669;color:#fff;padding:10px 20px;text-decoration:none;border-radius:6px;display:inline-block;">Verify Email</a></p>
     <p>Or paste this link into your browser: <br/><a href="${link}">${link}</a></p>
     <p>This activation link expires in 24 hours.</p>`
  );

  if (!sent) console.log(`[EMAIL SERVICE] Email not sent. Verification link for ${user.email}: ${link}`);
  return { token: rawToken, link, sent };
}

async function sendPasswordResetEmail(user) {
  const client = await pool.connect();
  const rawToken = generateRawToken();
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000); // 2 hours

  try {
    await client.query('DELETE FROM password_reset_tokens WHERE user_id = $1', [user.id]);

    await client.query(
      'INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)',
      [user.id, tokenHash, expiresAt]
    );
  } finally {
    client.release();
  }

  const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:5173').split(',')[0].trim();
  const link = `${frontendUrl}/reset-password?token=${rawToken}`;

  const appName = process.env.APP_NAME || 'CampusKart';
  const sent = await sendMail(
    user.email,
    `[${appName}] Password Reset Request`,
    `<h2>Password Reset Request</h2>
     <p>Hello ${user.full_name || user.fullName || 'Student'},</p>
     <p>Click below to securely reset your password:</p>
     <p><a href="${link}" style="background:#059669;color:#fff;padding:10px 20px;text-decoration:none;border-radius:6px;display:inline-block;">Reset Password</a></p>
     <p>Or copy this link: <br/><a href="${link}">${link}</a></p>
     <p>This link is valid for 2 hours. If you did not request this, please disregard.</p>`
  );

  if (!sent) console.log(`[EMAIL SERVICE] Email not sent. Reset link for ${user.email}: ${link}`);
  return { token: rawToken, link, sent };
}

module.exports = {
  generateRawToken,
  hashToken,
  sendMail,
  sendVerificationEmail,
  sendPasswordResetEmail,
};