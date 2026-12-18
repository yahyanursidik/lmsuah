/* Hallmark · component: material viewer · genre: modern-minimal · theme: design.md
 * states: default · hover · focus · active · disabled · loading · error · success
 * contrast: pass
 */
import { useEffect, useMemo, useState } from 'react';
import { Play, Download, ExternalLink, FileAudio, FileText, Link2, Maximize2, Minimize2 } from 'lucide-react';
import { AppImage } from '../ui/AppImage';
import { useDialog } from '../ui/useDialog';
import { isWebLink } from '../../../shared/web-link';
import { formatMarkerTime } from '../../../shared/lesson-markers';
import { accessPath } from '@/lib/access-path';

export type ViewableMaterial = {
  id?: string;
  type: string;
  url: string;
  filename?: string;
  duration?: string | null;
  isDownloadable?: boolean;
  downloadUrl?: string;
  requiresAuth?: boolean;
};

type MaterialViewerProps = {
  material: ViewableMaterial;
  tone?: 'admin' | 'participant';
  compact?: boolean;
  allowDownload?: boolean;
  startAtSeconds?: number;
  playVideo?: boolean;
};

const youtubeId = (url: string) => url.match(/(?:youtu\.be\/|v=|embed\/)([\w-]{11})/)?.[1];
const typeLabel = (type: string) => ({ youtube: 'Video YouTube', PDF: 'Dokumen PDF', audio: 'Audio', drive: 'Google Drive', DOCX: 'Dokumen DOCX', link: 'Tautan' }[type] || 'Materi');

function withPdfPreferences(url: string) {
  if (!url) return url;
  const base = url.split('#')[0];
  return `${base}#toolbar=1&navpanes=0&scrollbar=1&view=FitH`;
}

export function MaterialViewer(props: MaterialViewerProps) {
  const { type, url, requiresAuth } = props.material;
  return <MaterialPreview key={JSON.stringify([type, url, requiresAuth])} {...props} />;
}

