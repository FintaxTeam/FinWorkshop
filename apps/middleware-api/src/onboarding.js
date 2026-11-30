import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { businessError } from './accounting.js';
import { normalizeEmail, validEmail } from './auth-codes.js';
import { createAudit, enqueueOdooSync, getPool } from './db.js';
import { seedWorkshopCatalog } from './seed.js';
import { transaction } from './workflows.js';

export const accountingEntities = new Set(['dashboard', 'cash-accounts', 'transactions', 'invoices', 'payments', 'payment-allocations', 'reconciliations', 'alerts', 'classification-rules', 'tax-rules', 'tax-periods', 'opening-balances']);
export const hasAccounting = (settings) => settings?.accountingEnabled !== false;
const taxMethods = { TT133: 'VAT_CREDIT', HKD_TT152: 'HKD_REVENUE' };
export const staffRoles = ['ACCOUNTANT', 'WAREHOUSE', 'WORKSHOP'];
export const invitationHash = (token) => createHash('sha256').update(token).digest('hex');

export async function createInvitation({ email, role, workshopId, actorId, executor = getPool() }) {
  const token = randomBytes(32).toString('hex');
  const id = randomUUID();
  await executor.query(`INSERT INTO user_invitations (id, workshop_id, email, role, token_hash, expires_at, created_by)
    VALUES ($1, $2, $3, $4, $5, NOW() + INTERVAL '7 days', $6)`, [id, workshopId, email, role, invitationHash(token), actorId]);
  return { id, path: `/register?invite=${token}`, email, role, expiresInDays: 7 };
}

function companySettings(accountingEnabled, accountingRegime) {
  if (typeof accountingEnabled !== 'boolean' || !Object.hasOwn(taxMethods, accountingRegime)) throw businessError('Chọn loại hình doanh nghiệp và nhu cầu dùng kế toán.');
  return { accountingEnabled, accountingRegime, taxMethod: taxMethods[accountingRegime], currency: 'VND', fiscalYearStart: '01-01', inventoryCostMethod: 'MOVING_AVERAGE', defaultWarehouse: 'Kho chính' };
}

function applicationProfile(body, ownerEmail) {
  const name = String(body.name || '').trim();
  const taxId = String(body.taxId || '').trim();
  const phone = String(body.phone || '').trim();
  const address = String(body.address || '').trim();
  const needs = String(body.needs || '').trim();
  if (name.length < 2 || name.length > 190 || taxId.length > 50 || phone.length < 6 || phone.length > 30 || address.length < 5 || address.length > 250 || needs.length > 2000) throw businessError('Kiểm tra tên, số điện thoại, địa chỉ, mã số thuế và mô tả nhu cầu.');
  const settings = companySettings(body.accountingEnabled, body.accountingRegime);
  if (!Array.isArray(body.staff) || body.staff.length > 20) throw businessError('Hồ sơ hỗ trợ tối đa 20 tài khoản nhân viên.');
  const seen = new Set([ownerEmail]);
  const staff = body.staff.map((member) => {
    const email = normalizeEmail(member?.email);
    const role = member?.role;
    if (!validEmail(email) || seen.has(email) || !staffRoles.includes(role)) throw businessError('Mỗi nhân viên cần email riêng và vai trò hợp lệ.');
    if (role === 'ACCOUNTANT' && !settings.accountingEnabled) throw businessError('Bật tiện ích kế toán để đăng ký tài khoản kế toán.');
    seen.add(email);
    return { email, role };
  });
  return { name, taxId, phone, address, needs, ...settings, staff };
}

