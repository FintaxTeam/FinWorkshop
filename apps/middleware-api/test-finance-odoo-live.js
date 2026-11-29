import 'dotenv/config';
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { initDb, getPool } from './src/db.js';
import { executeOdoo } from './src/odoo.js';
import { spawn } from 'node:child_process';

assert.equal(process.env.DB_NAME, 'finworkshop_finance_tax_odoo_test', 'Requires isolated middleware QA database.');
assert.equal(process.env.ODOO_DB, 'fintax_finance_qa', 'Requires isolated Odoo QA database.');
assert.equal(process.env.ODOO_URL, 'http://127.0.0.1:8070');
const fixture = JSON.parse(await readFile(new URL('./test-artifacts/finance-tax-odoo-fixture.json', import.meta.url), 'utf8'));
const results = [], evidence = {};
let token, companyId;
async function call(method, path, data) {
  const response = await fetch(fixture.base + path, { method, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(data ? { 'Content-Type': 'application/json' } : {}) }, body: data && JSON.stringify(data), signal: AbortSignal.timeout(60000) });
  const value = await response.json(); assert.ok(response.ok, JSON.stringify(value)); return value;
}
async function check(name, run) { try { await run(); results.push({ name, result: 'PASS' }); console.log(`PASS ${name}`); } catch (error) { results.push({ name, result: 'FAIL', error: error.message }); throw error; } }
async function find(model, domain, fields = ['id']) { return executeOdoo(model, 'search_read', [domain], { fields, limit: 100, context: { allowed_company_ids: companyId ? [companyId] : [1], active_test: false } }); }
async function ensureAccount(code, name, type, reconcile = false) {
  const existing = (await find('account.account', [['company_id', '=', companyId], ['code', '=', code]]))[0];
  return existing?.id || executeOdoo('account.account', 'create', [{ code, name, account_type: type, reconcile, company_id: companyId }], { context: { allowed_company_ids: [companyId] } });
}
async function retry(entity, id) {
  const queue = await call('GET', '/integrations/odoo/queue'), pending = queue.find(job => job.entity === entity && job.record_id === id && ['PENDING', 'PENDING_MAPPING', 'PENDING_RETRY'].includes(job.status));
  assert.ok(pending, `${entity}:${id} must have a pending job`);
  return (await call('POST', '/integrations/odoo/sync-pending', { jobId: pending.id })).results[0];
}
async function native(entity, id, model, fields) { return (await find(model, [['fintax_source_key', '=', `${entity}:${id}`]], fields))[0]; }
async function postQaDocuments() {
  const keys = [fixture.output.id, fixture.input.id].map(id => `invoices:${id}`);
  const paymentKeys = (await call('GET', '/payments')).map(payment => `payments:${payment.id}`);
  const script = `assert env.cr.dbname == 'fintax_finance_qa'\ncompany = env['res.company'].browse(${companyId})\nassert ${JSON.stringify(fixture.tag)} in company.name\nfor model, keys in [('account.move', ${JSON.stringify(keys)}), ('account.payment', ${JSON.stringify(paymentKeys)})]:\n    for record in env[model].search([('company_id', '=', company.id), ('fintax_source_key', 'in', keys)]):\n        if record.state == 'draft':\n            record.with_company(company).action_post()\nenv.cr.commit()\nprint('Posted only isolated QA documents.')\n`;
  await new Promise((resolve, reject) => {
    const child = spawn('docker', ['exec', '-i', 'fintax-odoo', 'odoo', 'shell', '-d', 'fintax_finance_qa', '--db_host=odoo-db', '--db_user=odoo', '--db_password=odoo_local', '--no-http', '--addons-path=/mnt/extra-addons,/usr/lib/python3/dist-packages/odoo/addons', '--log-level=warn'], { windowsHide: true });
    let output = ''; child.stdout.on('data', data => output += data); child.stderr.on('data', data => output += data); child.on('error', reject); child.on('close', code => code === 0 ? resolve() : reject(new Error(output))); child.stdin.end(script);
  });
}
try {
  await initDb();
  const login = await call('POST', '/auth/login', { email: fixture.accounts.OWNER, password: fixture.password }); token = login.token;
  const status = await call('GET', '/integrations/status'); companyId = status.company.id; evidence.companyId = companyId;
  await check('Live Odoo 16 authenticated over :8070 using isolated QA databases', async () => {
    assert.equal(status.odoo.connected, true); assert.equal(status.currency.baseCurrency, 'VND');
    const base = await find('ir.module.module', [['name', '=', 'base']], ['latest_version']); assert.match(base[0].latest_version, /^16\./);
    evidence.version = base[0].latest_version;
  });
  await check('Pending invoice mapping has an actionable error and does not issue a CQT code', async () => {
    const queue = await call('GET', '/integrations/odoo/queue');
    const job = queue.find(item => item.entity === 'invoices' && item.record_id === fixture.erpInvoice.id); assert.equal(job.status, 'PENDING_MAPPING'); assert.match(job.last_error, /nhật ký/);
    assert.equal((await call('GET', '/invoices')).find(item => item.id === fixture.erpInvoice.id).mockTaxCode, undefined);
  });
  await check('Configure receivable/payable, sales/purchase/bank journals and 8% taxes only in QA company', async () => {
    const receivable = await ensureAccount('131QA', 'Phải thu QA', 'asset_receivable', true), payable = await ensureAccount('331QA', 'Phải trả QA', 'liability_payable', true);
    const revenue = await ensureAccount('511QA', 'Doanh thu QA', 'income'), expense = await ensureAccount('642QA', 'Chi phí QA', 'expense');
    const bank = await ensureAccount('112QA', 'Ngân hàng QA', 'asset_cash'), outstandingIn = await ensureAccount('113QA', 'Thu chờ đối soát QA', 'asset_current', true), outstandingOut = await ensureAccount('114QA', 'Chi chờ đối soát QA', 'asset_current', true);
    for (const [name, accountId] of [['property_account_receivable_id', receivable], ['property_account_payable_id', payable]]) {
      const field = (await find('ir.model.fields', [['model', '=', 'res.partner'], ['name', '=', name]]))[0];
      const property = (await find('ir.property', [['name', '=', name], ['company_id', '=', companyId], ['res_id', '=', false]]))[0];
      const values = { name, company_id: companyId, fields_id: field.id, type: 'many2one', value_reference: `account.account,${accountId}` };
      if (property) await executeOdoo('ir.property', 'write', [[property.id], values]); else await executeOdoo('ir.property', 'create', [values]);
    }
    for (const [type, code, account] of [['sale', 'QAS', revenue], ['purchase', 'QAP', expense], ['bank', 'QAB', bank]]) {
      const existing = (await find('account.journal', [['company_id', '=', companyId], ['code', '=', code]]))[0];
      const journalId = existing?.id || await executeOdoo('account.journal', 'create', [{ name: `${code} ${fixture.tag}`, type, code, default_account_id: account, company_id: companyId }], { context: { allowed_company_ids: [companyId] } });
      if (type === 'bank') {
        const methods = await find('account.payment.method.line', [['journal_id', '=', journalId]], ['id', 'payment_type']);
        for (const method of methods) await executeOdoo('account.payment.method.line', 'write', [[method.id], { payment_account_id: method.payment_type === 'inbound' ? outstandingIn : outstandingOut }]);
      }
    }
    for (const use of ['sale', 'purchase']) if (!(await find('account.tax', [['company_id', '=', companyId], ['type_tax_use', '=', use], ['amount', '=', 8]])).length) await executeOdoo('account.tax', 'create', [{ name: `VAT QA 8% ${use}`, amount: 8, amount_type: 'percent', type_tax_use: use, company_id: companyId }], { context: { allowed_company_ids: [companyId] } });
  });
  await check('Retry pending invoice succeeds and maps exact VND values without duplicates', async () => {
    const result = await retry('invoices', fixture.erpInvoice.id); assert.equal(result.status, 'SYNCED', result.error);
    const record = await native('invoices', fixture.erpInvoice.id, 'account.move', ['id', 'move_type', 'amount_total', 'currency_id', 'company_id']);
    assert.equal(record.move_type, 'out_invoice'); assert.equal(record.amount_total, 216000); assert.equal(record.currency_id[1], 'VND'); assert.equal(record.company_id[0], companyId);
    evidence.invoiceId = record.id;
    const rerun = await call('POST', '/integrations/odoo/sync-pending', { jobId: result.id }); assert.equal(rerun.attempted, 0);
    assert.equal((await find('account.move', [['fintax_source_key', '=', `invoices:${fixture.erpInvoice.id}`]])).length, 1);
  });
  await check('Sales/purchase invoices and their 50% vouchers sync to native Odoo accounting models', async () => {
    const invoices = [fixture.output, fixture.input];
    for (const invoice of invoices) {
      const result = await retry('invoices', invoice.id); assert.equal(result.status, 'SYNCED', result.error);
      const record = await native('invoices', invoice.id, 'account.move', ['id', 'move_type', 'amount_total']); assert.equal(record.move_type, invoice.direction === 'OUTPUT' ? 'out_invoice' : 'in_invoice'); assert.equal(record.amount_total, invoice.total);
    }
    const payments = await call('GET', '/payments');
    for (const payment of payments) {
      const result = await retry('payments', payment.id); assert.equal(result.status, 'SYNCED', result.error);
      const record = await native('payments', payment.id, 'account.payment', ['id', 'amount', 'payment_type']); assert.equal(record.amount, payment.amount); assert.equal(record.payment_type, payment.direction === 'PAID' ? 'outbound' : 'inbound');
    }
  });
  await check('Allocation stays pending before Odoo posting; retry reconciles after posting', async () => {
    const allocations = await call('GET', '/payment-allocations'), payments = await call('GET', '/payments');
    const pending = await retry('payment-allocations', allocations[0].id); assert.equal(pending.status, 'PENDING_MAPPING'); assert.match(pending.error, /ghi sổ|posted|post/i);
    await postQaDocuments();
    for (const allocation of allocations) { const result = await retry('payment-allocations', allocation.id); assert.equal(result.status, 'SYNCED', result.error); }
    for (const invoice of [fixture.output, fixture.input]) { const record = await native('invoices', invoice.id, 'account.move', ['amount_residual']); assert.equal(record.amount_residual, 0); }
  });
} catch (error) { console.error(error.stack); process.exitCode = 1; }
finally { await writeFile(new URL('../../qa-results/finance-tax-odoo/odoo-results.json', import.meta.url), JSON.stringify({ at: new Date().toISOString(), tag: fixture.tag, evidence, results }, null, 2)); await getPool()?.end(); }
console.log(`${results.filter(item => item.result === 'PASS').length}/${results.length} passed`);
