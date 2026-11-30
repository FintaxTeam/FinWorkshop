import { useEffect,useState,type FormEvent,type ReactNode } from 'react';
import { Link,Navigate,useLocation,useNavigate,useSearchParams } from 'react-router-dom';
import { ChevronDown,Factory,FileText,ShieldCheck,Sparkles } from 'lucide-react';
import { useAuth } from './auth';
import { api,messageOf } from './api';
import { safeAppDestination } from './marketing/entry';

export function AuthLayout({ eyebrow, title, description, children }: { eyebrow: string; title: string; description: string; children: ReactNode }) {
  return <div className="grid min-h-screen bg-white lg:grid-cols-[1.05fr_.95fr]">
    <section className="relative hidden overflow-hidden bg-[#1e1a1a] p-12 text-white lg:flex lg:flex-col lg:justify-between">
      <div className="absolute -right-32 -top-24 h-[480px] w-[480px] rounded-full border border-white/10" />
      <div className="absolute -right-12 -top-4 h-[320px] w-[320px] rounded-full border border-white/10" />
      <div className="relative z-10">
        <div className="h-20 w-[310px] overflow-hidden rounded-2xl bg-white"><img src="/logo-horizontal.png" alt="DichVuThue FinTax" className="h-full w-full object-contain" /></div>
        <div className="mt-20 max-w-xl"><p className="text-xs font-semibold uppercase tracking-[.22em] text-red-300">FinTax Automation</p><h1 className="mt-5 text-4xl font-semibold leading-[1.15] tracking-tight">Quản trị xưởng.<br />An tâm dòng tiền.</h1><p className="mt-5 max-w-md text-sm leading-7 text-white/60">Báo giá, sản xuất, thu chi và tiền còn nợ trong một hồ sơ.</p></div>
      </div>
      <div className="relative z-10 grid max-w-xl grid-cols-3 gap-3">{[['01', 'Dòng tiền rõ ràng'], ['02', 'Vận hành liền mạch'], ['03', 'Rà soát chủ động']].map(([number, label]) => <div key={number} className="rounded-2xl border border-white/10 bg-white/[.04] p-4"><p className="text-xs text-red-300">{number}</p><p className="mt-3 text-xs font-medium text-white/80">{label}</p></div>)}</div>
      <p className="relative z-10 text-[10px] text-white/35">Dữ liệu trình diễn · Không kết nối cơ quan thuế hoặc ngân hàng thật</p>
    </section>
    <section className="flex min-h-screen items-center justify-center px-5 py-12"><div className="w-full max-w-[410px]">
      <div className="mb-9 flex h-14 w-[220px] overflow-hidden lg:hidden"><img src="/logo-horizontal.png" alt="DichVuThue FinTax" className="h-full w-full object-contain" /></div>
      <div className="mb-8"><Link to="/" className="mb-6 inline-flex text-xs font-medium text-muted hover:text-brand-700">← Trang giới thiệu</Link><p className="text-xs font-semibold uppercase tracking-[.18em] text-brand-600">{eyebrow}</p><h2 className="mt-3 text-3xl font-semibold tracking-tight">{title}</h2><p className="mt-2 text-sm leading-6 text-muted">{description}</p></div>
      {children}
      <div className="mt-8 flex items-center justify-center gap-1.5 text-[10px] text-gray-400"><Sparkles size={12} />FinTax Automation · Quản trị tài chính xưởng</div>
    </div></section>
  </div>;
}

