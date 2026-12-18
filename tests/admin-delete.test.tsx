import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AdminDeleteDialog } from '../src/pages/admin/components/AdminDeleteDialog';
import { authProvider } from '../src/providers/authProvider';
import { fetchWrapper } from '../src/providers/dataProvider';
import { clearPortalQueryCache } from '../src/lib/query-client';

afterEach(async () => {
  cleanup();
  await clearPortalQueryCache();
  vi.unstubAllGlobals();
});

it('requires the matching account, prevents resubmission and keeps the reason visible after a conflict', async () => {
  const close = vi.fn();
  const done = vi.fn();
  let respond!: (value: Response) => void;
  const request = vi.fn().mockImplementationOnce(() => new Promise<Response>(resolve => { respond = resolve; }))
    .mockResolvedValueOnce(Response.json({ data: { id: 'one' } }));
  vi.stubGlobal('fetch', request);
  const body = { userId: 'one', email: 'one@example.test' };
  render(<AdminDeleteDialog title="Hapus akun peserta?" name="Akun Uji" url="/api/admin/participants"
    confirmEmail={body.email} body={body} onClose={close} onDeleted={done}>Akun akan dihapus.</AdminDeleteDialog>);
  const confirm = screen.getByRole('button', { name: 'Hapus permanen' }) as HTMLButtonElement;
  const type = (value: string) => fireEvent.change(screen.getByRole('textbox'), { target: { value } });
  type('someone@example.test');
  expect(confirm.disabled).toBe(true);
  fireEvent.click(confirm);
  expect(request).not.toHaveBeenCalled();
  type(body.email);
  fireEvent.click(confirm);
  expect(confirm.disabled).toBe(true);
  fireEvent.click(confirm);
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(close).not.toHaveBeenCalled();
  expect(request).toHaveBeenCalledTimes(1);
  expect(request).toHaveBeenCalledWith('/api/admin/participants', expect.objectContaining({
    method: 'DELETE', body: JSON.stringify(body),
  }));
  respond(Response.json({ error: { message: 'Akun masih terdaftar.' } }, { status: 409 }));
  expect((await screen.findByRole('alert')).textContent).toContain('Akun masih terdaftar.');
  expect(done).not.toHaveBeenCalled();
  fireEvent.click(confirm);
  await waitFor(() => expect(done).toHaveBeenCalledOnce());
});

it('shares a profile read across access, role and identity, then refreshes after a profile change', async () => {
  const request = vi.fn()
    .mockResolvedValueOnce(Response.json({ data: { user: { id: 'a', name: 'Awal' }, roles: ['administrator'] } }))
    .mockResolvedValueOnce(Response.json({ data: { success: true } }))
    .mockResolvedValueOnce(Response.json({ data: { user: { id: 'a', name: 'Baru' }, roles: ['administrator'] } }))
    .mockResolvedValueOnce(Response.json({ data: { user: null, roles: [] } }));
  vi.stubGlobal('fetch', request);
  expect(await authProvider.check({})).toMatchObject({ authenticated: true });
  expect(await authProvider.getPermissions?.({})).toBe('administrator');
  expect(await authProvider.getIdentity?.({})).toMatchObject({ name: 'Awal' });
  expect(request).toHaveBeenCalledOnce();
  await fetchWrapper('/api/profile/me', { method: 'PUT', body: JSON.stringify({ name: 'Baru' }) });
  expect(await authProvider.getIdentity?.({})).toMatchObject({ name: 'Baru' });
  expect(await authProvider.check({})).toMatchObject({ authenticated: false });
  expect(await authProvider.getIdentity?.({})).toBeNull();
  expect(request).toHaveBeenCalledTimes(4);
});
