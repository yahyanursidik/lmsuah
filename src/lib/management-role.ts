// Use the same priority in the route guard, permission checks and identity display.
// A user may have BOTH a participant role and one or more editorial roles.
const managementRoles = [
  'super_administrator', 'administrator', 'admin', 'publisher',
  'content_contributor', 'contributor', 'scientific_reviewer', 'reviewer',
];

export function managementRole(roles?: readonly string[] | null) {
  return managementRoles.find(role => roles?.includes(role));
}

export function primaryRole(roles?: readonly string[] | null) {
  return managementRole(roles) || roles?.[0] || 'participant';
}
