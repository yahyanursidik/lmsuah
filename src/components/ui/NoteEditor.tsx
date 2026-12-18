import { useState } from 'react';
import type { UserNoteItem } from '../../types';

export function NoteEditor({ note, onSave, busy }: {
  note: UserNoteItem;
  onSave: (source: UserNoteItem, value: string) => Promise<boolean>;
  busy: boolean;
}) {
  const [source, setSource] = useState<UserNoteItem>();
  const [draft, setDraft] = useState('');
  const [failed, setFailed] = useState(false);
  if (!source) return <>
    <p className="whitespace-pre-wrap text-sm leading-6 text-slate-800 [overflow-wrap:anywhere]">{note.content}</p>
    <button type="button" className="mr-3 min-h-11 text-sm font-semibold text-emerald-800 hover:underline"
      onClick={() => { setFailed(false); setSource(note); setDraft(note.content); }}>Edit catatan</button>
  </>;
  const changed = source.updatedAt !== note.updatedAt;
  return <form className="mt-2 space-y-3" onSubmit={async event => {
    event.preventDefault();
    if (busy || changed || !draft.trim()) return;
    if (await onSave(source, draft.trim())) setSource(undefined);
    else setFailed(true);
  }}>
    <label className="block text-sm font-semibold">Isi catatan
      <textarea className="mt-2 block w-full rounded-lg border border-stone-300 bg-white p-3 text-base font-normal" rows={4}
        maxLength={8000} value={draft} disabled={busy} onChange={event => setDraft(event.target.value)} />
    </label>
    {changed ? <p role="alert">Catatan berubah di perangkat lain. Salin teks Anda lalu pilih Batal untuk melihat versi terbaru.</p> :
      failed && <p role="alert">Perubahan belum tersimpan. Periksa koneksi atau muat ulang koleksi.</p>}
    <div className="flex flex-wrap gap-2">
      <button type="submit" className="portal-button portal-button--primary" disabled={busy || changed || !draft.trim() || draft.trim() === note.content}>Simpan perubahan</button>
      <button type="button" className="portal-button" disabled={busy} onClick={() => setSource(undefined)}>Batal</button>
    </div>
  </form>;
}
