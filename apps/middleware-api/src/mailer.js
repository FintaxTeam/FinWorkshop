import nodemailer from 'nodemailer';

function smtpConfig() {
  const user = process.env.SMTP_USER?.trim();
  const password = (process.env.SMTP_PASS || process.env.SMTP_PASSWORD || '').replace(/\s+/g, '');
  const port = Number(process.env.SMTP_PORT || 587);
  const secure = process.env.SMTP_SECURE
    ? process.env.SMTP_SECURE.toLowerCase() === 'true'
    : port === 465;

  return {
    host: process.env.SMTP_HOST?.trim() || 'smtp.gmail.com',
    port,
    secure,
    user,
    password,
    from: process.env.SMTP_FROM?.trim() || process.env.PASSWORD_RESET_FROM?.trim() || user,
  };
}

function createSmtpTransport(config) {
  return nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    requireTLS: !config.secure,
    auth: { user: config.user, pass: config.password },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
    tls: { minVersion: 'TLSv1.2' },
  });
}

export function smtpStatus() {
  const config = smtpConfig();
  const configured = Boolean(config.host && config.port && config.user && config.password);
  return {
    configured,
    host: config.host,
    sender: configured ? config.from : null,
    label: configured ? 'SMTP đã cấu hình' : 'Chưa cấu hình Gmail SMTP',
  };
}

export async function verifySmtp() {
  const config = smtpConfig();
  if (!config.user || !config.password) return { ok: false, reason: 'SMTP_NOT_CONFIGURED' };

  const transport = createSmtpTransport(config);
  try {
    await transport.verify();
    return { ok: true };
  } catch (error) {
    const reason = /^[A-Z][A-Z0-9_]*$/.test(error.code || '') ? error.code : 'SMTP_VERIFY_FAILED';
    return { ok: false, reason };
  } finally {
    transport.close();
  }
}

export async function sendCodeEmail({ to, code, expiresInMinutes, purpose }) {
  const title = purpose === 'SIGNUP' ? 'Xác minh email đăng ký FinWorkshop' : 'Đặt lại mật khẩu FinWorkshop';
  const result = await sendCustomEmail({
    to,
    subject: title,
    text: `Mã xác nhận của bạn là ${code}.\n\nMã có hiệu lực trong ${expiresInMinutes} phút. Nếu bạn không thực hiện yêu cầu này, hãy bỏ qua email.`,
  });
  if (!result.ok) throw new Error('SMTP did not accept the OTP email.');
}

export async function sendCustomEmail({ to, subject, text, html }) {
  const config = smtpConfig();
  if (!config.user || !config.password) {
    return { ok: false, reason: 'SMTP_NOT_CONFIGURED', note: 'Email lưu lại trong hệ thống (chưa phát đi vì chưa cấu hình SMTP Gmail).' };
  }

  try {
    const transport = createSmtpTransport(config);

    const info = await transport.sendMail({
      from: config.from,
      to,
      subject,
      text: text || (html ? html.replace(/<[^>]*>?/gm, '') : ''),
      html: html || `<div style="font-family:Arial,sans-serif;line-height:1.6;color:#242424"><p>${text}</p></div>`,
    });

    const accepted = info.accepted?.some((address) => address.toLowerCase() === to.toLowerCase());
    return { ok: accepted, messageId: info.messageId };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}
