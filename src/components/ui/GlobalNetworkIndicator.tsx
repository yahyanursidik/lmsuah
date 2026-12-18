import { useEffect, useState, useSyncExternalStore } from 'react';
import { LoaderCircle } from 'lucide-react';
import { useIsFetching, useIsMutating } from '@tanstack/react-query';
import { getActiveRequestCount, NETWORK_STATUS_EVENT } from '@/providers/dataProvider';
import './portal.css';

function subscribe(update: () => void) {
  window.addEventListener(NETWORK_STATUS_EVENT, update);
  return () => window.removeEventListener(NETWORK_STATUS_EVENT, update);
}

export function GlobalNetworkIndicator() {
  const networkActive = useSyncExternalStore(subscribe, getActiveRequestCount) > 0;
  const fetching = useIsFetching();
  const mutating = useIsMutating();
  const active = networkActive || fetching > 0 || mutating > 0;
  return active ? <RequestStatus /> : null;
}

function RequestStatus() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), 10_000);
    return () => window.clearTimeout(timer);
  }, []);
  return <div role="status" aria-live="polite" className="portal-network"><LoaderCircle size={16} className="shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" /><span>{slow ? 'Koneksi memerlukan waktu lebih lama. Data masih dimuat…' : 'Memuat data…'}</span></div>;
}
