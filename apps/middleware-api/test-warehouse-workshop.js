import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

const base = process.env.TEST_API_URL || 'http://127.0.0.1:3006/api';
if (!/^http:\/\/(127\.0\.0\.1|localhost):3006\/api$/.test(base)) throw new Error('Use the isolated warehouse/workshop API on port 3006.');
const tag = `WW-${Date.now()}`, password = 'WarehouseWorkshopTest@2026';
const date = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
const tokens = {}, users = {}, accounts = {}, results = [];
async function call(method, path, body, role = 'OWNER', expected = 200) {
  const response = await fetch(base + path, { method, headers: { ...(tokens[role] ? { Authorization: `Bearer ${tokens[role]}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const data = await response.json();
  assert.equal(response.status, expected, `${method} ${path}: ${JSON.stringify(data)}`);
  return data;
}
const create = (entity, body, role = 'OWNER') => call('POST', `/${entity}`, body, role, 201);
const action = (entity, id, name, body = {}, role = 'OWNER', expected = 200) => call('POST', `/${entity}/${id}/actions/${name}`, body, role, expected);
const rows = (entity, role = 'OWNER') => call('GET', `/${entity}`, undefined, role);
const row = async (entity, id, role = 'OWNER') => (await rows(entity, role)).find(item => item.id === id);
const check = async (name, run) => {
  try { await run(); results.push({ name, result: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, result: 'FAIL', error: error.message }); console.error(`FAIL ${name}: ${error.stack}`); }
};
let material, product, bom, quote, job, issue;
async function acceptedQuotation(code) {
  const value = await create('quotations', { code, title: product.name, productId: product.id, bomId: bom.id, quantity: 2, unitPrice: 30000, date });
  assert.equal(value.status, 'APPROVED');
  await action('quotations', value.id, 'mark-sent');
  return action('quotations', value.id, 'accept');
}

await check('Create isolated company and log in as OWNER, WAREHOUSE and two WORKSHOP workers', async () => {
  accounts.OWNER = `${tag.toLowerCase()}@fintax.invalid`;
  await call('POST', '/auth/register', { name: `Owner ${tag}`, email: accounts.OWNER, password, workshopName: `Warehouse Workshop ${tag}`, mode: 'CREATE_WORKSHOP' }, 'ANON', 201);
  const login = await call('POST', '/auth/login', { email: accounts.OWNER, password }, 'ANON');
  tokens.OWNER = login.token; users.OWNER = login.user;
  for (const role of ['WAREHOUSE', 'WORKSHOP', 'OTHER_WORKER']) {
    accounts[role] = `${tag.toLowerCase()}-${role.toLowerCase()}@fintax.invalid`;
    await create('users', { name: `${role} ${tag}`, email: accounts[role], password, role: role === 'OTHER_WORKER' ? 'WORKSHOP' : role });
    const member = await call('POST', '/auth/login', { email: accounts[role], password }, 'ANON');
    tokens[role] = member.token; users[role] = member.user;
  }
});
await check('Warehouse receipt links purchase invoice and posts exact stock quantity/value', async () => {
  material = await create('materials', { code: `${tag}-VT`, name: `Thep ${tag}`, unit: 'kg', minStock: 6, unitCost: 1000, trackInventory: true });
  product = await create('products', { code: `${tag}-SP`, name: `Ban ${tag}`, unit: 'cai', price: 30000, trackInventory: true });
  bom = await create('boms', { code: `${tag}-BOM`, productId: product.id, items: [{ materialId: material.id, quantity: 7 }], laborHours: 0.5, laborRate: 10000, machineCost: 500 });
  const supplier = await create('suppliers', { name: `Supplier ${tag}` });
  const invoice = await create('invoices', { code: `${tag}-BUY`, type: 'INPUT', counterpartyId: supplier.id, date, inputVatDeductible: true, items: [{ materialId: material.id, quantity: 20, unitPrice: 1000, taxRate: 0 }] });
  const receipt = await create('stock-movements', { type: 'RECEIPT', materialId: material.id, quantity: 20, invoiceId: invoice.id, invoiceLineIndex: 0, date }, 'WAREHOUSE');
  assert.equal(receipt.amount, undefined);
  const stock = await row('materials', material.id); assert.equal(stock.stock, 20); assert.equal(stock.stockValue, 20000);
  quote = await acceptedQuotation(`${tag}-BG`);
});
await check('ACCEPTED conversion assigns worker, preserves BOM and is visible to warehouse and assigned worker', async () => {
  await action('quotations', quote.id, 'create-production', { assignedTo: users.WAREHOUSE.id }, 'OWNER', 400);
  const converted = await action('quotations', quote.id, 'create-production', { assignedTo: users.WORKSHOP.id, dueDate: date });
  job = converted.createdProduction;
  assert.equal(job.bom.items[0].materialId, material.id); assert.equal(job.plannedLaborHours, 1);
  assert.equal((await row('production-orders', job.id, 'WORKSHOP')).status, 'DRAFT');
  assert.equal((await row('production-orders', job.id, 'WAREHOUSE')).status, 'DRAFT');
  assert.equal(await row('production-orders', job.id, 'OTHER_WORKER'), undefined);
  await action('quotations', quote.id, 'create-production', { assignedTo: users.WORKSHOP.id }, 'OWNER', 409);
});
await check('WAREHOUSE and WORKSHOP cannot access financial endpoints or another worker order', async () => {
  for (const role of ['WAREHOUSE', 'WORKSHOP']) {
    for (const path of ['/invoices', '/reports/books', '/reports/sme', '/transactions', '/quotations', '/dashboard']) await call('GET', path, undefined, role, 403);
    const detail = await call('GET', `/production-orders/${job.id}/details`, undefined, role);
    assert.equal(detail.record.laborRate, undefined); assert.equal(detail.record.bom.items[0].unitCost, undefined);
  }
  await call('GET', `/production-orders/${job.id}/details`, undefined, 'OTHER_WORKER', 403);
  await action('production-orders', job.id, 'start', {}, 'OTHER_WORKER', 403);
  await action('production-orders', job.id, 'receive-finished', { date }, 'WORKSHOP', 403);
});
await check('ISSUE decreases inventory and immediately updates order material cost', async () => {
  await action('production-orders', job.id, 'start', {}, 'WORKSHOP');
  issue = await create('stock-movements', { type: 'ISSUE', productionOrderId: job.id, materialId: material.id, quantity: 16, date }, 'WAREHOUSE');
  const stock = await row('materials', material.id); assert.equal(stock.stock, 4); assert.equal(stock.stockValue, 4000);
  assert.equal((await row('production-orders', job.id)).actualMaterialCost, 16000);
  await call('POST', '/stock-movements', { type: 'ISSUE', productionOrderId: job.id, materialId: material.id, quantity: 5, date }, 'WAREHOUSE', 409);
  assert.equal((await row('materials', material.id)).stockValue, 4000);
});
await check('Low stock is visible in both worker material feeds and owner dashboard; inactive/non-stock materials excluded', async () => {
  await create('materials', { name: `${tag} inactive`, unit: 'kg', minStock: 9, status: 'INACTIVE' });
  await create('materials', { name: `${tag} service`, unit: 'gio', minStock: 9, trackInventory: false });
  for (const role of ['WAREHOUSE', 'WORKSHOP']) assert.equal((await row('materials', material.id, role)).stock, 4);
  const dashboard = await call('GET', '/dashboard');
  assert.deepEqual(dashboard.lowStock.map(item => item.id), [material.id]);
});
await check('RETURN restores original issue value and reference survives worker API redaction', async () => {
  const returned = await create('stock-movements', { type: 'RETURN', productionOrderId: job.id, sourceIssueId: issue.id, materialId: material.id, quantity: 2, date }, 'WAREHOUSE');
  const stock = await row('materials', material.id); assert.equal(stock.stock, 6); assert.equal(stock.stockValue, 6000);
  assert.equal((await row('production-orders', job.id)).actualMaterialCost, 14000);
  assert.equal((await row('stock-movements', returned.id, 'WORKSHOP')).sourceIssueId, issue.id);
  assert.equal((await row('stock-movements', returned.id, 'WAREHOUSE')).productionOrderCode, job.code);
  await call('POST', '/stock-movements', { type: 'RETURN', productionOrderId: job.id, sourceIssueId: issue.id, materialId: material.id, quantity: 15, date }, 'WAREHOUSE', 409);
});
await check('WASTE updates stock value and order cost; cancelling latest movement restores both', async () => {
  const waste = await create('stock-movements', { type: 'WASTE', productionOrderId: job.id, materialId: material.id, quantity: 1, date }, 'WAREHOUSE');
  assert.equal((await row('materials', material.id)).stockValue, 5000);
  assert.equal((await row('production-orders', job.id)).actualMaterialCost, 15000);
  const extra = await create('stock-movements', { type: 'WASTE', productionOrderId: job.id, materialId: material.id, quantity: 0.5, date }, 'WAREHOUSE');
  await call('DELETE', `/stock-movements/${extra.id}`, { reason: 'Undo test movement' });
  assert.equal((await row('materials', material.id)).stock, 5);
  assert.equal((await row('production-orders', job.id)).actualMaterialCost, 15000);
  assert.equal((await row('stock-movements', waste.id)).amount, 1000);
});
await check('Worker updates stage/progress and records actual hours at approved rate', async () => {
  await action('production-orders', job.id, 'progress', { progress: 55, stage: 'Gia cong' }, 'WORKSHOP');
  assert.equal((await row('production-orders', job.id, 'WORKSHOP')).progress, 55);
  await call('POST', '/labor-logs', { productionOrderId: job.id, hours: 1, hourlyRate: 99999, date }, 'WORKSHOP', 403);
  await create('labor-logs', { productionOrderId: job.id, hours: 2, stage: 'Gia cong', date }, 'WORKSHOP');
  const current = await row('production-orders', job.id); assert.equal(current.laborHours, 2); assert.equal(current.actualLaborCost, 20000); assert.equal(current.totalCost, 35000);
  const progress = await action('production-orders', job.id, 'progress', { progress: 100, stage: 'Hoan thien' }, 'WORKSHOP'); assert.equal(progress.status, 'IN_PROGRESS');
  await call('PUT', `/production-orders/${job.id}`, { totalCost: 1 }, 'OWNER', 409);
});
await check('Completion waits for warehouse acceptance; finished receipt capitalizes exact production cost once', async () => {
  const completed = await action('production-orders', job.id, 'complete', {}, 'WORKSHOP'); assert.equal(completed.status, 'READY_FOR_RECEIPT');
  assert.equal((await row('production-orders', job.id, 'WAREHOUSE')).status, 'READY_FOR_RECEIPT');
  await call('POST', '/labor-logs', { productionOrderId: job.id, hours: 1, date }, 'WORKSHOP', 409);
  await call('POST', '/stock-movements', { type: 'WASTE', productionOrderId: job.id, materialId: material.id, quantity: 1, date }, 'WAREHOUSE', 409);
  await action('production-orders', job.id, 'receive-finished', { date, machineCost: 99999 }, 'WAREHOUSE', 403);
  await action('production-orders', job.id, 'receive-finished', { date }, 'WAREHOUSE');
  const finished = await row('products', product.id); assert.equal(finished.stock, 2); assert.equal(finished.stockValue, 36000);
  const current = await row('production-orders', job.id); assert.equal(current.totalCost, 36000); assert.equal(current.unitCost, 18000);
  const receipt = await row('stock-movements', current.finishedReceiptId, 'WAREHOUSE'); assert.equal(receipt.sourceProductionOrderId, job.id); assert.equal(receipt.sourceProductionOrderCode, job.code);
  await action('production-orders', job.id, 'receive-finished', { date }, 'WAREHOUSE', 409);
  const report = await call('GET', '/reports/sme'); assert.equal(report.summary.wip, 0); assert.equal(report.summary.finishedGoods, 36000); assert.equal(report.summary.rawMaterials, 5000); assert.equal(report.summary.debit, report.summary.credit);
});

if (results.every(item => item.result === 'PASS')) {
  const uiQuote = await acceptedQuotation(`${tag}-UI`);
  await mkdir(new URL('./test-artifacts/', import.meta.url), { recursive: true });
  await writeFile(new URL('./test-artifacts/warehouse-workshop-fixture.json', import.meta.url), JSON.stringify({ base, date, tag, password, accounts, quote: uiQuote, product, material, bom }, null, 2));
}
await mkdir(new URL('../../qa-results/warehouse-workshop/', import.meta.url), { recursive: true });
await writeFile(new URL('../../qa-results/warehouse-workshop/api-results.json', import.meta.url), JSON.stringify({ base, tag, at: new Date().toISOString(), results }, null, 2));
console.log(`${results.filter(item => item.result === 'PASS').length}/${results.length} passed`);
if (results.some(item => item.result === 'FAIL')) process.exitCode = 1;
