import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const fixture = JSON.parse(await readFile(new URL('./test-artifacts/warehouse-workshop-fixture.json', import.meta.url), 'utf8'));
if (fixture.base !== 'http://127.0.0.1:3006/api') throw new Error('Run the API fixture on the isolated port 3006 first.');
const origin = 'http://127.0.0.1:5175';
const artifacts = new URL('../../qa-results/warehouse-workshop/', import.meta.url);
await mkdir(artifacts, { recursive: true });
const browser = await chromium.launch({ headless: true, ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }) });
const results = [], pages = {}, contexts = {}, errors = [];
async function check(name, run) {
  try { await run(); results.push({ name, result: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, result: 'FAIL', error: error.message }); throw error; }
}
async function screenshot(page, name) { await page.screenshot({ path: fileURLToPath(new URL(name, artifacts)), fullPage: true }); }
async function login(role) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  contexts[role] = context;
  const page = await context.newPage(); pages[role] = page;
  page.setDefaultTimeout(8000);
  page.on('pageerror', error => errors.push({ role, error: error.message }));
  await page.goto(origin + '/login');
  await page.getByLabel('Email', { exact: true }).fill(fixture.accounts[role]);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(fixture.password);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await page.waitForURL(origin + '/app');
  return page;
}
let ownerToken;
async function api(method, path, body) {
  const response = await fetch(fixture.base + path, { method, headers: { Authorization: `Bearer ${ownerToken}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const data = await response.json(); assert.ok(response.ok, JSON.stringify(data)); return data;
}
const row = async (entity, id) => (await api('GET', `/${entity}`)).find(item => item.id === id);
async function submit(page, button, endpoint) {
  const response = page.waitForResponse(r => r.request().method() === 'POST' && r.url().endsWith(endpoint));
  await page.getByRole('button', { name: button, exact: true }).click();
  const result = await response, data = await result.json();
  assert.ok(result.ok(), JSON.stringify(data));
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  return data;
}
let job, issue;
async function movement(type, quantity, sourceIssueId) {
  const page = pages.WAREHOUSE;
  await page.goto(origin + '/inventory?new=1');
  await page.getByLabel(/^Bạn muốn làm gì/).selectOption(type);
  await page.getByLabel(/^Vật tư nào/).selectOption(fixture.material.id);
  await page.getByLabel(/^Cho việc nào/).selectOption(job.id);
  await page.getByLabel(/^Số lượng/).fill(String(quantity));
  if (sourceIssueId) await page.getByLabel(/^Lần đã lấy trước đó/).selectOption(sourceIssueId);
  return submit(page, 'Lưu', '/stock-movements');
}
try {
  await check('UI: login OWNER and convert ACCEPTED quote with required workshop assignee', async () => {
    const page = await login('OWNER'); ownerToken = await page.evaluate(() => localStorage.getItem('fintax_token'));
    await api('POST', '/stock-movements', { type: 'ADJUST_IN', materialId: fixture.material.id, quantity: 15, unitCost: 1000, date: fixture.date, reason: 'Prepare isolated UI inventory fixture' });
    await page.goto(origin + '/quotations');
    await page.getByRole('row').filter({ hasText: fixture.quote.code }).getByRole('button', { name: 'Tạo việc làm', exact: true }).click();
    const assignee = page.getByLabel(/^Thợ xưởng phụ trách/);
    assert.equal(await assignee.evaluate(el => el.checkValidity()), false);
    await assignee.selectOption({ label: `WORKSHOP ${fixture.tag}` });
    await page.getByLabel('Hạn hoàn thành', { exact: true }).fill(fixture.date);
    const converted = await submit(page, 'Lưu thông tin', '/actions/create-production'); job = converted.createdProduction;
    assert.equal(job.status, 'DRAFT'); assert.ok(job.assignedTo);
  });
  await check('UI: new order appears on both WAREHOUSE and WORKSHOP WorkerHome', async () => {
    for (const role of ['WAREHOUSE', 'WORKSHOP']) {
      const page = await login(role);
      await page.getByRole('link').filter({ hasText: job.code }).waitFor();
      await page.getByText('Hạn hôm nay', { exact: true }).waitFor();
      await screenshot(page, `${role.toLowerCase()}-home.png`);
    }
  });
  await check('UI: WAREHOUSE issues 16 units to selected order; stock becomes 4 and value 4000', async () => {
    issue = await movement('ISSUE', 16);
    assert.equal(issue.productionOrderId, job.id);
    const stock = await row('materials', fixture.material.id); assert.equal(stock.stock, 4); assert.equal(stock.stockValue, 4000);
    assert.equal((await row('production-orders', job.id)).actualMaterialCost, 16000);
    await screenshot(pages.WAREHOUSE, 'warehouse-issue.png');
  });
  await check('UI: low-stock warning appears on both WorkerHome roles and owner Dashboard', async () => {
    for (const role of ['WAREHOUSE', 'WORKSHOP']) {
      const page = pages[role]; await page.goto(origin + '/app');
      await page.getByRole('region', { name: 'Vật tư sắp hết' }).getByText(fixture.material.name, { exact: true }).waitFor();
      await screenshot(page, `${role.toLowerCase()}-low-stock.png`);
    }
    await pages.OWNER.goto(origin + '/app?tab=operations');
    await pages.OWNER.getByText(fixture.material.name, { exact: true }).first().waitFor();
    await screenshot(pages.OWNER, 'owner-low-stock.png');
  });
  await check('UI: WAREHOUSE returns 2 units against source issue then posts 1 unit of waste', async () => {
    await movement('RETURN', 2, issue.id);
    assert.equal((await row('materials', fixture.material.id)).stockValue, 6000);
    assert.equal((await row('production-orders', job.id)).actualMaterialCost, 14000);
    await movement('WASTE', 1);
    assert.equal((await row('materials', fixture.material.id)).stockValue, 5000);
    assert.equal((await row('production-orders', job.id)).actualMaterialCost, 15000);
    await pages.OWNER.goto(origin + `/workshop?view=${job.code}`);
    await pages.OWNER.getByText('Chi phí vật tư thực tế', { exact: true }).locator('..').getByText(/15\.000/).waitFor();
    await screenshot(pages.OWNER, 'owner-production-cost.png');
  });
  await check('UI: WORKSHOP starts order, updates stage/55% and logs 2 actual labor hours', async () => {
    const page = pages.WORKSHOP;
    await page.goto(origin + `/workshop?view=${job.code}`);
    await page.getByRole('dialog').getByRole('button', { name: 'Bắt đầu', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Báo tiến độ', exact: true }).click();
    await page.getByLabel('Tiến độ (%)', { exact: true }).fill('55');
    await page.getByLabel(/^Công đoạn hiện tại/).fill('Gia công kiểm thử');
    await submit(page, 'Lưu thông tin', '/actions/progress');
    await page.getByRole('row').filter({ hasText: job.code }).getByRole('button', { name: 'Chi tiết', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Ghi giờ làm', exact: true }).click();
    await page.getByLabel('Số giờ công', { exact: true }).fill('2');
    await page.getByLabel(/^Công đoạn/).fill('Gia công kiểm thử');
    await page.getByLabel(/^Ngày làm/).fill(fixture.date);
    await submit(page, 'Lưu thông tin', '/labor-logs');
    const current = await row('production-orders', job.id); assert.equal(current.progress, 55); assert.equal(current.laborHours, 2); assert.equal(current.actualLaborCost, 20000);
  });
  await check('UI: WORKSHOP completes production; pending acceptance stays visible on warehouse home', async () => {
    const page = pages.WORKSHOP;
    await page.getByRole('row').filter({ hasText: job.code }).getByRole('button', { name: 'Kết thúc sản xuất', exact: true }).click();
    await submit(page, 'Lưu thông tin', '/actions/complete');
    assert.equal((await row('production-orders', job.id)).status, 'READY_FOR_RECEIPT');
    await pages.WAREHOUSE.goto(origin + '/app');
    await pages.WAREHOUSE.getByRole('link').filter({ hasText: job.code }).waitFor();
    await screenshot(pages.WAREHOUSE, 'warehouse-ready-for-receipt.png');
  });
  await check('UI: WAREHOUSE accepts and receives 2 finished products valued at 36000', async () => {
    const page = pages.WAREHOUSE;
    await page.getByRole('link').filter({ hasText: job.code }).click();
    const response = page.waitForResponse(r => r.url().endsWith('/actions/receive-finished') && r.request().method() === 'POST');
    await page.getByRole('dialog').getByRole('button', { name: 'Nghiệm thu & Nhập thành phẩm', exact: true }).click();
    assert.equal((await response).status(), 200);
    const current = await row('production-orders', job.id); assert.equal(current.status, 'COMPLETED'); assert.equal(current.totalCost, 36000);
    const stock = await row('products', fixture.product.id); assert.equal(stock.stock, 4); assert.equal(stock.stockValue, 72000);
    await screenshot(page, 'warehouse-completed.png');
  });
  await check('UI: financial URLs redirect WAREHOUSE and WORKSHOP to /app without requesting financial data', async () => {
    for (const role of ['WAREHOUSE', 'WORKSHOP']) {
      const page = pages[role], forbidden = [];
      const capture = request => { if (/\/api\/(invoices|reports|transactions|quotations)(\/|\?|$)/.test(request.url())) forbidden.push(request.url()); };
      page.on('request', capture);
      for (const path of ['/invoices', '/reports', '/transactions', '/quotations', '/invoices/']) {
        await page.goto(origin + path); await page.waitForURL(origin + '/app');
        assert.equal(await page.getByRole('heading', { name: /Xin chào/ }).count(), 1);
      }
      page.off('request', capture); assert.deepEqual(forbidden, []);
    }
    assert.deepEqual(errors, []);
  });
} catch (error) {
  console.error(error.stack);
  for (const [role, page] of Object.entries(pages)) await screenshot(page, `failure-${role.toLowerCase()}.png`).catch(() => {});
  process.exitCode = 1;
} finally {
  await writeFile(new URL('ui-results.json', artifacts), JSON.stringify({ at: new Date().toISOString(), tag: fixture.tag, jobCode: job?.code, results, errors }, null, 2));
  await browser.close();
}
console.log(`${results.filter(item => item.result === 'PASS').length}/${results.length} passed`);
