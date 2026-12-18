import { useQuery } from '@tanstack/react-query';
import { homeDataPath, type HomeData } from '../../shared/home-data';
import { readJsonResponse } from './api-response';
import { fetchWrapper } from '../providers/dataProvider';

declare global {
  interface Window {
    homeDataRequest?: Promise<Response | null>;
  }
}

export function useHomeData(enabled = true) {
  return useQuery({
    queryKey: ['public-home'],
    enabled,
    queryFn: async ({ signal }): Promise<HomeData> => {
      const pending = window.homeDataRequest;
      delete window.homeDataRequest;
      const first = await pending;
      signal.throwIfAborted();
      const response = first?.ok ? first : await fetchWrapper(homeDataPath, { signal });
      const result = await readJsonResponse(response, homeDataPath);
      const data = result.data as HomeData | undefined;
      if (!data?.settings || !Array.isArray(data.programs) || !Array.isArray(data.venues) || !Array.isArray(data.agenda)) {
        throw new Error('Data beranda belum tersedia.');
      }
      return data;
    },
  });
}
