import { useEffect,useState,type FormEvent,type ReactNode } from 'react';
import { Link,Navigate,useLocation,useNavigate,useSearchParams } from 'react-router-dom';
import { ArrowLeft,ArrowRight,Boxes,BriefcaseBusiness,Eye,EyeOff,Factory,FileText,ShieldCheck,Sparkles } from 'lucide-react';
import { useAuth } from './auth';
import { api,messageOf } from './api';
import { safeAppDestination } from './marketing/entry';
import './LoginPage.css';

function AuthLayout({ eyebrow, title, description, children }: { eyebrow: string; title: string; description: string; children: ReactNode }) {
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

const inputClass = 'w-full rounded-xl border border-line px-4 py-3 text-sm outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-50';
const primaryButton = 'flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 py-3 text-sm font-semibold text-white shadow-md shadow-brand-600/15 transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60';
function FormError({ children }: { children: string }) { return children ? <p role="alert" className="rounded-xl border border-red-100 bg-red-50 px-3.5 py-3 text-xs leading-5 text-red-700">{children}</p> : null; }

function LoginLedgerArtwork() {
  return <svg className="fw-login-ledger" viewBox="0 0 720 570" fill="none" aria-hidden="true" focusable="false">
    <defs>
      <pattern id="login-ledger-grid" width="32" height="32" patternUnits="userSpaceOnUse">
        <path d="M32 0H0V32" stroke="#a38276" strokeOpacity=".16" />
      </pattern>
      <linearGradient id="login-ledger-edge" x1="0" y1="0" x2="720" y2="550" gradientUnits="userSpaceOnUse">
        <stop stopColor="#98736d" stopOpacity=".18"/>
        <stop offset=".5" stopColor="#bf8b7d" stopOpacity=".64"/>
        <stop offset="1" stopColor="#98736d" stopOpacity=".12"/>
      </linearGradient>
    </defs>

    <path d="M116 52h604v483H116z" fill="url(#login-ledger-grid)" />
    <g stroke="url(#login-ledger-edge)">
      <circle cx="550" cy="219" r="269"/><circle cx="550" cy="219" r="226"/>
      <circle cx="550" cy="219" r="184"/><circle cx="550" cy="219" r="145"/>
      <path d="M0 137h101l36 36m-137 46h94m505-113 52-52h69M55 489h98l40 40h187m234-37h106m-83-301h83"/>
      <path d="M99 125v24m-12-12h24m535-95v24m-12-12h24M62 476v24m-12-12h24M670 480v24m-12-12h24"/>
    </g>
    <g transform="rotate(-9 301 285)">
      <path d="M155 433V137h-15v310h284M127 150h-15v312h301" stroke="#634a47"/>
      <path d="M175 98h227l57 57v272H175z" fill="#2c2323" stroke="#bd8f7b" strokeWidth="1.4"/>
      <path d="M401 98v57h58M204 139h138m-138 13h102m-102 13h78" stroke="#c9a394" strokeOpacity=".63"/>
      <g stroke="#9d7468" strokeOpacity=".66">
        <path d="M204 193h228v177H204zm0 28h228m-228 30h228m-228 30h228m-228 30h228m-228 30h228m-64-148v177m-39-177v177"/>
        <path d="M219 206h61m66 0h10m26 0h30m-163 30h48m-75 29h71m-54 30h80m-93 31h39m-27 30h68m96-120h24m-24 29h24m-24 30h24m-24 31h24m-24 30h24M204 395h79m-79 11h48"/>
      </g>
      <path d="M204 281h228v30H204z" fill="#5a2b29" stroke="#dd8274" strokeOpacity=".76"/>
      <path d="M219 296h89m73 0h35m-68 0h8" stroke="#f4ad9c" strokeLinecap="round"/>
    </g>
    <path d="M429 275h54a13 13 0 0 1 13 13v35a13 13 0 0 0 13 13h49" stroke="#ed8b7b" strokeWidth="1.6"/>
    <path d="M446 371v31a12 12 0 0 0 12 12h35v62h119" stroke="#b26961" strokeDasharray="4 5"/>
    <circle cx="429" cy="275" r="4" fill="#ed8b7b"/>
    <circle cx="496" cy="306" r="4" fill="#ed8b7b"/>
    <circle cx="493" cy="477" r="4" fill="#bd7a6c"/>
    <g>
      <circle cx="446" cy="349" r="31" fill="#312423" stroke="#c38b7b"/>
      <circle cx="446" cy="349" r="22" stroke="#7f5550"/>
      <path d="m436 348 7 7 13-14" stroke="#f0a08e" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    </g>
    <g transform="rotate(9 583 369)">
      <path d="M533 284h72l29 29v134H533z" fill="#332525" stroke="#bd8f7b" strokeWidth="1.4"/>
      <path d="M604 284v30h30m-82 0h31m-31 17h60m-60 15h60m-60 15h34m-34 38h30m-30 14h22" stroke="#b88f7e" strokeOpacity=".72"/>
      <circle cx="601" cy="405" r="17" stroke="#d28374"/>
      <path d="m594 405 5 5 9-10" stroke="#f1a092" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    </g>
  </svg>;
}

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [loginParams] = useSearchParams();
  const destination = safeAppDestination(loginParams.get('next') || location.state?.from);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to={destination} replace />;
  const performLogin = async (targetEmail: string, targetPass: string) => {
    if (busy) return;
    setError(''); setBusy(true);
    try {
      await login(targetEmail, targetPass);
      const isAdminAccount = targetEmail.trim().toLowerCase().startsWith('admin@') || targetEmail.trim().toLowerCase() === 'dvu150906@gmail.com';
      const finalDest = (!loginParams.get('next') && !location.state?.from && isAdminAccount) ? '/admin' : destination;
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
    { email: 'admin@fintaxauto.space', label: 'Quản trị web', desc: 'Admin quản lý website, tư vấn khách và công cụ hệ thống', icon: <ShieldCheck size={15} /> },
    { email: 'owner.workflow@fintax.demo', label: 'Chủ xưởng', desc: 'Xem tất cả, duyệt hóa đơn và theo dõi xưởng', icon: <BriefcaseBusiness size={15} /> },
    { email: 'accountant.workflow@fintax.demo', label: 'Kế toán', desc: 'Hóa đơn, thu chi, thuế', icon: <FileText size={15} /> },
    { email:'warehouse.workflow@fintax.demo',label:'Thủ kho', desc: 'Quản lý vật tư trong kho',icon:<Boxes size={15}/> },
    { email: 'workshop.workflow@fintax.demo', label: 'Thợ xưởng', desc: 'Xem việc, ghi giờ công và vật tư', icon: <Factory size={15} /> },
  ];
  return <div className="fw-login-page">
    <main className="fw-login-main">
      <div className="fw-login-inner">
        <header className="fw-login-top">
          <Link to="/" className="fw-login-brand" aria-label="FinWorkshop, trang chủ">
            <img src="/fintax-icon.png" alt="" width="36" height="36"/>
            <span>FinWorkshop</span>
          </Link>
          <Link to="/" className="fw-login-back"><ArrowLeft size={16} aria-hidden="true"/> Trang chủ</Link>
        </header>

        <div className="fw-login-intro">
          <span className="fw-login-rule" aria-hidden="true"/>
          <h1>Đăng nhập</h1>
        </div>

        <form onSubmit={submit} className="fw-login-form" aria-busy={busy}>
          <FormError>{error}</FormError>
          <div className="fw-login-field">
            <label htmlFor="login-email">Email</label>
            <input id="login-email" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required />
          </div>
          <div className="fw-login-field">
            <div className="fw-login-field-label">
              <label htmlFor="login-password">Mật khẩu</label>
              <Link to="/forgot-password">Quên mật khẩu?</Link>
            </div>
            <div className="fw-login-password">
              <input id="login-password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
              <button type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} aria-controls="login-password">
                {showPassword ? <EyeOff size={18} aria-hidden="true"/> : <Eye size={18} aria-hidden="true"/>}
              </button>
            </div>
          </div>
          <button disabled={busy} type="submit" className="fw-login-submit">
            {busy ? 'Đang xác thực…' : 'Đăng nhập'}<ArrowRight size={18} aria-hidden="true"/>
          </button>
        </form>

        <section className="fw-login-demo" aria-labelledby="login-demo-title">
          <div className="fw-login-demo-title">
            <h2 id="login-demo-title">Tài khoản mẫu</h2>
            <p>Bấm để vào ngay</p>
          </div>
          <ul>
            {demos.map((demo) => <li key={demo.email}>
              <button type="button" disabled={busy} onClick={() => {
                setEmail(demo.email);
                setPassword('FinTax@2026');
                setShowPassword(false);
                void performLogin(demo.email, 'FinTax@2026');
              }}>
                <span className="fw-login-demo-icon" aria-hidden="true">{demo.icon}</span>
                <span>{demo.label}<span className="sr-only"> – {demo.desc}</span></span>
                <ArrowRight className="fw-login-demo-arrow" size={14} aria-hidden="true"/>
              </button>
            </li>)}
          </ul>
        </section>

        <p className="fw-login-register">Chưa có tài khoản? <Link to="/register">Đăng ký</Link></p>
      </div>
    </main>

    <aside className="fw-login-visual" aria-label="Chi phí, sổ sách và thuế">
      <LoginLedgerArtwork/>
      <div className="fw-login-caption">
        <span className="fw-login-rule" aria-hidden="true"/>
        <p className="fw-login-caption-title">Chi phí, sổ sách<br/>và thuế</p>
        <p className="fw-login-caption-note">Tính giá thành, đối chiếu chứng từ và kiểm tra số liệu thuế.</p>
      </div>
    </aside>
  </div>;
}

