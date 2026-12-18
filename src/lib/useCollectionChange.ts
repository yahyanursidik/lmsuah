import { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { dataProvider, fetchWrapper } from '../providers/dataProvider';
import type { BookmarkItem, UserNoteItem } from '../types';
import { portalQueryClient } from './query-client';
import { getErrorMessage } from './error-message';
import { addNote, deleteNote, getUserBookmarks, getUserNotes, toggleBookmark, updateNote } from './userStore';

type Kind = BookmarkItem['resourceType'];
const descending = (a: { createdAt: string }, b: { createdAt: string }) => Date.parse(b.createdAt) - Date.parse(a.createdAt);
const idFor = (item: BookmarkItem) => item.resourceType + ':' + item.resourceId;

export function useCollectionChange(userId: string) {
  const sync = Boolean(userId && !(import.meta.env.DEV && userId.startsWith('demo-')));
  const [problem, setProblem] = useState('');
  const [saving, setSaving] = useState(false);
  const [, refreshLocal] = useState(0);
  const lock = useRef(false);
  const queryKey = ['personal-collection', userId];
  const collection = useQuery({
    queryKey, enabled: sync, retry: false, placeholderData: undefined, staleTime: 0, refetchOnWindowFocus: true,
    queryFn: async ({ signal }) => {
      const provider = dataProvider();
      const load = <T extends BookmarkItem | UserNoteItem>(kind: string) => provider.getList<T>({
        resource: 'collection', filters: [{ field: 'kind', operator: 'eq', value: kind }],
        pagination: { mode: 'off' }, meta: { signal },
      });
      const [bookmarks, notes] = await Promise.all([load<BookmarkItem>('bookmarks'), load<UserNoteItem>('notes')]);
      return { bookmarks: bookmarks.data, notes: notes.data };
    },
  }, portalQueryClient);

  // Existing device-only notes stay local. Never send them during login or refresh.
  const localNotes = getUserNotes(userId);
  const localBookmarks = getUserBookmarks(userId);
  const remote = sync ? collection.data : undefined;
  const notes = [...localNotes, ...(remote?.notes || [])].sort(descending);
  const bookmarks = Array.from(new Map([...localBookmarks, ...(remote?.bookmarks || [])].map(item => [idFor(item), item])).values()).sort(descending);
  const isLocal = (id: string) => localNotes.some(note => note.id === id);
  const matches = (kind: Kind, id: string) => (item: BookmarkItem) => item.resourceType === kind && item.resourceId === id;
  const bookmarked = (kind: Kind, id: string) => bookmarks.some(matches(kind, id));
  const loading = sync && collection.isLoading;
  const error = problem || (sync && collection.isError ? getErrorMessage(collection.error, 'Koleksi akun belum bisa dimuat.') : '');

  const refresh = async () => {
    setProblem('');
    if (sync) await collection.refetch();
    refreshLocal(value => value + 1);
  };
  async function write(action: () => void | Promise<void>) {
    if (lock.current || !userId || loading) return false;
    lock.current = true;
    setSaving(true);
    setProblem('');
    try {
      await action();
      refreshLocal(value => value + 1);
      return true;
    } catch (cause) {
      setProblem(getErrorMessage(cause, 'Perubahan belum tersimpan. Periksa koneksi dan coba lagi.'));
      return false;
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }
  async function post(body: Record<string, unknown>) {
    await fetchWrapper('/api/collection', { method: 'POST', body: JSON.stringify(body) });
    await portalQueryClient.invalidateQueries({ queryKey, exact: true });
  }
  const setBookmark = (resourceType: Kind, resourceId: string, saved: boolean) => write(async () => {
    const match = matches(resourceType, resourceId);
    if (sync && (saved || remote?.bookmarks.some(match))) await post({ action: 'bookmark', resourceType, resourceId, saved });
    if (!sync || (!saved && localBookmarks.some(match))) {
      if (getUserBookmarks(userId).some(match) !== saved) toggleBookmark(userId, resourceType, resourceId);
    }
  });
  const createNote = (lessonId: string, content: string, timestampSeconds: number | null) => write(async () => {
    if (sync) await post({ action: 'add', lessonId, content, timestampSeconds });
    else addNote(userId, lessonId, content, timestampSeconds);
  });
  const editNote = (note: UserNoteItem, content: string) => write(async () => {
    if (isLocal(note.id)) {
      if (!updateNote(userId, note.id, content)) throw new Error('Catatan di perangkat tidak ditemukan.');
    } else await post({ action: 'edit', id: note.id, updatedAt: note.updatedAt, content });
  });
  const removeNote = (note: UserNoteItem) => write(async () => {
    if (isLocal(note.id)) deleteNote(userId, note.id);
    else await post({ action: 'remove', id: note.id, updatedAt: note.updatedAt });
  });
  return { notes, bookmarks, bookmarked, setBookmark, createNote, editNote, removeNote, isLocal, refresh,
    sync, loading, saving, error, blocked: saving || loading || (sync && collection.isError) };
}
