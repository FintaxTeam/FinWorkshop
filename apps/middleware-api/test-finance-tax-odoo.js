import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import XLSX from 'xlsx';
import { businessDate } from './src/accounting.js';

const base = process.env.FINANCE_QA_API_URL || 'http://127.0.0.1:3007/api';
assert.match(base, /^http:\/\/(127\.0\.0\.1|localhost):3007\/api$/, 'Use isolated finance QA API on port 3007.');
const date = businessDate(), tag = `FIN-${randomUUID().slice(0, 8)}`, password = 'FinanceOnlyLocalTest@2026';
const tokens = {}, users = {}, accounts = {}, results = [];
async function call(method, path, data, role = 'OWNER', expected = 200) {
  const response = await fetch(base + path, { method, headers: { ...(tokens[role] ? { Authorization: `Bearer ${tokens[role]}` } : {}), ...(data && !(data instanceof FormData) ? { 'Content-Type': 'application/json' } : {}) }, body: data instanceof FormData ? data : data && JSON.stringify(data), signal: AbortSignal.timeout(30000) });
  const value = await response.json(); assert.equal(response.status, expected, `${method} ${path}: ${JSON.stringify(value).slice(0, 600)}`); return value;
}
const create = (entity, data, role = 'ACCOUNTANT') => call('POST', `/${entity}`, data, role, 201);
const action = (entity, id, name, data = {}, role = 'OWNER', expected = 200) => call('POST', `/${entity}/${id}/actions/${name}`, data, role, expected);
const rows = (entity, role = 'OWNER') => call('GET', `/${entity}`, undefined, role);
const row = async (entity, id) => (await rows(entity)).find(item => item.id === id);
async function check(name, run) { try { const evidence = await run(); results.push({ name, result: 'PASS', ...(evidence ? { evidence } : {}) }); console.log(`PASS ${name}`); } catch (error) { results.push({ name, result: 'FAIL', error: error.message }); console.error(`FAIL ${name}: ${error.message}`); } }
async function preview(accountId, filename, bytes) {
  const form = new FormData(); form.append('accountId', accountId); form.append('matchExisting', 'true'); form.append('file', new Blob([bytes]), filename);
  return call('POST', '/import/transactions/preview', form, 'ACCOUNTANT');
}
const invoice = (type, partner, code) => create('invoices', { code, type, counterpartyId: partner.id, date, inputVatDeductible: type === 'INPUT', items: [{ name: `Dịch vụ gia công ${tag}`, quantity: type === 'OUTPUT' ? 2 : 1, unitPrice: 100000, taxRate: 8, purchaseCategory: 'OPERATING' }] });
let customer, supplier, bank, cash, output, input, receipt, payment, allocation, period, erpInvoice;

