import { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { pageSize } from '../../../../shared/admin-directory';

export function DirectoryPager({ page, total, onChange, label }: {
  page: number; total: number; onChange: (page: number) => void; label: string;
}) {
  const pager = useRef<HTMLElement>(null);
  if (total <= pageSize) return null;
  const pages = Math.ceil(total / pageSize);
  const change = (next: number) => {
    onChange(next);
    const top = pager.current?.parentElement;
    top?.focus({ preventScroll: true });
    top?.scrollIntoView({ block: 'start' });
  };
  return <nav ref={pager} aria-label={'Halaman ' + label} className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 p-3 text-sm">
    <button className="portal-button" disabled={page === 1} onClick={() => change(page - 1)}><ChevronLeft size={16}/>Sebelumnya</button>
    <span aria-live="polite">{page} dari {pages}</span>
    <button className="portal-button" disabled={page === pages} onClick={() => change(page + 1)}>Berikutnya<ChevronRight size={16}/></button>
  </nav>;
}
