import React, { useEffect, useState } from 'react';
import { isWebLink } from '../../../shared/web-link';
import { useUploadsPending } from '../../lib/media-upload-state';
import { useCreate, useUpdate, useOne } from '@refinedev/core';
import { Button } from '../../components/ui/Button';
import { ImageUrlField } from '../../components/ui/ImageUrlField';
import { normalizeImageSource } from '../../lib/image-source';
import { getErrorMessage } from '../../lib/error-message';
import { DashboardState } from '@/components/ui/DashboardState';

interface AdminAnnouncementFormProps {
  id?: string | null;
  onSuccess?: (status: string) => void;
  onDirty?: () => void;
  onCancel?: () => void;
  onPending?: (pending: boolean) => void;
}

export const AdminAnnouncementForm: React.FC<AdminAnnouncementFormProps> = ({ id, onSuccess, onCancel, onPending, onDirty }) => {
  const createMutation = useCreate();
  const uploading = useUploadsPending();
  const updateMutation = useUpdate();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => { onPending?.(isSubmitting || uploading); }, [isSubmitting, uploading, onPending]);
  const { result, query } = useOne({
    resource: 'announcements',
    id: id || '',
    queryOptions: {
      enabled: !!id,
      placeholderData: undefined,
      refetchOnWindowFocus: false,
    },
  });

  const [draft, setFormData] = useState<Record<'title' | 'content' | 'linkUrl' | 'imageUrl' | 'status', string> | null>(null);
  const formData = draft ?? {
    title: result?.title || '',
    content: result?.content || '',
    linkUrl: result?.linkUrl || '',
    imageUrl: result?.imageUrl || '',
    status: result?.status || 'draft',
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || uploading) return;
    setFormError('');
    if (!formData.title.trim() || !formData.content.trim()) return setFormError('Judul dan isi pengumuman wajib diisi.');
    if (formData.linkUrl.trim() && !isWebLink(formData.linkUrl)) return setFormError('Gunakan tautan HTTP atau HTTPS yang valid.');
    if (formData.imageUrl.trim() && !normalizeImageSource(formData.imageUrl)) {
      setFormError('URL gambar tidak valid. Gunakan HTTP/HTTPS atau jalur lokal.');
      return;
    }
    setIsSubmitting(true);
    if (id) {
      updateMutation.mutate({
        resource: 'announcements',
        id,
        values: formData,
      }, {
        onSuccess: () => {
          setIsSubmitting(false);
          onSuccess?.(formData.status);
        },
        onError: error => { setIsSubmitting(false); setFormError(getErrorMessage(error, 'Pengumuman gagal disimpan. Silakan coba lagi.')); }
      });
    } else {
      createMutation.mutate({
        resource: 'announcements',
        values: formData,
      }, {
        onSuccess: () => {
          setIsSubmitting(false);
          onSuccess?.(formData.status);
        },
        onError: error => { setIsSubmitting(false); setFormError(getErrorMessage(error, 'Pengumuman gagal disimpan. Silakan coba lagi.')); }
      });
    }
  };

  if (id && query?.isLoading) return <DashboardState loading="Memuat pengumuman…" />;
  if (id && (!result || query?.isError)) return <DashboardState error="Pengumuman belum dapat dimuat." busy={query?.isFetching} onRetry={() => query.refetch()} />;

  return (
    <form onSubmit={onSubmit} className="p-4">
      <fieldset className="min-w-0 space-y-4" disabled={isSubmitting}>
      {formError && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{formError}</p>}
      <div>
        <label htmlFor="announcement-title" className="block text-sm font-medium text-slate-700 mb-1">Judul Pengumuman</label>
        <input id="announcement-title"
          type="text"
          name="title"
          value={formData.title}
          onChange={handleChange}
          required
          className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
          placeholder="Masukkan judul..."
        />
      </div>

      <div>
        <label htmlFor="announcement-content" className="block text-sm font-medium text-slate-700 mb-1">Isi pengumuman</label>
        <textarea id="announcement-content"
          name="content"
          value={formData.content}
          onChange={handleChange}
          required
          rows={4}
          className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
          placeholder="Isi pesan pengumuman..."
        ></textarea>
      </div>

      <div>
        <label htmlFor="announcement-link" className="block text-sm font-medium text-slate-700 mb-1">Tautan (opsional)</label>
        <input id="announcement-link"
          type="url"
          name="linkUrl"
          value={formData.linkUrl}
          onChange={handleChange}
          className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
          placeholder="https://contoh.com/link"
        />
      </div>

      <ImageUrlField value={formData.imageUrl} onChange={imageUrl => { setFormData({ ...formData, imageUrl }); onDirty?.(); }} />

      <div>
        <label htmlFor="announcement-status" className="block text-sm font-medium text-slate-700 mb-1">Status</label>
        <select id="announcement-status"
          name="status"
          value={formData.status}
          onChange={handleChange}
          className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
        >
          <option value="published">Terbit</option>
          <option value="draft">Draf</option>
        </select>
      </div>

      {(formData.title || formData.content) && <details className="rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm">
        <summary className="cursor-pointer py-3 font-semibold text-emerald-900">Pratinjau pengumuman</summary>
        <div className="space-y-2 pb-4 [overflow-wrap:anywhere]">
          <h3 className="text-base font-bold">{formData.title}</h3>
          <p className="whitespace-pre-wrap">{formData.content}</p>
          {isWebLink(formData.linkUrl) && <a href={formData.linkUrl} target="_blank" rel="noreferrer" className="text-emerald-800 underline">Buka tautan</a>}
        </div>
      </details>}
      <p className="text-xs text-slate-600">{formData.status === 'published' ? 'Pengumuman akan terlihat oleh peserta setelah disimpan.' : 'Draf hanya terlihat oleh admin.'}</p>
      <div className="flex flex-wrap justify-end gap-2 pt-4 border-t border-slate-100">
        <Button type="button" variant="outline" disabled={isSubmitting || uploading} onClick={onCancel}>
          Batal
        </Button>
        <Button type="submit" disabled={isSubmitting || uploading}>
          {isSubmitting ? 'Menyimpan…' : formData.status === 'draft' ? 'Simpan draf' : id ? 'Simpan Perubahan' : 'Terbitkan pengumuman'}
        </Button>
      </div>
      </fieldset>
    </form>
  );
};
