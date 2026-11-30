import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { api, formatDate, messageOf, setAdminWorkshopContext } from './api';
import { AuthLayout, FormError, inputClass, primaryButton } from './AuthPages';
import { useAuth } from './auth';
import { Button, Card } from './components';

const accountingModes = { TT133: 'Doanh nghiệp nhỏ và vừa', HKD_TT152: 'Hộ kinh doanh' };
const staffRoles = { WAREHOUSE: 'Thủ kho', WORKSHOP: 'Nhân viên xưởng', ACCOUNTANT: 'Kế toán' };
const statusLabels = { PENDING: 'Chờ duyệt', APPROVED: 'Đã cấp quyền', REJECTED: 'Cần bổ sung' };
type Mode = keyof typeof accountingModes;
type Staff = { email: string; role: keyof typeof staffRoles };
type Profile = {
  name: string; taxId: string; phone: string; address: string; needs: string;
  accountingEnabled: boolean; accountingRegime: Mode; staff: Staff[];
};
type Application = {
  status: keyof typeof statusLabels; profile: Profile; review_note: string | null; submitted_at: string;
};
type AdminApplication = Application & { user_id: string; email: string; full_name: string; workshop_id: string | null };
type Invitation = Staff & { path: string };

const emptyProfile: Profile = { name: '', taxId: '', phone: '', address: '', needs: '', accountingEnabled: false, accountingRegime: 'TT133', staff: [] };
const fieldClass = `${inputClass} mt-1.5`;
function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block text-sm font-medium">{label}{children}</label>;
}

function CompanyMode({ value, onChange }: { value: Mode; onChange: (mode: Mode) => void }) {
  return <Field label="Loại hình kinh doanh"><select className={fieldClass} value={value} onChange={e => onChange(e.target.value as Mode)}>
    {Object.entries(accountingModes).map(([mode, label]) => <option key={mode} value={mode}>{label}</option>)}
  </select></Field>;
}

