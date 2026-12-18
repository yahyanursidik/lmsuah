export const pageSize = 20;
export const roleLabels: Record<string, string> = {
  admin: 'Admin', administrator: 'Administrator', super_administrator: 'Super Admin', participant: 'Peserta',
  contributor: 'Kontributor', content_contributor: 'Kontributor konten', publisher: 'Penerbit',
  reviewer: 'Peninjau', scientific_reviewer: 'Peninjau ilmiah', guest: 'Tamu',
};
export function canRemoveAccount(roles: string[]) {
  return roles.every(role => role === 'participant' || role === 'guest');
}
