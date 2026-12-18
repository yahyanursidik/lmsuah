export function returnPath(value: string | null) {
  if (!value || !/^\/(programs|belajar|lessons?|dashboard|tersimpan|akun|admin|onboarding|schedules|venues)([/?#]|$)/.test(value)) return '';
  if (/[\\\r\n]/.test(value)) return '';
  const url = new URL(value, 'https://portal.local');
  if (url.pathname.startsWith('//') || url.pathname !== value.split(/[?#]/)[0]) return '';
  return value;
}

export function accessPath(path: '/login' | '/register' | '/auth/complete', redirect: string | null) {
  const destination = returnPath(redirect);
  return destination ? path + '?' + new URLSearchParams({ redirect: destination }) : path;
}
