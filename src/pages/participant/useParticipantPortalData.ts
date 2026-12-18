import { useList } from '@refinedev/core';

export interface PortalProgram {
  id: string;
  slug?: string;
  title: string;
  description?: string;
  status: 'draft' | 'published' | 'archived';
  instructor?: string;
  coverImage?: string;
}

export interface PortalLesson {
  id: string;
  programId?: string;
  title: string;
  sequence: number;
  status: 'draft' | 'published';
  date?: string;
  description?: string;
  materialCount?: number;
  hasQuiz?: boolean;
}

export interface PortalSchedule {
  id: string;
  programId?: string;
  title: string;
  speaker?: string;
  type?: 'Rutin' | 'Tematik' | 'Special';
  category?: string;
  day: string;
  date: string;
  startTime?: string;
  endTime?: string;
  time?: string;
  timezone?: string;
  status?: 'Rutin' | 'Dibatalkan' | 'Diundur' | 'Pindah Lokasi';
  statusReason?: string;
  venueId?: string;
  venueName?: string;
  isLiveStream?: boolean;
  streamUrl?: string;
}

export interface PortalVenue {
  id: string;
  slug?: string;
  name: string;
  address?: string;
  city?: string;
  district?: string;
  googleMapsUrl?: string;
  status?: 'active' | 'inactive';
}

const portalQueryOptions = { staleTime: 30_000, retry: 1 };

export function useParticipantPortalData({ includeLessons = true, includeAgenda = true }: { includeLessons?: boolean; includeAgenda?: boolean } = {}) {
  const programsQuery = useList<PortalProgram>({
    resource: 'programs',
    filters: [{ field: 'status', operator: 'eq', value: 'published' }],
    sorters: [{ field: 'updatedAt', order: 'desc' }],
    pagination: { mode: 'off' },
    queryOptions: portalQueryOptions,
  });
  const lessonsQuery = useList<PortalLesson>({
    resource: 'lessons',
    meta: { audience: 'public' },
    filters: [{ field: 'status', operator: 'eq', value: 'published' }],
    sorters: [{ field: 'sequence', order: 'asc' }],
    pagination: { mode: 'off' },
    queryOptions: { ...portalQueryOptions, enabled: includeLessons },
  });
  const schedulesQuery = useList<PortalSchedule>({
    resource: 'schedules',
    sorters: [{ field: 'date', order: 'asc' }],
    pagination: { mode: 'off' },
    queryOptions: { ...portalQueryOptions, enabled: includeAgenda },
  });
  const venuesQuery = useList<PortalVenue>({
    resource: 'venues',
    filters: [{ field: 'status', operator: 'eq', value: 'active' }],
    pagination: { mode: 'off' },
    queryOptions: { ...portalQueryOptions, enabled: includeAgenda },
  });
  const programs = (programsQuery.result.data || []).filter(item => item.status === 'published');
  const published = new Set(programs.map(program => program.id));
  const lessons = (lessonsQuery.result.data || []).filter(item => item.status === 'published' && item.programId && published.has(item.programId));
  const venues = venuesQuery.result.data || [];
  const venueById = new Map(venues.map(venue => [venue.id, venue.name]));
  const schedules = (schedulesQuery.result.data || []).map(schedule => ({
    ...schedule,
    venueName: schedule.venueName || venueById.get(schedule.venueId || ''),
  }));
  const queries = [programsQuery, ...(includeLessons ? [lessonsQuery] : []), ...(includeAgenda ? [schedulesQuery, venuesQuery] : [])];
  return {
    programs,
    lessons: includeLessons ? lessons : [],
    schedules: includeAgenda ? schedules : [],
    venues: includeAgenda ? venues : [],
    isLoading: queries.some(item => item.query.isLoading),
    isProgramsLoading: programsQuery.query.isLoading,
    isLessonsLoading: includeLessons && lessonsQuery.query.isLoading,
    isSchedulesLoading: includeAgenda && schedulesQuery.query.isLoading,
    isRefreshing: queries.some(item => item.query.isFetching),
    isFallback: false,
    isError: queries.some(item => item.query.isError),
    programsError: programsQuery.query.isError,
    lessonsError: includeLessons && lessonsQuery.query.isError,
    schedulesError: includeAgenda && schedulesQuery.query.isError,
    refetch: () => Promise.all(queries.map(item => item.query.refetch())),
  };
}

export function getLessonsForProgram(lessons: PortalLesson[], programId: string) {
  return lessons.filter((lesson) => lesson.programId === programId).sort((a, b) => a.sequence - b.sequence);
}
