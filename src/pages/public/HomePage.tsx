import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useGetIdentity, useList } from '@refinedev/core';
import { ArrowRight, BookOpen, Clock3, ExternalLink, MapPin } from 'lucide-react';
import { programCategoryLabel } from '../../../shared/program-category';
import { AppImage } from '../../components/ui/AppImage';
import { SEOHead } from '../../components/public/SEOHead';
import { KnowledgeJourney } from '../../components/public/KnowledgeJourney';
import { getVenueFallbackImage } from '../../lib/image-source';
import { catalogSearchPath, getAgendaStream, getUpcomingAgenda } from '../../lib/public-home';
import { agendaDateText, agendaTimeText } from '../../lib/public-discovery';
import { isAdminRole } from '../../providers/authProvider';
import { usePublicAccess } from '@/lib/portal-settings';
import { useHomeData } from '../../lib/useHomeData';
import type { HomeAgenda } from '../../../shared/home-data';
import { HomeLead } from './HomeLead';
import { homeArt, homeArtSources } from './home-art';
import './home-page.css';

type HomeQuery = { isLoading: boolean; isError: boolean; isFetching?: boolean; refetch: () => unknown };

function SectionState({ query, label, empty }: { query: HomeQuery; label: string; empty: string }) {
  if (query.isLoading || (query.isError && query.isFetching)) {
    return <p className="home-state" role="status">Memuat {label}…</p>;
  }
  if (query.isError) {
    return <div className="home-state home-state--error">
      <p role="alert">{label.charAt(0).toUpperCase() + label.slice(1)} belum dapat dimuat.</p>
      <button type="button" className="home-action home-action--outline" onClick={() => void query.refetch()}>Coba lagi</button>
    </div>;
  }
  return <p className="home-state">{empty}</p>;
}

