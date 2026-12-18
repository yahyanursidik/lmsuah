/* Hallmark · pre-emit critique: P4 H5 E4 S5 R5 V4 · design-system: design.md */
import { Outlet, Link, NavLink, useLocation } from 'react-router-dom';
import { useCallback, useState } from 'react';
import { MobileNavigationDrawer } from '../../components/ui/MobileNavigationDrawer';
import { accessPath } from '../../lib/access-path';
import { AppImage } from "../../components/ui/AppImage";
import { useGetIdentity, useOne } from '@refinedev/core';
import type { SystemSettings } from '@/lib/portal-settings';
import { BookOpen, CalendarDays, Home, MapPin, Menu, UserRound, ArrowRight } from 'lucide-react';
import { isAdminRole } from '../../providers/authProvider';
import { useHomeData } from '../../lib/useHomeData';

type Identity = { id: string; name?: string; email?: string; role?: string; avatar?: string };
const destinations = [
  { label: 'Beranda', path: '/', icon: Home },
  { label: 'Program', path: '/programs', icon: BookOpen },
  { label: 'Jadwal', path: '/schedules', icon: CalendarDays },
  { label: 'Lokasi', path: '/venues', icon: MapPin },
  { label: 'Pemateri', path: '/speaker', icon: UserRound },
];
const navClass = ({ isActive }: { isActive: boolean }) => `inline-flex min-h-11 items-center whitespace-nowrap rounded-lg px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] ${isActive ? 'bg-[var(--color-paper-2)] text-[var(--color-accent)] underline underline-offset-4' : 'text-[var(--color-ink-2)] hover:bg-[var(--color-paper-2)] hover:text-[var(--color-ink)]'}`;

