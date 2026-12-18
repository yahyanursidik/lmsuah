/* Hallmark · pre-emit critique: P5 H5 E5 S5 R5 V5
 * Hallmark · genre: modern-minimal · macrostructure: settings workbench · design-system: design.md · designed-as-app
 */
import { useEffect, useRef, useState } from 'react';
import { useUnsavedAdminForm } from './components/useUnsavedAdminForm';
import { getErrorMessage } from '@/lib/error-message';
import { useOne, useUpdate } from '@refinedev/core';
import { AlertTriangle, CheckCircle2, FileText, Globe2, LoaderCircle, Save, Settings2, ShieldCheck } from 'lucide-react';

import type { SystemSettings } from '@/lib/portal-settings';
export type { SystemSettings } from '@/lib/portal-settings';

const defaults: SystemSettings = {
  id: 'general', siteName: 'Portal Kajian UAH', supportEmail: '', defaultTimezone: 'Asia/Jakarta',
  allowRegistration: true, maintenanceMode: false, showPublicSchedule: true, allowPdfDownload: true,
};

function ToggleRow({ label, description, checked, onChange, warning }: { label: string; description: string; checked: boolean; onChange: (checked: boolean) => void; warning?: boolean }) {
  return (
    <label className="flex min-h-16 cursor-pointer items-start gap-4 border-b border-slate-100 py-4 last:border-0">
      <span className="min-w-0 flex-1">
        <span className={`block text-sm font-semibold ${warning ? 'text-amber-800' : 'text-slate-900'}`}>{label}</span>
        <span className="mt-0.5 block text-xs text-slate-500">{description}</span>
      </span>
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="peer sr-only" />
      <span 
        aria-hidden="true" 
        className="relative mt-0.5 h-6 w-11 shrink-0 rounded-full border border-slate-300 bg-slate-200 peer-checked:border-emerald-600 peer-checked:bg-emerald-600 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-emerald-500 after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow-xs after:content-[''] peer-checked:after:translate-x-5 transition-colors" 
      />
    </label>
  );
}

