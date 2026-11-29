import { useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Sparkles, Upload } from 'lucide-react';
import { api, formatVnd, messageOf, today } from './api';
import { Button, useDialogFocusTrap, useToast } from './components';
import { useLanguage } from './language';
import { displayLabel } from './presentation';

type AccountOption = { value: string; label: string };
type StatementRow = {
  rowNumber: number; date: string; description: string; amount: number; direction: string;
  externalReference: string; classification: string; duplicate: boolean; matchLabel?: string; errors: string[];
};
type Preview = { importId: string; total: number; duplicateCount: number; matchedCount: number; errorCount: number; rows: StatementRow[] };

export function StatementImport({ accounts, reconcile, onClose }: { accounts: AccountOption[]; reconcile: boolean; onClose: () => void }) {
  const { isEn } = useLanguage();
  const toast = useToast();
  const [accountId, setAccountId] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [includeDuplicates, setIncludeDuplicates] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const dialog = useRef<HTMLDivElement>(null);
  useDialogFocusTrap(dialog, onClose, busy);
  const title = isEn ? 'Import Bank Statement' : 'Nhập sao kê ngân hàng';

  async function generateSampleStatement() {
    if (busy) return;
    const chosenAccount = accountId || accounts[0]?.value || '';
    if (!chosenAccount) {
      setError(isEn ? 'No bank/cash account available.' : 'Chưa có tài khoản tiền để tạo sao kê mẫu.');
      return;
    }
    setAccountId(chosenAccount);
    setBusy(true);
    setError('');
    try {
      const { data: txList } = await api.get<any[]>('/transactions');
      const accountTxs = (txList || []).filter((t) => t.accountId === chosenAccount && Number(t.amount) > 0);
      const matchTx = accountTxs[0] || (txList || [])[0];
      const dateStr = matchTx?.date?.slice(0, 10) || today();
      const refCode = matchTx?.code || matchTx?.externalReference || `GD-${Date.now().toString().slice(-5)}`;
      const matchAmt = Number(matchTx?.amount || 2500000);
      const isExpense = matchTx?.direction === 'EXPENSE';

      const csvLines = [
        'date,description,credit,debit,reference',
        `${dateStr},${matchTx?.description || 'Khách thanh toán chuyển khoản'},${isExpense ? '' : matchAmt},${isExpense ? matchAmt : ''},${refCode}`,
        `${dateStr},Bản ghi sao kê trùng tham chiếu,${isExpense ? '' : matchAmt},${isExpense ? matchAmt : ''},${refCode}`,
        `${today()},Thu tiền đơn hàng gia công mới,3500000,,DEMO-NEW-${Date.now().toString().slice(-4)}`,
      ].join('\n');

      const sampleFile = new File([csvLines], `sao-ke-mau-${today()}.csv`, { type: 'text/csv;charset=utf-8' });
      setFile(sampleFile);
      const form = new FormData();
      form.append('file', sampleFile);
      form.append('accountId', chosenAccount);
      if (reconcile) form.append('matchExisting', 'true');
      setPreview((await api.post<Preview>('/import/transactions/preview', form)).data);
      toast(isEn ? 'Generated sample bank statement and loaded preview.' : 'Đã tạo file sao kê mẫu (gồm dòng khớp, dòng trùng và dòng mới).');
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!file || !accountId || busy) return;
    setBusy(true);
    setError('');
    try {
      if (!preview) {
        const form = new FormData();
        form.append('file', file);
        form.append('accountId', accountId);
        if (reconcile) form.append('matchExisting', 'true');
        setPreview((await api.post<Preview>('/import/transactions/preview', form)).data);
        return;
      }
      const { data } = await api.post(`/import/transactions/${preview.importId}/commit`, { accountId, includeDuplicates });
      toast(isEn
        ? `Imported ${data.createdCount}, matched ${data.matchedCount}, skipped ${data.skippedDuplicates} duplicates and ${data.skippedInvalid} errors.`
        : `Đã nhập ${data.createdCount}, khớp ${data.matchedCount}, bỏ qua ${data.skippedDuplicates} dòng trùng và ${data.skippedInvalid} dòng lỗi.`);
      window.dispatchEvent(new Event('fintax:records-changed'));
      onClose();
    } catch (reason) { setError(messageOf(reason)); }
    finally { setBusy(false); }
  }

  return createPortal(<div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 p-4">
    <div ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className="max-h-[90vh] w-full max-w-4xl overflow-auto rounded-2xl bg-white p-5 shadow-2xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-bold"><Upload size={18} aria-hidden="true"/>{title}</h2>
        <Button type="button" variant="secondary" compact disabled={busy || !accounts.length} onClick={() => void generateSampleStatement()}>
          <Sparkles size={14} className="text-brand-600" />
          <span>{isEn ? 'Use sample statement (.csv)' : 'Dùng file sao kê mẫu (.csv)'}</span>
        </Button>
      </div>
      <form className="mt-4 space-y-4" onSubmit={submit}>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">{isEn ? 'Statement account' : 'Tài khoản sao kê'}
            <select required disabled={busy} value={accountId} onChange={(event) => { setAccountId(event.target.value); setPreview(null); setError(''); }} className="mt-1 block w-full rounded-xl border border-line bg-white px-3 py-2">
              <option value="">{isEn ? 'Select account' : 'Chọn tài khoản'}</option>
              {accounts.map((account) => <option key={account.value} value={account.value}>{account.label}</option>)}
            </select>
          </label>
          <label className="text-sm">{isEn ? 'Statement file (CSV or Excel)' : 'File sao kê (CSV hoặc Excel)'}
            <input type="file" accept=".csv,.xlsx,.xls" required={!file && !preview} disabled={busy} onChange={(event) => { setFile(event.target.files?.[0] || null); setPreview(null); setError(''); }} className="mt-1 block w-full text-sm"/>
            {file && <span className="mt-1 block text-xs font-medium text-emerald-700">{isEn ? 'Loaded file:' : 'Đã nạp file:'} {file.name}</span>}
          </label>
        </div>
        {preview && <>
          <p role="status" className="text-sm">
            {isEn ? `${preview.total} rows · ${preview.duplicateCount} duplicates · ${preview.matchedCount} matches · ${preview.errorCount} errors` : `${preview.total} dòng · ${preview.duplicateCount} trùng · ${preview.matchedCount} khớp · ${preview.errorCount} dòng lỗi`}
          </p>
          <div className="max-h-[45vh] overflow-auto rounded-xl border border-line">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-slate-50"><tr>{(isEn ? ['Row', 'Date', 'Description', 'Amount', 'Category', 'Review'] : ['Dòng', 'Ngày', 'Nội dung', 'Số tiền', 'Phân loại', 'Kết quả']).map((label) => <th key={label} scope="col" className="px-3 py-2">{label}</th>)}</tr></thead>
              <tbody className="divide-y divide-line">{preview.rows.map((row) => <tr key={row.rowNumber}>
                <td className="px-3 py-2">{row.rowNumber}</td><td className="whitespace-nowrap px-3 py-2">{row.date || '—'}</td>
                <td className="px-3 py-2">{row.description}<small className="block text-muted">{row.externalReference}</small></td>
                <td className="whitespace-nowrap px-3 py-2">{row.direction === 'EXPENSE' ? '−' : ''}{formatVnd(row.amount)}</td>
                <td className="px-3 py-2">{displayLabel(row.classification)}</td>
                <td className="px-3 py-2">{row.errors.join(', ') || (row.duplicate
                  ? (isEn ? 'Duplicate' : 'Trùng')
                  : row.matchLabel ? `${isEn ? 'Matches' : 'Khớp'} · ${row.matchLabel}` : (isEn ? 'Ready to import' : 'Sẵn sàng nhập'))}</td>
              </tr>)}</tbody>
            </table>
          </div>
          {preview.total > preview.rows.length && <p className="text-sm text-muted">{isEn ? 'Showing the first 100 rows.' : 'Đang hiển thị 100 dòng đầu.'}</p>}
          {!reconcile && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={includeDuplicates} onChange={(event) => setIncludeDuplicates(event.target.checked)}/>{isEn ? 'Import duplicates anyway' : 'Vẫn nhập dòng bị đánh dấu trùng'}</label>}
        </>}
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          {preview && <Button type="button" variant="ghost" disabled={busy} onClick={() => { setPreview(null); setError(''); }}>{isEn ? 'Review again' : 'Xem trước lại'}</Button>}
          <Button type="button" variant="secondary" disabled={busy} onClick={onClose}>{isEn ? 'Close' : 'Đóng'}</Button>
          <Button type="submit" disabled={busy || !file || !accountId}>
            {busy ? (isEn ? 'Processing…' : 'Đang xử lý…') : preview
              ? (isEn ? 'Confirm Statement' : 'Xác nhận sao kê') : (isEn ? 'Preview' : 'Xem trước')}
          </Button>
        </div>
      </form>
    </div>
  </div>, document.body);
}
