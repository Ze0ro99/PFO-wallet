import { NextRequest } from 'next/server';
import { getPiPortalSsoConfig } from '@/lib/portal-sso.mjs';

export async function callPiPortalSsoHost(
  path: '/api/portals/sso/redeem' | '/api/portals/sso/introspect',
  method: 'POST' | 'DELETE',
  body: Record<string, unknown>,
) {
  const config = getPiPortalSsoConfig();
  if (!config) throw new Error('Pi Testnet single sign-on is not configured.');

  const response = await fetch(config.hostOrigin + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'x-portal-client-id': config.clientId,
      Authorization: 'Bearer ' + config.clientSecret,
    },
    body: JSON.stringify(body),
    cache: 'no-store',
    signal: AbortSignal.timeout(7000),
  });
  if (!response.ok) throw new Error('The Foresight Testnet session service is unavailable.');
  return response.json();
}

export function isSameWalletPortalOrigin(req: NextRequest) {
  return req.headers.get('origin') === req.nextUrl.origin
    && req.nextUrl.origin === 'https://pfo-wallet-testnet-portal.vercel.app';
}
