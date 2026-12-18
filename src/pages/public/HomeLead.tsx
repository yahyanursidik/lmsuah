import type { FormEventHandler, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, CalendarDays, Search } from 'lucide-react';
import { PUBLIC_SEARCH_LIMIT } from '../../lib/public-home';

interface Props {
  artwork: ReactNode;
  catalog?: string;
  schedulePath?: string;
  primaryPath?: string;
  primaryLabel?: string;
  onSearch?: FormEventHandler<HTMLFormElement>;
}

export function HomeLead({
  artwork, catalog = '/programs', schedulePath = '/schedules', primaryPath = catalog,
  primaryLabel = 'Jelajahi program', onSearch,
}: Props) {
  return (
    <section className="home-lead" aria-labelledby="home-title">
      <div className="home-intro">
        <h1 id="home-title">Kajian kitab,<br /> <span>setahap demi setahap.</span></h1>
        <p className="home-teacher">Bersama Ustadz Abu Haidar As-Sundawy <span>hafizhahullah</span></p>
        <form className="home-search" role="search" action={catalog} method="get" onSubmit={onSearch}>
          <label className="sr-only" htmlFor="home-search">Cari judul kajian atau kitab</label>
          <Search size={19} aria-hidden="true" />
          <input id="home-search" name="q" type="search" maxLength={PUBLIC_SEARCH_LIMIT} placeholder="Cari judul atau kitab" />
          <button type="submit" id="home-search-submit">Cari</button>
        </form>
        <div className="home-intro-actions">
          <Link className="home-action home-action--link" id="home-primary-link" to={primaryPath}>
            <BookOpen size={18} aria-hidden="true" />{primaryLabel}
          </Link>
          <Link className="home-action home-action--link" id="home-schedule-link" to={schedulePath}>
            <CalendarDays size={18} aria-hidden="true" /> Lihat jadwal
          </Link>
        </div>
      </div>
      {artwork}
    </section>
  );
}