export function RegisterPage() {
  const {user}=useAuth();const [params]=useSearchParams();const inviteToken=params.get('invite')||'';
  const [name,setName]=useState(''),[email,setEmail]=useState(''),[company,setCompany]=useState(''),[password,setPassword]=useState(''),[confirmation,setConfirmation]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[done,setDone]=useState(false),[message,setMessage]=useState(''),[inviteReady,setInviteReady]=useState(!inviteToken);
  useEffect(()=>{if(inviteToken)void api.get(`/invitations/${inviteToken}`).then(({data})=>{setCompany(data.workshopName);setEmail(data.email);setInviteReady(true);}).catch(reason=>setError(messageOf(reason)));},[inviteToken]);
  if(user)return <Navigate to="/app" replace/>;
  const submit=async(event:FormEvent)=>{event.preventDefault();setError('');if(password!==confirmation){setError('Hai mật khẩu chưa trùng khớp.');return;}setBusy(true);try{const {data}=await api.post('/auth/register',{name,email,password,workshopName:company,inviteToken:inviteToken||undefined,mode:inviteToken?'JOIN':'CREATE_WORKSHOP'});setMessage(data.message);setDone(true);}catch(reason){setError(messageOf(reason));}finally{setBusy(false);}};
  return <AuthLayout eyebrow={inviteToken?'Lời mời từ doanh nghiệp':'Bắt đầu với FinWorkshop'} title={done?'Không gian làm việc đã sẵn sàng':inviteToken?'Tham gia doanh nghiệp':'Tạo doanh nghiệp của bạn'} description={done?'Đăng nhập để khai báo danh mục và số dư đầu kỳ.':inviteToken?'Vai trò và doanh nghiệp được xác định trong lời mời.':'Một không gian riêng cho chủ doanh nghiệp, kế toán, thủ kho và thợ.'}>
    {done?<div className="space-y-5"><p className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-900">{message}</p><Link className={`${primaryButton} no-underline`} to="/login">Đăng nhập doanh nghiệp</Link></div>:<form onSubmit={submit} className="space-y-4"><FormError>{error}</FormError>
      <label className="block text-xs font-medium text-slate-600">Tên doanh nghiệp / Hộ kinh doanh<input required minLength={2} readOnly={Boolean(inviteToken)} className={`${inputClass} mt-2`} value={company} onChange={e=>setCompany(e.target.value)} placeholder="Ví dụ: Cơ khí An Phát"/></label>
      <label className="block text-xs font-medium text-slate-600">{inviteToken?'Họ và tên nhân viên':'Họ và tên chủ doanh nghiệp'}<input required autoComplete="name" minLength={2} maxLength={190} className={`${inputClass} mt-2`} value={name} onChange={e=>setName(e.target.value)}/></label>
      <label className="block text-xs font-medium text-slate-600">Email đăng nhập<input required type="email" autoComplete="email" readOnly={Boolean(inviteToken)} className={`${inputClass} mt-2`} value={email} onChange={e=>setEmail(e.target.value)}/></label>
      <label className="block text-xs font-medium text-slate-600">Mật khẩu<input required type="password" autoComplete="new-password" minLength={10} className={`${inputClass} mt-2`} value={password} onChange={e=>setPassword(e.target.value)}/><span className="mt-2 block text-[11px] text-muted">Dùng ít nhất 10 ký tự.</span></label>
      <label className="block text-xs font-medium text-slate-600">Nhập lại mật khẩu<input required type="password" autoComplete="new-password" minLength={10} className={`${inputClass} mt-2`} value={confirmation} onChange={e=>setConfirmation(e.target.value)}/></label>
      {!inviteToken&&<p className="rounded-lg bg-slate-50 p-3 text-xs leading-6 text-muted">Doanh nghiệp bắt đầu với dữ liệu trống, VNĐ và phương pháp VAT khấu trừ. Chủ doanh nghiệp cấu hình lại trước khi ghi lại giấy tờ.</p>}
      <button className={primaryButton} disabled={busy||!inviteReady}>{busy?'Đang tạo…':inviteToken?'Tham gia theo lời mời':'Tạo không gian doanh nghiệp'}</button><p className="text-center text-xs text-muted">Đã có tài khoản? <Link className="font-semibold text-brand-700" to="/login">Đăng nhập</Link></p>
    </form>}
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
      const { data } = await api.post('/auth/forgot-password', { email: normalizedEmail });
      navigate(`/reset-password?email=${encodeURIComponent(normalizedEmail)}`, { state: { debugCode: data.debugCode || '' } });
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
  const location = useLocation();
  const [email, setEmail] = useState(searchParams.get('email') || '');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const debugCode = typeof location.state?.debugCode === 'string' ? location.state.debugCode : '';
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
      {debugCode && <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs leading-5 text-amber-900">SMTP chưa gửi được trong môi trường phát triển. Mã thử nghiệm: <strong className="tracking-widest">{debugCode}</strong></p>}
      <label className="block"><span className="mb-2 block text-xs font-medium text-gray-600">Email</span><input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required className={inputClass} /></label>
      <label className="block"><span className="mb-2 block text-xs font-medium text-gray-600">Mã xác nhận</span><input type="text" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} required minLength={6} maxLength={6} pattern="[0-9]{6}" className={inputClass} /></label>
      <label className="block"><span className="mb-2 block text-xs font-medium text-gray-600">Mật khẩu mới</span><input type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} required minLength={10} className={inputClass} /><span className="mt-1.5 block text-[10px] text-muted">Từ 10 ký tự; tối đa 72 byte UTF-8.</span></label>
      <label className="block"><span className="mb-2 block text-xs font-medium text-gray-600">Nhập lại mật khẩu mới</span><input type="password" autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} required minLength={10} className={inputClass} /></label>
      <button disabled={busy} type="submit" className={primaryButton}>{busy ? 'Đang lưu…' : 'Đặt lại mật khẩu'}</button>
      <p className="text-center text-sm text-muted"><Link to="/forgot-password" className="font-semibold text-brand-700">Gửi mã khác</Link></p>
    </form>}
  </AuthLayout>;
}
