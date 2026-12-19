import { NextRequest, NextResponse } from 'next/server';
import {
  getPiPortalSsoConfig,
  isPiPortalSsoSessionId,
} from '@/lib/portal-sso.mjs';
import { callPiPortalSsoHost, isSameWalletPortalOrigin } from '@/lib/portal-sso-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const COOKIE = 'pfo_wallet_testnet_sso';

function noStore(response: NextResponse) {
  response.headers.set('Cache-Control', 'no-store, private');
  response.headers.set('Pragma', 'no-cache');
  response.headers.set('Referrer-Policy', 'no-referrer');
  response.headers.set('Vary', 'Cookie');
  return response;
}

function clearCookie(response: NextResponse) {
  response.cookies.set(COOKIE, '', {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return response;
}

export async function GET(req: NextRequest) {
  const config = getPiPortalSsoConfig();
  if (!config) return noStore(NextResponse.json({ authenticated: false }, { status: 503 }));
  const sessionId = req.cookies.get(COOKIE)?.value || '';
  if (!isPiPortalSsoSessionId(sessionId)) {
    return noStore(NextResponse.json({ authenticated: false }, { status: 401 }));
  }

  try {
    const result = await callPiPortalSsoHost('/api/portals/sso/introspect', 'POST', {
      portalSessionId: sessionId,
    });
    if (!result?.active || result.network !== 'testnet'
      || typeof result.user?.uid !== 'string'
      || typeof result.user?.username !== 'string'
      || typeof result.user?.walletAddress !== 'string') {
      return clearCookie(noStore(NextResponse.json({ authenticated: false }, { status: 401 })));
    }
    return noStore(NextResponse.json({
      authenticated: true,
      user: result.user,
      network: 'testnet',
      expiresAt: result.expiresAt,
    }));
  } catch {
    // Fail closed: no authenticated identity is returned while the host is unreachable.
    return noStore(NextResponse.json({
      authenticated: false,
      error: 'The central Foresight Testnet session cannot be verified right now.',
    }, { status: 503 }));
  }
}

export async function DELETE(req: NextRequest) {
  const config = getPiPortalSsoConfig();
  if (!config) return noStore(NextResponse.json({ revoked: false }, { status: 503 }));
  if (!isSameWalletPortalOrigin(req)) {
    return noStore(NextResponse.json({ revoked: false }, { status: 403 }));
  }
  const sessionId = req.cookies.get(COOKIE)?.value || '';
  if (!isPiPortalSsoSessionId(sessionId)) {
    return clearCookie(noStore(NextResponse.json({ revoked: true })));
  }

  try {
    const result = await callPiPortalSsoHost('/api/portals/sso/introspect', 'DELETE', {
      portalSessionId: sessionId,
    });
    if (result?.revoked !== true) {
      return noStore(NextResponse.json({ revoked: false }, { status: 503 }));
    }
    return clearCookie(noStore(NextResponse.json({ revoked: true })));
  } catch {
    // Keep the cookie until the authority confirms revocation; introspection remains online and fail-closed.
    return noStore(NextResponse.json({ revoked: false, error: 'The central session service is temporarily unavailable.' }, { status: 503 }));
  }
}