export function installOnboarding(app, { authenticate, requireAuth, requireAdmin }) {
  function requireApplicant(req, _res, next) {
    if (req.user.role !== 'APPLICANT') throw businessError('Tài khoản này đã được cấp quyền vào doanh nghiệp.', 403);
    next();
  }

  app.get('/api/onboarding', authenticate, requireApplicant, async (req, res) => {
    const [rows] = await getPool().query('SELECT status, profile, review_note, submitted_at FROM business_applications WHERE user_id = $1', [req.user.id]);
    res.json({ application: rows[0] || null });
  });

  app.put('/api/onboarding', authenticate, requireApplicant, async (req, res) => {
    const profile = applicationProfile(req.body || {}, req.user.email);
    const [rows] = await getPool().query(`INSERT INTO business_applications (user_id, profile, status)
      VALUES ($1, $2::jsonb, 'PENDING')
      ON CONFLICT (user_id) DO UPDATE SET profile = EXCLUDED.profile, status = 'PENDING', review_note = NULL, submitted_at = NOW(), reviewed_at = NULL
      WHERE business_applications.status = 'REJECTED'
      RETURNING status, profile, review_note, submitted_at`, [req.user.id, JSON.stringify(profile)]);
    if (!rows.length) throw businessError('Hồ sơ đã được gửi. Vui lòng xem trạng thái xử lý.', 409);
    res.json({ application: rows[0] });
  });

  app.get('/api/admin/applications', requireAuth, requireAdmin, async (_req, res) => {
    const [rows] = await getPool().query(`SELECT a.*, u.email, u.full_name FROM business_applications a JOIN users u ON u.id = a.user_id
      ORDER BY (a.status = 'PENDING') DESC, a.submitted_at DESC`);
    res.json(rows);
  });

  app.post('/api/admin/applications/:id/review', requireAuth, requireAdmin, async (req, res) => {
    const { decision, accountingEnabled, accountingRegime } = req.body || {};
    const note = String(req.body?.note || '').trim();
    if (!['APPROVED', 'REJECTED'].includes(decision) || note.length > 1000 || (decision === 'REJECTED' && !note)) throw businessError('Chọn kết quả duyệt và nhập lý do nếu yêu cầu bổ sung.');
    const wid = req.params.id;
    const result = await transaction(wid, async (connection) => {
      const [rows] = await connection.query(`SELECT a.*, u.email, u.role FROM business_applications a JOIN users u ON u.id = a.user_id
        WHERE a.user_id = $1 FOR UPDATE OF a, u`, [wid]);
      const application = rows[0];
      if (!application) throw businessError('Không tìm thấy hồ sơ doanh nghiệp.', 404);
      if (application.status !== 'PENDING' || application.role !== 'APPLICANT') throw businessError('Hồ sơ đã được xử lý.', 409);

      const invitations = [];
      if (decision === 'APPROVED') {
        const profile = application.profile;
        const settings = { ...companySettings(accountingEnabled, accountingRegime), phone: profile.phone, address: profile.address };
        const staff = profile.staff.filter((member) => settings.accountingEnabled || member.role !== 'ACCOUNTANT');
        if (staff.length) {
          const [existing] = await connection.query('SELECT email FROM users WHERE email IN (?)', [staff.map((member) => member.email)]);
          if (existing.length) throw businessError(`Email nhân viên đã có tài khoản: ${existing.map((user) => user.email).join(', ')}. Yêu cầu doanh nghiệp cập nhật hồ sơ.`, 409);
        }
        await connection.query('INSERT INTO workshops (id, name, code, tax_id, owner_id, settings) VALUES ($1, $2, $3, $4, $1, $5::jsonb)', [wid, profile.name, `DN-${wid.slice(0, 8).toUpperCase()}`, profile.taxId || null, JSON.stringify(settings)]);
        await connection.query("UPDATE users SET role = 'OWNER', workshop_id = id, approval_status = 'APPROVED', token_version = token_version + 1, updated_at = NOW() WHERE id = $1", [wid]);
        if (settings.accountingEnabled) await seedWorkshopCatalog(wid, { executor: connection });
        await enqueueOdooSync('users', wid, { id: wid, email: application.email }, wid, connection);
        for (const member of staff) invitations.push(await createInvitation({ ...member, workshopId: wid, actorId: req.user.id, executor: connection }));
      }
      const workshopId = decision === 'APPROVED' ? wid : null;
      await connection.query('UPDATE business_applications SET status = $1, review_note = $2, workshop_id = $3, reviewed_at = NOW() WHERE user_id = $4', [decision, note || null, workshopId, wid]);
      await createAudit({ actor: req.user, action: `BUSINESS_APPLICATION_${decision}`, entity: 'business_applications', recordId: wid, workshopId, afterData: { status: decision, workshopId, staffCount: invitations.length }, reason: note, executor: connection });
      return { status: decision, workshopId, invitations };
    });
    res.json(result);
  });
}
