import React, { useState } from 'react';
import { isWebLink } from '../../../shared/web-link';
import { AppImage } from "../../components/ui/AppImage";
import { useList, useDelete } from '@refinedev/core';
import { Plus, Edit, Trash2, Link as LinkIcon, X } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { AdminAnnouncementForm } from './AdminAnnouncementForm';
import type { Announcement } from '../../types';
import { getErrorMessage } from '../../lib/error-message';
import { useDialog } from '@/components/ui/useDialog';
import { DashboardState } from '@/components/ui/DashboardState';

export const AdminAnnouncementsPage: React.FC = () => {
  const { query: listQuery, result } = useList<Announcement>({
    resource: 'announcements',
    pagination: { mode: 'off' },
    sorters: [{ field: 'createdAt', order: 'desc' }],
  });

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const announcements = (result?.data || []).filter(item =>
    (!status || status === item.status) && [item.title, item.content].some(value => value?.toLowerCase().includes(search.trim().toLowerCase())));
  const isLoading = listQuery?.isLoading;

  const { mutate: deleteMutate, mutation: deleteMutation } = useDelete();
  const [notice, setNotice] = useState('');
  const [deleteError, setDeleteError] = useState('');

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [dirty, setDirty] = useState(false);
  const { ref: dialogRef, close: closeDialog } = useDialog({ open: isFormOpen, dirty, pending, onClose: () => setIsFormOpen(false) });

  const handleCreate = () => {
    setDirty(false);
    setNotice('');
    setDeleteError('');
    setEditingId(null);
    setIsFormOpen(true);
  };

  const handleEdit = (id: string) => {
    setDirty(false);
    setNotice('');
    setDeleteError('');
    setEditingId(id);
    setIsFormOpen(true);
  };

  const handleDelete = (id: string) => {
    if (deleteMutation.isPending) return;
    setDeleteError('');
    setNotice('');
    const item = announcements.find(announcement => announcement.id === id);
    if (window.confirm('Hapus pengumuman “' + item?.title + '”?')) {
      deleteMutate({
        resource: 'announcements',
        id,
      }, { onSuccess: () => { setNotice('Pengumuman dihapus.'); void listQuery.refetch(); }, onError: error => setDeleteError(getErrorMessage(error, 'Pengumuman gagal dihapus.')) });
    }
  };

  return (
    <div className="space-y-6">
      {notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p>}
      {deleteError && <p role="alert" className="rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm text-rose-800">{deleteError}</p>}
      <div className="flex flex-col gap-3 items-start sm:flex-row sm:justify-between sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold text-slate-800">Pengumuman</h1>
          <p className="text-sm text-slate-500">
            Kelola pengumuman yang akan ditampilkan di dashboard peserta
          </p>
        </div>
        <Button onClick={handleCreate} className="flex items-center gap-2">
          <Plus size={16} />
          Buat Pengumuman
        </Button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <label className="flex-1 text-sm font-semibold">Cari pengumuman
          <input type="search" className="mt-1 block w-full rounded-lg border border-stone-300 bg-white px-3 text-sm font-normal"
            value={search} onChange={event => setSearch(event.target.value)} placeholder="Judul atau isi" />
        </label>
        <label className="text-sm font-semibold">Status
          <select className="mt-1 block w-full rounded-lg border border-stone-300 bg-white px-3 text-sm font-normal sm:min-w-44" value={status} onChange={event => setStatus(event.target.value)}>
            <option value="">Semua</option><option value="published">Terbit</option><option value="draft">Draf</option>
          </select>
        </label>
      </div>
      {listQuery?.isError ? <DashboardState error="Pengumuman gagal dimuat." onRetry={() => listQuery.refetch()} busy={listQuery.isFetching} />
      : isLoading ? (
        <DashboardState loading="Memuat pengumuman…" />
      ) : announcements.length === 0 && (search.trim() || status) ? (
        <div className="text-center"><p role="status">Tidak ada pengumuman yang cocok.</p>
          <button type="button" className="portal-button mt-3" onClick={() => { setSearch(''); setStatus(''); }}>Hapus filter</button></div>
      ) : announcements.length === 0 ? (
        <Card className="text-center py-12">
          <p className="text-slate-500">Belum ada pengumuman.</p>
          <Button onClick={handleCreate} variant="outline" className="mt-4">
            Buat Pengumuman Pertama
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {announcements.map((item) => (
            <Card key={item.id} className="flex min-w-0 flex-col h-full [overflow-wrap:anywhere]">
              {item.imageUrl && (
                <div className="h-32 bg-slate-100 rounded-t-lg overflow-hidden border-b border-slate-100">
                  <AppImage src={item.imageUrl} alt={item.title} className="w-full h-full object-cover" />
                </div>
              )}
              <div className="p-5 flex-1 flex flex-col">
                <div className="flex justify-between items-start mb-2 gap-2">
                  <h2 className="font-semibold text-lg text-slate-800 line-clamp-2">{item.title}</h2>
                  <Badge variant={item.status === 'published' ? 'success' : 'secondary'} className="shrink-0">
                    {item.status === 'published' ? 'Terbit' : 'Draf'}
                  </Badge>
                </div>
                
                <p className="text-sm text-slate-600 line-clamp-3 mb-4 flex-1 whitespace-pre-wrap">
                  {item.content}
                </p>

                {item.linkUrl && isWebLink(item.linkUrl) && (
                  <div className="flex items-center gap-1 text-sm text-emerald-600 mb-4">
                    <LinkIcon size={14} />
                    <a href={item.linkUrl} target="_blank" rel="noreferrer" className="truncate max-w-[200px] hover:underline">
                      {item.linkUrl}
                    </a>
                  </div>
                )}
                
                <div className="flex flex-wrap gap-2 justify-between items-center mt-auto pt-4 border-t border-slate-100">
                  <span className="text-xs text-slate-400">
                    {new Date(item.createdAt).toLocaleDateString('id-ID', {
                      day: 'numeric', month: 'short', year: 'numeric'
                    })}
                  </span>
                  <div className="flex gap-2">
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => handleEdit(item.id)}
                      aria-label={`Edit ${item.title}`}
                      title="Edit"
                    >
                      <Edit size={14} className="text-slate-600" />
                    </Button>
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => handleDelete(item.id)}
                      aria-label={`Hapus ${item.title}`}
                      disabled={deleteMutation.isPending}
                      className="border-rose-200 text-rose-800 hover:border-rose-300 hover:bg-rose-50"
                      title="Hapus"
                    >
                      <Trash2 size={14} /> Hapus
                    </Button>
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {isFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="announcement-heading" tabIndex={-1}
            onChange={() => setDirty(true)} className="bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[92dvh] overflow-y-auto">
            <div className="flex justify-between items-center p-4 border-b border-slate-100">
              <h2 id="announcement-heading" className="text-lg font-semibold">{editingId ? 'Edit Pengumuman' : 'Buat Pengumuman Baru'}</h2>
              <button aria-label="Tutup formulir pengumuman" disabled={pending} onClick={closeDialog} className="portal-icon-button">
                <X size={20} />
              </button>
            </div>
            <AdminAnnouncementForm
              key={editingId ?? 'new'}
              id={editingId}
              onDirty={() => setDirty(true)}
              onSuccess={savedStatus => {
                setPending(false);
                setIsFormOpen(false);
                setNotice(savedStatus === 'published' ? 'Pengumuman sudah terbit.' : 'Draf pengumuman disimpan.');
                setStatus('');
                setSearch('');
                void listQuery.refetch();
              }}
              onPending={setPending}
              onCancel={closeDialog}
            />
          </div>
        </div>
      )}
    </div>
  );
};
