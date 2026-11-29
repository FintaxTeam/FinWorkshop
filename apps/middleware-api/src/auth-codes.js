import { createHmac, randomInt } from 'node:crypto';
import { businessError } from './accounting.js';
import { getPool } from './db.js';
import { sendCodeEmail, smtpStatus } from './mailer.js';

export const normalizeEmail = (value) => String(value || '').trim().toLowerCase();
export const validEmail = (value) => value.length <= 190 && /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(value);
export const validCode = (value) => typeof value === 'string' && /^\d{6}$/.test(value);

const codeHash = (purpose, email, code) => createHmac('sha256', process.env.JWT_SECRET || 'local-development-secret-change-me')
  .update(`${purpose}:${email}:${code}`).digest('hex');

export function requireCodeMailer() {
  if (!smtpStatus().configured) throw businessError('Hệ thống chưa cấu hình gửi mã qua email. Vui lòng liên hệ quản trị viên.', 503);
}

export async function issueCode(purpose, email) {
  requireCodeMailer();
  const expiresInMinutes = 10;
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  const hash = codeHash(purpose, email, code);
  const db = getPool();
  const [rows] = await db.query(`INSERT INTO auth_email_codes (purpose, email, code_hash, issued_at, expires_at)
    VALUES ($1, $2, $3, NOW(), NOW() + $4 * INTERVAL '1 minute')
    ON CONFLICT (purpose, email) DO UPDATE SET code_hash = EXCLUDED.code_hash, issued_at = EXCLUDED.issued_at,
      expires_at = EXCLUDED.expires_at, consumed_at = NULL, attempts = 0
    WHERE auth_email_codes.issued_at <= NOW() - INTERVAL '1 minute'
    RETURNING email`, [purpose, email, hash, expiresInMinutes]);
  if (!rows.length) throw businessError('Vui lòng đợi 60 giây trước khi yêu cầu mã mới.', 429);
  try {
    await sendCodeEmail({ to: email, code, expiresInMinutes, purpose });
  } catch {
    await db.query('DELETE FROM auth_email_codes WHERE purpose = $1 AND email = $2 AND code_hash = $3 AND consumed_at IS NULL', [purpose, email, hash]);
    throw businessError('Không gửi được mã qua email. Vui lòng kiểm tra địa chỉ hoặc thử lại sau.', 503);
  }
}

export async function consumeCode(connection, purpose, email, code) {
  const [rows] = await connection.query(`UPDATE auth_email_codes
    SET attempts = attempts + 1, consumed_at = CASE WHEN code_hash = $3 THEN NOW() ELSE NULL END
    WHERE purpose = $1 AND email = $2 AND expires_at > NOW() AND consumed_at IS NULL AND attempts < 5
    RETURNING consumed_at`, [purpose, email, codeHash(purpose, email, code)]);
  return Boolean(rows[0]?.consumed_at);
}
