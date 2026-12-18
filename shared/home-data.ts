export const homeDataPath = '/api/home';

export interface HomeSettings {
  siteName: string;
  supportEmail: string;
  allowRegistration: boolean;
  maintenanceMode: boolean;
  showPublicSchedule: boolean;
}

export interface HomeProgram {
  id: string;
  title: string;
  category: string | null;
  coverImage: string | null;
  bookTitle: string | null;
}

export interface HomeVenue {
  id: string;
  name: string;
  slug: string;
  city: string;
  address: string;
  image: string | null;
}

export interface HomeAgenda {
  id: string;
  title: string;
  date: string;
  status: string;
  startTime: string | null;
  endTime: string | null;
  timezone: string;
  isLiveStream: boolean;
  streamUrl: string | null;
  venueId: string;
  venueName: string | null;
}

export interface HomeData {
  settings: HomeSettings;
  programs: HomeProgram[];
  agenda: HomeAgenda[];
  venues: HomeVenue[];
}
