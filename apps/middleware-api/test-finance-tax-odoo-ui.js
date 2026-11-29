import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import XLSX from 'xlsx';

const fixture = JSON.parse(await readFile(new URL('./test-artifacts/finance-tax-odoo-fixture.json', import.meta.url), 'utf8'));
assert.equal(fixture.base, 'http://127.0.0.1:3007/api');
const origin = 'http://127.0.0.1:5176', results = [], errors = [], pages = {}, downloads = [];
const runTag = `${fixture.tag}-${Date.now()}`;
const artifact = new URL('../../qa-results/finance-tax-odoo/', import.meta.url), downloaded = new URL('./test-artifacts/finance-downloads/', import.meta.url);
await mkdir(downloaded, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
let token, sale, purchase, latestReceipt, approvedTaxId;
const check = async (name, run) => { try { await run(); results.push({ name, result: 'PASS' }); console.log(`PASS ${name}`); } catch (error) { results.push({ name, result: 'FAIL', error: error.message }); throw error; } };
const screenshot = (page, name) => page.screenshot({ path: fileURLToPath(new URL(name, artifact)), fullPage: true });
async function login(role) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
  const page = await context.newPage(); page.setDefaultTimeout(10000); pages[role] = page;
  page.on('pageerror', error => errors.push({ role, error: error.message }));
  await page.goto(origin + '/login'); await page.getByLabel('Email', { exact: true }).fill(fixture.accounts[role]); await page.getByLabel('Mật khẩu', { exact: true }).fill(fixture.password);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click(); await page.waitForURL(origin + '/app'); return page;
}
async function api(method, path, data) {
  const response = await fetch(fixture.base + path, { method, headers: { Authorization: `Bearer ${token}`, ...(data ? { 'Content-Type': 'application/json' } : {}) }, body: data && JSON.stringify(data) });
  const value = await response.json(); assert.ok(response.ok, JSON.stringify(value)); return value;
}
const row = async (entity, id) => (await api('GET', `/${entity}`)).find(item => item.id === id);
async function submit(page, label, endpoint, expected = 200, method = 'POST') {
  const [response] = await Promise.all([page.waitForResponse(response => response.request().method() === method && response.url().endsWith(endpoint)), page.getByRole('button', { name: label, exact: true }).click()]);
  const data = await response.json(); assert.equal(response.status(), expected, JSON.stringify(data)); return data;
}
async function createInvoice(type, code) {
  const page = pages.ACCOUNTANT;
  await page.goto(`${origin}/invoices?new=1&type=${type}`);
  await page.getByLabel('Đối tác', { exact: true }).fill(type === 'OUTPUT' ? fixture.customer.name : fixture.supplier.name);
  await page.getByLabel('Số hóa đơn', { exact: true }).fill(code);
  await page.getByRole('button', { name: 'Tiếp tục', exact: true }).click();
  await page.getByLabel('Mô tả dòng 1', { exact: true }).fill('Dịch vụ gia công tiếng Việt');
  await page.getByLabel('Số lượng dòng 1', { exact: true }).fill('1'); await page.getByLabel('Đơn giá dòng 1', { exact: true }).fill('100000');
  await page.getByLabel('TaxRule dòng 1', { exact: true }).selectOption(approvedTaxId);
  await page.getByRole('button', { name: 'Tiếp tục', exact: true }).click();
  const invoice = await submit(page, 'Lưu hóa đơn', '/invoices', 201); await page.getByRole('dialog').waitFor({ state: 'hidden' }); assert.equal(invoice.total, 108000); return invoice;
}
async function voucherAndAllocate(invoice, direction, part) {
  const page = pages.ACCOUNTANT, code = `${runTag}-UI-${direction}-${part}`;
  await page.goto(origin + '/transactions'); await page.getByRole('button', { name: direction === 'RECEIVED' ? 'Lập phiếu thu' : 'Lập phiếu chi', exact: true }).click();
  await page.getByLabel(/^Mã phiếu/).fill(code); await page.getByLabel(/^Ngày/).fill(fixture.date); await page.getByLabel(/^Khách \/ người bán/).fill(invoice.counterparty);
  await page.getByLabel('Số tiền (₫)', { exact: true }).fill('54000'); await page.getByLabel(/^Tài khoản tiền/).selectOption(fixture.bank.id);
  const payment = await submit(page, 'Lưu thông tin', '/payments', 201); await page.getByRole('dialog').waitFor({ state: 'hidden' });
  await page.goto(origin + '/payments'); await page.getByRole('row').filter({ hasText: code }).getByRole('button', { name: 'Gán vào hóa đơn', exact: true }).click();
  await page.getByLabel(/^Hóa đơn/).selectOption(invoice.id); await page.getByLabel('Tiền gán vào hóa đơn (₫)', { exact: true }).fill('54000');
  await submit(page, 'Lưu thông tin', '/payment-allocations', 201); await page.getByRole('dialog').waitFor({ state: 'hidden' });
  await page.goto(`${origin}/invoices?type=${invoice.direction}`);
  await page.getByRole('row').filter({ hasText: invoice.code }).getByText(part === 1 ? 'Thanh toán 1 phần' : 'Đã tất toán', { exact: true }).waitFor();
  assert.equal((await row('invoices', invoice.id)).openBalance, part === 1 ? 54000 : 0);
  return payment;
}
async function importStatement(filename, bytes, expected) {
  const page = pages.ACCOUNTANT;
  await page.goto(origin + '/reconciliation'); await page.getByRole('button', { name: 'Nhập sao kê ngân hàng', exact: true }).click();
  await page.getByLabel(/^Tài khoản sao kê/).selectOption(fixture.bank.id);
  await page.getByLabel(/^File sao kê/).setInputFiles({ name: filename, mimeType: filename.endsWith('.csv') ? 'text/csv' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: bytes });
  const preview = await submit(page, 'Xem trước', '/import/transactions/preview'); assert.deepEqual([preview.matchedCount, preview.duplicateCount, preview.errorCount], expected);
  await screenshot(page, filename.endsWith('.csv') ? 'statement-csv-preview.png' : 'statement-xlsx-preview.png');
  await submit(page, 'Xác nhận sao kê', `/import/transactions/${preview.importId}/commit`); await page.getByRole('dialog').waitFor({ state: 'hidden' });
}
async function download(page, button, bookCode) {
  const pending = page.waitForEvent('download'); await button.click(); const file = await pending;
  const filename = file.suggestedFilename(), path = fileURLToPath(new URL(filename, downloaded)); await file.saveAs(path);
  const bytes = await readFile(path), workbook = XLSX.read(bytes, { type: 'buffer', cellStyles: true });
  assert.equal(bytes.subarray(0, 2).toString(), 'PK'); assert.equal(workbook.SheetNames.length, bookCode ? 1 : 7);
  if (bookCode) assert.equal(workbook.SheetNames[0], bookCode);
  for (const name of workbook.SheetNames) {
    const values = XLSX.utils.sheet_to_json(workbook.Sheets[name], { header: 1 }); assert.match(values[0][0], /^Sổ /); assert.equal(values[2][0], 'STT'); assert.equal(values.at(-1)[0], 'Tổng cộng');
    assert.ok(!JSON.stringify(values).includes('\ufffd'), 'No replacement characters');
    for (const cell of Object.values(workbook.Sheets[name])) if (cell && typeof cell === 'object') assert.notEqual(cell.t, 'e');
  }
  downloads.push({ filename, sheets: workbook.SheetNames });
  if (!bookCode) await writeFile(new URL('FinWorkshop-S1-S7.xlsx', artifact), bytes);
}
try {
  await check('UI: ACCOUNTANT creates sales/purchase invoices; C26 code verifies on localhost:4000', async () => {
    const owner = await login('OWNER'); token = await owner.evaluate(() => localStorage.getItem('fintax_token'));
    if ((await row('tax-periods', fixture.period.id)).status === 'LOCKED') await api('POST', `/tax-periods/${fixture.period.id}/actions/unlock`, { note: 'Chuẩn bị chạy lại QA trên kỳ kiểm thử' });
    const rules = await api('GET', '/tax-rules'), rule = rules.find(item => item.code === 'VAT_8'); approvedTaxId = rule.id; await api('PUT', `/tax-rules/${rule.id}`, { status: 'APPROVED' });
    await login('ACCOUNTANT'); sale = await createInvoice('OUTPUT', `${runTag}-UI-BAN`); purchase = await createInvoice('INPUT', `${runTag}-UI-MUA`);
    const page = pages.ACCOUNTANT; await page.goto(origin + '/invoices?type=OUTPUT');
    const coded = page.waitForResponse(response => response.url().endsWith('/actions/simulate-code'));
    await page.getByRole('row').filter({ hasText: sale.code }).getByRole('button', { name: 'Cấp mã hóa đơn', exact: true }).click(); sale = await (await coded).json(); assert.match(sale.mockTaxCode, /^C26-/);
    const portal = await browser.newPage(); portal.setDefaultTimeout(10000); await portal.goto('http://localhost:4000'); await portal.getByPlaceholder(/^Dán Mã CQT/).fill(sale.mockTaxCode); await portal.getByRole('button', { name: 'Tra cứu hóa đơn' }).click();
    await portal.getByText(sale.code, { exact: true }).waitFor(); await portal.getByText(fixture.customer.name, { exact: true }).waitFor(); assert.match(await portal.locator('#verifyResult').innerText(), /108\.000/); await screenshot(portal, 'tax-portal-verification.png'); await portal.close();
  });
  await check('UI: /transactions receipts → /payments allocations change invoice UNPAID → PARTIAL → PAID', async () => {
    latestReceipt = await voucherAndAllocate(sale, 'RECEIVED', 1); await screenshot(pages.ACCOUNTANT, 'invoice-partial.png'); latestReceipt = await voucherAndAllocate(sale, 'RECEIVED', 2); await screenshot(pages.ACCOUNTANT, 'invoice-paid.png');
  });
  await check('UI: purchase payments settle 50% + 50% and update supplier debt', async () => { await voucherAndAllocate(purchase, 'PAID', 1); await voucherAndAllocate(purchase, 'PAID', 2); assert.equal((await row('suppliers', fixture.supplier.id)).payable, 0); });
  await check('UI: CSV and XLSX statement imports detect duplicates and match existing voucher', async () => {
    const csv = Buffer.from(`date,description,credit,debit,reference\n${fixture.date},Khớp phiếu thu,54000,,${latestReceipt.code}\n${fixture.date},Trùng,54000,,${latestReceipt.code}\n${fixture.date},Thu mới UI,2000,,${runTag}-UI-NEW\n`, 'utf8'); await importStatement('sao-ke-ui.csv', csv, [1, 1, 0]);
    const workbook = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([['date','description','credit','debit','reference'], [fixture.date, 'Trùng UI', 2000, 0, `${runTag}-UI-NEW`], [fixture.date, 'Chi tiếng Việt', 0, 1000, `${runTag}-UI-CHI`]]), 'Sao kê');
    await importStatement('sao-ke-ui.xlsx', XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }), [0, 1, 0]);
  });
  await check('UI: open all seven books, change date range and export valid Unicode Excel files', async () => {
    const page = pages.ACCOUNTANT; await page.goto(origin + '/reports'); await page.getByRole('button', { name: 'Chọn ngày', exact: true }).click(); await page.getByLabel('Báo cáo từ ngày').fill(fixture.date); await page.getByLabel('Báo cáo đến ngày').fill(fixture.date);
    await page.getByRole('region', { name: 'Tải sổ sách' }).getByRole('button', { name: 'Xem', exact: true }).first().waitFor();
    for (let number = 1; number <= 7; number++) {
      const book = `S${number}-HKD`, item = page.getByRole('region', { name: 'Tải sổ sách' }).locator('div').filter({ has: page.getByText(book, { exact: true }) }).filter({ has: page.getByRole('button', { name: 'Tải Excel', exact: true }) }).last();
      await item.getByRole('button', { name: 'Xem', exact: true }).click(); await page.getByRole('table').last().waitFor(); await download(page, item.getByRole('button', { name: 'Tải Excel', exact: true }), book);
    }
    await download(page, page.getByRole('button', { name: 'Tải tất cả (.xlsx)', exact: true })); await screenshot(page, 'reports-seven-books.png');
    await page.getByLabel('Báo cáo đến ngày').fill('2026-01-01'); await page.getByRole('alert').filter({ hasText: 'Ngày bắt đầu' }).waitFor(); assert.equal(await page.getByRole('button', { name: 'Tải tất cả (.xlsx)', exact: true }).isDisabled(), true);
  });
  await check('UI: OWNER locks period; editing/deleting invoice is blocked; unlock needs reason', async () => {
    const page = pages.OWNER;
    const lockedInvoice = await api('POST', '/invoices', { code: `${runTag}-UI-LOCK`, type: 'OUTPUT', counterpartyId: fixture.customer.id, date: fixture.date, items: [{ name: 'Dịch vụ kiểm tra kỳ khóa', quantity: 1, unitPrice: 10000, taxRate: 0 }] });
    await page.goto(origin + '/settings?tab=periods'); await page.getByRole('row').filter({ hasText: fixture.period.name }).getByRole('button', { name: 'Khóa kỳ', exact: true }).click(); await submit(page, 'Lưu thông tin', '/actions/lock');
    await page.goto(`${origin}/invoices?type=OUTPUT&view=${lockedInvoice.code}`); await page.getByRole('dialog').getByRole('button', { name: 'Sửa', exact: true }).click();
    await page.getByRole('button', { name: 'Tiếp tục', exact: true }).click(); await page.getByRole('button', { name: 'Tiếp tục', exact: true }).click();
    assert.match(await page.getByLabel('Tổng tiền', { exact: true }).innerText(), /10\.000/);
    await submit(page, 'Lưu hóa đơn', '/invoices/' + lockedInvoice.id, 409, 'PUT');
    await page.getByRole('alert').filter({ hasText: 'kỳ đã khóa' }).waitFor(); await screenshot(page, 'locked-invoice-edit-blocked.png');
    await page.goto(`${origin}/invoices?type=OUTPUT&view=${lockedInvoice.code}`); await page.getByRole('dialog').getByRole('button', { name: 'Hủy hóa đơn', exact: true }).click();
    await page.getByLabel('Lý do hủy', { exact: true }).fill('Thử chặn hủy trong kỳ khóa'); await submit(page, 'Xác nhận hủy', '/invoices/' + lockedInvoice.id, 409, 'DELETE');
    await page.getByRole('alert').filter({ hasText: 'kỳ đã khóa' }).waitFor(); await screenshot(page, 'locked-invoice-delete-blocked.png');
    await page.goto(origin + '/settings?tab=periods'); await page.getByRole('row').filter({ hasText: fixture.period.name }).getByRole('button', { name: 'Mở khóa kỳ', exact: true }).click();
    const reason = page.getByLabel(/^Lý do mở lại/); assert.equal(await reason.evaluate(element => element.checkValidity()), false); await reason.fill('Mở kỳ sau kiểm tra QA');
    await submit(page, 'Lưu thông tin', '/actions/unlock'); assert.equal((await row('tax-periods', fixture.period.id)).status, 'OPEN');
    await page.goto(`${origin}/invoices?type=OUTPUT&view=${lockedInvoice.code}`); await page.getByRole('dialog').getByRole('button', { name: 'Sửa', exact: true }).click();
    await page.getByRole('button', { name: 'Tiếp tục', exact: true }).click();
    await page.getByLabel('TaxRule dòng 1', { exact: true }).getByRole('option', { name: 'Theo chứng từ (0%)', exact: true }).waitFor({ state: 'attached' });
    await page.getByRole('button', { name: 'Tiếp tục', exact: true }).click();
    const preserved = await submit(page, 'Lưu hóa đơn', '/invoices/' + lockedInvoice.id, 200, 'PUT'); assert.equal(preserved.total, 10000); assert.equal(preserved.taxAmount, 0);
  });
  await check('UI: pending Odoo record can be retried successfully from /settings', async () => {
    const page = pages.OWNER; await page.goto(origin + '/settings?tab=integrations');
    await page.getByRole('textbox', { name: /^Tìm kiếm/ }).fill(sale.code);
    const target = page.getByRole('row').filter({ hasText: sale.code }); await target.getByRole('button', { name: 'Thử lại', exact: true }).click();
    await target.getByText('Đã đồng bộ Odoo', { exact: true }).waitFor(); assert.ok((await row('invoices', sale.id)).odooId); await screenshot(page, 'odoo-retry-synced.png');
    assert.deepEqual(errors, []);
  });
} catch (error) { console.error(error.stack); process.exitCode = 1; for (const [role, page] of Object.entries(pages)) await screenshot(page, `failure-${role.toLowerCase()}.png`).catch(() => {}); }
finally { await writeFile(new URL('ui-results.json', artifact), JSON.stringify({ at: new Date().toISOString(), tag: fixture.tag, results, downloads, errors }, null, 2)); await browser.close(); }
console.log(`${results.filter(item => item.result === 'PASS').length}/${results.length} passed`);
