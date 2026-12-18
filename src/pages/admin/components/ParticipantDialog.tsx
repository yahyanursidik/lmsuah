import { type ReactNode } from 'react';
import { X, type LucideIcon } from 'lucide-react';
import { useDialog } from '@/components/ui/useDialog';

type Props = {
  title: string;
  icon: LucideIcon;
  onClose: () => void;
  pending?: boolean;
  dirty?: boolean;
  children: (close: () => void) => ReactNode;
};

export function ParticipantDialog({ title, icon: Icon, pending, dirty, onClose, children }: Props) {
  const { ref, close } = useDialog({ pending, dirty, onClose });
  return (
    <div ref={ref} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}
      className="fixed inset-0 z-[120] flex items-end justify-center bg-slate-950/45 sm:items-center sm:p-4"
      onClick={event => { if (event.target === event.currentTarget) close(); }}>
      <div className="flex max-h-[96dvh] min-w-0 w-full flex-col overflow-hidden rounded-t-2xl bg-white text-sm text-slate-800 shadow-xl sm:max-w-xl sm:rounded-2xl">
        <header className="flex items-center justify-between gap-3 border-b border-slate-200 py-3 pl-5 pr-3">
          <h2 className="flex items-center gap-3 text-lg font-bold"><Icon aria-hidden className="size-5 shrink-0 text-emerald-800" />{title}</h2>
          <button type="button" disabled={pending} onClick={close} aria-label="Tutup" className="portal-icon-button"><X size={19} /></button>
        </header>
        <div className="min-h-0 overflow-y-auto overscroll-contain p-5 [overflow-wrap:anywhere]">{children(close)}</div>
      </div>
    </div>
  );
}