function MaterialPreview({ material, tone = 'participant', compact = false, allowDownload = true, startAtSeconds = 0, playVideo = false }: MaterialViewerProps) {
  const [playing, setPlaying] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [frameLoaded, setFrameLoaded] = useState(false);
  const [previewAttempt, setPreviewAttempt] = useState(0);
  const [pdfCheck, setPdfCheck] = useState<{ url: string; state: 'ready' | 'error'; message?: string } | null>(null);
  const isAdmin = tone === 'admin';
  const videoId = material.type === 'youtube' ? youtubeId(material.url) : undefined;
  const label = material.filename || typeLabel(material.type);
  const downloadAllowed = allowDownload && material.isDownloadable !== false;
  const pdfUrl = useMemo(() => withPdfPreferences(material.url), [material.url]);
  const managedPdf = material.type === 'PDF' && /^\/api\/transcript-file\/[a-f0-9-]{36}(?:\?[^#]*)?$/.test(material.url);
  const checkingPdf = managedPdf && !material.requiresAuth && pdfCheck?.url !== material.url;
  const pdfError = managedPdf && pdfCheck?.url === material.url && pdfCheck.state === 'error' ? pdfCheck.message : '';

  useEffect(() => {
    if (!managedPdf || material.requiresAuth) return;
    const abort = new AbortController();
    const timeout = setTimeout(() => abort.abort(), 20_000);
    let live = true;
    void (async () => {
      try {
        const response = await fetch(material.url, { credentials: 'include', headers: { Range: 'bytes=0-7' }, cache: 'no-store', signal: abort.signal });
        if (!response.ok) {
          const body = await response.json().catch(() => null);
          throw new Error(response.status === 401 ? 'Sesi berakhir. Masuk kembali untuk membaca PDF privat.' : body?.error?.message || 'PDF belum dapat dibuka. Periksa akses atau coba lagi.');
        }
        if (!response.headers.get('content-type')?.includes('application/pdf')) throw new Error('Server tidak mengirim dokumen PDF. Hubungi pengelola.');
        const bytes = new Uint8Array(await response.arrayBuffer());
        if (new TextDecoder().decode(bytes.slice(0, 5)) !== '%PDF-') throw new Error('Isi dokumen PDF tidak valid. Hubungi pengelola.');
        if (live) setPdfCheck({ url: material.url, state: 'ready' });
      } catch (error) {
        if (live) setPdfCheck({ url: material.url, state: 'error', message: abort.signal.aborted ? 'Waktu memuat PDF habis. Coba lagi saat koneksi stabil.' : error instanceof Error ? error.message : 'PDF belum dapat dimuat.' });
      } finally { clearTimeout(timeout); }
    })();
    return () => { live = false; clearTimeout(timeout); abort.abort(); };
  }, [managedPdf, material.url, material.requiresAuth, previewAttempt]);

  const retryPreview = () => {
    setPdfCheck(null);
    setFrameLoaded(false);
    setPreviewAttempt(value => value + 1);
  };

  const { ref: dialogRef } = useDialog({ open: expanded, onClose: () => setExpanded(false) });

  const shell = isAdmin ? 'border-slate-700 bg-slate-950 text-slate-100' : 'border-stone-200 bg-white text-slate-950';
  const toolbar = isAdmin ? 'border-slate-700 bg-slate-900' : 'border-stone-200 bg-stone-50';
  const muted = isAdmin ? 'text-slate-300' : 'text-slate-600';
  const action = isAdmin
    ? 'border-slate-700 text-slate-200 hover:bg-slate-800 focus-visible:ring-emerald-400 active:bg-slate-700'
    : 'border-stone-300 text-slate-700 hover:bg-stone-100 focus-visible:ring-emerald-700 active:bg-stone-200';

  if (material.requiresAuth) return <div className="rounded-xl border border-stone-300 bg-white p-5 text-slate-800">
    <p className="font-semibold">Masuk untuk membaca PDF privat</p>
    <p className="mt-2 text-sm text-slate-600">Gunakan akun peserta yang memiliki akses ke materi ini.</p>
    <a className="mt-4 inline-flex min-h-11 items-center rounded-lg border border-stone-300 px-4 text-sm font-semibold" href={accessPath('/login', window.location.pathname + window.location.search)}>Masuk & lanjutkan membaca</a>
  </div>;
  if (!isWebLink(material.url) && !/^\/api\/transcript-file\/[\w-]+(?:[/?#].*)?$/.test(material.url)) {
    return <p role="alert" className="rounded-lg bg-amber-50 p-4 text-amber-900">Alamat materi tidak dapat dibuka. Pilih materi lain atau hubungi pengelola.</p>;
  }
  if (videoId) {
    const offset = Math.max(0, Math.floor(startAtSeconds));
    const embed = 'https://www.youtube-nocookie.com/embed/' + videoId + '?start=' + offset + '&rel=0' + (playVideo || playing ? '&autoplay=1' : '');
    const external = 'https://www.youtube.com/watch?v=' + videoId + (offset ? '&t=' + offset + 's' : '');
    return <>
      <div className="aspect-video overflow-hidden rounded-xl border border-stone-300 bg-slate-950">
        {isAdmin || playVideo || playing
          ? <iframe className="h-full w-full" src={embed} title={label} loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
          : <button type="button" onClick={() => setPlaying(true)} title={label}
              className="group relative flex h-full w-full items-end justify-center pb-2 sm:pb-5 focus-visible:outline-4 focus-visible:-outline-offset-4 focus-visible:outline-white">
              <AppImage src="/majelis-ilmu.webp" kind="program" loading="eager" alt="" width={1280} height={853} className="absolute inset-0 h-full w-full object-cover" />
              <span className="relative flex min-h-11 items-center gap-2 rounded-full bg-emerald-950 px-5 text-sm font-bold text-white shadow-md group-hover:bg-emerald-800">
                <Play size={18} fill="currentColor" aria-hidden="true" /> {offset ? 'Putar dari ' + formatMarkerTime(offset) : 'Putar video'}
              </span>
            </button>}
      </div>
      {!isAdmin && <a href={external} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-emerald-800 hover:underline">
        Buka di YouTube <ExternalLink size={15} aria-hidden="true" /><span className="sr-only"> (tab baru)</span>
      </a>}
    </>;
  }

  if (material.type === 'audio') {
    return <div className={`rounded-xl border p-4 ${shell}`}><div className="mb-3 flex items-center gap-3"><FileAudio className="h-5 w-5 text-emerald-500" aria-hidden="true" /><div><p className="text-sm font-bold">{label}</p><p className={`text-xs ${muted}`}>Pemutar audio</p></div></div><audio controls preload="metadata" src={material.url} className="w-full">Browser tidak mendukung pemutar audio.</audio></div>;
  }

  if (material.type !== 'PDF') {
    const Icon = material.type === 'link' || material.type === 'drive' ? Link2 : FileText;
    return <div className={`flex flex-col items-start gap-4 rounded-xl border p-5 sm:flex-row sm:items-center sm:justify-between ${shell}`}><div className="flex min-w-0 items-start gap-3"><Icon className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" aria-hidden="true" /><div className="min-w-0"><p className="break-words text-sm font-bold">{label}</p><p className={`mt-1 break-all text-xs ${muted}`}>{material.url}</p></div></div><a href={material.url} target="_blank" rel="noreferrer" className={`inline-flex min-h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg border px-4 text-xs font-bold focus-visible:outline-none focus-visible:ring-2 ${action}`}><ExternalLink className="h-4 w-4" aria-hidden="true" /> Buka sumber</a></div>;
  }

  const pdfPanel = (fullScreen: boolean) => <div className={`flex min-h-0 flex-col overflow-hidden border ${fullScreen ? 'h-full rounded-none' : 'rounded-xl'} ${shell}`}>
    <div className={`flex flex-wrap min-h-14 items-center gap-2 border-b p-2 sm:px-4 ${toolbar}`}>
      <FileText className="h-5 w-5 shrink-0 text-rose-500" aria-hidden="true" />
      <div className="min-w-0 flex-1"><p className="break-words text-sm font-bold">{label}</p><p className={`hidden text-[11px] sm:block ${muted}`}>PDF · gunakan toolbar dokumen untuk zoom, halaman, dan pencarian</p></div>
      <div className="flex shrink-0 items-center gap-1">
        {!fullScreen && <button type="button" onClick={() => setExpanded(true)} aria-label="Perbesar pratinjau PDF" className={`flex h-11 w-11 items-center justify-center rounded-lg border focus-visible:outline-none focus-visible:ring-2 ${action}`}><Maximize2 className="h-4 w-4" aria-hidden="true" /></button>}
        {fullScreen && <button type="button" onClick={() => setExpanded(false)} aria-label="Keluar dari layar penuh" className={`flex h-11 w-11 items-center justify-center rounded-lg border focus-visible:outline-none focus-visible:ring-2 ${action}`}><Minimize2 className="h-4 w-4" aria-hidden="true" /></button>}
        <a href={material.url} target="_blank" rel="noreferrer" aria-label="Buka PDF di tab baru" className={`flex h-11 w-11 items-center justify-center rounded-lg border focus-visible:outline-none focus-visible:ring-2 ${action}`}><ExternalLink className="h-4 w-4" aria-hidden="true" /></a>
        {downloadAllowed && <a href={material.downloadUrl && (isWebLink(material.downloadUrl) || material.downloadUrl.startsWith('/api/transcript-file/')) ? material.downloadUrl : material.url} download aria-label="Unduh PDF" className={`flex size-11 items-center justify-center rounded-lg border focus-visible:outline-none focus-visible:ring-2 ${action}`}><Download className="h-4 w-4" aria-hidden="true" /></a>}
      </div>
    </div>
    <div className="relative min-h-0 flex-1 bg-stone-200">
      {pdfError ? <div role="alert" className="flex min-h-64 flex-col items-center justify-center gap-3 p-6 text-center text-slate-900"><p className="max-w-lg text-sm">{pdfError}</p><button type="button" className="min-h-11 rounded-lg border border-slate-400 bg-white px-4 text-sm font-semibold" onClick={retryPreview}>Coba muat PDF lagi</button></div> : <>
        {!frameLoaded && <div role="status" className="absolute inset-0 flex items-center justify-center bg-stone-100 text-center"><div><FileText className="mx-auto h-7 w-7 text-slate-400" /><p className="mt-3 text-sm font-semibold text-slate-700">{checkingPdf ? 'Memeriksa akses PDF…' : 'Memuat dokumen…'}</p></div></div>}
        {checkingPdf ? <div className="min-h-64" /> : <iframe key={previewAttempt} src={pdfUrl} title={`Pratinjau PDF ${label}`} onLoad={() => setFrameLoaded(true)} className={`relative w-full bg-white ${fullScreen ? 'h-full' : compact ? 'h-[28rem] sm:h-[34rem]' : 'h-[65dvh] min-h-[30rem] max-h-[52rem]'}`} />}
      </>}
    </div>
    <div className={`flex min-h-11 items-center justify-between gap-3 border-t px-3 text-[11px] sm:px-4 ${toolbar} ${muted}`}><span className="min-w-0 py-1">Jika PDF kosong, buka di tab baru.</span><a href={material.url} target="_blank" rel="noreferrer" className={'inline-flex min-h-11 shrink-0 items-center whitespace-nowrap font-bold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ' + (isAdmin ? 'text-emerald-300' : 'text-emerald-800')}>Buka langsung</a></div>
  </div>;

  return <>
    {pdfPanel(false)}
    {expanded && <div ref={dialogRef} tabIndex={-1} className="fixed inset-0 z-[160] bg-slate-950" role="dialog" aria-modal="true" aria-label={`Pratinjau penuh ${label}`}>
      {pdfPanel(true)}
    </div>}
  </>;
}
