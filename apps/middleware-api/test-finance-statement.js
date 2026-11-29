import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import XLSX from 'xlsx';
import { businessDate } from './src/accounting.js';

const base = process.env.FINANCE_QA_API_URL;
assert.ok(base, 'Set FINANCE_QA_API_URL to the API of a separate QA database (include /api).');
const tag = `QA-STATEMENT-${randomUUID().slice(0, 8)}`;
const date = businessDate();
const tokens = {};

async function call(method, path, { role = 'ACCOUNTANT', data, status = 200 } = {}) {
  const headers = tokens[role] ? { Authorization: `Bearer ${tokens[role]}` } : {};
  if (data && !(data instanceof FormData)) headers['Content-Type'] = 'application/json';
  const response = await fetch(base + path, {
    method, headers,
    body: data instanceof FormData ? data : data && JSON.stringify(data),
    signal: AbortSignal.timeout(20000),
  });
  const value = await response.json();
  if (status !== null) assert.equal(response.status, status, `${method} ${path}: ${JSON.stringify(value).slice(0, 300)}`);
  return status === null ? response.status : value;
}

async function preview(accountId, name, fixture) {
  const data = new FormData();
  data.append('accountId', accountId);
  data.append('matchExisting', 'true');
  data.append('file', new Blob([fixture]), name);
  return call('POST', '/import/transactions/preview', { data });
}

const commit = (result, accountId, status = 200) =>
  call('POST', `/import/transactions/${result.importId}/commit`, { data: { accountId }, status });

for (const role of ['ACCOUNTANT', 'OWNER']) {
  const result = await call('POST', '/auth/login', {
    data: { email: `${role.toLowerCase()}.workflow@fintax.demo`, password: process.env.DEMO_PASSWORD || 'FinTax@2026' },
  });
  assert.equal(result.user.role, role);
  tokens[role] = result.token;
}
const account = await call('POST', '/cash-accounts', {
  role: 'OWNER', data: { name: tag, type: 'BANK', ownerScope: 'BUSINESS', openingBalance: 10000 }, status: 201,
});
const other = await call('POST', '/cash-accounts', {
  role: 'OWNER', data: { name: `${tag}-B`, type: 'BANK', ownerScope: 'BUSINESS', openingBalance: 0 }, status: 201,
});
const voucher = await call('POST', '/payments', {
  data: { date, code: tag, accountId: account.id, amount: 1000, direction: 'RECEIVED', counterparty: 'Khách kiểm thử' }, status: 201,
});
const statement = Buffer.from([
  'date,description,credit,debit,reference',
  `${date},Khách chuyển khoản,1000,,${tag}`,
  `${date},Dòng lặp,1000,,${tag}`,
  `${date},Thu mới,500,,${tag}-NEW`,
].join('\n'));
const csv = await preview(account.id, 'bank.csv', statement);
assert.deepEqual([csv.matchedCount, csv.duplicateCount, csv.errorCount], [1, 1, 0]);
assert.equal(csv.rows[0].matchId, voucher.transactionId);
assert.equal(csv.rows[0].description, 'Khách chuyển khoản');
const stale = await preview(account.id, 'bank.csv', statement);
await commit(csv, other.id, 409);
assert.deepEqual((await Promise.all([commit(csv, account.id, null), commit(csv, account.id, null)])).sort(), [200, 409]);
await commit(stale, account.id, 409);

const workbook = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([
  ['date', 'description', 'credit', 'debit', 'reference'],
  [date, 'Nhập lại khoản thu', 1000, 0, tag],
  [date, 'Khoản chi cùng tham chiếu', 0, 1000, tag],
  [date, 'Dòng có cả khoản thu và chi', 500, 500, `${tag}-INVALID`],
]), 'Sao kê');
const xlsx = await preview(account.id, 'bank.xlsx', XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }));
assert.deepEqual([xlsx.matchedCount, xlsx.duplicateCount, xlsx.errorCount], [0, 1, 1]);
const result = await commit(xlsx, account.id);
assert.deepEqual([result.createdCount, result.matchedCount, result.skippedDuplicates, result.skippedInvalid], [1, 0, 1, 1]);

const sameRefOtherAccount = await preview(other.id, 'bank.csv', statement);
assert.deepEqual([sameRefOtherAccount.matchedCount, sameRefOtherAccount.duplicateCount], [0, 1]);
const matches = (await call('GET', '/reconciliations')).filter((row) => row.externalReference === tag);
assert.equal(matches.length, 1);
assert.equal(matches[0].transactionId, voucher.transactionId);
assert.equal(matches[0].status, 'MATCHED');
assert.equal((await call('GET', '/cash-accounts')).find((row) => row.id === account.id).balance, 10500);
console.log('PASS: CSV/XLSX, account and direction isolation, matching, duplicate detection and concurrent commit.');
