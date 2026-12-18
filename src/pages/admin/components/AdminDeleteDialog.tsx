import { useState, type FormEvent, type ReactNode } from 'react';
import { Trash2 } from 'lucide-react';
import { fetchWrapper } from '@/providers/dataProvider';
import { getErrorMessage } from '@/lib/error-message';
import { ParticipantDialog } from './ParticipantDialog';

interface Props {
  title: string;
  name: string;
  children: ReactNode;
  url: string;
  body?: Record<string, string>;
  confirmEmail?: string;
  onClose: () => void;
  onDeleted: () => void;
}

export function AdminDeleteDialog({ title, name, children, url, body, confirmEmail, onClose, onDeleted }: Props) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [email, setEmail] = useState('');
  const confirmed = !confirmEmail || email.trim() === confirmEmail;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending || !confirmed) return;
    setPending(true);
    setError('');
    try {
      await fetchWrapper(url, { method: 'DELETE', body: body && JSON.stringify(body) });
    } catch (cause) {
      setError(getErrorMessage(cause, 'Data belum dapat dihapus. Periksa koneksi dan coba lagi.'));
      setPending(false);
      return;
    }
    onDeleted();
  }

  return <ParticipantDialog title={title} icon={Trash2} pending={pending} onClose={onClose}>
    {close => <form onSubmit={submit} className="space-y-4 leading-6">
      <div><p className="font-bold text-slate-950">{name}</p>{children}</div>
      {confirmEmail && <label className="block font-semibold">
        Ketik <span className="select-all">{confirmEmail}</span> untuk mengonfirmasi
        <input type="text" autoComplete="off" required disabled={pending} value={email}
          onChange={event => setEmail(event.target.value)}
          className="mt-2 block min-h-11 w-full rounded-lg border border-slate-400 px-3 text-base font-normal"/>
      </label>}
      {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-rose-900">{error}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" className="portal-button" disabled={pending} onClick={close}>Batal</button>
        <button type="submit" disabled={!confirmed || pending} aria-busy={pending}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-rose-700 px-4 font-semibold text-white hover:bg-rose-800 disabled:cursor-not-allowed disabled:bg-slate-500">
          <Trash2 size={16} aria-hidden/>{pending ? 'Menghapus…' : 'Hapus permanen'}
        </button>
      </div>
    </form>}
  </ParticipantDialog>;
}
