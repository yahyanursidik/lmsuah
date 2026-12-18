export const enrollmentLabels: Record<string, string> = { active: 'Aktif', completed: 'Selesai', dropped: 'Berhenti' };
export const roleLabels: Record<string, string> = {
  admin: 'Admin', administrator: 'Administrator', super_administrator: 'Super Admin', participant: 'Peserta',
};

const dateFormat = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric',
  hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' });

export function formatAccountDate(date?: string | null) {
  if (!date || isNaN(Date.parse(date))) return 'Belum tercatat';
  return dateFormat.format(new Date(date)) + ' WIB';
}
