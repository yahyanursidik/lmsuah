import { managementRole, primaryRole } from '../lib/management-role';
import type { AuthProvider } from '@refinedev/core';
import { authClient, signIn, signOut } from '../lib/auth-client';
import { startGoogleLogin } from '../lib/google-auth';
import { readJsonResponse } from '../lib/api-response';
import { clearRevisionDraftCache } from '../lib/revision-draft-cache';
import { fetchWrapper } from './dataProvider';
import { accountQueryKey, clearAccountSnapshot, clearPortalQueryCache, portalQueryClient } from '../lib/query-client';

const DEMO_STORAGE_KEY = 'lms_demo_user';

type LoginParams = {
  email?: string;
  password?: string;
  providerName?: string;
};

type AuthMePayload = {
  user?: {
    id?: string;
    authUserId?: string;
    name?: string;
    email?: string;
    avatarUrl?: string | null;
  } | null;
  roles?: string[];
};

type WrappedAuthMePayload = AuthMePayload | { data?: AuthMePayload };

/** The route guard, permissions and sidebar mount in sequence. Reuse only their initial profile read. */
export function loadAuthMe(fresh = false): Promise<AuthMePayload> {
  return portalQueryClient.fetchQuery({
    queryKey: accountQueryKey, retry: false, staleTime: fresh ? 0 : 3_000, gcTime: 5_000,
    queryFn: async ({ signal }) => {
      const response = await fetchWrapper(`${import.meta.env.VITE_API_URL || ''}/api/auth/me?optional=1`, { signal });
      return unwrapAuthMePayload(await readJsonResponse(response, '/api/auth/me'));
    },
  });
}

export function isAdminRole(role?: string | null): boolean {
  return role === 'admin' || role === 'administrator' || role === 'super_administrator';
}

export function hasAdminRole(roles?: string[] | null): boolean {
  return Array.isArray(roles) && roles.some(isAdminRole);
}

