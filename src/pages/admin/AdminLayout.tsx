/* Hallmark · pre-emit critique: P4 H4 E4 S5 R5 V4
 * genre: modern-minimal · macrostructure: Guided Workbench · design-system: design.md · designed-as-app */
import { usePortalLogout } from '@/lib/usePortalLogout';
import { AdminAccessContext, hiddenAdminLinks, type AdminAccess } from './components/admin-access';
import { ErrorAlert } from '../../components/public/UIStates';
import { useCallback, useEffect, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { useGetIdentity, useOne } from '@refinedev/core';
import type { SystemSettings } from '@/lib/portal-settings';
import { Home, Menu } from 'lucide-react';
import { MobileNavigationDrawer } from '../../components/ui/MobileNavigationDrawer';
import { PortalBreadcrumbs, PortalSidebar } from '../../components/ui/PortalNavigation';
import { getPortalTrail, isPortalItemActive, portalNavigation } from '../../lib/portal-navigation';

type Identity = { id: string; name?: string; email?: string; role?: string; avatar?: string };
const mobileItems = [
  portalNavigation.admin[0]!.items[0]!,
  portalNavigation.admin[0]!.items[1]!,
  portalNavigation.admin[1]!.items[0]!,
  portalNavigation.admin[1]!.items[2]!,
];
const shortLabels = ['Dashboard', 'Program', 'Pengguna', 'Jadwal'];

export function AdminLayout() {
  const { pathname, key } = useLocation();
  const [openFor, setOpenFor] = useState<string | null>(null);
  const isMobileMenuOpen = openFor === key;
  const { logout, isLoggingOut, logoutError } = usePortalLogout();
  const { data: identity } = useGetIdentity<Identity>();
  const settings = useOne<SystemSettings>({ resource: 'settings', id: 'general', queryOptions: { enabled: pathname === '/admin/schedules', retry: false } });
  const access = useOne<AdminAccess>({ resource: 'program-capabilities', id: 'general' });
  const hidden = hiddenAdminLinks(access.result || {});
  const items = mobileItems.flatMap((item, index) => hidden.includes(item.href) ? [] : [{ ...item, short: shortLabels[index] }]);
  const closeMenu = useCallback(() => setOpenFor(null), []);
  const title = getPortalTrail('admin', pathname).at(-1)!.label;
  useEffect(() => {
    document.title = title + ' | Admin Kajian UAH';
  }, [title]);
  const sidebar = <PortalSidebar portal="admin" hiddenHrefs={hidden} identity={identity} onNavigate={closeMenu} onLogout={logout} logoutError={logoutError} isLoggingOut={isLoggingOut} />;
  return <div className="portal-shell">
    <a href="#admin-content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-white focus:p-3">Lewati ke konten utama</a>
    <aside className="portal-desktop-sidebar" aria-label="Menu admin">{sidebar}</aside>
    <header className="portal-header"><div className="portal-header-title">
      <button type="button" onClick={() => setOpenFor(key)} aria-label="Buka menu admin" aria-expanded={isMobileMenuOpen} className="portal-icon-button portal-menu-toggle"><Menu size={20} aria-hidden="true" /></button>
      <div className="min-w-0"><small>Ruang admin</small><strong>{title}</strong></div>
    </div><Link to="/" aria-label="Buka portal publik" className="portal-icon-button"><Home size={20} aria-hidden="true" /></Link></header>
    <main id="admin-content" tabIndex={-1} className="portal-content"><div className="portal-content-inner"><PortalBreadcrumbs portal="admin" />
      {access.query.isLoading ? <p role="status">Memeriksa akses pengelolaan…</p> :
        access.query.isError || !access.result ? <ErrorAlert message="Hak akses belum dapat diperiksa." onRetry={() => access.query.refetch()} /> :
        hidden.includes(pathname.replace(/\/$/, '')) || (access.result.canViewEnrollments === false && /\/participants\/?$/.test(pathname)) ?
          <section><h1 className="text-xl font-bold">Akses menu terbatas</h1><p className="my-3">Akun Anda tidak memiliki izin untuk mengelola bagian ini.</p><Link className="portal-button" to="/admin">Kembali ke dashboard</Link></section> :
          <AdminAccessContext.Provider value={access.result}>
            {access.result.canWriteContent === false && <p className="mb-4 rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-700">Akun Anda dapat melihat konten. Tindakan peninjauan tersedia sesuai izin di menu Review & Revisi.</p>}
            <Outlet context={settings.result} />
          </AdminAccessContext.Provider>}
      </div></main>
    <nav aria-label="Navigasi admin mobile" className="portal-mobile-nav" style={{ gridTemplateColumns: `repeat(${items.length + 1}, minmax(0, 1fr))` }}>
      {items.map(item => {
        const Icon = item.icon;
        return <Link key={item.href} to={item.href} aria-label={item.label} aria-current={isPortalItemActive('admin', item, pathname) ? 'page' : undefined}>
          <Icon size={20} aria-hidden="true" /><span>{item.short}</span>
        </Link>;
      })}
      <button type="button" onClick={() => setOpenFor(key)} aria-expanded={isMobileMenuOpen}
        aria-current={items.some(item => isPortalItemActive('admin', item, pathname)) ? undefined : 'location'}>
        <Menu size={20} aria-hidden="true" /><span>Lainnya</span>
      </button>
    </nav>
    <MobileNavigationDrawer open={isMobileMenuOpen} onClose={closeMenu} label="Menu admin">{sidebar}</MobileNavigationDrawer>
  </div>;
}