export function HomePage() {
  const navigate = useNavigate();
  const { data: user } = useGetIdentity<{ id: string; role?: string }>();
  const isAdmin = isAdminRole(user?.role);
  const isParticipant = !!user && user.role !== 'guest' && !isAdmin;
  const { scheduleRestricted } = usePublicAccess();
  const catalog = isParticipant ? '/belajar/katalog' : '/programs';
  const schedulePath = isParticipant ? '/belajar/jadwal' : '/schedules';
  const venuePath = isParticipant ? '/belajar/lokasi' : '/venues';

  const home = useHomeData();
  const needsPrivateAgenda = !!user && user.role !== 'guest' && home.data?.settings.showPublicSchedule === false;
  const { query: schedulesQuery, result: schedulesResult } = useList<HomeAgenda>({
    resource: 'schedules', pagination: { mode: 'server', currentPage: 1, pageSize: 2 },
    filters: [{ field: 'preview', operator: 'eq', value: 'home' }],
    queryOptions: { enabled: needsPrivateAgenda },
  });

  const [featured, ...otherPrograms] = home.data?.programs || [];
  const agendas = getUpcomingAgenda(needsPrivateAgenda ? schedulesResult.data : home.data?.agenda || []);
  const venues = home.data?.venues || [];

  function searchPrograms(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const search = String(new FormData(event.currentTarget).get('q') ?? '');
    navigate(catalogSearchPath(catalog, search));
  }

  return (
    <div className="home-page">
      <SEOHead title="Beranda Majelis Ilmu" description="Pelajari kajian kitab dan temukan jadwal majelis Ustadz Abu Haidar As-Sundawy hafizhahullah." />

      <HomeLead artwork={<AppImage {...homeArt} sources={homeArtSources} fallbackSrc="/majelis-ilmu.webp" />}
        catalog={catalog} schedulePath={schedulePath} onSearch={searchPrograms}
        primaryPath={isAdmin ? '/admin' : isParticipant ? '/dashboard' : catalog}
        primaryLabel={isAdmin ? 'Buka portal admin' : isParticipant ? 'Lanjut belajar' : 'Jelajahi program'} />

        {!scheduleRestricted && <section className="home-agenda" aria-labelledby="home-agenda-title">
          <div className="home-section-heading">
            <h2 id="home-agenda-title">Agenda terdekat</h2>
            <Link className="home-action home-action--link" to={schedulePath}>Semua jadwal <ArrowRight size={16} aria-hidden="true" /></Link>
          </div>
          {agendas.length ? (
            <ul className="home-agenda-list">
              {agendas.map(agenda => {
                const stream = getAgendaStream(agenda);
                const venue = agenda.venueName || venues.find(place => place.id === agenda.venueId)?.name;
                return <li key={agenda.id}>
                  <time dateTime={agenda.date} className="home-date" aria-label={agendaDateText(agenda.date)}>
                    <strong>{agenda.date.slice(-2)}</strong>
                    {new Date(agenda.date).toLocaleDateString('id-ID', { month: 'short', timeZone: 'Asia/Jakarta' })}
                  </time>
                  <div>
                    <p className="home-meta home-agenda-time">
                      <Clock3 size={15} aria-hidden="true" />
                      {agendaDateText(agenda.date).split(',')[0]} · {agendaTimeText(agenda)}
                    </p>
                    <Link className="home-agenda-title" to={`${schedulePath}?${new URLSearchParams({ agenda: agenda.id })}`}>{agenda.title}<ArrowRight size={16} aria-hidden="true" /></Link>
                    {venue && <p className="home-meta home-agenda-time"><MapPin size={15} aria-hidden="true" />{venue}</p>}
                    {stream && <a href={stream} target="_blank" rel="noopener noreferrer" className="home-action home-action--link">
                      Buka siaran <ExternalLink size={14} aria-hidden="true" />
                    </a>}
                  </div>
                </li>;
              })}
            </ul>
          ) : <SectionState query={needsPrivateAgenda ? schedulesQuery : home} label="agenda" empty="Belum ada agenda mendatang." />}
        </section>}

      <div className="home-learning">
        <section aria-labelledby="home-programs-title">
          <div className="home-section-heading">
            <h2 id="home-programs-title">Program kajian</h2>
            <Link className="home-action home-action--link" to={catalog}>Semua program <ArrowRight size={16} aria-hidden="true" /></Link>
          </div>
          {featured ? (
            <div className="home-programs">
              <Link to={`${catalog}/${encodeURIComponent(featured.id)}`} className="home-featured">
                {featured.coverImage
                  ? <AppImage className="home-featured-image" kind="program" src={featured.coverImage} alt="" />
                  : <span className="home-book" role="img" aria-label={featured.title + ' — Gambar belum tersedia'}><BookOpen aria-hidden="true" size={36} /></span>}
                <div className="home-featured-body">
                  <p className="home-meta">{programCategoryLabel(featured.category)}</p>
                  <h3>{featured.title}</h3>
                  {featured.bookTitle && featured.bookTitle !== featured.title && <p className="home-meta">{featured.bookTitle}</p>}
                  <span className="home-featured-cta">Lihat kurikulum <ArrowRight size={16} aria-hidden="true" /></span>
                </div>
              </Link>
              {otherPrograms.length > 0 && <ul className="home-program-list">
                {otherPrograms.map(program => <li key={program.id}>
                  <Link to={`${catalog}/${encodeURIComponent(program.id)}`}>
                    <span><strong>{program.title}</strong><span className="home-meta">{programCategoryLabel(program.category)}</span></span>
                    <ArrowRight size={17} aria-hidden="true" />
                  </Link>
                </li>)}
              </ul>}
            </div>
          ) : <SectionState query={home} label="program kajian" empty="Belum ada program yang diterbitkan." />}
        </section>
        <KnowledgeJourney catalog={catalog} isParticipant={isParticipant} isAdmin={isAdmin} />
      </div>

      <section aria-labelledby="home-venues-title">
        <div className="home-section-heading">
          <h2 id="home-venues-title">Lokasi majelis</h2>
          <Link className="home-action home-action--link" to={venuePath}>Semua lokasi <ArrowRight size={16} aria-hidden="true" /></Link>
        </div>
        {venues.length ? <ul className="home-venues">
          {venues.slice(0, 3).map(venue => <li key={venue.id}>
            <Link to={`${venuePath}/${encodeURIComponent(venue.id)}`}>
              <AppImage className="home-venue-image" kind="venue" src={venue.image} fallbackSrc={getVenueFallbackImage(venue)} alt={venue.name} />
              <span className="home-venue-details"><strong>{venue.name}</strong>{(venue.city || venue.address) && <span className="home-meta">{venue.city || venue.address}</span>}</span>
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </li>)}
        </ul> : <SectionState query={home} label="lokasi majelis" empty="Belum ada lokasi majelis yang tersedia." />}
      </section>

      <section className="home-profile" aria-labelledby="home-profile-title">
        <AppImage src="/logo-abu-haidar-112.webp" kind="brand" alt="" width="52" height="52" className="home-profile-logo" />
        <h2 id="home-profile-title">Ustadz Abu Haidar As-Sundawy</h2>
        <Link className="home-action home-action--link" to="/speaker">Profil pemateri <ArrowRight size={16} aria-hidden="true" /></Link>
      </section>
    </div>
  );
}
