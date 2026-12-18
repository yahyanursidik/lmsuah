import { useAdminAccess } from './components/admin-access';
import { isWebLink } from '../../../shared/web-link';
import { AppImage } from '@/components/ui/AppImage';
import { useState } from 'react';
import { useDialog } from '@/components/ui/useDialog';
import { useUploadsPending } from '../../lib/media-upload-state';
import { ImageUrlField } from '@/components/ui/ImageUrlField';
import { getVenueFallbackImage, normalizeImageSource } from '@/lib/image-source';
import { getErrorMessage } from '@/lib/error-message';
import { useList, useCreate, useUpdate, useDelete } from '@refinedev/core';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { LoadingSkeleton, EmptyState, ErrorAlert } from '@/components/public/UIStates';
import { Plus, Edit3, Trash2, MapPin, RefreshCw, X, ExternalLink, Search } from 'lucide-react';

interface VenueItem {
  id: string;
  slug: string;
  name: string;
  address: string;
  city: string;
  district?: string;
  province?: string;
  googleMapsUrl?: string;
  capacity?: string;
  phone?: string;
  image?: string | null;
  status: 'active' | 'inactive';
}

export function AdminVenuesPage() {
  const { canWriteContent, canPublishContent } = useAdminAccess();
  const uploading = useUploadsPending();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingVenue, setEditingVenue] = useState<VenueItem | null>(null);
  const [query, setQuery] = useState('');
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');
  const [manualSlug, setManualSlug] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | VenueItem['status']>('all');

  const [formData, setFormData] = useState({
    name: '',
    slug: '',
    address: '',
    city: 'Kota Bandung',
    district: '',
    googleMapsUrl: '',
    capacity: '',
    phone: '',
    image: '',
    status: 'active' as 'active' | 'inactive',
  });

  const { query: listQuery, result: listResult } = useList<VenueItem>({
    resource: 'venues',
    pagination: { mode: 'off' },
  });

  const venuesList = listResult?.data || [];
  const filteredVenues = venuesList.filter((venue) => {
    const matchesQuery = [venue.name, venue.address, venue.city, venue.district].some((value) => value?.toLowerCase().includes(query.trim().toLowerCase()));
    return matchesQuery && (statusFilter === 'all' || venue.status === statusFilter);
  });
  const isLoading = listQuery.isLoading;
  const isError = listQuery.isError;
  const refetch = listQuery.refetch;

  const { mutate: createVenue, mutation: createMutation } = useCreate();
  const { mutate: updateVenue, mutation: updateMutation } = useUpdate();
  const { mutate: deleteVenue, mutation: deleteMutation } = useDelete();

  const isSaving = createMutation?.isPending || updateMutation?.isPending || deleteMutation?.isPending || uploading;
  const [dirty, setDirty] = useState(false);
  const { ref: dialogRef, close: closeDialog } = useDialog({ open: isModalOpen, pending: isSaving, dirty, onClose: () => setIsModalOpen(false) });

  const handleOpenCreateModal = () => {
    setDirty(false);
    setManualSlug(false);
    setNotice('');
    setDeleteError('');
    setFormError('');
    setEditingVenue(null);
    setFormData({
      name: '',
      slug: '',
      address: '',
      city: 'Kota Bandung',
      district: '',
      googleMapsUrl: '',
      capacity: '',
      phone: '',
      image: '',
      status: 'active',
    });
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (v: VenueItem) => {
    setDirty(false);
    setManualSlug(false);
    setNotice('');
    setDeleteError('');
    setFormError('');
    setEditingVenue(v);
    setFormData({
      name: v.name,
      slug: v.slug,
      address: v.address,
      city: v.city,
      district: v.district || '',
      googleMapsUrl: v.googleMapsUrl || '',
      capacity: v.capacity || '',
      phone: v.phone || '',
      image: v.image || '',
      status: v.status,
    });
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setFormError('');
    if (!formData.name.trim() || !formData.address.trim() || !formData.city.trim()) {
      setFormError('Lengkapi nama, alamat, dan kota lokasi majelis.');
      return;
    }
    if (formData.googleMapsUrl.trim() && !isWebLink(formData.googleMapsUrl)) {
      setFormError('Gunakan tautan peta HTTP atau HTTPS yang valid.');
      return;
    }
    const values = { ...formData, name: formData.name.trim(), address: formData.address.trim(), city: formData.city.trim() };
    if (formData.image.trim() && !normalizeImageSource(formData.image)) {
      setFormError('URL gambar tidak valid. Gunakan HTTP/HTTPS atau jalur lokal.');
      return;
    }

    if (editingVenue) {
      updateVenue(
        {
          resource: 'venues',
          id: editingVenue.id,
          values,
        },
        {
          onSuccess: () => {
            setIsModalOpen(false);
            setNotice('Lokasi “' + values.name + '” berhasil disimpan.');
            if (!editingVenue) { setQuery(''); setStatusFilter('all'); }
            void refetch();
          },
          onError: error => setFormError(getErrorMessage(error, 'Lokasi gagal disimpan. Silakan coba lagi.')),
        }
      );
    } else {
      createVenue(
        {
          resource: 'venues',
          values,
        },
        {
          onSuccess: () => {
            setIsModalOpen(false);
            setNotice('Lokasi “' + values.name + '” berhasil disimpan.');
            if (!editingVenue) { setQuery(''); setStatusFilter('all'); }
            void refetch();
          },
          onError: error => setFormError(getErrorMessage(error, 'Lokasi gagal disimpan. Silakan coba lagi.')),
        }
      );
    }
  };

  const handleDelete = (id: string) => {
    if (deleteMutation?.isPending) return;
    setDeleteError('');
    setNotice('');
    const location = venuesList.find(item => item.id === id);
    if (confirm('Hapus lokasi “' + location?.name + '”?')) {
      deleteVenue(
        {
          resource: 'venues',
          id,
        },
        {
          onSuccess: () => { setNotice('Lokasi berhasil dihapus.'); void refetch(); },
          onError: error => setDeleteError(getErrorMessage(error, 'Lokasi gagal dihapus.')),
        }
      );
    }
  };

  return (
    <div className="space-y-8">
      {notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p>}
      {deleteError && <p role="alert" className="rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm text-rose-800">{deleteError}</p>}
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <Badge variant="emerald">Penyelenggaraan</Badge>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">Pengelolaan Lokasi Majelis</h1>
          <p className="text-xs text-slate-500">Satu data lokasi untuk jadwal admin, website utama, dan portal peserta.</p>
        </div>

        <Button
          disabled={canWriteContent === false} onClick={handleOpenCreateModal}
          size="sm"
          className="bg-emerald-700 hover:bg-emerald-800 text-white min-h-[44px] px-4"
        >
          <Plus className="h-4 w-4 mr-1.5" /> Tambah Lokasi Baru
        </Button>
      </div>

      <div className="grid grid-cols-3 gap-2 sm:gap-3">{[
        ['Total lokasi', venuesList.length],
        ['Aktif', venuesList.filter((venue) => venue.status === 'active').length],
        ['Nonaktif', venuesList.filter((venue) => venue.status === 'inactive').length],
      ].map(([label, value]) => <div key={label} className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-2.5 sm:p-4"><p className="text-xs font-semibold text-slate-500">{label}</p><p className="mt-1 text-lg sm:mt-2 sm:text-2xl font-bold text-slate-900">{isLoading ? '—' : value}</p></div>)}</div>

      <Card className="bg-white border-slate-200 text-slate-900">
        <CardHeader className="border-b border-slate-200">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0 flex-1 basis-48">
              <CardTitle className="text-slate-900 text-base">Daftar Lokasi Majelis</CardTitle>
              <CardDescription className="text-slate-500">Cari, periksa status, lalu buka tampilan publik.</CardDescription>
            </div>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => refetch()}
              className="shrink-0 whitespace-nowrap text-slate-500 hover:text-slate-900"
            >
              <RefreshCw className="h-3.5 w-3.5 mr-1" /> Segarkan
            </Button>
          </div>
        </CardHeader>

        <CardContent className="p-4 sm:p-6">
          <div className="mb-5 flex flex-col gap-3 sm:flex-row"><label className="relative flex-1"><span className="sr-only">Cari lokasi</span><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari nama, alamat, atau kota…" className="min-h-11 w-full rounded-lg border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm text-slate-900 outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-500/20" /></label><select aria-label="Filter status lokasi" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)} className="min-h-11 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 outline-none focus:border-emerald-400"><option value="all">Semua status</option><option value="active">Aktif</option><option value="inactive">Nonaktif</option></select></div>
          {isLoading ? (
            <LoadingSkeleton count={2} />
          ) : isError ? (
            <ErrorAlert
              message="Gagal mengambil data lokasi dari server."
              onRetry={() => refetch()}
            />
          ) : !filteredVenues.length && (query.trim() || statusFilter !== 'all') ? (
            <EmptyState title="Tidak ada lokasi yang cocok" description="Gunakan nama, kota, atau status lain."
              actionText="Hapus filter" onAction={() => { setQuery(''); setStatusFilter('all'); }} />
          ) : filteredVenues.length === 0 ? (
            <EmptyState
              title="Belum Ada Lokasi Majelis"
              description="Klik 'Tambah Lokasi Baru' untuk memasukkan lokasi majelis masjid."
              actionText={canWriteContent === false ? undefined : "Tambah Lokasi Baru"}
              onAction={handleOpenCreateModal}
            />
          ) : (
            <>
              {/* Desktop Table View */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-semibold">
                    <tr>
                      <th className="p-3">Nama Masjid/Lokasi</th>
                      <th className="p-3">Alamat</th>
                      <th className="p-3">Kota</th>
                      <th className="p-3">Google Maps</th>
                      <th className="p-3">Status</th>
                      <th className="p-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredVenues.map((v: VenueItem) => (
                      <tr key={v.id} className="hover:bg-slate-50 hover:bg-slate-100">
                        <td className="p-3 font-semibold text-slate-900">
                          <div className="flex items-center gap-2">
                            {v.image ? <AppImage src={v.image} alt="" className="size-11 shrink-0 rounded-lg object-cover" /> : <MapPin className="h-5 w-5 shrink-0 text-emerald-800" />}
                            <span>{v.name}</span>
                          </div>
                        </td>
                        <td className="p-3 text-slate-600 max-w-xs [overflow-wrap:anywhere]">{v.address}</td>
                        <td className="p-3 text-slate-700">{v.city}</td>
                        <td className="p-3">
                          {v.googleMapsUrl && isWebLink(v.googleMapsUrl) ? (
                            <a
                              href={v.googleMapsUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-emerald-600 hover:underline flex items-center gap-1"
                            >
                              Peta <ExternalLink className="h-3 w-3" />
                            </a>
                          ) : (
                            <span className="text-slate-500">-</span>
                          )}
                        </td>
                        <td className="p-3">
                          <Badge variant={v.status === 'active' ? 'success' : 'warning'} dot>
                            {v.status === 'active' ? 'Aktif' : 'Nonaktif'}
                          </Badge>
                        </td>
                        <td className="p-3 text-right space-x-2">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={canWriteContent === false} onClick={() => handleOpenEditModal(v)}
                            className="border-slate-200 text-slate-700 hover:bg-slate-200"
                          >
                            <Edit3 className="h-3.5 w-3.5 mr-1" /> Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDelete(v.id)}
                            aria-label={`Hapus ${v.name}`}
                            disabled={canPublishContent === false || deleteMutation?.isPending}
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
                {filteredVenues.map((v: VenueItem) => (
                  <div key={v.id} className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2">
                        {v.image ? <AppImage src={v.image} alt="" className="size-11 shrink-0 rounded-lg object-cover" /> : <MapPin className="h-5 w-5 shrink-0 text-emerald-800" />}
                        <h3 className="font-bold text-slate-900 text-sm">{v.name}</h3>
                      </div>
                      <Badge variant={v.status === 'active' ? 'success' : 'warning'} dot>
                        {v.status === 'active' ? 'Aktif' : 'Nonaktif'}
                      </Badge>
                    </div>
                    <p className="text-sm text-slate-600 [overflow-wrap:anywhere]">{v.address}, {v.city}</p>
                    {v.googleMapsUrl && isWebLink(v.googleMapsUrl) && <a href={v.googleMapsUrl} target="_blank" rel="noreferrer"
                      className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-emerald-800">Buka peta <ExternalLink size={15}/></a>}
                    <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-3">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={canWriteContent === false} onClick={() => handleOpenEditModal(v)}
                        className="border-slate-200 text-slate-700 min-h-[44px]"
                      >
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDelete(v.id)}
                        aria-label={`Hapus ${v.name}`}
                        disabled={canPublishContent === false || deleteMutation?.isPending}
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 overflow-y-auto">
          <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="venue-heading" tabIndex={-1}
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 space-y-5 shadow-2xl max-h-[92dvh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 id="venue-heading" className="text-lg font-bold text-slate-900">
                {editingVenue ? 'Edit Lokasi Majelis' : 'Tambah Lokasi Baru'}
              </h3>
              <button aria-label="Tutup formulir lokasi" disabled={isSaving} onClick={closeDialog} className="portal-icon-button">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onChange={() => setDirty(true)} onSubmit={handleSubmit} className="space-y-4">
              {formError && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{formError}</p>}
              <div className="space-y-1">
                <label htmlFor="venue-name" className="text-xs font-semibold text-slate-700">Nama Masjid / Majelis *</label>
                <input id="venue-name"
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => {
                    const name = e.target.value;
                    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
                    setFormData((prev) => ({
                      ...prev,
                      name,
                      slug: editingVenue || manualSlug ? prev.slug : slug,
                    }));
                  }}
                  placeholder="Masjid Umar bin Khattab"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-400 focus:outline-none min-h-[44px]"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="venue-slug" className="text-xs font-semibold text-slate-700">Nama di URL (slug) *</label>
                <input id="venue-slug"
                  type="text"
                  required
                  value={formData.slug}
                  pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
                  title="Gunakan huruf kecil, angka, dan tanda hubung."
                  onChange={(e) => { setManualSlug(Boolean(e.target.value)); setFormData((prev) => ({ ...prev, slug: e.target.value })); }}
                  placeholder="masjid-umar-bin-khattab"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-400 focus:outline-none min-h-[44px]"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="venue-address" className="text-xs font-semibold text-slate-700">Alamat Lengkap *</label>
                <textarea id="venue-address"
                  rows={2}
                  required
                  value={formData.address}
                  onChange={(e) => setFormData((prev) => ({ ...prev, address: e.target.value }))}
                  placeholder="Jl. Selat Karimata No. 12, Komplek Radio Rodja Bandung..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-400 focus:outline-none"
                />
              </div>

              <ImageUrlField value={formData.image} onChange={image => { setFormData(previous => ({ ...previous, image })); setDirty(true); }} fallbackSrc={getVenueFallbackImage({ name: formData.name, slug: formData.slug })} label="URL foto lokasi (opsional)" />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label htmlFor="venue-district" className="text-xs font-semibold text-slate-700">Kecamatan</label>
                  <input id="venue-district"
                    type="text"
                    value={formData.district}
                    onChange={(e) => setFormData((prev) => ({ ...prev, district: e.target.value }))}
                    placeholder="Ujungberung"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-400 focus:outline-none min-h-[44px]"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="venue-city" className="text-xs font-semibold text-slate-700">Kota / Kabupaten *</label>
                  <input id="venue-city"
                    type="text"
                    required
                    value={formData.city}
                    onChange={(e) => setFormData((prev) => ({ ...prev, city: e.target.value }))}
                    placeholder="Kota Bandung"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-400 focus:outline-none min-h-[44px]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="venue-maps" className="text-xs font-semibold text-slate-700">Tautan Google Maps</label>
                <input id="venue-maps"
                  type="url"
                  value={formData.googleMapsUrl}
                  onChange={(e) => setFormData((prev) => ({ ...prev, googleMapsUrl: e.target.value }))}
                  placeholder="https://maps.google.com/?q=..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-400 focus:outline-none min-h-[44px]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label htmlFor="venue-capacity" className="text-xs font-semibold text-slate-700">Kapasitas Jamaah</label>
                  <input id="venue-capacity"
                    type="text"
                    value={formData.capacity}
                    onChange={(e) => setFormData((prev) => ({ ...prev, capacity: e.target.value }))}
                    placeholder="Contoh 1.500 jemaah"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-400 focus:outline-none min-h-[44px]"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="venue-phone" className="text-xs font-semibold text-slate-700">Nomor Telepon / WA</label>
                  <input id="venue-phone"
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => setFormData((prev) => ({ ...prev, phone: e.target.value }))}
                    placeholder="0811-2233-4455"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-400 focus:outline-none min-h-[44px]"
                  />
                </div>
              </div>

              <label className="block text-xs font-semibold text-slate-700">Status lokasi
                <select className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-sm" value={formData.status}
                  onChange={event => setFormData({ ...formData, status: event.target.value as VenueItem['status'] })}>
                  <option value="active">Aktif</option>
                  <option value="inactive">Nonaktif</option>
                </select>
              </label>
              <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={closeDialog}
                  disabled={isSaving}
                  className="text-slate-500 hover:text-slate-900 min-h-[44px]"
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  disabled={isSaving}
                  className="bg-emerald-700 hover:bg-emerald-800 text-white min-h-[44px] px-3"
                >
                  {isSaving ? 'Menyimpan…' : editingVenue ? 'Simpan Perubahan' : 'Buat Lokasi'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