export function PublicLayout() {
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const accessPage = ['/login', '/register', '/auth/complete'].includes(location.pathname);
  const isHome = location.pathname === '/';
  const { data: user } = useGetIdentity<Identity>({ queryOptions: { enabled: !accessPage } });
  const home = useHomeData(isHome);
  const portalSettings = useOne<SystemSettings>({ resource: 'settings', id: 'general',
    queryOptions: { enabled: !isHome, retry: false, staleTime: 30_000 } });
  const settings = isHome ? home.data?.settings : portalSettings.result;
  const support = settings?.supportEmail?.trim() || 'ahlan@yahyanursidik.my.id';
  const registrationClosed = settings?.allowRegistration === false;
  const scheduleRestricted = (!user || user.role === 'guest') && settings?.showPublicSchedule === false;
  const restrictedPage = (registrationClosed && location.pathname === '/register') || (scheduleRestricted && location.pathname === '/schedules');
  const isAdmin = isAdminRole(user?.role);
  const dashboard = isAdmin ? '/admin' : '/dashboard';
  const redirect = accessPage ? new URLSearchParams(location.search).get('redirect') : location.pathname + location.search;
  const login = accessPath('/login', redirect);
  const register = accessPath('/register', redirect);
  const mobileLinks = [...destinations.slice(0, 4), { label: user ? (isAdmin ? 'Admin' : 'Belajar') : 'Masuk', path: user ? dashboard : login, icon: UserRound }];
  const dashboardLabel = isAdmin ? 'Portal admin' : 'Ruang belajar';
  const showRegister = !registrationClosed && accessPage && location.pathname !== '/register';
  const lesson = /^\/lessons?\//.test(location.pathname);

  return <div className="flex min-h-dvh flex-col bg-[var(--color-paper)] text-[var(--color-ink)] pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pb-0">
    <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-[var(--color-accent)] focus:px-4 focus:py-3 focus:text-[var(--color-accent-ink)]">Lewati ke konten utama</a>
    <header className="sticky top-0 z-30 border-b border-[var(--color-rule)] bg-[var(--color-surface)]">
      <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:min-h-20 lg:px-8">
        <Link to="/" className="flex min-h-11 min-w-0 items-center gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-[var(--color-accent)]">
          <AppImage src="/logo-abu-haidar-112.webp" kind="brand" loading="eager" alt="" width="44" height="44" className="h-11 w-11 shrink-0 rounded-lg object-cover" />
          <span className="min-w-0"><span className="block truncate text-sm font-bold sm:text-base">Kajian Abu Haidar</span><span className="block text-xs text-[var(--color-ink-2)]">Ruang belajar bersama</span></span>
        </Link>
        <nav aria-label="Navigasi utama" className="hidden items-center gap-1 lg:flex">
          {destinations.map(item => <NavLink key={item.path} to={item.path} end={item.path === '/'} className={state => navClass({isActive: state.isActive || (lesson && item.path === '/programs')})}>{item.label}</NavLink>)}
        </nav>
        <div className="flex shrink-0 items-center gap-2">
          {!user && !accessPage && !registrationClosed && <Link to={register} className="hidden min-h-11 items-center px-3 text-sm font-semibold text-emerald-900 hover:underline lg:inline-flex">Daftar akun</Link>}
          <Link to={user ? dashboard : showRegister ? register : login} className="hidden min-h-11 items-center gap-2 whitespace-nowrap rounded-lg bg-[var(--color-accent)] px-4 text-sm font-semibold text-[var(--color-accent-ink)] hover:bg-emerald-900 sm:inline-flex">
            {user ? dashboardLabel : showRegister ? 'Daftar akun' : 'Masuk'}<ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <button type="button" onClick={() => setMenuOpen(true)} aria-expanded={menuOpen} aria-haspopup="dialog"
            aria-label="Buka menu utama" className="flex min-h-11 items-center gap-2 rounded-lg border border-[var(--color-rule)] px-3 text-sm font-semibold hover:bg-stone-100 lg:hidden">
            <Menu size={18} aria-hidden="true" /> Menu
          </button>
        </div>
      </div>
    </header>
    <MobileNavigationDrawer open={menuOpen} onClose={closeMenu} label="Menu utama">
      <strong className="px-5 py-6">Kajian Abu Haidar</strong>
      <nav aria-label="Menu seluler" className="flex flex-col gap-1 overflow-y-auto p-3">
        {destinations.map(({ path, label, icon: Icon }) => <NavLink key={path} to={path} end={path === '/'} className={navClass}>
          <Icon size={18} className="mr-3" aria-hidden="true" />{label}
        </NavLink>)}
        <div className="mt-3 grid gap-2 border-t pt-4">
          <Link to={user ? dashboard : login} className="flex min-h-11 items-center justify-center rounded-lg bg-emerald-800 px-3 font-semibold text-white hover:bg-emerald-900">{user ? dashboardLabel : 'Masuk ke akun'}</Link>
          {!user && !registrationClosed && <Link to={register} className="flex min-h-11 items-center justify-center font-semibold text-emerald-900 hover:underline">Daftar akun</Link>}
        </div>
      </nav>
    </MobileNavigationDrawer>
    <main id="main-content" tabIndex={-1} className="min-w-0 flex-1 focus:outline-none">
      {settings?.maintenanceMode && <p role="status" className="bg-amber-100 px-4 py-3 text-center text-sm text-amber-950">
        Portal sedang dalam pemeliharaan. Beberapa layanan mungkin terganggu.
      </p>}
      {restrictedPage ? <section className="mx-auto max-w-xl space-y-4 px-5 py-16">
        <h1 className="text-xl font-bold">{location.pathname === '/register' ? 'Pendaftaran sedang ditutup' : 'Jadwal khusus peserta'}</h1>
        <p>Masuk dengan akun peserta untuk melanjutkan.</p>
        <Link className="inline-flex min-h-11 items-center rounded-lg bg-emerald-800 px-5 font-semibold text-white hover:bg-emerald-900" to={login}>Masuk ke portal</Link>
      </section> : <Outlet context={{ scheduleRestricted, registrationClosed }} />}
    </main>
    <footer className="border-t border-[var(--color-rule)] px-4 py-6 text-sm text-[var(--color-ink-2)] sm:px-6">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <p>{settings?.siteName || 'Kajian Ustadz Abu Haidar As-Sundawy hafizhahullah'}</p>
        <nav aria-label="Informasi portal" className="flex flex-wrap gap-x-5">
          <Link to="/privacy" className="inline-flex min-h-11 items-center whitespace-nowrap hover:underline">Privasi</Link>
          <Link to="/terms" className="inline-flex min-h-11 items-center whitespace-nowrap hover:underline">Ketentuan</Link>
        </nav>
      </div>
      <section aria-labelledby="technical-support-title" className="mx-auto mt-4 max-w-7xl border-t border-[var(--color-rule)] pt-4">
        <h2 id="technical-support-title" className="font-semibold text-[var(--color-ink)]">Bantuan teknis</h2>
        <p className="mt-1">Mengalami kendala, error, atau kegagalan sistem? Hubungi <a href={'mailto:' + support} className="inline-flex min-h-11 max-w-full items-center break-all font-semibold text-[var(--color-accent)] underline underline-offset-4">{support}</a>.</p>
      </section>
    </footer>
    <nav aria-label="Navigasi cepat seluler" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-[var(--color-rule)] bg-[var(--color-surface)] pb-[env(safe-area-inset-bottom)] lg:hidden">
      {mobileLinks.map(({ path, label, icon: Icon }) => <NavLink key={path} to={path} end={path === '/'}
        className={({ isActive }) => `flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 text-[11px] ${isActive || (lesson && path === '/programs') ? 'bg-emerald-50 font-bold text-emerald-900' : 'text-[var(--color-ink-2)]'}`}>
        <Icon className="h-5 w-5" aria-hidden="true" /><span>{label}</span>
      </NavLink>)}
    </nav>
  </div>;
}
