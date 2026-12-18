import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, KeyRound, Pencil, ShieldCheck, UserPlus } from 'lucide-react';
import { getErrorMessage } from '@/lib/error-message';
import { fetchWrapper } from '@/providers/dataProvider';
import { ParticipantDialog } from './ParticipantDialog';

export type Account = { userId: string; name: string; email: string; phone?: string | null };
export type AccountAction = { kind: 'create' } | { kind: 'update' | 'reset-password'; user: Account }
  | { kind: 'role'; user: Account; choices: { id: string; name: string }[] };

const titles = {
  create: ['Tambah peserta', UserPlus, 'Buat akun'],
  update: ['Edit profil', Pencil, 'Simpan perubahan'],
  'reset-password': ['Ganti kata sandi', KeyRound, 'Ganti kata sandi'],
  role: ['Tambah peran', ShieldCheck, 'Tambahkan peran'],
} as const;

export function AdminAccountForm({ action, onClose, onSaved }: {
  action: AccountAction; onClose: () => void; onSaved: (notice: string) => void;
}) {
  const [pending, setPending] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState('');
  const [show, setShow] = useState(false);
  const [role, setRole] = useState('');
  const [title, icon, submit] = titles[action.kind];
  const user = action.kind === 'create' ? null : action.user;
  const needsPassword = action.kind === 'create' || action.kind === 'reset-password';
  const field = 'mt-1.5 block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-base font-normal sm:text-sm';

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    const name = String(form.get('name') || '').trim();
    const phone = String(form.get('phone') || '').trim();
    const password = String(form.get('password') || '');
    if (form.has('name') && name.length < 2) return setError('Nama minimal 2 karakter.');
    if (needsPassword && password.trim().length < 8) return setError('Gunakan minimal 8 karakter untuk kata sandi.');
    if (needsPassword && password !== form.get('confirm')) return setError('Konfirmasi kata sandi belum sama.');
    setPending(true);
    setError('');
    try {
      if (action.kind === 'role') {
        await fetchWrapper('/api/admin/roles/assign', { method: 'POST',
          body: JSON.stringify({ targetUserId: action.user.userId, roleId: role }) });
        onSaved('Peran ' + action.choices.find(item => item.id === role)?.name + ' ditambahkan untuk ' + action.user.name + '.');
      } else {
        const body = action.kind === 'create' ? { name, email: form.get('email'), phone, password }
          : action.kind === 'update' ? { userId: action.user.userId, name, phone }
          : { userId: action.user.userId, newPassword: password };
        await fetchWrapper('/api/admin/participants', { method: action.kind === 'create' ? 'POST' : 'PUT',
          body: JSON.stringify({ action: action.kind, ...body }) });
        onSaved(action.kind === 'create' ? 'Akun ' + name + ' berhasil dibuat.'
          : action.kind === 'update' ? 'Profil ' + name + ' diperbarui.' : 'Kata sandi ' + action.user.name + ' diperbarui.');
      }
    } catch (reason) {
      setError(getErrorMessage(reason, 'Data belum tersimpan. Coba lagi.'));
      setPending(false);
    }
  }

  return <ParticipantDialog title={title} icon={icon} pending={pending} dirty={dirty} onClose={onClose}>
    {close => <form onSubmit={save} onChange={() => { setDirty(true); setError(''); }}>
      <fieldset disabled={pending} className="min-w-0 space-y-4 font-semibold">
        {user && <p className="rounded-lg bg-slate-50 p-3">{user.name}<span className="block font-normal text-slate-600">{user.email}</span></p>}
        {(action.kind === 'update' || action.kind === 'create') && <>
          <label className="block">Nama lengkap<input name="name" required minLength={2} maxLength={150} defaultValue={user?.name} autoComplete="off" className={field} /></label>
          {action.kind === 'create' && <label className="block">Email<input type="email" required name="email" autoComplete="off" className={field} /></label>}
          <label className="block">Nomor telepon (opsional)<input type="tel" name="phone" maxLength={40} defaultValue={user?.phone ?? ''} autoComplete="off" className={field} /></label>
        </>}
        {needsPassword && <>
          <label className="block">Kata sandi baru (minimal 8 karakter)<input type={show ? 'text' : 'password'} name="password" required minLength={8} maxLength={128} autoComplete="new-password" className={field} /></label>
          <label className="block">Konfirmasi kata sandi<input type={show ? 'text' : 'password'} name="confirm" required maxLength={128} autoComplete="new-password" className={field} /></label>
          <button type="button" className="flex min-h-11 items-center gap-2 text-emerald-800" onClick={() => setShow(!show)}>
            {show ? <EyeOff size={17} /> : <Eye size={17} />}{show ? 'Sembunyikan' : 'Tampilkan'} kata sandi
          </button>
        </>}
        {action.kind === 'role' && <>
          <label className="block">Peran baru<select required value={role} onChange={e => setRole(e.target.value)} className={field}>
            <option value="">Pilih peran</option>{action.choices.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select></label>
          <p className="font-normal">Peran yang sudah dimiliki akan tetap aktif.</p>
          {role.includes('admin') && <p className="rounded-lg bg-amber-50 p-3 text-amber-950">Peran ini memberikan akses untuk mengubah data pengguna dan program. Periksa kembali email penerima.</p>}
        </>}
        {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-rose-800">{error}</p>}
        <footer className="flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-4">
          <button type="button" onClick={close} className="portal-button">Batal</button>
          <button className="portal-button portal-button--primary" type="submit" disabled={!dirty || pending}>{pending ? 'Menyimpan…' : submit}</button>
        </footer>
      </fieldset>
    </form>}
  </ParticipantDialog>;
}
