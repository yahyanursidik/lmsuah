import React, { useEffect, useState } from 'react';
import { useUploadsPending } from '../../lib/media-upload-state';
import { useCreate, useUpdate, useOne } from '@refinedev/core';
import { Button } from '../../components/ui/Button';
import { ImageUrlField } from '../../components/ui/ImageUrlField';
import { normalizeImageSource } from '../../lib/image-source';
import { getErrorMessage } from '../../lib/error-message';
import { DashboardState } from '@/components/ui/DashboardState';

interface AdminAnnouncementFormProps {
  id?: string | null;
  onSuccess?: () => void;
  onCancel?: () => void;
  onPending?: (pending: boolean) => void;
}

export const AdminAnnouncementForm: React.FC<AdminAnnouncementFormProps> = ({ id, onSuccess, onCancel, onPending }) => {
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
    status: result?.status || 'published',
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || uploading) return;
    setFormError('');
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
          if (onSuccess) onSuccess();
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
          if (onSuccess) onSuccess();
        },
        onError: error => { setIsSubmitting(false); setFormError(getErrorMessage(error, 'Pengumuman gagal disimpan. Silakan coba lagi.')); }
      });
    }
  };

  if (id && query?.isLoading) return <DashboardState loading="Memuat pengumuman…" />;
  if (id && (!result || query?.isError)) return <DashboardState error="Pengumuman belum dapat dimuat." busy={query?.isFetching} onRetry={() => query.refetch()} />;

  return (
    <form onSubmit={onSubmit} className="space-y-4 p-4">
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

      <ImageUrlField value={formData.imageUrl} onChange={imageUrl => setFormData({ ...formData, imageUrl })} />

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

      <div className="flex flex-wrap justify-end gap-2 pt-4 border-t border-slate-100">
        <Button type="button" variant="outline" disabled={isSubmitting || uploading} onClick={onCancel}>
          Batal
        </Button>
        <Button type="submit" disabled={isSubmitting || uploading}>
          {isSubmitting ? 'Menyimpan…' : id ? 'Simpan Perubahan' : 'Buat Pengumuman'}
        </Button>
      </div>
    </form>
  );
};