export const inputClass = 'w-full rounded-xl border border-line px-4 py-3 text-sm outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-50';
export const primaryButton = 'flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 py-3 text-sm font-semibold text-white shadow-md shadow-brand-600/15 transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60';
export function FormError({ children }: { children: string }) { return children ? <p role="alert" className="rounded-xl border border-red-100 bg-red-50 px-3.5 py-3 text-xs leading-5 text-red-700">{children}</p> : null; }

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [loginParams] = useSearchParams();
  const destination = safeAppDestination(loginParams.get('next') || location.state?.from);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to={user.role === 'APPLICANT' ? '/onboarding' : destination} replace />;
  const performLogin = async (targetEmail: string, targetPass: string) => {
    if (busy) return;
    setError(''); setBusy(true);
    try {
      const signedIn = await login(targetEmail, targetPass);
      const finalDest = signedIn.role === 'APPLICANT' ? '/onboarding' : (!loginParams.get('next') && !location.state?.from && signedIn.isAdmin) ? '/admin' : destination;
      navigate(finalDest, { replace: true });
    }
    catch (reason) { setError(messageOf(reason)); }
    finally { setBusy(false); }
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    await performLogin(email, password);
  };
  const demos = [
    { email: 'owner.workflow@fintax.demo', label: 'Chủ xưởng (Doanh nghiệp)', desc: 'Xem tất cả, duyệt hóa đơn và theo dõi xưởng', icon: <ShieldCheck size={15} /> },
    { email: 'accountant.workflow@fintax.demo', label: 'Kế toán', desc: 'Hóa đơn, thu chi, thuế', icon: <FileText size={15} /> },
    { email:'warehouse.workflow@fintax.demo',label:'Thủ kho', desc: 'Quản lý vật tư trong kho',icon:<Factory size={15}/> },
    { email: 'workshop.workflow@fintax.demo', label: 'Thợ xưởng', desc: 'Xem việc, ghi giờ công và vật tư', icon: <Factory size={15} /> },
  ];
  return <AuthLayout eyebrow="Chào mừng trở lại" title="Đăng nhập FinTax" description="Đăng nhập để mở kỳ làm việc.">
    <form onSubmit={submit} className="space-y-5">
      <FormError>{error}</FormError>
      <label className="block"><span className="mb-2 block text-xs font-medium text-gray-600">Email</span><input type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required className={inputClass} /></label>
      <label className="block"><span className="mb-2 block text-xs font-medium text-gray-600">Mật khẩu</span><input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required className={inputClass} /></label>
      <div className="-mt-2 text-right"><Link to="/forgot-password" className="text-xs font-medium text-brand-700 hover:text-brand-800">Quên mật khẩu?</Link></div>
      <button disabled={busy} type="submit" className={primaryButton}>{busy ? 'Đang xác thực…' : 'Đăng nhập'}<ChevronDown className="-rotate-90" size={16} /></button>
    </form>
    <div className="my-6 flex items-center gap-3"><span className="h-px flex-1 bg-line" /><span className="text-[10px] uppercase tracking-wider text-gray-400">Tài khoản mẫu (Bấm để vào ngay)</span><span className="h-px flex-1 bg-line" /></div>
    <div className="space-y-2">{demos.map((demo) => <button key={demo.email} type="button" disabled={busy} onClick={() => { setEmail(demo.email); setPassword('FinTax@2026'); void performLogin(demo.email, 'FinTax@2026'); }} className={`flex w-full items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition ${email === demo.email ? 'border-brand-200 bg-brand-50/60' : 'border-line hover:bg-gray-50'} disabled:opacity-60`}><span className="rounded-lg bg-white p-2 text-brand-700 shadow-sm">{demo.icon}</span><span className="flex-1"><span className="block text-base font-bold text-ink">{demo.label}</span><span className="mt-0.5 block text-sm text-slate-600">{demo.desc}</span></span><span className="text-[11px] font-semibold text-brand-700">Vào ngay →</span></button>)}</div>
    <p className="mt-3 text-center text-[10px] text-muted">Mật khẩu tài khoản mẫu: <span className="font-medium text-gray-600">FinTax@2026</span></p>
    <p className="mt-7 text-center text-sm text-muted">Chưa có tài khoản? <Link to="/register" className="font-semibold text-brand-700 hover:text-brand-800">Đăng ký</Link></p>
  </AuthLayout>;
}

