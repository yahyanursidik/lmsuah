import { createContext, useContext } from 'react';

// The API independently checks every operation. Menu visibility mirrors those checks.
export interface AdminAccess {
  id: string;
  canManageAccounts?: boolean;
  canManageSettings?: boolean;
  canViewEnrollments?: boolean;
  canManageAnnouncements?: boolean;
  canWriteContent?: boolean;
  canPublishContent?: boolean;
}

export const AdminAccessContext = createContext<Partial<AdminAccess>>({});
export const useAdminAccess = () => useContext(AdminAccessContext);

export function hiddenAdminLinks(access: Partial<AdminAccess>) {
  const hidden: string[] = [];
  if (access.canManageAccounts === false) hidden.push('/admin/users');
  if (access.canManageAnnouncements === false) hidden.push('/admin/announcements');
  if (access.canManageSettings === false) hidden.push('/admin/settings');
  return hidden;
}