export function unwrapAuthMePayload(payload: WrappedAuthMePayload): AuthMePayload {
  const maybeWrapped = payload as { data?: AuthMePayload };
  if (maybeWrapped.data) return maybeWrapped.data;
  return payload as AuthMePayload;
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function getStoredDemo(): string | null {
  if (!import.meta.env.DEV) return null;
  if (typeof window !== 'undefined' && typeof window.localStorage?.getItem === 'function') {
    try {
      return localStorage.getItem(DEMO_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
  return null;
}

function setStoredDemo(val: string): void {
  if (typeof window !== 'undefined' && typeof window.localStorage?.setItem === 'function') {
    try {
      localStorage.setItem(DEMO_STORAGE_KEY, val);
    } catch {
      // Ignore storage errors
    }
  }
}

function removeStoredDemo(): void {
  if (typeof window !== 'undefined' && typeof window.localStorage?.removeItem === 'function') {
    try {
      localStorage.removeItem(DEMO_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
}

export const authProvider: AuthProvider = {
  login: async ({ email, password, providerName }: LoginParams) => {
    await clearPortalQueryCache();
    // 1. Social provider login (Google)
    if (providerName === 'google') {
      try {
        await startGoogleLogin();
        return { success: true, redirectTo: '/auth/complete' };
      } catch (error) {
        return { success: false, error: { name: 'GoogleLoginError', message: getErrorMessage(error, 'Login Google belum berhasil.') } };
      }
    }

    // 2. Real Email/Password Login with Fallback to Demo
    if (email) {
      const lowerEmail = String(email).trim().toLowerCase();
      
      // Admin demo login bypass
      if (import.meta.env.DEV && (
        lowerEmail === 'admin@abutaidar.id' ||
        lowerEmail === 'admin@lms.id' ||
        lowerEmail === 'admin'
      )) {
        const user = {
          id: 'demo-admin-1',
          name: 'Administrator UAH',
          email: 'admin@abutaidar.id',
          role: 'admin',
          avatar: '/logo-abu-haidar.jpg',
        };
        setStoredDemo(JSON.stringify(user));
        return {
          success: true,
          redirectTo: '/admin',
        };
      }

      // Peserta demo login bypass
      if (import.meta.env.DEV && (
        lowerEmail === 'peserta@abutaidar.id' ||
        lowerEmail === 'peserta'
      )) {
        const user = {
          id: 'demo-peserta-1',
          name: 'Jamaah Penuntut Ilmu',
          email: 'peserta@abutaidar.id',
          role: 'participant',
          avatar: '/logo-abu-haidar.jpg',
        };
        setStoredDemo(JSON.stringify(user));
        return {
          success: true,
          redirectTo: '/dashboard',
        };
      }

      // 3. Real Backend Authentication
      try {
        const { error } = await signIn.email({
          email: lowerEmail,
          password: password || '',
        });

        if (error) {
          return {
            success: false,
            error: {
              name: 'LoginError',
              message: error.message || 'Gagal masuk. Periksa kembali email dan password.',
            },
          };
        }

        removeStoredDemo();
        clearAccountSnapshot();

        // We successfully logged in with real auth!
        try {
          {
            const data = await loadAuthMe();
            if (managementRole(data.roles)) {
              return {
                success: true,
                redirectTo: '/admin',
              };
            }
          }
        } catch {
          // Ignore
        }

        return {
          success: true,
          redirectTo: '/dashboard',
        };
      } catch (error: unknown) {
        return {
          success: false,
          error: {
            name: 'LoginError',
            message: getErrorMessage(error, 'Terjadi kesalahan pada server auth.'),
          },
        };
      }
    }

    return {
      success: false,
      error: {
        name: 'LoginError',
        message: 'Email dan password tidak boleh kosong',
      },
    };
  },

  logout: async () => {
    const demo = getStoredDemo();
    if (!demo) {
      try {
        const result = await signOut();
        if (result?.error) return { success: false };
      } catch {
        return { success: false };
      }
    }
    await clearPortalQueryCache();
    clearRevisionDraftCache();
    removeStoredDemo();
    return {
      success: true,
      redirectTo: '/login',
    };
  },

  check: async () => {
    // 1. Check local demo session
    const storedDemo = getStoredDemo();
    if (storedDemo) {
      return { authenticated: true };
    }

    try {
      const account = await loadAuthMe(true);
      if (account.roles?.length) return { authenticated: true };
    } catch (cause) {
      if ((cause as { statusCode?: number })?.statusCode !== 401) {
        // Keep a valid session when the profile service is temporarily unavailable.
        const response = await authClient.getSession({ fetchOptions: { timeout: 20_000 } }).catch(() => null);
        if (response?.data?.session) return { authenticated: true };
      }
    }

    return {
      authenticated: false,
      logout: true,
      redirectTo: '/login',
    };
  },

  getPermissions: async () => {
    const storedDemo = getStoredDemo();
    if (storedDemo) {
      try {
        const user = JSON.parse(storedDemo);
        return user.role;
      } catch {
        // Ignore
      }
    }
    
    // A network failure is not evidence that an administrator is a participant.
    const data = await loadAuthMe();
    return primaryRole(data.roles);
  },

  getIdentity: async () => {
    const storedDemo = getStoredDemo();
    if (storedDemo) {
      try {
        const user = JSON.parse(storedDemo);
        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          avatar: user.avatar,
        };
      } catch {
        // Ignore
      }
    }

    try {
      const data = await loadAuthMe();
      if (data.user) {
        return {
          id: data.user.authUserId || data.user.id,
          name: data.user.name,
          email: data.user.email,
          avatar: data.user.avatarUrl,
          role: primaryRole(data.roles),
        };
      }
      if (!data.roles?.length) return null;
      const { data: session } = await authClient.getSession();
      if (session?.user) {
        return {
          id: session.user.id,
          name: session.user.name,
          email: session.user.email,
          avatar: session.user.image,
          role: 'participant',
        };
      }
    } catch {
      // Ignore
    }

    return null;
  },

  onError: async (error) => {
    console.error('[AuthProvider Error]', error);
    const status = error?.statusCode || error?.status;

    // Jika sedang menggunakan akun demo lokal, jangan paksa logout saat terjadi error API 401
    const storedDemo = getStoredDemo();
    if (storedDemo) {
      return { error };
    }

    if (status === 401) {
      return {
        logout: true,
        redirectTo: '/login',
        error: new Error('Sesi Anda telah berakhir'),
      };
    }
    if (status === 403) {
      return {
        logout: false,
        error: new Error('Akses tidak diizinkan untuk halaman atau materi ini'),
      };
    }
    return { error };
  },
};
