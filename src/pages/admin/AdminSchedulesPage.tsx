import { useAdminAccess } from './components/admin-access';
import { useEffect, useRef, useState } from 'react';
import { useDialog } from '@/components/ui/useDialog';
import { agendaZones, validAgendaDate } from '@/lib/public-home';
import { agendaDateText, agendaTimeText } from '@/lib/public-discovery';
import { useList, useCreate, useUpdate, useDelete } from '@refinedev/core';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { LoadingSkeleton, EmptyState, ErrorAlert } from '@/components/public/UIStates';
import { Plus, Edit3, Trash2, Calendar, RefreshCw, X, AlertTriangle, Search, ExternalLink } from 'lucide-react';
import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import type { SystemSettings } from '@/lib/portal-settings';
import { DataLoading } from '@/components/ui/DataLoading';
import { getErrorMessage } from '@/lib/error-message';
import { getStreamLinkMode, isSafeStreamUrl, streamUrlForMode, TARBIYAH_STREAMS_URL, type StreamLinkMode } from '../../../shared/schedule-stream';

interface ScheduleItem {
  id: string;
  venueId: string;
  programId?: string | null;
  title: string;
  speaker: string;
  category?: string;
  type: 'Rutin' | 'Tematik' | 'Special';
  day: string;
  date: string;
  startTime?: string;
  endTime?: string;
  timezone: string;
  status: 'Rutin' | 'Dibatalkan' | 'Diundur' | 'Pindah Lokasi';
  statusReason?: string;
  isLiveStream?: boolean;
  streamUrl?: string;
}

interface VenueItem {
  id: string;
  name: string;
  status?: 'active' | 'inactive';
}
interface ProgramItem { id: string; title: string; status?: string }
const today = (timeZone: string) => new Intl.DateTimeFormat('sv-SE', { timeZone }).format(new Date());
const weekday = (date: string) => validAgendaDate(date) ? agendaDateText(date).split(',')[0] : '';