export function AdminSettingsPage() {
  const settingsQuery = useOne<SystemSettings>({ resource: 'settings', id: 'general' });
  const { mutate: updateSettings, mutation } = useUpdate<SystemSettings>();
  const [draft, setDraft] = useState<SystemSettings>();
  const form = draft ?? { ...defaults, ...settingsQuery.result };
  const unavailable = settingsQuery.query.isError || !settingsQuery.result;
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const feedbackRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (feedback) feedbackRef.current?.focus(); }, [feedback]);
  useUnsavedAdminForm(Boolean(draft));
  const discard = () => {
    setDraft(undefined);
    setFeedback(null);
    void settingsQuery.query.refetch();
  };

  const setForm = (value: SystemSettings) => {
    setDraft(value);
    setFeedback(null);
  };

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    if (unavailable || mutation.isPending || !draft) return;
    if (form.siteName.trim().length < 3) return setFeedback({ type: 'error', message: 'Nama portal minimal 3 karakter.' });
    setFeedback(null);
    updateSettings({ resource: 'settings', id: 'general', values: { ...form, siteName: form.siteName.trim(), supportEmail: form.supportEmail.trim() } }, {
      onSuccess: () => { setDraft(undefined); setFeedback({ type: 'success', message: 'Pengaturan sistem berhasil disimpan.' }); },
      onError: (error) => setFeedback({ type: 'error', message: getErrorMessage(error, 'Pengaturan belum dapat disimpan.') }),
    });
  };

  if (settingsQuery.query.isLoading) return <div className="h-96 animate-pulse rounded-xl bg-slate-100" />;

  return (
    <form onSubmit={save} className="mx-auto max-w-5xl space-y-6">
      <header className="flex flex-col gap-4 border-b border-slate-200/80 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-600">
            <Settings2 className="h-4 w-4" /> Administrasi sistem
          </div>
          <h1 className="mt-1.5 break-words text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Pengaturan Sistem</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">Atur identitas portal, akses peserta, publikasi jadwal, dan kebijakan dokumen dari satu tempat.</p>
        </div>
      </header>

      {unavailable && (
        <div role="alert" className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <div>
            <p className="font-semibold">Pengaturan belum dapat dimuat</p>
            <button type="button" onClick={() => settingsQuery.query.refetch()} className="mt-1 font-semibold text-rose-700 underline">Coba lagi</button>
          </div>
        </div>
      )}

      {feedback && (
        <div tabIndex={-1} ref={feedbackRef} role={feedback.type === 'error' ? 'alert' : 'status'} className={`flex items-center gap-3 rounded-xl border p-4 text-sm ${feedback.type === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-rose-200 bg-rose-50 text-rose-800'}`}>
          {feedback.type === 'success' ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" /> : <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />}
          <span>{feedback.message}</span>
        </div>
      )}


      {(!unavailable || draft) && <fieldset disabled={unavailable || mutation.isPending} className="grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(18rem,0.8fr)]">
        <div className="space-y-5">
          <section className="rounded-xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-xs">
            <div className="flex items-start gap-3 border-b border-slate-100 pb-4">
              <Globe2 className="mt-0.5 h-5 w-5 text-emerald-600" />
              <div>
                <h2 className="text-base font-bold text-slate-900">Identitas portal</h2>
                <p className="mt-0.5 text-xs text-slate-500">Informasi dasar yang digunakan oleh antarmuka dan komunikasi layanan.</p>
              </div>
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="space-y-1.5">
                <span className="text-xs font-semibold text-slate-700">Nama portal</span>
                <input 
                  required 
                  minLength={3} 
                  maxLength={80} 
                  value={form.siteName} 
                  onChange={(event) => setForm({ ...form, siteName: event.target.value })} 
                  className="min-h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                />
              </label>
              <label className="space-y-1.5">
                <span className="text-xs font-semibold text-slate-700">Email dukungan</span>
                <input 
                  type="email" 
                  value={form.supportEmail} 
                  onChange={(event) => setForm({ ...form, supportEmail: event.target.value })} 
                  placeholder="admin@contoh.id" 
                  className="min-h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                />
              </label>
              <label className="space-y-1.5 sm:col-span-2">
                <span className="text-xs font-semibold text-slate-700">Zona waktu bawaan</span>
                <select 
                  value={form.defaultTimezone} 
                  onChange={(event) => setForm({ ...form, defaultTimezone: event.target.value as SystemSettings['defaultTimezone'] })} 
                  className="min-h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                >
                  <option value="Asia/Jakarta">WIB · Asia/Jakarta</option>
                  <option value="Asia/Makassar">WITA · Asia/Makassar</option>
                  <option value="Asia/Jayapura">WIT · Asia/Jayapura</option>
                </select>
              </label>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-xs">
            <div className="flex items-start gap-3 border-b border-slate-100 pb-4">
              <ShieldCheck className="mt-0.5 h-5 w-5 text-emerald-600" />
              <div>
                <h2 className="text-base font-bold text-slate-900">Akses dan operasional</h2>
                <p className="mt-0.5 text-xs text-slate-500">Perubahan mode pemeliharaan perlu dikomunikasikan kepada peserta.</p>
              </div>
            </div>
            <div className="mt-2">
              <ToggleRow label="Izinkan pendaftaran peserta" description="Peserta baru dapat membuat akun melalui halaman login dan onboarding." checked={form.allowRegistration} onChange={(checked) => setForm({ ...form, allowRegistration: checked })} />
              <ToggleRow warning label="Mode pemeliharaan" description="Tampilkan pemberitahuan pemeliharaan di halaman publik. Portal tetap bisa diakses." checked={form.maintenanceMode} onChange={(checked) => setForm({ ...form, maintenanceMode: checked })} />
            </div>
          </section>
        </div>

        <aside aria-label="Kebijakan dan status konfigurasi" className="space-y-5">
          <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div className="flex items-start gap-3 border-b border-slate-100 pb-4">
              <FileText className="mt-0.5 h-5 w-5 text-emerald-600" />
              <div>
                <h2 className="text-base font-bold text-slate-900">Publikasi dan dokumen</h2>
                <p className="mt-0.5 text-xs text-slate-500">Kontrol yang langsung memengaruhi pengalaman pembaca.</p>
              </div>
            </div>
            <div className="mt-2">
              <ToggleRow label="Tampilkan jadwal publik" description="Jadwal yang aktif dapat dilihat tanpa masuk sebagai peserta." checked={form.showPublicSchedule} onChange={(checked) => setForm({ ...form, showPublicSchedule: checked })} />
              <ToggleRow label="Izinkan unduh PDF" description="Tombol unduh tersedia pada pembaca PDF." checked={form.allowPdfDownload} onChange={(checked) => setForm({ ...form, allowPdfDownload: checked })} />
            </div>
          </section>
          
          <section className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-5">
            <h2 className="text-sm font-bold text-slate-900">Status konfigurasi</h2>
            <dl className="mt-3 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-500">Konfigurasi</dt>
                <dd className="font-semibold text-slate-800">Umum</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-500">Zona waktu</dt>
                <dd className="font-semibold text-slate-800">{form.defaultTimezone}</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-500">Terakhir diperbarui</dt>
                <dd className="text-right font-semibold text-slate-800">{form.updatedAt ? new Date(form.updatedAt).toLocaleString('id-ID', { timeZone: form.defaultTimezone, timeZoneName: 'short' }) : 'Belum tersimpan'}</dd>
              </div>
            </dl>
          </section>
        </aside>
      </fieldset>}
      {(!unavailable || draft) && <footer className="sticky bottom-16 z-10 flex flex-wrap items-center justify-end gap-2 rounded-xl border border-slate-200 bg-white p-2 shadow-sm sm:p-3 lg:bottom-3">
        {draft && <p role="status" className="mr-auto w-full text-xs text-amber-900 sm:w-auto sm:text-sm">Perubahan belum disimpan.</p>}
        {draft && <button type="button" className="portal-button" disabled={mutation.isPending} onClick={discard} aria-label="Batalkan perubahan"><span>Batalkan<span className="hidden sm:inline"> perubahan</span></span></button>}
        <button type="submit" aria-label={mutation.isPending ? 'Menyimpan…' : 'Simpan pengaturan'} disabled={unavailable || mutation.isPending || !draft} className="portal-button portal-button--primary">
          {mutation.isPending ? <LoaderCircle size={16} className="motion-safe:animate-spin"/> : <Save size={16}/>}
          {mutation.isPending ? 'Menyimpan…' : <span>Simpan<span className="hidden sm:inline"> pengaturan</span></span>}
        </button>
      </footer>}
    </form>
  );
}