export function RegisterPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const inviteToken = params.get('invite') || '';
  const [name, setName] = useState(''), [email, setEmail] = useState(''), [company, setCompany] = useState('');
  const [password, setPassword] = useState(''), [confirmation, setConfirmation] = useState(''), [code, setCode] = useState('');
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [message, setMessage] = useState('');
  const [codeSent, setCodeSent] = useState(false);

  useEffect(() => {
    if (!inviteToken) return;
    void api.get(`/invitations/${encodeURIComponent(inviteToken)}`).then(({ data }) => {
      setCompany(data.workshopName);
      setEmail(data.email);
    }).catch(reason => setError(messageOf(reason)));
  }, [inviteToken]);

  if (user) return <Navigate to={user.role === 'APPLICANT' ? '/onboarding' : '/app'} replace />;
  const sendCode = async () => {
    setError(''); setMessage('');
    if (password !== confirmation) { setError('Hai mật khẩu chưa trùng khớp.'); return; }
    if (new TextEncoder().encode(password).length > 72) { setError('Mật khẩu tối đa 72 byte UTF-8.'); return; }
    setBusy(true);
    try {
      await api.post('/auth/register/email-code', { email, inviteToken }, { timeout: 35000 });
      if (codeSent) setMessage('Đã gửi mã mới.');
      setCode(''); setCodeSent(true);
    } catch (reason) { setError(messageOf(reason)); }
    finally { setBusy(false); }
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!codeSent) { await sendCode(); return; }
    setError(''); setBusy(true);
    try {
      const { data } = await api.post('/auth/register', { name, email, password, code, inviteToken });
      try { await login(email, password); }
      catch { navigate('/login', { replace: true }); return; }
      navigate(data.next, { replace: true });
    } catch (reason) { setError(messageOf(reason)); }
    finally { setBusy(false); }
  };

  return <AuthLayout eyebrow={inviteToken ? 'Lời mời từ doanh nghiệp' : codeSent ? 'Bước 2 / 3' : 'Bước 1 / 3'} title={codeSent ? 'Xác minh email' : inviteToken ? 'Tham gia doanh nghiệp' : 'Tạo tài khoản'} description={codeSent ? `Nhập mã gồm 6 chữ số đã gửi đến ${email}. Mã có hiệu lực trong 10 phút.` : inviteToken ? (company ? `Thiết lập tài khoản của bạn tại ${company}.` : 'Xác nhận thông tin lời mời.') : 'Xác minh email trước khi điền hồ sơ doanh nghiệp.'}>
    <form onSubmit={submit} className="space-y-4">
      <FormError>{error}</FormError>
      {message && <p role="status" className="text-sm text-emerald-700">{message}</p>}
      {codeSent ? <label className="block text-sm font-medium">Mã xác minh<input className={`${inputClass} mt-2`} autoFocus autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} /></label> : <>
        <label className="block text-sm font-medium">Họ và tên<input required autoComplete="name" minLength={2} maxLength={190} className={`${inputClass} mt-2`} value={name} onChange={e => setName(e.target.value)} /></label>
        <label className="block text-sm font-medium">Email đăng nhập<input required type="email" autoComplete="email" readOnly={Boolean(inviteToken)} maxLength={190} className={`${inputClass} mt-2`} value={email} onChange={e => setEmail(e.target.value)} /></label>
        <label className="block text-sm font-medium">Mật khẩu<input required type="password" autoComplete="new-password" minLength={10} className={`${inputClass} mt-2`} value={password} onChange={e => setPassword(e.target.value)} /><span className="mt-2 block text-xs text-muted">Dùng ít nhất 10 ký tự.</span></label>
        <label className="block text-sm font-medium">Nhập lại mật khẩu<input required type="password" autoComplete="new-password" minLength={10} className={`${inputClass} mt-2`} value={confirmation} onChange={e => setConfirmation(e.target.value)} /></label>
      </>}
      <button className={primaryButton} disabled={busy || Boolean(inviteToken && !company)}>{busy ? 'Đang xử lý…' : codeSent ? 'Xác minh và tạo tài khoản' : 'Gửi mã qua email'}</button>
      {codeSent && <div className="flex flex-wrap justify-between gap-2 text-sm font-semibold text-brand-700"><button type="button" disabled={busy} onClick={() => { setCodeSent(false); setError(''); setMessage(''); }}>Sửa thông tin</button><button type="button" disabled={busy} onClick={() => void sendCode()}>Gửi lại mã</button></div>}
      <p className="text-center text-sm text-muted">Đã có tài khoản? <Link className="font-semibold text-brand-700" to="/login">Đăng nhập</Link></p>
    </form>
  </AuthLayout>;
}

