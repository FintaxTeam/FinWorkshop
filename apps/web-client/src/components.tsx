import { createContext,useCallback,useContext,useEffect,useRef,useState,type FormEvent,type ReactNode,type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { Check,ChevronRight,CircleAlert,Info,LoaderCircle,Plus,Search,X,type LucideIcon } from 'lucide-react';
import { isMoneyField } from './presentation';
import { api,formatVnd,messageOf,statusLabel } from './api';
import { useLanguage } from './language';

export function PageHeader({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description?: string; action?: ReactNode }) {
  const { t } = useLanguage();
  return <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
    <div>
      {eyebrow && <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-brand-700">{t(eyebrow)}</p>}
      <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">{t(title)}</h1>
      {description && <p className="mt-1 max-w-2xl text-xs sm:text-sm text-slate-500">{t(description)}</p>}
    </div>
    {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
  </div>;
}

export function Hero({ title, description, chip, action }: { title: string; description?: string; chip?: string; action?: ReactNode }) {
  const { t } = useLanguage();
  return <div className="relative mb-5 overflow-hidden rounded-xl border border-slate-200/80 bg-white p-5 shadow-soft sm:p-6">
    <div className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
      <div>
        {chip && <span className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-semibold text-slate-700"><span className="h-1.5 w-1.5 rounded-full bg-brand-600" />{t(chip)}</span>}
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">{t(title)}</h1>
        {description && <p className="mt-1 text-xs sm:text-sm text-slate-500">{t(description)}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  </div>;
}

const tileTone = {
  green: 'bg-emerald-50 text-emerald-700 border-emerald-100',
  amber: 'bg-amber-50 text-amber-700 border-amber-100',
  blue: 'bg-blue-50 text-blue-700 border-blue-100',
  brand: 'bg-brand-50 text-brand-700 border-brand-100'
};

export function ActionTile({ to, title, hint, icon: Icon, tone = 'brand' }: { to: string; title: string; hint: string; icon: LucideIcon; tone?: keyof typeof tileTone }) {
  const { t } = useLanguage();
  return <Link to={to} className="group flex min-h-[76px] items-center gap-3 rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-soft transition-all duration-150 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-lift">
    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${tileTone[tone]}`}>
      <Icon size={20} strokeWidth={1.75} />
    </span>
    <span className="min-w-0 flex-1">
      <span className="block text-sm font-bold text-slate-900 group-hover:text-brand-700 transition-colors">{t(title)}</span>
      <span className="mt-0.5 block text-xs text-slate-500 truncate">{t(hint)}</span>
    </span>
    <ChevronRight size={16} className="shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-brand-600" />
  </Link>;
}

export function Button({ children, onClick, variant = 'primary', type = 'button', disabled = false, className = '', compact = false }: { compact?: boolean; children: ReactNode; onClick?: () => void; variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; type?: 'button' | 'submit'; disabled?: boolean; className?: string }) {
  const variants = {
    primary: 'border border-brand-700 bg-gradient-to-b from-brand-600 to-brand-700 text-white shadow-sm hover:from-brand-500 hover:to-brand-600 active:translate-y-px',
    secondary: 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:border-slate-300 shadow-sm',
    ghost: 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
    danger: 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
  };
  return <button type={type} onClick={onClick} disabled={disabled} className={`inline-flex items-center justify-center gap-1.5 ${compact ? 'h-8 px-2.5 text-xs' : 'h-9 px-3.5 text-xs sm:text-sm'} rounded-lg font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${className}`}>{children}</button>;
}

export function IconButton({ label, children, onClick }: { label: string; children: ReactNode; onClick?: () => void }) {
  const { t } = useLanguage();
  return <button type="button" onClick={onClick} title={t(label)} aria-label={t(label)} className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900">{children}</button>;
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-xl border border-slate-200/80 bg-white shadow-soft ${className}`}>{children}</section>;
}

export function StatusBadge({ status, label }: { status?: unknown; label?: string }) {
  const value = String(status || '');
  const green = ['APPROVED','ACCEPTED','COMPLETED','CONFIRMED','MATCHED','RESOLVED','ACTIVE','PAID','OUTPUT','INCOME','RECEIVED','BUSINESS_INCOME','SYNCED','OPEN','ALLOCATED','DEMO_CODE_ISSUED'].includes(value);
  const red = ['REJECTED','MISMATCH','INPUT','EXPENSE','BUSINESS_EXPENSE','WASTE','LOCKED','PENDING_RETRY','SUSPENDED'].includes(value);
  const blue = ['INTERNAL_TRANSFER','TRANSFER','IN_PROGRESS','SENT','VAT_CREDIT','HKD_REVENUE'].includes(value);
  const amber = ['PENDING_APPROVAL','REVIEW_REQUIRED','NEEDS_REVIEW','PARTIAL','PENDING','PENDING_ODOO','PENDING_SYNC','PENDING_OWNER','PENDING_MAPPING','PROCESSING','UNPAID','UNRESOLVED'].includes(value);
  const style = green ? 'border-emerald-200/90 bg-emerald-50/90 text-emerald-700' : red ? 'border-rose-200/90 bg-rose-50/90 text-rose-700' : blue ? 'border-blue-200/90 bg-blue-50/90 text-blue-700' : amber ? 'border-amber-200/90 bg-amber-50/90 text-amber-800' : 'border-slate-200 bg-slate-100 text-slate-600';
  const dot = green ? 'bg-emerald-500' : red ? 'bg-rose-500' : blue ? 'bg-blue-500' : amber ? 'bg-amber-500' : 'bg-slate-400';
  return <span className={`inline-flex max-w-full items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium leading-5 ${style}`}><span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dot}`}/>{label || statusLabel(status)}</span>;
}

export type FieldDef = { name: string; label: string; type?: 'text' | 'password' | 'number' | 'date' | 'select' | 'textarea' | 'file'; required?: boolean; placeholder?: string; options?: { value: string; label: string }[]; wide?: boolean; min?: number; max?: number; readOnly?: boolean };

const formatDots = (num: number | string) => {
  const digits = String(num ?? '').replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  if (!digits) return '';
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
};

/**
 * Ô nhập tiền VNĐ thông minh:
 * - Tự động tách dấu chấm hàng nghìn (1.000.000)
 * - Xóa hết số 0 dễ dàng, không bị dính số 0 ở đầu (05)
 * - Gợi ý nhanh mệnh giá tiền VNĐ (.000 / triệu) kiểu MISA / KiotViet
 */
export function MoneyInput({
  value,
  onChange,
  required,
  readOnly,
  placeholder = '0',
  ariaLabel,
  className = '',
  showPresets = true,
}: {
  value: number | string | undefined;
  onChange: (num: number) => void;
  required?: boolean;
  readOnly?: boolean;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
  showPresets?: boolean;
}) {
  const numericValue = Number(String(value ?? '').replace(/[^\d-]/g, '')) || 0;
  const [focused, setFocused] = useState(false);
  const [raw, setRaw] = useState(() => (numericValue > 0 ? formatDots(numericValue) : ''));

  useEffect(() => {
    if (!focused) {
      setRaw(numericValue > 0 ? formatDots(numericValue) : '');
    }
  }, [numericValue, focused]);

  const handleInput = (text: string) => {
    const digits = text.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
    if (!digits) {
      setRaw('');
      onChange(0);
      return;
    }
    const num = Number(digits);
    setRaw(formatDots(digits));
    onChange(num);
  };

  const pickPreset = (amount: number) => {
    setRaw(formatDots(amount));
    onChange(amount);
  };

  // Gợi ý mệnh giá thông minh: Nếu gõ 1..99999 thì gợi ý nhân 1.000 / 10.000 / 100.000; nếu đang trống thì gợi ý mức phổ biến
  const suggestions =
    numericValue > 0 && numericValue < 100000
      ? [numericValue * 1000, numericValue * 10000, numericValue * 100000, numericValue * 1000000]
          .filter((v, idx, arr) => v >= 1000 && v <= 10000000000 && arr.indexOf(v) === idx)
          .slice(0, 3)
      : [100000, 500000, 1000000, 5000000];

  return (
    <div className="w-full">
      <div className="relative flex items-center">
        <input
          type="text"
          inputMode="numeric"
          aria-label={ariaLabel}
          readOnly={readOnly}
          required={required && numericValue === 0 && raw === ''}
          placeholder={placeholder}
          value={focused ? raw : numericValue > 0 ? formatDots(numericValue) : ''}
          onFocus={() => {
            setFocused(true);
            setRaw(numericValue > 0 ? formatDots(numericValue) : '');
          }}
          onBlur={() => setFocused(false)}
          onChange={(e) => handleInput(e.target.value)}
          className={`w-full rounded-lg border border-slate-200 bg-white pl-3 pr-14 py-1.5 text-xs sm:text-sm font-semibold tabular-nums text-slate-900 outline-none transition-colors focus:border-brand-600 focus:ring-2 focus:ring-brand-100 read-only:bg-slate-50 ${className}`}
        />
        <div className="absolute right-1.5 flex items-center gap-1">
          {!readOnly && numericValue > 0 && numericValue < 100000000 && (
            <button
              type="button"
              tabIndex={-1}
              title="Thêm 3 số 0 (.000)"
              onMouseDown={(e) => {
                e.preventDefault();
                pickPreset(numericValue * 1000);
              }}
              className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 hover:bg-brand-50 hover:text-brand-700"
            >
              .000
            </button>
          )}
          <span className="pointer-events-none select-none rounded bg-slate-100/80 px-1.5 py-0.5 text-[10px] font-bold text-slate-500">
            ₫
          </span>
        </div>
      </div>
      {showPresets && !readOnly && focused && (
        <div className="mt-1.5 flex flex-wrap items-center gap-1">
          {suggestions.map((amt) => (
            <button
              key={amt}
              type="button"
              tabIndex={-1}
              onMouseDown={(e) => {
                e.preventDefault();
                pickPreset(amt);
                setFocused(false);
              }}
              className="rounded-md border border-brand-200 bg-brand-50/70 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-brand-700 hover:bg-brand-100 transition-colors"
            >
              {formatDots(amt)} ₫
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Ô nhập số lượng / phần trăm thông minh:
 * - Xóa hết số 0 hoặc số 1 không bị nhảy ngược về 0 ngay lập tức
 * - Không bị dính số 0 ở đầu (ví dụ 05 -> 5)
 */
export function SmartNumberInput({
  value,
  onChange,
  min,
  max,
  step = 'any',
  required,
  readOnly,
  disabled,
  placeholder = '0',
  ariaLabel,
  suffix,
  className = '',
}: {
  value: number | string | undefined;
  onChange: (num: number) => void;
  min?: number;
  max?: number;
  step?: string | number;
  required?: boolean;
  readOnly?: boolean;
  disabled?: boolean;
  placeholder?: string;
  ariaLabel?: string;
  suffix?: string;
  className?: string;
}) {
  const [focused, setFocused] = useState(false);
  const [raw, setRaw] = useState(() => (value === 0 || value === '0' || value === undefined || value === '' ? '' : String(value)));

  useEffect(() => {
    if (!focused) {
      setRaw(value === undefined || value === '' ? '' : String(value));
    }
  }, [value, focused]);

  const handleChange = (text: string) => {
    const normalized = text.replace(',', '.');
    if (normalized === '' || normalized === '-') {
      setRaw(normalized);
      onChange(0);
      return;
    }
    if (!/^-?\d*\.?\d*$/.test(normalized)) return;
    // Bỏ số 0 thừa ở đầu (ví dụ "05" -> "5", nhưng giữ "0.5")
    const cleaned = normalized.replace(/^(-?)0+(\d)/, '$1$2');
    setRaw(cleaned);
    const parsed = Number(cleaned);
    if (!Number.isNaN(parsed)) {
      onChange(parsed);
    }
  };

  return (
    <div className="relative flex items-center w-full">
      <input
        type="text"
        inputMode="decimal"
        aria-label={ariaLabel}
        readOnly={readOnly}
        disabled={disabled}
        required={required}
        min={min}
        max={max}
        step={step}
        placeholder={placeholder}
        value={focused ? raw : value === undefined ? '' : String(value)}
        onFocus={() => {
          setFocused(true);
          setRaw(Number(value) === 0 ? '' : String(value ?? ''));
        }}
        onBlur={() => {
          setFocused(false);
          if (raw === '' || raw === '-') {
            const fallback = min && min > 0 ? min : 0;
            setRaw(String(fallback));
            onChange(fallback);
          }
        }}
        onChange={(e) => handleChange(e.target.value)}
        className={`w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs sm:text-sm tabular-nums text-slate-900 outline-none transition-colors focus:border-brand-600 focus:ring-2 focus:ring-brand-100 disabled:bg-slate-50 disabled:text-slate-400 ${suffix ? 'pr-8' : ''} ${className}`}
      />
      {suffix && (
        <span className="pointer-events-none absolute right-2.5 text-xs font-semibold text-slate-400">
          {suffix}
        </span>
      )}
    </div>
  );
}

const FOCUSABLE_SELECTOR = 'a[href], area[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';
const openDialogStack: HTMLElement[] = [];
let previousBodyOverflow = '';

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => !el.hasAttribute('disabled') && el.getAttribute('aria-hidden') !== 'true' && (el.offsetParent !== null || el.getClientRects().length > 0)
  );
}

/** Keeps Escape, Tab focus cycling, background inertness, and opener focus restoration consistent across all drawers/modals. */
export function useDialogFocusTrap(ref: RefObject<HTMLElement | null>, onClose: () => void, disabled = false) {
  const onCloseRef = useRef(onClose);
  const disabledRef = useRef(disabled);
  onCloseRef.current = onClose;
  disabledRef.current = disabled;

  useEffect(() => {
    const container = ref.current;
    if (!container) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const root = document.getElementById('root');
    const underlying = openDialogStack[openDialogStack.length - 1];
    if (openDialogStack.length === 0) {
      previousBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      if (root) {
        (root as HTMLElement & { inert: boolean }).inert = true;
        root.setAttribute('aria-hidden', 'true');
      }
    } else if (underlying && underlying !== container) {
      (underlying as HTMLElement & { inert: boolean }).inert = true;
    }
    openDialogStack.push(container);

    const rafId = window.requestAnimationFrame(() => {
      if (!container.isConnected || container.contains(document.activeElement)) return;
      const focusables = getFocusableElements(container);
      const preferred = focusables.find((el) => el.matches('input, select, textarea')) || focusables[0] || container;
      preferred.focus();
    });

    const onKeyDown = (event: KeyboardEvent) => {
      if (openDialogStack[openDialogStack.length - 1] !== container) return;
      if (event.key === 'Escape') {
        if (!disabledRef.current) {
          event.preventDefault();
          event.stopPropagation();
          onCloseRef.current();
        }
        return;
      }
      if (event.key !== 'Tab') return;
      const focusables = getFocusableElements(container);
      if (focusables.length === 0) {
        event.preventDefault();
        container.focus();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      if (!active || !container.contains(active)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
        return;
      }
      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown, true);
      const index = openDialogStack.lastIndexOf(container);
      if (index !== -1) openDialogStack.splice(index, 1);
      if (underlying && underlying !== container) {
        (underlying as HTMLElement & { inert: boolean }).inert = false;
      }
      if (openDialogStack.length === 0) {
        document.body.style.overflow = previousBodyOverflow;
        if (root) {
          (root as HTMLElement & { inert: boolean }).inert = false;
          root.removeAttribute('aria-hidden');
        }
      }
      if (previousFocus && previousFocus.isConnected && typeof previousFocus.focus === 'function') {
        previousFocus.focus();
      }
    };
  }, [ref]);
}

/**
 * Slide-over Drawer: Thay thế popup giữa màn hình bằng Drawer trượt từ bên phải
 * Giúp người dùng kế toán vẫn xem được bảng danh sách bên dưới, thao tác liền mạch, chuyên nghiệp
 */
export function RecordModal({ title, fields, initial = {}, submitLabel, onClose, onSubmit, busy = false, derive }: { title: string; fields: FieldDef[]; initial?: Record<string, unknown>; submitLabel?: string; onClose: () => void; onSubmit: (value: Record<string, unknown>) => Promise<void>; busy?: boolean; derive?: (value: Record<string, string>) => Record<string, string> }) {
  const { t, isEn } = useLanguage();
  const effectiveSubmitLabel = submitLabel || t('Lưu thông tin');
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(fields.map((field) => [field.name, String(initial[field.name] ?? '')])));
  const displayValues = derive ? derive(values) : values;
  const [fileIds, setFileIds] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState<string | null>(null);
  const [error, setError] = useState('');
  const dialogRef = useRef<HTMLFormElement>(null);
  useDialogFocusTrap(dialogRef, onClose, busy || Boolean(uploading));
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setError('');
    const missing = fields.find((field) => field.required && !String(values[field.name] || '').trim());
    if (missing) { setError(isEn ? `Please fill in ${missing.label.toLowerCase()}.` : `Vui lòng nhập ${missing.label.toLowerCase()}.`); return; }
    const payload: Record<string, unknown> = {};
    fields.forEach((field) => { payload[field.name] = field.type === 'number' ? Number(displayValues[field.name] || 0) : displayValues[field.name]; if (fileIds[field.name]) payload[`${field.name}Id`] = fileIds[field.name]; });
    try { await onSubmit(payload); } catch (reason) { setError(reason instanceof Error ? reason.message : (isEn ? 'Failed to save data.' : 'Không lưu được dữ liệu.')); }
  };
  const upload = async (fieldName: string, file?: File) => {
    if (!file) return;
    const form = new FormData(); form.append('file', file); setUploading(fieldName); setError('');
    try { const { data } = await api.post('/files', form); setValues((prev) => ({ ...prev, [fieldName]: data.name })); setFileIds((prev) => ({ ...prev, [fieldName]: data.id })); }
    catch (reason) { setError(messageOf(reason)); }
    finally { setUploading(null); }
  };

  const modal = <div className="fixed inset-0 z-[100] overflow-hidden bg-slate-900/45 backdrop-blur-[2px]" onMouseDown={(event) => { if (!busy && !uploading && event.target === event.currentTarget) onClose(); }}>
    <div className="fixed inset-y-0 right-0 flex max-w-full pl-6">
      <form ref={dialogRef} role="dialog" aria-modal="true" aria-label={t(title)} tabIndex={-1} onSubmit={submit} className="w-screen max-w-xl bg-white shadow-2xl border-l border-slate-200 flex flex-col">
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/90 px-5 py-3.5">
          <div>
            <h2 className="text-sm font-bold text-slate-900">{t(title)}</h2>
            <p className="text-[11px] text-slate-500">{t('Màn hình trượt ghi sổ nghiệp vụ')}</p>
          </div>
          <IconButton label={t('Đóng')} onClick={onClose}><X size={16} /></IconButton>
        </div>

        {/* Drawer Body & Footer */}
        <div className="flex-1 overflow-hidden flex flex-col">
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {Boolean(initial.sourceRejectionNote || initial.rejectionNote) && (
              <p className="rounded-lg bg-rose-50 p-2.5 text-xs text-rose-700 border border-rose-200">
                {isEn ? 'Rejection reason: ' : 'Lý do Chủ xưởng từ chối: '}{String(initial.sourceRejectionNote || initial.rejectionNote)}
              </p>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              {fields.map((field) => (
                <label key={field.name} className={`block ${field.wide || field.type === 'textarea' ? 'sm:col-span-2' : ''} ${isMoneyField(field.name) || ['stock','minStock'].includes(field.name) ? 'field-highlight' : ''}`}>
                  <span className="mb-1 block text-xs font-semibold text-slate-700">{field.label}{field.required && <span className="ml-1 text-brand-600">*</span>}</span>
                  {field.readOnly && isMoneyField(field.name) ? (
                    <output aria-label={field.label} className="block text-lg font-bold tabular-nums text-brand-800">{formatVnd(displayValues[field.name])}</output>
                  ) : field.type === 'select' ? (
                    <select disabled={field.readOnly} required={field.required} value={displayValues[field.name] || ''} onChange={(e) => setValues((prev) => ({ ...prev, [field.name]: e.target.value }))} className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs sm:text-sm outline-none focus:border-brand-500">
                      <option value="">{isEn ? `Select ${field.label.toLowerCase()}` : `Chọn ${field.label.toLowerCase()}`}</option>
                      {field.options?.map((option) => <option key={option.value} value={option.value}>{t(option.label)}</option>)}
                    </select>
                  ) : field.type === 'textarea' ? (
                    <textarea required={field.required} rows={3} value={displayValues[field.name] || ''} placeholder={field.placeholder} onChange={(e) => setValues((prev) => ({ ...prev, [field.name]: e.target.value }))} className="w-full resize-y rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs sm:text-sm outline-none focus:border-brand-500" />
                  ) : field.type === 'file' ? (
                    <div className="rounded-lg border border-dashed border-slate-300 p-2.5">
                      <input type="file" accept="image/*,.pdf,.png,.jpg,.jpeg" onChange={(e) => void upload(field.name, e.target.files?.[0])} className="block w-full text-xs text-slate-500 file:mr-2 file:rounded file:border-0 file:bg-brand-50 file:px-2 file:py-1 file:text-xs file:font-semibold file:text-brand-700" />
                      {uploading === field.name && <p className="mt-1 text-xs text-slate-500">{isEn ? 'Uploading file…' : 'Đang tải tệp…'}</p>}
                      {values[field.name] && <p className="mt-1 truncate text-xs text-emerald-700">{isEn ? 'Attachment: ' : 'Chứng từ: '}{values[field.name]}</p>}
                    </div>
                  ) : field.type === 'number' && isMoneyField(field.name) ? (
                    <MoneyInput ariaLabel={field.label} readOnly={field.readOnly} required={field.required} placeholder={field.placeholder || '0'} value={displayValues[field.name]} onChange={(num) => setValues((prev) => ({ ...prev, [field.name]: String(num) }))} />
                  ) : field.type === 'number' ? (
                    <SmartNumberInput ariaLabel={field.label} readOnly={field.readOnly} required={field.required} min={field.min} max={field.max} placeholder={field.placeholder || '0'} value={displayValues[field.name]} onChange={(num) => setValues((prev) => ({ ...prev, [field.name]: String(num) }))} />
                  ) : (
                    <input readOnly={field.readOnly} type={field.type || 'text'} required={field.required} min={field.min} max={field.max} value={displayValues[field.name] || ''} placeholder={field.placeholder} onChange={(e) => setValues((prev) => ({ ...prev, [field.name]: e.target.value }))} className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs sm:text-sm outline-none focus:border-brand-500" />
                  )}
                </label>
              ))}
            </div>
            {error && <p className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">{error}</p>}
          </div>

          {/* Drawer Footer */}
          <div className="border-t border-slate-200 bg-slate-50/90 px-5 py-3 flex items-center justify-between">
            <span className="text-[11px] text-slate-400">{t('ESC hoặc dấu X để đóng')}</span>
            <div className="flex gap-2">
              <Button variant="secondary" compact onClick={onClose}>{t('Hủy')}</Button>
              <Button type="submit" compact disabled={busy || Boolean(uploading)}>
                {busy && <LoaderCircle size={13} className="animate-spin" />}{effectiveSubmitLabel}
              </Button>
            </div>
          </div>
        </div>
      </form>
    </div>
  </div>;
  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
}

type ToastItem = { id: number; message: string; kind: 'success' | 'error' | 'info' };
const ToastContext = createContext<(message: string, kind?: ToastItem['kind']) => void>(() => undefined);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const push = useCallback((message: string, kind: ToastItem['kind'] = 'success') => {
    const id = Date.now() + Math.random();
    setItems((prev) => {
      if (prev.some((entry) => entry.message === message && entry.kind === kind)) return prev;
      return [...prev.slice(-4), { id, message, kind }];
    });
    window.setTimeout(() => setItems((prev) => prev.filter((item) => item.id !== id)), 4200);
  }, []);
  return <ToastContext.Provider value={push}>
    {children}
    <div className="fixed bottom-4 right-4 z-[80] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2">
      {items.map((item) => <div key={item.id} className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 shadow-lg">
        <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${item.kind === 'error' ? 'bg-red-50 text-red-600' : item.kind === 'info' ? 'bg-blue-50 text-blue-600' : 'bg-emerald-50 text-emerald-600'}`}>
          {item.kind === 'error' ? <CircleAlert size={14} /> : item.kind === 'info' ? <Info size={14} /> : <Check size={14} />}
        </span>
        <p className="text-xs font-medium text-slate-800">{item.message}</p>
        <button className="ml-auto text-slate-400 hover:text-slate-600" onClick={() => setItems((prev) => prev.filter((entry) => entry.id !== item.id))}><X size={13} /></button>
      </div>)}
    </div>
  </ToastContext.Provider>;
}
export const useToast = () => useContext(ToastContext);

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder?: string }) {
  const { t } = useLanguage();
  return <div className="relative">
    <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
    <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder || t('Tìm kiếm...')} className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-2.5 text-xs outline-none transition focus:border-brand-500" />
  </div>;
}

