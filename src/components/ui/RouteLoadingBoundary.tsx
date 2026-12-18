import { Component, Suspense, useLayoutEffect, useRef, type ReactNode } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

class RouteErrorBoundary extends Component<{ path: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidUpdate(previous: { path: string }) {
    if (this.state.failed && previous.path !== this.props.path) this.setState({ failed: false });
  }
  render() {
    if (this.state.failed) return <div role="alert" className="mx-auto max-w-xl p-6"><h1 className="text-xl font-bold">Halaman belum dapat dimuat</h1><p className="mt-2 text-sm">Periksa koneksi lalu muat ulang. Data yang sudah tersimpan tidak dihapus.</p><button className="mt-4 min-h-11 rounded-lg border px-4 font-semibold" onClick={() => window.location.reload()}>Muat ulang halaman</button></div>;
    return this.props.children;
  }
}
function RouteFocus() {
  const { pathname, search, hash } = useLocation();
  const navigation = useNavigationType();
  // Filter keystrokes and "show more" update the URL inside the current page.
  const agenda = new URLSearchParams(search).get('agenda');
  const page = pathname + (agenda ? '?' + agenda : '');
  const previous = useRef(page);
  useLayoutEffect(() => {
    if (page === previous.current) return;
    previous.current = page;
    if (hash || navigation === 'POP') return;
    window.scrollTo(0, 0);
    document.querySelector<HTMLElement>('main')?.focus({ preventScroll: true });
  }, [page, navigation, hash]);
  return null;
}

export function RouteLoadingBoundary({ children }: { children: ReactNode }) {
  const location = useLocation();
  return <RouteErrorBoundary path={location.pathname}><Suspense fallback={<p role="status" className="p-6 text-sm text-slate-600">Memuat halaman…</p>}><RouteFocus />{children}</Suspense></RouteErrorBoundary>;
}
