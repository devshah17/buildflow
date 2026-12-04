import nodemailer, { type Transporter } from 'nodemailer';
import { getServerEnv } from '@/lib/config/env';

export interface EmailSendResult {
  delivered: boolean;
  transport: 'smtp' | 'unconfigured';
}

let cachedTransporter: Transporter | null = null;

function getTransporter(): Transporter | null {
  const env = getServerEnv();
  if (!env.SMTP_HOST) {
    return null;
  }

  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth:
        env.SMTP_USER && env.SMTP_PASS
          ? { user: env.SMTP_USER, pass: env.SMTP_PASS }
          : undefined,
    });
  }

  return cachedTransporter;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

async function sendEmail(options: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<EmailSendResult> {
  const transporter = getTransporter();
  if (!transporter) {
    if (process.env.NODE_ENV !== 'test') {
      console.warn(`[Mailer] SMTP_HOST not configured; skipped sending "${options.subject}"`);
    }
    return { delivered: false, transport: 'unconfigured' };
  }

  const env = getServerEnv();
  await transporter.sendMail({
    from: env.SMTP_FROM,
    to: options.to,
    subject: options.subject,
    html: options.html,
    text: options.text,
  });

  return { delivered: true, transport: 'smtp' };
}

export async function sendVerificationEmail(params: {
  to: string;
  name: string;
  rawToken: string;
}): Promise<EmailSendResult> {
  const env = getServerEnv();
  const verifyUrl = `${env.NEXT_PUBLIC_APP_URL}/verify-email?token=${encodeURIComponent(params.rawToken)}`;
  const safeName = escapeHtml(params.name);

  return sendEmail({
    to: params.to,
    subject: `Verify your ${env.NEXT_PUBLIC_APP_NAME} email address`,
    text: `Hi ${params.name},\n\nVerify your email by opening: ${verifyUrl}\n\nThis link expires in 24 hours.`,
    html: `<p>Hi ${safeName},</p><p>Please verify your email address by clicking the link below:</p><p><a href="${verifyUrl}">Verify email address</a></p><p>This link expires in 24 hours.</p>`,
  });
}

export async function sendPasswordResetEmail(params: {
  to: string;
  name: string;
  rawToken: string;
}): Promise<EmailSendResult> {
  const env = getServerEnv();
  const resetUrl = `${env.NEXT_PUBLIC_APP_URL}/reset-password?token=${encodeURIComponent(params.rawToken)}`;
  const safeName = escapeHtml(params.name);

  return sendEmail({
    to: params.to,
    subject: `Reset your ${env.NEXT_PUBLIC_APP_NAME} password`,
    text: `Hi ${params.name},\n\nReset your password by opening: ${resetUrl}\n\nThis link expires in 1 hour.`,
    html: `<p>Hi ${safeName},</p><p>Use the link below to reset your password:</p><p><a href="${resetUrl}">Reset password</a></p><p>This link expires in 1 hour.</p>`,
  });
}

export async function sendWorkspaceInvitationEmail(params: {
  to: string;
  inviterName: string;
  workspaceName: string;
  organizationName: string;
  roleName: string;
  rawToken: string;
}): Promise<EmailSendResult> {
  const env = getServerEnv();
  const inviteUrl = `${env.NEXT_PUBLIC_APP_URL}/invitations/${encodeURIComponent(params.rawToken)}`;

  return sendEmail({
    to: params.to,
    subject: `${params.inviterName} invited you to ${params.workspaceName} on ${env.NEXT_PUBLIC_APP_NAME}`,
    text: `${params.inviterName} invited you to join ${params.workspaceName} (${params.organizationName}) as ${params.roleName}.\n\nAccept or decline here: ${inviteUrl}`,
    html: `<p><strong>${escapeHtml(params.inviterName)}</strong> invited you to join <strong>${escapeHtml(params.workspaceName)}</strong> (${escapeHtml(params.organizationName)}) as <strong>${escapeHtml(params.roleName)}</strong>.</p><p><a href="${inviteUrl}">Review invitation</a></p>`,
  });
}
