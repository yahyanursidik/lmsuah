import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authProvider } from '../providers/authProvider';

// BrowserRouter owns navigation. Keep the current page mounted if sign-out fails.
export function usePortalLogout() {
  const navigate = useNavigate();
  const [isLoggingOut, setPending] = useState(false);
  const [logoutError, setError] = useState('');
  const logout = async () => {
    if (isLoggingOut) return;
    setPending(true);
    setError('');
    try {
      const result = await authProvider.logout({});
      if (result.success) {
        navigate('/login', { replace: true });
        return;
      }
    } catch { /* Keep the existing session available for retry. */ }
    setPending(false);
    setError('Gagal keluar. Periksa koneksi dan coba lagi.');
  };
  return { logout, isLoggingOut, logoutError };
}