await check('Create isolated company and authenticate OWNER, ACCOUNTANT, WAREHOUSE and WORKSHOP', async () => {
  accounts.OWNER = `${tag.toLowerCase()}@fintax.invalid`;
  await call('POST', '/auth/register', { name: `Chủ xưởng ${tag}`, email: accounts.OWNER, password, workshopName: `Tài chính QA ${tag}`, mode: 'CREATE_WORKSHOP' }, 'ANON', 201);
  const owner = await call('POST', '/auth/login', { email: accounts.OWNER, password }, 'ANON'); tokens.OWNER = owner.token; users.OWNER = owner.user;
  for (const role of ['ACCOUNTANT', 'WAREHOUSE', 'WORKSHOP']) {
    accounts[role] = `${tag.toLowerCase()}-${role.toLowerCase()}@fintax.invalid`;
    await create('users', { email: accounts[role], name: `${role} ${tag}`, role, password }, 'OWNER');
    const login = await call('POST', '/auth/login', { email: accounts[role], password }, 'ANON'); tokens[role] = login.token; users[role] = login.user;
  }
  customer = await create('customers', { code: `${tag}-KH`, name: `Khách hàng tiếng Việt ${tag}` });
  supplier = await create('suppliers', { code: `${tag}-NCC`, name: `Nhà cung cấp ${tag}` });
  bank = await create('cash-accounts', { name: `Ngân hàng ${tag}`, type: 'BANK', ownerScope: 'BUSINESS', openingBalance: 1000000 }, 'OWNER');
  cash = await create('cash-accounts', { name: `Tiền mặt ${tag}`, type: 'CASH', ownerScope: 'BUSINESS', openingBalance: 100000 }, 'OWNER');
});
await check('Create purchase/sales invoices; C26 code and public portal match amount, names and date', async () => {
  output = await invoice('OUTPUT', customer, `${tag}-BAN`); input = await invoice('INPUT', supplier, `${tag}-MUA`);
  assert.equal(output.paymentStatus, 'UNPAID'); assert.equal(output.total, 216000); assert.equal(input.total, 108000);
  output = await action('invoices', output.id, 'simulate-code', {}, 'ACCOUNTANT'); assert.match(output.mockTaxCode, /^C26-[A-F0-9]{4}-[A-F0-9]{8}$/);
  const response = await fetch(`http://127.0.0.1:4000/api/tax/invoice/verify/${output.mockTaxCode}`), verified = await response.json(); assert.equal(response.status, 200);
  assert.equal(verified.data.invoiceNumber, output.code); assert.equal(verified.data.invoiceDate, date); assert.equal(verified.data.totalAmount, 216000); assert.equal(verified.data.subtotal, 200000); assert.equal(verified.data.taxAmount, 16000); assert.equal(verified.data.buyerName, customer.name); assert.equal(verified.data.sellerName, users.OWNER.workshopName);
  await action('invoices', output.id, 'simulate-code', {}, 'ACCOUNTANT', 409);
  return { code: output.mockTaxCode, total: verified.data.totalAmount };
});
await check('Two 50% receipts settle sales invoice and do not count revenue or cash twice', async () => {
  for (let part = 1; part <= 2; part++) {
    receipt = await create('payments', { code: `${tag}-THU-${part}`, direction: 'RECEIVED', counterpartyId: customer.id, accountId: bank.id, amount: 108000, date });
    allocation = await create('payment-allocations', { paymentId: receipt.id, invoiceId: output.id, allocatedAmount: 108000 });
    const current = await row('invoices', output.id); assert.equal(current.paymentStatus, part === 1 ? 'PARTIAL' : 'PAID'); assert.equal(current.openBalance, part === 1 ? 108000 : 0);
  }
  assert.equal((await row('customers', customer.id)).receivable, 0); assert.equal((await row('cash-accounts', bank.id)).balance, 1216000);
  const books = await call('GET', `/reports/books?from=${date}&to=${date}`); assert.equal(books.books[0].rows.reduce((sum, item) => sum + item.revenue, 0), 200000);
});
await check('Two 50% payments settle purchase invoice and preserve payable/cash balances', async () => {
  for (let part = 1; part <= 2; part++) {
    payment = await create('payments', { code: `${tag}-CHI-${part}`, direction: 'PAID', counterpartyId: supplier.id, accountId: bank.id, amount: 54000, date });
    await create('payment-allocations', { paymentId: payment.id, invoiceId: input.id, allocatedAmount: 54000 });
    const current = await row('invoices', input.id); assert.equal(current.paymentStatus, part === 1 ? 'PARTIAL' : 'PAID'); assert.equal(current.openBalance, part === 1 ? 54000 : 0);
  }
  assert.equal((await row('suppliers', supplier.id)).payable, 0); assert.equal((await row('cash-accounts', bank.id)).balance, 1108000);
  await call('POST', '/payment-allocations', { paymentId: payment.id, invoiceId: output.id, allocatedAmount: 1 }, 'ACCOUNTANT', 409);
});
await check('CSV statement detects duplicate and matches recorded receipt without duplicating cash', async () => {
  const bytes = Buffer.from(`date,description,credit,debit,reference\n${date},Khách chuyển khoản,108000,,${receipt.code}\n${date},Dòng lặp,108000,,${receipt.code}\n${date},Thu mới,1000,,${tag}-NEW\n`, 'utf8');
  const value = await preview(bank.id, 'sao-ke.csv', bytes); assert.deepEqual([value.matchedCount, value.duplicateCount, value.errorCount], [1, 1, 0]); assert.equal(value.rows[0].matchId, receipt.transactionId);
  const imported = await call('POST', `/import/transactions/${value.importId}/commit`, { accountId: bank.id }, 'ACCOUNTANT'); assert.deepEqual([imported.createdCount, imported.matchedCount, imported.skippedDuplicates], [1, 1, 1]);
  await call('POST', `/import/transactions/${value.importId}/commit`, { accountId: bank.id }, 'ACCOUNTANT', 409);
  assert.equal((await row('cash-accounts', bank.id)).balance, 1109000);
});
await check('XLSX statement detects existing duplicate, rejects invalid row and imports expense', async () => {
  const workbook = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([['date','description','credit','debit','reference'], [date, 'Trùng đã nhập', 1000, 0, `${tag}-NEW`], [date, 'Chi mới tiếng Việt', 0, 2000, `${tag}-EXPENSE`], [date, 'Sai cả thu và chi', 500, 500, `${tag}-INVALID`]]), 'Sao kê tiếng Việt');
  const value = await preview(bank.id, 'sao-ke.xlsx', XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' })); assert.equal(value.duplicateCount, 1); assert.equal(value.errorCount, 1);
  const imported = await call('POST', `/import/transactions/${value.importId}/commit`, { accountId: bank.id }, 'ACCOUNTANT'); assert.deepEqual([imported.createdCount, imported.skippedDuplicates, imported.skippedInvalid], [1, 1, 1]);
  assert.equal((await row('cash-accounts', bank.id)).balance, 1107000);
});
await check('All seven books load with data; date filtering, carry-forward and numeric totals reconcile', async () => {
  await create('transactions', { code: `${tag}-CP`, date, description: 'Chi phí điện nước tiếng Việt', amount: 50000, direction: 'EXPENSE', classification: 'BUSINESS_EXPENSE', accountId: cash.id });
  const material = await create('materials', { name: `Vật tư ${tag}`, unit: 'kg', unitCost: 1000 }, 'OWNER');
  await create('stock-movements', { type: 'OPENING', materialId: material.id, quantity: 10, unitCost: 1000, date, reason: 'Tồn đầu kỳ QA' }, 'OWNER');
  const job = await create('production-orders', { productName: 'Gia công thử nghiệm', quantity: 1, laborRate: 10000, assignedTo: users.WORKSHOP.id, date }, 'OWNER');
  await create('labor-logs', { productionOrderId: job.id, hours: 1, stage: 'Gia công', date }, 'WORKSHOP');
  const report = await call('GET', `/reports/books?from=${date}&to=${date}`); assert.equal(report.books.length, 7); for (const book of report.books) assert.ok(book.rows.length, book.code);
  assert.deepEqual(report.books.map(book => book.code), Array.from({ length: 7 }, (_, index) => `S${index + 1}-HKD`));
  assert.equal(report.books[3].rows.at(-1).taxDue, 8000); assert.equal(report.books[5].rows.at(-1).balance, 50000); assert.equal(report.books[6].rows.at(-1).balance, 1107000);
  const past = date.slice(0, 4) + '-01-01', empty = await call('GET', `/reports/books?from=${past}&to=${past}`); assert.equal(empty.books[0].rows.length, 0);
  await call('GET', `/reports/books?from=${date}&to=${past}`, undefined, 'ACCOUNTANT', 400);
});
await check('LOCKED period blocks edit/delete, date escape, new postings and allocations; owner unlock requires reason', async () => {
  const editable = await invoice('OUTPUT', customer, `${tag}-LOCK`);
  period = await create('tax-periods', { name: `Kỳ khóa ${tag}`, startDate: date, endDate: date }, 'OWNER');
  await action('tax-periods', period.id, 'lock', {}, 'ACCOUNTANT', 403); await action('tax-periods', period.id, 'lock');
  const before = await call('GET', `/reports/books?from=${date}&to=${date}`);
  for (const role of ['OWNER', 'ACCOUNTANT']) {
    await call('PUT', `/invoices/${editable.id}`, { notes: 'Sửa kỳ khóa' }, role, 409);
    await call('PUT', `/invoices/${editable.id}`, { date: '2026-01-01' }, role, 409);
    await call('POST', '/transactions', { date, description: 'Chặn phát sinh', amount: 1, direction: 'INCOME', accountId: bank.id }, role, 409);
  }
  await call('DELETE', `/invoices/${editable.id}`, { reason: 'Chặn hủy trong kỳ khóa' }, 'OWNER', 409);
  await action('invoices', editable.id, 'simulate-code', {}, 'ACCOUNTANT', 409);
  await action('payment-allocations', allocation.id, 'unallocate', { reason: 'Chặn gỡ trong kỳ khóa' }, 'ACCOUNTANT', 409);
  assert.deepEqual((await call('GET', `/reports/books?from=${date}&to=${date}`)).books, before.books);
  await action('tax-periods', period.id, 'unlock', {}, 'OWNER', 400); await action('tax-periods', period.id, 'unlock', { note: 'Mở lại để tiếp tục QA' });
  assert.equal((await row('tax-periods', period.id)).status, 'OPEN');
  await call('PUT', `/invoices/${editable.id}`, { notes: 'Sửa sau mở khóa' }, 'ACCOUNTANT');
});
await check('Tax bridge is restricted to finance roles and history is scoped to the current workshop', async () => {
  for (const role of ['WAREHOUSE', 'WORKSHOP']) { await call('GET', '/tax-portal/overview', undefined, role, 403); await call('GET', `/tax-portal/verify/${output.mockTaxCode}`, undefined, role, 403); }
  const own = await call('GET', '/tax-portal/overview', undefined, 'ACCOUNTANT'); assert.ok(own.taxHistory.some(item => item.invoiceId === output.id)); assert.ok(own.taxHistory.every(item => own.invoices.some(invoice => invoice.id === item.invoiceId)));
  const email = `${tag.toLowerCase()}-other@fintax.invalid`; await call('POST', '/auth/register', { name: 'Chủ xưởng khác', email, password, workshopName: `Khác ${tag}`, mode: 'CREATE_WORKSHOP' }, 'ANON', 201);
  const other = await call('POST', '/auth/login', { email, password }, 'ANON'); tokens.OTHER = other.token;
  assert.deepEqual((await call('GET', '/tax-portal/overview', undefined, 'OTHER')).taxHistory, []);
  await call('GET', `/tax-portal/verify/${output.mockTaxCode}`, undefined, 'OTHER', 404);
});
await check('Odoo 16 on :8070 is reachable; pending retry preserves manual CQT issuance', async () => {
  const status = await call('GET', '/integrations/status'); assert.equal(status.odoo.connected, true);
  const company = await call('POST', '/integrations/odoo/company', {}); assert.ok(company.id);
  erpInvoice = await invoice('OUTPUT', customer, `${tag}-ERP`);
  const queue = await call('GET', '/integrations/odoo/queue'), job = queue.find(item => item.entity === 'invoices' && item.record_id === erpInvoice.id); assert.ok(job);
  await call('POST', '/integrations/odoo/sync-pending', { jobId: job.id });
  assert.equal((await row('invoices', erpInvoice.id)).mockTaxCode, undefined, 'ERP sync must not issue a tax code automatically');
  await call('POST', '/integrations/odoo/sync-pending', { jobId: job.id }, 'ACCOUNTANT', 403);
  return { companyId: company.id, pending: (await call('GET', '/integrations/odoo/queue')).find(item => item.id === job.id)?.status };
});

await mkdir(new URL('./test-artifacts/', import.meta.url), { recursive: true });
await writeFile(new URL('./test-artifacts/finance-tax-odoo-fixture.json', import.meta.url), JSON.stringify({ base, date, tag, password, accounts, users, customer, supplier, bank, cash, output, input, erpInvoice, period }, null, 2));
await mkdir(new URL('../../qa-results/finance-tax-odoo/', import.meta.url), { recursive: true });
await writeFile(new URL('../../qa-results/finance-tax-odoo/api-results.json', import.meta.url), JSON.stringify({ at: new Date().toISOString(), tag, results }, null, 2));
console.log(`${results.filter(item => item.result === 'PASS').length}/${results.length} passed`);
if (results.some(item => item.result === 'FAIL')) process.exitCode = 1;