export function ForgotPasswordPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to="/app" replace />;

  const submit = async (event: FormEvent) => {
    event.preventDefault(); setError(''); setBusy(true);
    const normalizedEmail = email.trim();
    try {
      await api.post('/auth/forgot-password', { email: normalizedEmail }, { timeout: 35000 });
      navigate(`/reset-password?email=${encodeURIComponent(normalizedEmail)}`);
    } catch (reason) { setError(messageOf(reason)); }
    finally { setBusy(false); }
  };

  return <AuthLayout eyebrow="Khôi phục quyền truy cập" title="Quên mật khẩu?" description="Nhập email tài khoản để nhận mã xác nhận gồm 6 chữ số.">
    <form onSubmit={submit} className="space-y-5"><FormError>{error}</FormError>
      <label className="block"><span className="mb-2 block text-xs font-medium text-gray-600">Email</span><input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required className={inputClass} /></label>
      <button disabled={busy} type="submit" className={primaryButton}>{busy ? 'Đang gửi mã…' : 'Gửi mã xác nhận'}</button>
      <p className="text-center text-sm text-muted"><Link to="/login" className="font-semibold text-brand-700">Quay lại đăng nhập</Link></p>
    </form>
  </AuthLayout>;
}

export function ResetPasswordPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState(searchParams.get('email') || '');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to="/app" replace />;

  const submit = async (event: FormEvent) => {
    event.preventDefault(); setError('');
    if (password !== confirmation) { setError('Hai mật khẩu chưa trùng khớp.'); return; }
    setBusy(true);
    try { await api.post('/auth/reset-password', { email: email.trim(), code: code.trim(), newPassword: password }); setDone(true); }
    catch (reason) { setError(messageOf(reason)); }
    finally { setBusy(false); }
  };

  return <AuthLayout eyebrow="Cập nhật bảo mật" title={done ? 'Đổi mật khẩu thành công' : 'Đặt mật khẩu mới'} description="Nhập mã 6 chữ số trong email và mật khẩu mới của bạn. Mã chỉ dùng một lần, có hiệu lực 10 phút.">
    {done ? <Link to="/login" className={`${primaryButton} no-underline`}>Đăng nhập</Link> : <form onSubmit={submit} className="space-y-4"><FormError>{error}</FormError>
      <label className="block"><span className="mb-2 block text-xs font-medium text-gray-600">Email</span><input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required className={inputClass} /></label>
      <label className="block"><span className="mb-2 block text-xs font-medium text-gray-600">Mã xác nhận</span><input type="text" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} required minLength={6} maxLength={6} pattern="[0-9]{6}" className={inputClass} /></label>
      <label className="block"><span className="mb-2 block text-xs font-medium text-gray-600">Mật khẩu mới</span><input type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} required minLength={10} className={inputClass} /><span className="mt-1.5 block text-[10px] text-muted">Từ 10 ký tự; tối đa 72 byte UTF-8.</span></label>
      <label className="block"><span className="mb-2 block text-xs font-medium text-gray-600">Nhập lại mật khẩu mới</span><input type="password" autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} required minLength={10} className={inputClass} /></label>
      <button disabled={busy} type="submit" className={primaryButton}>{busy ? 'Đang lưu…' : 'Đặt lại mật khẩu'}</button>
      <p className="text-center text-sm text-muted"><Link to="/forgot-password" className="font-semibold text-brand-700">Gửi mã khác</Link></p>
    </form>}
  </AuthLayout>;
}
