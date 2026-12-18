import { useEffect } from 'react';

// BrowserRouter handles a sidebar link without a document unload.
export function useUnsavedAdminForm(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    const onNavigate = (event: MouseEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null;
      if (!link || link.target === '_blank' || link.hasAttribute('download') ||
        link.origin !== window.location.origin || link.pathname === window.location.pathname) return;
      if (!window.confirm('Perubahan belum disimpan. Tinggalkan halaman dan abaikan perubahan?')) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener('beforeunload', beforeUnload);
    document.addEventListener('click', onNavigate, true);
    return () => {
      window.removeEventListener('beforeunload', beforeUnload);
      document.removeEventListener('click', onNavigate, true);
    };
  }, [dirty]);
}
