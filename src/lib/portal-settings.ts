import { useOutletContext } from 'react-router-dom';

export interface SystemSettings {
  id: 'general';
  siteName: string;
  supportEmail: string;
  defaultTimezone: 'Asia/Jakarta' | 'Asia/Makassar' | 'Asia/Jayapura';
  allowRegistration: boolean;
  maintenanceMode: boolean;
  showPublicSchedule: boolean;
  allowPdfDownload: boolean;
  updatedAt?: string;
}

export type PublicAccess = { scheduleRestricted: boolean; registrationClosed: boolean };

export function usePublicAccess() {
  return useOutletContext<PublicAccess | undefined>() ?? { scheduleRestricted: false, registrationClosed: false };
}