export function Metric({ label, value, caption, icon, tone = 'brand' }: { label: string; value: string | number; caption?: string; icon: ReactNode; tone?: 'brand' | 'green' | 'amber' | 'blue' }) {
  const tones = { brand: 'bg-brand-50 text-brand-700', green: 'bg-emerald-50 text-emerald-700', amber: 'bg-amber-50 text-amber-700', blue: 'bg-blue-50 text-blue-700' };
  const { t } = useLanguage();
  return <Card className="p-4">
    <div className="flex items-start justify-between">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{t(label)}</p>
        <p className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">{typeof value === 'number' ? formatVnd(value) : value}</p>
        {caption && <p className="mt-0.5 text-xs text-slate-500">{t(caption)}</p>}
      </div>
      <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${tones[tone]}`}>{icon}</div>
    </div>
  </Card>;
}

export function EmptyState({ title, description }: { title?: string; description?: string }) {
  const { t } = useLanguage();
  return <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
    <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-500"><Info size={20} /></div>
    <h3 className="text-sm font-bold text-slate-900">{t(title || 'Chưa có gì ở đây')}</h3>
    <p className="mt-1 max-w-sm text-xs text-slate-500">{t(description || 'Bấm nút thêm ở góc trên để bắt đầu.')}</p>
  </div>;
}

export function AddButton({ onClick, label }: { onClick: () => void; label?: string }) {
  const { t } = useLanguage();
  return <Button onClick={onClick} compact><Plus size={14} />{t(label || 'Thêm mới')}</Button>;
}
