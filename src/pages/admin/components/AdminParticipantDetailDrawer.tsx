import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { UserRound, Mail, Phone } from 'lucide-react';
import { fetchWrapper } from '@/providers/dataProvider';
import { getErrorMessage } from '@/lib/error-message';
import { DashboardState } from '@/components/ui/DashboardState';
import { ParticipantDialog } from './ParticipantDialog';
import { enrollmentLabels, formatAccountDate } from './directory';
import type { Account } from './AdminAccountForm';

type Profile = {
  participant: Omit<Account, 'userId'> & { createdAt: string };
  enrollments: { id: string; programId: string; programTitle: string; enrolledAt: string; status: string }[];
};

export function AdminParticipantDetailDrawer({ userId, onClose }: { userId: string; onClose: () => void }) {
  const query = useQuery({
    queryKey: ['admin-participant', userId], retry: false, gcTime: 0,
    queryFn: async ({ signal }) => {
      const result = await fetchWrapper('/api/admin/participants?id=' + encodeURIComponent(userId), { signal });
      const { data } = await result.json() as { data: Profile };
      return data;
    },
  });
  const profile = query.data?.participant;
  return <ParticipantDialog title="Detail pengguna" icon={UserRound} onClose={onClose}>
    {close => query.isLoading ? <DashboardState loading="Memuat profil…" /> : !profile || query.isError ?
      <DashboardState error={getErrorMessage(query.error, 'Profil belum dapat dimuat.')} onRetry={() => query.refetch()} busy={query.isFetching}/> :
      <div className="space-y-4">
        <div><h3 className="text-lg font-bold">{profile.name}</h3>
          <p className="text-slate-600">Terdaftar {formatAccountDate(profile.createdAt)}</p></div>
        <div className="space-y-2">
          <p className="flex items-center gap-2"><Mail size={17} className="shrink-0"/>{profile.email}</p>
          <p className="flex items-center gap-2"><Phone size={17} className="shrink-0"/>{profile.phone || 'Nomor telepon belum diisi'}</p>
        </div>
        <h3 className="border-t border-slate-200 pt-4 font-bold">Riwayat pendaftaran</h3>
        {!query.data?.enrollments.length && <p>Belum ada pendaftaran program.</p>}
        {query.data?.enrollments.map(item => <div key={item.id}>
          <Link to={'/admin/programs/' + item.programId + '/participants'} onClick={close} className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline">
            {item.programTitle}</Link>
          <p className="text-slate-600">{enrollmentLabels[item.status] ?? item.status} · {formatAccountDate(item.enrolledAt)}</p>
        </div>)}
      </div>}
  </ParticipantDialog>;
}