export function BusinessOnboardingPage() {
  const { user, loading, logout } = useAuth();
  const [application, setApplication] = useState<Application | null>(null);
  const [profile, setProfile] = useState(emptyProfile);
  const [busy, setBusy] = useState(true);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');

  const load = async () => {
    setBusy(true); setError('');
    try {
      const { data } = await api.get('/onboarding');
      setApplication(data.application);
      setProfile(data.application?.profile || emptyProfile);
      setReady(true);
    } catch (reason) { setError(messageOf(reason)); }
    finally { setBusy(false); }
  };
  useEffect(() => { if (!loading && user?.role === 'APPLICANT') void load(); }, [loading, user?.role]);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true); setError('');
    try { const { data } = await api.put('/onboarding', profile); setApplication(data.application); }
    catch (reason) { setError(messageOf(reason)); }
    finally { setBusy(false); }
  };

  if (loading) return <p role="status" className="p-6">Đang xác thực phiên…</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'APPLICANT') return <Navigate to="/app" replace />;
  const pending = application?.status === 'PENDING';
  return <AuthLayout eyebrow="Bước 3 / 3" title={pending ? 'Hồ sơ đang chờ duyệt' : 'Hồ sơ doanh nghiệp'} description={pending ? `Đã gửi hồ sơ của ${application.profile.name}. Quản trị viên sẽ kiểm tra thông tin và cấp quyền.` : 'Cho biết doanh nghiệp cần dùng những chức năng nào và ai cần tài khoản.'}>
    <FormError>{error}</FormError>
    {!ready ? <div className="mt-4">{busy ? <p role="status">Đang tải hồ sơ…</p> : <Button onClick={() => void load()}>Tải lại hồ sơ</Button>}</div> : pending ?
      <div className="space-y-4">
        <p role="status" className="rounded-xl bg-slate-50 p-4 text-sm">Bạn có thể quay lại đây để xem trạng thái. Sau khi được duyệt, đăng nhập lại để mở không gian doanh nghiệp.</p>
        <button className={primaryButton} type="button" disabled={busy} onClick={() => void load()}>Kiểm tra trạng thái</button>
      </div> :
      <form onSubmit={submit} className="space-y-4">
        {application?.review_note && <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900"><strong>Quản trị viên yêu cầu bổ sung</strong><br />{application.review_note}</p>}
        <Field label="Tên doanh nghiệp"><input className={fieldClass} value={profile.name} required minLength={2} maxLength={190} autoComplete="organization" onChange={e => setProfile({ ...profile, name: e.target.value })} /></Field>
        <CompanyMode value={profile.accountingRegime} onChange={accountingRegime => setProfile({ ...profile, accountingRegime })} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Mã số thuế (nếu có)"><input className={fieldClass} value={profile.taxId} maxLength={50} onChange={e => setProfile({ ...profile, taxId: e.target.value })} /></Field>
          <Field label="Số điện thoại"><input className={fieldClass} value={profile.phone} required type="tel" minLength={6} maxLength={30} autoComplete="tel" onChange={e => setProfile({ ...profile, phone: e.target.value })} /></Field>
        </div>
        <Field label="Địa chỉ"><input className={fieldClass} value={profile.address} required minLength={5} maxLength={250} autoComplete="street-address" onChange={e => setProfile({ ...profile, address: e.target.value })} /></Field>
        <label className="flex items-start gap-3 rounded-xl border border-line p-3 text-sm">
          <input type="checkbox" className="mt-1" checked={profile.accountingEnabled} onChange={e => setProfile({ ...profile, accountingEnabled: e.target.checked })} />
          <span><strong className="block">Dùng tiện ích kế toán</strong>Hóa đơn, công nợ, thu chi, đối soát và báo cáo.</span>
        </label>
        <Field label="Nhu cầu sử dụng (không bắt buộc)"><textarea className={fieldClass} rows={3} maxLength={2000} value={profile.needs} onChange={e => setProfile({ ...profile, needs: e.target.value })} /></Field>
        <fieldset className="space-y-3 rounded-xl border border-line px-3 pb-3">
          <legend className="px-1 text-sm font-semibold">Tài khoản nhân viên (không bắt buộc)</legend>
          {profile.staff.map((member, index) => <div key={index} className="grid gap-2 border-b border-line pb-3">
            <Field label={`Email nhân viên ${index + 1}`}><input className={fieldClass} type="email" required maxLength={190} value={member.email} onChange={e => setProfile({ ...profile, staff: profile.staff.map((row, i) => i === index ? { ...row, email: e.target.value } : row) })} /></Field>
            <Field label={`Vai trò nhân viên ${index + 1}`}><select className={fieldClass} value={member.role} onChange={e => setProfile({ ...profile, staff: profile.staff.map((row, i) => i === index ? { ...row, role: e.target.value as Staff['role'] } : row) })}>
              {Object.entries(staffRoles).filter(([role]) => profile.accountingEnabled || role !== 'ACCOUNTANT' || member.role === role).map(([role, label]) => <option key={role} value={role} disabled={role === 'ACCOUNTANT' && !profile.accountingEnabled}>{label}</option>)}
            </select></Field>
            <button type="button" className="justify-self-start py-2 text-sm font-semibold text-brand-700" onClick={() => setProfile({ ...profile, staff: profile.staff.filter((_, i) => i !== index) })}>Bỏ nhân viên {index + 1}</button>
          </div>)}
          <Button type="button" variant="secondary" disabled={profile.staff.length >= 20} onClick={() => setProfile({ ...profile, staff: [...profile.staff, { email: '', role: 'WAREHOUSE' }] })}>Thêm nhân viên</Button>
        </fieldset>
        {!profile.accountingEnabled && profile.staff.some(member => member.role === 'ACCOUNTANT') && <p className="text-sm text-muted">Bật tiện ích kế toán hoặc cập nhật vai trò của nhân viên kế toán.</p>}
        <button className={primaryButton} disabled={busy}>{busy ? 'Đang gửi…' : 'Gửi hồ sơ chờ duyệt'}</button>
      </form>}
    <button className="mt-5 w-full py-2 text-sm font-medium text-muted" type="button" onClick={logout}>Đăng xuất</button>
  </AuthLayout>;
}

