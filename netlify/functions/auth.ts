import type { Config, Context } from '@netlify/functions';
import { auth } from './utils/auth.js';
import meHandler from './me.js';
import registerHandler from './auth-register.js';
import { getOAuthConfig } from './utils/oauth-config.js';

export default async function handler(request: Request, context: Context) {
  const url = new URL(request.url);
  if (url.pathname === '/api/auth/providers' && request.method === 'GET') {
    return Response.json({ google: getOAuthConfig().googleEnabled }, {
      headers: { 'Cache-Control': 'no-store' },
    });
  }
  if (url.pathname === '/api/auth/me') {
    return meHandler(request, context);
  }

  if (url.pathname === '/api/auth/register') {
    return registerHandler(request, context);
  }

  return auth.handler(request);
}

export const config: Config = {
  path: '/api/auth/*',
};