export function AdminSchedulesPage() {
  const { canWriteContent, canPublishContent, canManageSettings } = useAdminAccess();
  const settings = useOutletContext<SystemSettings | undefined>();
  const timezone: string = agendaZones.find(zone => zone.id === settings?.defaultTimezone)?.id || 'Asia/Jakarta';
  const [params, setParams] = useSearchParams();
  const programFilter = params.get('programId') || '';
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formError, setFormError] = useState('');
  const errorRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (formError) errorRef.current?.focus(); }, [formError]);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const submitting = useRef(false);
  const [editingSchedule, setEditingSchedule] = useState<ScheduleItem | null>(null);
  const [query, setQuery] = useState('');
  const [streamLinkMode, setStreamLinkMode] = useState<StreamLinkMode>('auto-streams');
  const [statusFilter, setStatusFilter] = useState<'all' | ScheduleItem['status']>('all');

  const [formData, setFormData] = useState({
    venueId: '',
    programId: programFilter,
    title: '',
    speaker: 'Ustadz Abu Haidar As-Sundawy',
    category: 'Fiqih',
    type: 'Rutin' as 'Rutin' | 'Tematik' | 'Special',
    date: today(timezone),
    startTime: '09:00',
    endTime: '11:30',
    timezone,
    status: 'Rutin' as 'Rutin' | 'Dibatalkan' | 'Diundur' | 'Pindah Lokasi',
    statusReason: '',
    isLiveStream: true,
    streamUrl: TARBIYAH_STREAMS_URL,
  });

  const { query: schedulesQuery, result: schedulesResult } = useList<ScheduleItem>({
    resource: 'schedules',
    pagination: { mode: 'off' },
  });

  const { query: venuesQuery, result: venuesResult } = useList<VenueItem>({
    resource: 'venues',
    pagination: { mode: 'off' },
  });
  const { query: programsQuery, result: programsResult } = useList<ProgramItem>({ resource: 'programs', pagination: { mode: 'off' } });

  const schedulesList = schedulesResult?.data || [];
  const venuesList = venuesResult?.data || [];
  const programsList = programsResult.data || [];
  const availableVenues = venuesList.filter(venue => venue.status !== 'inactive' || venue.id === editingSchedule?.venueId);
  const selectedProgram = programsList.find(program => program.id === programFilter);
  const scopedSchedules = schedulesList.filter(item => !programFilter || item.programId === programFilter);
  const venueNames = new Map(venuesList.map(item => [item.id, item.name]));
  const programNames = new Map(programsList.map(item => [item.id, item.title]));
  const filteredSchedules = scopedSchedules.filter((schedule) => {
    const venueName = venueNames.get(schedule.venueId);
    const matchesQuery = [schedule.title, schedule.speaker, schedule.category, venueName, programNames.get(schedule.programId || ''), schedule.date].some((value) => value?.toLowerCase().includes(query.trim().toLowerCase()));
    return matchesQuery && (statusFilter === 'all' || schedule.status === statusFilter);
  });
  const isLoading = schedulesQuery.isLoading;
  const isError = schedulesQuery.isError;
  const refetch = schedulesQuery.refetch;

  const { mutate: createSchedule, mutation: createMutation } = useCreate();
  const { mutate: updateSchedule, mutation: updateMutation } = useUpdate();
  const { mutate: deleteSchedule, mutation: deleteMutation } = useDelete();

  const isSaving = createMutation?.isPending || updateMutation?.isPending || deleteMutation?.isPending || false;
  const referencesLoading = venuesQuery.isLoading || programsQuery.isLoading;
  const referencesError = venuesQuery.isError || programsQuery.isError;
  const [dirty, setDirty] = useState(false);
  const { ref: dialogRef, close: closeDialog } = useDialog({ open: isModalOpen, pending: isSaving, dirty, onClose: () => setIsModalOpen(false) });

  const handleOpenCreateModal = () => {
    setDirty(false);
    setFormError('');
    setStreamLinkMode('auto-streams');
    setEditingSchedule(null);
    setFormData({
      venueId: venuesList.find(item => item.status !== 'inactive')?.id || '',
      programId: selectedProgram?.id || '',
      title: selectedProgram?.title || '',
      speaker: 'Ustadz Abu Haidar As-Sundawy',
      category: 'Fiqih',
      type: 'Rutin',
      date: today(timezone),
      startTime: '09:00',
      endTime: '11:30',
      timezone,
      status: 'Rutin',
      statusReason: '',
      isLiveStream: true,
      streamUrl: TARBIYAH_STREAMS_URL,
    });
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (sch: ScheduleItem) => {
    setDirty(false);
    setFormError('');
    setStreamLinkMode(getStreamLinkMode(sch.streamUrl));
    setEditingSchedule(sch);
    setFormData({
      venueId: sch.venueId,
      programId: sch.programId || '',
      title: sch.title,
      speaker: sch.speaker,
      category: sch.category || 'Fiqih',
      type: sch.type,
      date: sch.date,
      startTime: sch.startTime || '',
      endTime: sch.endTime || '',
      timezone: sch.timezone || 'Asia/Jakarta',
      status: sch.status,
      statusReason: sch.statusReason || '',
      isLiveStream: sch.isLiveStream ?? true,
      streamUrl: sch.streamUrl || '',
    });
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting.current || isSaving) return;
    setFormError('');
    if (referencesLoading || referencesError) return setFormError('Data lokasi dan program belum siap. Muat ulang pilihan sebelum menyimpan.');
    const venueId = formData.venueId || availableVenues[0]?.id;
    if (!venueId) return setFormError('Tambahkan lokasi majelis terlebih dahulu sebelum membuat jadwal.');
    if (!availableVenues.some(item => item.id === venueId)) return setFormError('Pilih lokasi aktif yang tersedia.');
    if (formData.programId && !programNames.has(formData.programId)) return setFormError('Program tidak tersedia. Pilih program yang masih aktif atau agenda umum.');
    if (formData.status !== 'Rutin' && !formData.statusReason.trim()) return setFormError('Berikan alasan perubahan untuk peserta.');
    if (!formData.title.trim()) return setFormError('Judul kajian wajib diisi.');
    if (!formData.speaker.trim()) return setFormError('Nama pemateri wajib diisi.');
    if (!validAgendaDate(formData.date)) return setFormError('Masukkan tanggal yang valid.');
    if (formData.endTime && (!formData.startTime || formData.endTime <= formData.startTime)) {
      return setFormError('Waktu selesai harus setelah waktu mulai pada hari yang sama.');
    }
    const streamUrl = streamUrlForMode(streamLinkMode, formData.streamUrl);
    if (formData.isLiveStream && !isSafeStreamUrl(streamUrl)) return setFormError('Masukkan tautan siaran HTTP atau HTTPS yang valid.');
    submitting.current = true;
    const values = {
      ...formData, venueId, programId: formData.programId || null,
      day: weekday(formData.date), title: formData.title.trim(), speaker: formData.speaker.trim(),
      statusReason: formData.status === 'Rutin' ? '' : formData.statusReason.trim(),
      streamUrl: isSafeStreamUrl(streamUrl) ? streamUrl : '',
    };
    const options = {
      onSuccess: () => {
        setIsModalOpen(false);
        if (programFilter && programFilter !== values.programId) setParams({});
        if (!editingSchedule) { setQuery(''); setStatusFilter('all'); }
        setFeedback({ type: 'success' as const, message: editingSchedule ? 'Perubahan jadwal berhasil disimpan.' : 'Jadwal kajian berhasil dibuat.' });
      },
      onError: (error: unknown) => setFormError(getErrorMessage(error, 'Jadwal belum dapat disimpan. Periksa isian dan coba lagi.')),
      onSettled: () => { submitting.current = false; },
    };

    if (editingSchedule) {
      updateSchedule(
        {
          resource: 'schedules',
          id: editingSchedule.id,
          values,
        },
        options
      );
    } else {
      createSchedule(
        {
          resource: 'schedules',
          values,
        },
        options
      );
    }
  };

  const handleDelete = (id: string) => {
    if (isSaving) return;
    const agenda = schedulesList.find(item => item.id === id);
    if (confirm('Hapus jadwal “' + agenda?.title + '” pada ' + agendaDateText(agenda?.date || '') + '?')) {
      deleteSchedule(
        {
          resource: 'schedules',
          id,
        },
        {
          onSuccess: () => setFeedback({ type: 'success', message: 'Jadwal berhasil dihapus.' }),
          onError: error => setFeedback({ type: 'error', message: getErrorMessage(error, 'Jadwal belum dapat dihapus.') }),
        }
      );
    }
  };

  const getStatusBadge = (status: ScheduleItem['status']) => {
    switch (status) {
      case 'Dibatalkan':
        return <Badge variant="destructive" dot>Dibatalkan</Badge>;
      case 'Diundur':
        return <Badge variant="warning" dot>Diundur</Badge>;
      case 'Pindah Lokasi':
        return <Badge variant="warning" dot>Pindah Lokasi</Badge>;
      default:
        return <Badge variant="success" dot>Sesuai jadwal</Badge>;
    }
  };

  return (
    <div className="space-y-8">
      {feedback && <div role={feedback.type === 'error' ? 'alert' : 'status'} className={`rounded-xl border p-4 text-sm ${feedback.type === 'error' ? 'border-red-200 bg-red-50 text-red-800' : 'border-emerald-200 bg-emerald-50 text-emerald-900'}`}>{feedback.message}</div>}
      {programFilter && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">Jadwal program: {programsList.find(program => program.id === programFilter)?.title || 'program terpilih'}. <Link className="ml-2 min-h-11 underline" to="/admin/schedules">Lihat semua jadwal</Link></div>}
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <Badge variant="emerald">Penyelenggaraan</Badge>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">Pengelolaan Jadwal Kajian</h1>
          <p className="text-xs text-slate-500">Hubungkan agenda ke program dan lokasi, lalu publikasikan perubahan ke website serta portal peserta.</p>
        </div>

        <Button
          disabled={canWriteContent === false} onClick={handleOpenCreateModal}
          size="sm"
          className="bg-emerald-700 hover:bg-emerald-800 text-white min-h-[44px] px-4"
        >
          <Plus className="h-4 w-4 mr-1.5" /> Tambah Jadwal Baru
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-2 xl:grid-cols-4">{[
        ['Total agenda', scopedSchedules.length],
        ['Sesuai jadwal', scopedSchedules.filter((item) => item.status === 'Rutin').length],
        ['Ada perubahan', scopedSchedules.filter((item) => item.status !== 'Rutin').length],
        ['Siaran live', scopedSchedules.filter((item) => item.isLiveStream).length],
      ].map(([label, value]) => <div key={label} className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-2.5 sm:p-4"><p className="text-xs font-semibold text-slate-500">{label}</p><p className="mt-1 text-lg sm:mt-2 sm:text-2xl font-bold text-slate-900">{isLoading ? '—' : value}</p></div>)}</div>

      <Card className="bg-white border-slate-200 text-slate-900">
        <CardHeader className="border-b border-slate-200">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0 flex-1 basis-48">
              <CardTitle className="text-slate-900 text-base">Daftar Jadwal Kajian</CardTitle>
              <CardDescription className="text-slate-500">{settings?.showPublicSchedule === false ? 'Jadwal publik dinonaktifkan di pengaturan sistem.' : 'Perubahan jadwal dapat dilihat oleh peserta dan pengunjung.'}</CardDescription>
            </div>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => { void refetch(); void venuesQuery.refetch(); void programsQuery.refetch(); }}
              disabled={schedulesQuery.isFetching}
              className="shrink-0 whitespace-nowrap text-slate-500 hover:text-slate-900"
            >
              <RefreshCw className="h-3.5 w-3.5 mr-1" /> Segarkan
            </Button>
          </div>
        </CardHeader>

        <CardContent className="p-4 sm:p-6">
          {schedulesQuery.isFetching && !isLoading && <DataLoading compact label="Memperbarui jadwal… Data sebelumnya tetap ditampilkan." />}
          <div className="mb-5 flex flex-col gap-3 sm:flex-row"><label className="relative flex-1"><span className="sr-only">Cari jadwal</span><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" /><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari agenda, pemateri, atau lokasi…" className="min-h-11 w-full rounded-lg border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm text-slate-900 outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-500/20" /></label><select aria-label="Filter status jadwal" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)} className="min-h-11 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 outline-none focus:border-emerald-400"><option value="all">Semua status</option><option value="Rutin">Sesuai jadwal</option><option value="Diundur">Diundur</option><option value="Pindah Lokasi">Pindah lokasi</option><option value="Dibatalkan">Dibatalkan</option></select>{settings?.showPublicSchedule === false ? canManageSettings === false ? null : <Link className="portal-button" to="/admin/settings">Atur publikasi</Link> : <Link to="/schedules" target="_blank" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 text-xs font-bold text-slate-800 hover:bg-slate-200"><ExternalLink className="h-4 w-4" /> Lihat publik</Link>}</div>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 text-sm">
            <label className="min-w-0 max-w-full font-semibold">Program
              <select value={programFilter} className="mt-1 block min-h-11 w-full max-w-sm rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal"
                disabled={programsQuery.isLoading || programsQuery.isError}
                onChange={event => setParams(event.target.value ? { programId: event.target.value } : {}, { preventScrollReset: true })}>
                <option value="">Semua program</option>
                {programsList.map(program => <option key={program.id} value={program.id}>{program.title}</option>)}
              </select>
            </label>
            {!isLoading && !isError && <p role="status" className="text-slate-600">{filteredSchedules.length} dari {scopedSchedules.length} agenda</p>}
          </div>
          {referencesError && <ErrorAlert message="Sebagian data program atau lokasi belum dimuat. Hasil pencarian mungkin belum lengkap." onRetry={() => { void programsQuery.refetch(); void venuesQuery.refetch(); }}/>}

          {isLoading ? (
            <LoadingSkeleton count={3} />
          ) : isError ? (
            <ErrorAlert
              message={getErrorMessage(schedulesQuery.error, 'Gagal mengambil data jadwal dari server.')}
              onRetry={() => refetch()}
            />
          ) : !filteredSchedules.length && (query.trim() || statusFilter !== 'all') ? (
            <EmptyState title="Tidak ada jadwal yang cocok" description="Gunakan kata kunci atau status lain."
              actionText="Hapus filter" onAction={() => { setQuery(''); setStatusFilter('all'); }} />
          ) : filteredSchedules.length === 0 ? (
            <EmptyState
              title="Belum Ada Jadwal Kajian"
              description="Klik 'Tambah Jadwal Baru' untuk menjadwalkan agenda majelis taklim."
              actionText={canWriteContent === false ? undefined : "Tambah Jadwal Baru"}
              onAction={handleOpenCreateModal}
            />
          ) : (
            <>
              {/* Desktop Table View */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-semibold">
                    <tr>
                      <th className="p-3">Judul Kajian</th>
                      <th className="p-3">Hari & Tanggal</th>
                      <th className="p-3">Waktu</th>
                      <th className="p-3">Pemateri</th>
                      <th className="p-3">Status Agenda</th>
                      <th className="p-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredSchedules.map((sch: ScheduleItem) => (
                      <tr key={sch.id} className="hover:bg-slate-50 hover:bg-slate-100">
                        <td className="p-3 font-semibold text-slate-900">
                          <div className="flex items-center gap-2">
                            <Calendar className="h-4 w-4 text-emerald-600 shrink-0" />
                            <div>
                              <span className="[overflow-wrap:anywhere]">{sch.title}</span>
                              <p className="mt-1 font-normal text-slate-600">{venueNames.get(sch.venueId) || 'Lokasi belum tersedia'}</p>
                              {sch.programId && <Link className="font-semibold text-emerald-800 hover:underline" to={'/admin/programs/' + sch.programId}>{programNames.get(sch.programId) || 'Lihat program'}</Link>}
                              {sch.statusReason && (
                                <p className="text-[11px] font-normal text-amber-700 flex items-center gap-1 mt-0.5">
                                  <AlertTriangle className="h-3 w-3 shrink-0" />
                                  <span>{sch.statusReason}</span>
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="p-3 text-slate-700">{agendaDateText(sch.date)}</td>
                        <td className="p-3 tabular-nums text-emerald-800">{agendaTimeText(sch)}</td>
                        <td className="p-3 text-slate-700">{sch.speaker}</td>
                        <td className="p-3">{getStatusBadge(sch.status)}</td>
                        <td className="p-3 text-right space-x-2">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={canWriteContent === false} onClick={() => handleOpenEditModal(sch)}
                            className="border-slate-200 text-slate-700 hover:bg-slate-200"
                          >
                            <Edit3 className="h-3.5 w-3.5 mr-1" /> Edit Status
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDelete(sch.id)}
                            aria-label={`Hapus ${sch.title}`}
                            disabled={isSaving || canPublishContent === false}
                            className="text-rose-700 hover:text-rose-900 hover:bg-rose-50"
                          >
                            <Trash2 className="mr-1 h-3.5 w-3.5" /> Hapus
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card View */}
              <div className="block md:hidden space-y-4">
                {filteredSchedules.map((sch: ScheduleItem) => (
                  <div key={sch.id} className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3 [overflow-wrap:anywhere]">
                    <div className="flex items-start justify-between">
                      <h3 className="font-bold text-slate-900 text-sm">{sch.title}</h3>
                      {getStatusBadge(sch.status)}
                    </div>
                    <p className="text-xs text-slate-600">{agendaDateText(sch.date)} · {agendaTimeText(sch)}</p>
                    <p className="text-sm text-slate-700">{sch.speaker} · {venueNames.get(sch.venueId) || 'Lokasi belum tersedia'}</p>
                    {sch.programId && <Link className="inline-flex min-h-11 items-center text-sm font-semibold text-emerald-800 hover:underline" to={'/admin/programs/' + sch.programId}>{programNames.get(sch.programId) || 'Lihat program'}</Link>}

                    {sch.statusReason && (
                      <div className="rounded-lg bg-amber-50 border border-amber-300 p-2.5 text-xs text-amber-900 flex items-start gap-2">
                        <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
                        <span><strong>Alasan Perubahan:</strong> {sch.statusReason}</span>
                      </div>
                    )}

                    <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-3">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={canWriteContent === false} onClick={() => handleOpenEditModal(sch)}
                        className="border-slate-200 text-slate-700 min-h-[44px]"
                      >
                        Edit Status
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDelete(sch.id)}
                        disabled={isSaving}
                        aria-label={`Hapus ${sch.title}`}
                        className="text-rose-700 min-h-[44px]"
                      >
                        Hapus
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Modal Form Create/Edit */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 sm:p-6 overflow-y-auto backdrop-blur-sm">
          <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="schedule-heading" className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl my-auto relative flex flex-col max-h-[92dvh]">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 shrink-0">
              <h3 id="schedule-heading" className="text-lg font-bold text-slate-900">
                {editingSchedule ? 'Edit Jadwal Kajian' : 'Tambah Jadwal Baru'}
              </h3>
              <button aria-label="Tutup formulir jadwal" disabled={isSaving} onClick={closeDialog} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="overflow-y-auto p-4 sm:p-6 custom-scrollbar">
              <form id="schedule-form" aria-label="Formulir jadwal kajian" onChange={() => setDirty(true)} onSubmit={handleSubmit} aria-busy={isSaving} className="space-y-8">
                {formError && <p role="alert" tabIndex={-1} ref={errorRef} className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{formError}</p>}
                {referencesLoading && <DataLoading compact label="Memuat pilihan lokasi dan program…" />}
                {referencesError && <ErrorAlert message="Pilihan lokasi atau program gagal dimuat. Isian Anda tetap tersimpan di formulir." onRetry={() => { void venuesQuery.refetch(); void programsQuery.refetch(); }} />}
                {!venuesQuery.isLoading && !venuesQuery.isError && availableVenues.length === 0 && <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Belum ada lokasi majelis aktif. <Link to="/admin/venues" target="_blank" className="underline">Tambahkan lokasi terlebih dahulu</Link>.</p>}
                
                {/* Informasi Kajian */}
                <section>
                  <h4 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 text-xs">1</span>
                    Informasi Kajian
                  </h4>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2 space-y-1.5">
                      <label htmlFor="schedule-title" className="text-xs font-semibold text-slate-700">Judul kajian *</label>
                      <input id="schedule-title"
                        type="text"
                        aria-label="Judul kajian"
                        required
                        value={formData.title}
                        onChange={(e) => setFormData((prev) => ({ ...prev, title: e.target.value }))}
                        placeholder="Contoh Kajian Rutin Bulughul Maram"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none transition-shadow"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="schedule-type" className="text-xs font-semibold text-slate-700">Tipe agenda *</label>
                      <select id="schedule-type" required
                        value={formData.type}
                        onChange={(e) => setFormData((prev) => ({ ...prev, type: e.target.value as ScheduleItem['type'] }))}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none transition-shadow"
                      >
                        <option value="Rutin">Kajian Rutin</option>
                        <option value="Tematik">Kajian Tematik</option>
                        <option value="Special">Acara Khusus / Tabligh Akbar</option>
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="schedule-category" className="text-xs font-semibold text-slate-700">Kategori topik</label>
                      <input id="schedule-category"
                        type="text"
                        value={formData.category}
                        onChange={(e) => setFormData((prev) => ({ ...prev, category: e.target.value }))}
                        placeholder="Fiqih atau Aqidah"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none transition-shadow"
                      />
                    </div>

                    <div className="sm:col-span-2 space-y-1.5">
                      <label htmlFor="schedule-speaker" className="text-xs font-semibold text-slate-700">Pemateri *</label>
                      <input id="schedule-speaker" required value={formData.speaker}
                        onChange={event => setFormData({ ...formData, speaker: event.target.value })}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" />
                    </div>
                    <div className="sm:col-span-2 space-y-1.5">
                      <label htmlFor="schedule-program" className="text-xs font-semibold text-slate-700">Program terkait</label>
                      <select id="schedule-program"
                        aria-label="Program terkait"
                        value={formData.programId}
                        onChange={(event) => setFormData((previous) => ({ ...previous, programId: event.target.value }))}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none transition-shadow"
                      >
                        <option value="">Agenda umum</option>
                        {programsList.map((program) => (
                          <option key={program.id} value={program.id}>{program.title}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </section>

                <hr className="border-slate-100" />

                {/* Pelaksanaan */}
                <section>
                  <h4 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 text-xs">2</span>
                    Waktu & Tempat Pelaksanaan
                  </h4>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label htmlFor="schedule-date" className="text-xs font-semibold text-slate-700">Tanggal *</label>
                      <input id="schedule-date"
                        type="date"
                        required
                        value={formData.date}
                        onChange={event => setFormData({ ...formData, date: event.target.value })}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none transition-shadow"
                      />
                    </div>
                    
                    <div className="space-y-1.5">
                      <label htmlFor="schedule-day" className="text-xs font-semibold text-slate-700">Hari</label>
                      <input id="schedule-day" readOnly value={weekday(formData.date)} className="w-full rounded-lg bg-stone-100 px-3 py-2.5 text-sm" />
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="schedule-start" className="text-xs font-semibold text-slate-700">Waktu mulai</label>
                      <input id="schedule-start"
                        type="time"
                        value={formData.startTime}
                        onChange={(e) => setFormData((prev) => ({ ...prev, startTime: e.target.value }))}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none transition-shadow"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="schedule-end" className="text-xs font-semibold text-slate-700">Waktu selesai</label>
                      <input id="schedule-end"
                        type="time"
                        value={formData.endTime}
                        onChange={(e) => setFormData((prev) => ({ ...prev, endTime: e.target.value }))}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none transition-shadow"
                      />
                    </div>

                    <div className="sm:col-span-2 space-y-1.5">
                      <label htmlFor="schedule-timezone" className="text-xs font-semibold text-slate-700">Zona waktu</label>
                      <select id="schedule-timezone" value={formData.timezone} onChange={event => setFormData({ ...formData, timezone: event.target.value })}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm">
                        {agendaZones.map(zone => <option key={zone.id} value={zone.id}>{zone.label} · {zone.id}</option>)}
                        {!agendaZones.some(zone => zone.id === formData.timezone) && <option>{formData.timezone}</option>}
                      </select>
                    </div>
                    <div className="sm:col-span-2 space-y-1.5">
                      <label htmlFor="schedule-venue" className="text-xs font-semibold text-slate-700">Lokasi majelis *</label>
                      <select id="schedule-venue"
                        required
                        aria-label="Lokasi majelis"
                        value={formData.venueId}
                        onChange={(e) => setFormData((prev) => ({ ...prev, venueId: e.target.value }))}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none transition-shadow"
                      >
                        <option value="" disabled>Pilih lokasi majelis...</option>
                        {availableVenues.map((v: VenueItem) => (
                          <option key={v.id} value={v.id}>{v.name}{v.status === 'inactive' ? ' (nonaktif)' : ''}</option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-2 mt-2 rounded-xl border border-emerald-100 bg-emerald-50/50 p-4">
                      <label className="flex items-start gap-3 cursor-pointer">
                        <div className="flex h-5 items-center">
                          <input
                            type="checkbox"
                            checked={formData.isLiveStream}
                            onChange={(e) => setFormData((prev) => ({ ...prev, isLiveStream: e.target.checked }))}
                            className="h-4 w-4 rounded border-slate-300 bg-white text-emerald-600 focus:ring-2 focus:ring-emerald-500/30"
                          />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-slate-900">Siaran Langsung (Live Streaming)</p>
                          <p className="text-xs text-slate-500">Tandai jika kajian ini disiarkan secara online.</p>
                        </div>
                      </label>
                      
                      {formData.isLiveStream && (
                        <div className="mt-3 space-y-3 sm:pl-7">
                          <div className="space-y-1.5">
                            <label htmlFor="schedule-stream-mode" className="text-xs font-semibold text-slate-700">Mode tautan siaran</label>
                            <select id="schedule-stream-mode" value={streamLinkMode} onChange={event => setStreamLinkMode(event.target.value as StreamLinkMode)} className="min-h-11 w-full rounded-lg border border-emerald-200 bg-white px-3 py-2 text-sm text-slate-900">
                              <option value="auto-streams">Otomatis — Daftar siaran channel</option>
                              <option value="auto-live">Otomatis — Siaran langsung channel</option>
                              <option value="manual">Manual — Tautan khusus</option>
                            </select>
                          </div>
                          <p className="text-xs leading-5 text-slate-600">{streamLinkMode === 'manual' ? 'Isi tautan video atau siaran khusus. Tautan manual tidak akan diganti otomatis.' : 'Tautan otomatis menggunakan Tarbiyah Sunnah Channel (@TarbiyahSunnahChannel).'}</p>
                          {isSafeStreamUrl(streamUrlForMode(streamLinkMode, formData.streamUrl)) && <a href={streamUrlForMode(streamLinkMode, formData.streamUrl)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 text-xs font-semibold text-emerald-800 underline underline-offset-4">Pratinjau tautan <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /></a>}
                          <label htmlFor="schedule-stream-url" className="block text-xs font-semibold text-slate-700">Tautan siaran</label>
                          <input
                            id="schedule-stream-url"
                            type="url"
                            required={streamLinkMode === 'manual'}
                            readOnly={streamLinkMode !== 'manual'}
                            value={streamUrlForMode(streamLinkMode, formData.streamUrl)}
                            onChange={(e) => setFormData((prev) => ({ ...prev, streamUrl: e.target.value }))}
                            placeholder="https://www.youtube.com/watch?v=..."
                            className="w-full rounded-lg border border-emerald-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none transition-shadow"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </section>

                <hr className="border-slate-100" />

                {/* Status Keberlangsungan */}
                <section>
                  <h4 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 text-xs">3</span>
                    Status Jadwal
                  </h4>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-4">
                    <div className="space-y-1.5">
                      <label htmlFor="schedule-status" className="text-xs font-semibold text-slate-700">Status saat ini</label>
                      <select id="schedule-status"
                        value={formData.status}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            status: e.target.value as ScheduleItem['status'],
                            statusReason: e.target.value === 'Rutin' ? '' : prev.statusReason
                          }))
                        }
                        className={`w-full rounded-lg border px-3 py-2.5 text-sm font-medium focus:ring-1 focus:outline-none transition-shadow ${
                          formData.status === 'Rutin' 
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800 focus:border-emerald-500 focus:ring-emerald-500' 
                            : 'border-amber-200 bg-amber-50 text-amber-900 focus:border-amber-500 focus:ring-amber-500'
                        }`}
                      >
                        <option value="Rutin">Sesuai jadwal</option>
                        <option value="Dibatalkan">Dibatalkan</option>
                        <option value="Diundur">Diundur</option>
                        <option value="Pindah Lokasi">Pindah lokasi</option>
                      </select>
                    </div>

                    {formData.status !== 'Rutin' && (
                      <div className="space-y-1.5 animate-in fade-in slide-in-from-top-2">
                        <label htmlFor="schedule-reason" className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                          Alasan perubahan *
                        </label>
                        <textarea id="schedule-reason"
                          rows={2}
                          required
                          value={formData.statusReason}
                          onChange={(e) => setFormData((prev) => ({ ...prev, statusReason: e.target.value }))}
                          placeholder="Berikan alasan untuk jamaah (contoh: Ustadz berhalangan hadir...)"
                          className="w-full rounded-lg border border-amber-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-500 focus:ring-1 focus:ring-amber-500 focus:outline-none transition-shadow"
                        />
                      </div>
                    )}
                  </div>
                </section>
              </form>
            </div>
            
            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 p-3 sm:px-6 shrink-0 bg-slate-50 rounded-b-2xl">
              <Button
                type="button"
                variant="outline"
                onClick={closeDialog}
                disabled={isSaving}
                className="text-slate-700 bg-white hover:bg-slate-50 min-h-[44px]"
              >
                Batal
              </Button>
              <Button
                type="submit"
                form="schedule-form"
                disabled={isSaving || referencesLoading || referencesError || availableVenues.length === 0}
                className="bg-emerald-700 hover:bg-emerald-800 text-white min-h-[44px] px-3 font-semibold shadow-sm"
              >
                {isSaving ? 'Menyimpan...' : (editingSchedule ? 'Simpan Perubahan' : 'Buat Jadwal')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