export function AdminBusinessApplications() {
  const [applications, setApplications] = useState<AdminApplication[]>([]);
  const [issued, setIssued] = useState<Invitation[]>([]);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const load = async () => {
    setLoading(true);
    try { const { data } = await api.get('/admin/applications'); setApplications(data); }
    catch (reason) { setError(messageOf(reason)); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);
  const review = async (application: AdminApplication, decision: 'APPROVED' | 'REJECTED', accountingEnabled: boolean, accountingRegime: Mode, note: string) => {
    setError(''); setNotice('');
    const { data } = await api.post(`/admin/applications/${application.user_id}/review`, { decision, accountingEnabled, accountingRegime, note });
    setIssued(data.invitations);
    setNotice(decision === 'APPROVED' ? `Đã cấp quyền chủ doanh nghiệp cho ${application.email}.` : 'Đã yêu cầu bổ sung hồ sơ.');
    await load();
  };
  return <section className="space-y-4">
    <h1 className="text-xl font-bold">Hồ sơ đăng ký doanh nghiệp</h1>
    <FormError>{error}</FormError>
    {notice && <p role="status" className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900">{notice}</p>}
    {issued.length > 0 && <Card className="space-y-3 p-4">
      <h2 className="font-semibold">Liên kết kích hoạt tài khoản nhân viên</h2>
      <p className="text-sm text-muted">Gửi từng liên kết cho đúng email. Liên kết có hiệu lực 7 ngày và yêu cầu xác minh email.</p>
      {issued.map(invitation => <label className="block text-sm font-medium" key={invitation.email}>{invitation.email} · {staffRoles[invitation.role]}
        <input className={fieldClass} readOnly onFocus={e => e.currentTarget.select()} value={new URL(invitation.path, window.location.origin).href} />
      </label>)}
    </Card>}
    {loading ? <p role="status">Đang tải hồ sơ…</p> : !applications.length && !error ? <p className="text-muted">Chưa có hồ sơ đăng ký.</p> : applications.map(application => <ApplicationReview key={`${application.user_id}:${application.submitted_at}`} application={application} review={review} />)}
  </section>;
}

function ApplicationReview({ application, review }: { application: AdminApplication; review: (application: AdminApplication, decision: 'APPROVED' | 'REJECTED', enabled: boolean, mode: Mode, note: string) => Promise<void> }) {
  const { profile } = application;
  const [enabled, setEnabled] = useState(profile.accountingEnabled);
  const [mode, setMode] = useState(profile.accountingRegime);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (decision: 'APPROVED' | 'REJECTED') => {
    if (decision === 'REJECTED' && !note.trim()) { setError('Nhập nội dung cần bổ sung.'); return; }
    setBusy(true); setError('');
    try { await review(application, decision, enabled, mode, note); }
    catch (reason) { setError(messageOf(reason)); }
    finally { setBusy(false); }
  };
  return <Card className="space-y-4 p-5">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div><h2 className="font-bold">{profile.name}</h2><p className="mt-1 break-all text-sm text-muted">{application.full_name} · {application.email}</p></div>
      <p className="text-sm font-semibold">{statusLabels[application.status]} · {formatDate(application.submitted_at)}</p>
    </div>
    <dl className="grid gap-3 text-sm sm:grid-cols-3">
      {([['Mã số thuế', profile.taxId], ['Điện thoại', profile.phone], ['Địa chỉ', profile.address], ['Loại hình đăng ký', accountingModes[profile.accountingRegime]], ['Tiện ích kế toán', profile.accountingEnabled ? 'Có nhu cầu' : 'Chưa có nhu cầu'], ['Nhu cầu', profile.needs]]).map(([label, value]) => <div className="min-w-0 break-words" key={label}><dt className="text-muted">{label}</dt><dd>{value || '—'}</dd></div>)}
    </dl>
    {profile.staff.length > 0 && <ul className="space-y-1 text-sm">{profile.staff.map(member => <li className="break-all" key={member.email}>{member.email} · {staffRoles[member.role]}</li>)}</ul>}
    {application.review_note && <p className="text-sm text-muted">{application.review_note}</p>}
    {application.workshop_id && <Link to="/settings" reloadDocument className="inline-block text-sm font-semibold text-brand-700" onClick={() => setAdminWorkshopContext(application.workshop_id!, profile.name)}>Cấu hình doanh nghiệp và phân quyền</Link>}
    {application.status === 'PENDING' && <div className="space-y-3 border-t border-line pt-4">
      <FormError>{error}</FormError>
      <CompanyMode value={mode} onChange={setMode} />
      <label className="flex min-h-11 items-center gap-2 text-sm font-medium"><input type="checkbox" checked={enabled} onChange={e => setEnabled(e.target.checked)} />Bật tiện ích kế toán khi cấp quyền</label>
      {!enabled && profile.staff.some(member => member.role === 'ACCOUNTANT') && <p className="text-sm text-muted">Tài khoản kế toán chỉ được cấp khi tiện ích được bật.</p>}
      <Field label="Ghi chú duyệt hoặc nội dung cần bổ sung"><textarea className={fieldClass} rows={2} maxLength={1000} value={note} onChange={e => setNote(e.target.value)} /></Field>
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy} onClick={() => void submit('APPROVED')}>{busy ? 'Đang xử lý…' : 'Duyệt và cấp quyền'}</Button>
        <Button variant="secondary" disabled={busy} onClick={() => void submit('REJECTED')}>Yêu cầu bổ sung</Button>
      </div>
    </div>}
  </Card>;
}
