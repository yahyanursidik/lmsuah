import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { fetchWrapper } from '@/providers/dataProvider';
import { pageSize } from '../../../../shared/admin-directory';

interface Summary {
  total: number;
  matches: number;
}

export function useAdminDirectory<T extends Summary>(
  endpoint: 'admin/roles' | 'enrollments', filters: Record<string, string>, enabled = true, initialSearch = '',
) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState(initialSearch);
  const [term, setTerm] = useState(initialSearch);
  useEffect(() => {
    const timer = window.setTimeout(() => setTerm(search.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [search]);
  const typing = term !== search.trim();
  const query = useQuery({
    queryKey: ['admin-directory', endpoint, page, term, filters],
    enabled: enabled && !typing, retry: false, gcTime: 0, placeholderData: undefined,
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({ ...filters, _page: String(page), q: term });
      const response = await fetchWrapper('/api/' + endpoint + '?' + params, { signal });
      return (await response.json()).data as T;
    },
  });
  const lastPage = query.data ? Math.max(1, Math.ceil(query.data.matches / pageSize)) : page;
  if (page > lastPage) setPage(lastPage);
  function changeSearch(value: string) {
    setPage(1);
    setSearch(value);
    if (!value.trim()) setTerm('');
  }
  return { query, page, setPage, search, changeSearch, loading: typing || query.isLoading };
}
