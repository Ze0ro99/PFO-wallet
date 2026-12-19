import { NextRequest, NextResponse } from 'next/server';
import { readBoundedJsonObject } from '@/lib/bounded-json.mjs';
import { createWalletSsoState, openWalletSsoSession, sealWalletSsoSession, verifyWalletSsoAssertion, WALLET_SSO_COOKIE } from '@/lib/pi-portal-sso.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function noStore(response: NextResponse) {
  response.headers.set('Cache-Control', 'no-store, private');
  response.headers.set('Pragma', 'no-cache');
  response.headers.set('Referrer-Policy', 'no-referrer');
  return response;
}
function sameOrigin(req: NextRequest) { return req.headers.get('origin') === req.nextUrl.origin; }

export async function POST(req: NextRequest) {
  if (process.env.NEXT_PUBLIC_PORTAL_NETWORK !== 'testnet' || process.env.PI_PORTAL_SSO_ENABLED !== 'true') {
    return noStore(NextResponse.json({ error: 'Testnet SSO is not enabled.' }, { status: 503 }));
  }
  if (!sameOrigin(req)) return noStore(NextResponse.json({ error: 'Same-origin request required.' }, { status: 403 }));
  const parsed = await readBoundedJsonObject(req, 2048);
  if (!parsed.ok) return noStore(NextResponse.json({ error: parsed.error }, { status: parsed.status }));
  const code = typeof parsed.value.code === 'string' ? parsed.value.code : '';
  const state = typeof parsed.value.state === 'string' ? parsed.value.state : '';
  if (!/^[A-Za-z0-9_-]{40,64}$/.test(code) || !/^[A-Za-z0-9_-]{32,128}$/.test(state)) {
    return noStore(NextResponse.json({ error: 'Invalid one-time handoff.' }, { status: 400 }));
  }
  const clientSecret = process.env.PI_PORTAL_SSO_CLIENT_SECRET || '';
  const sessionSecret = process.env.PI_PORTAL_SSO_SESSION_SECRET || '';
  const publicKey = process.env.PI_PORTAL_SSO_PUBLIC_KEY_PEM || '';
  const host = process.env.PI_PORTAL_SSO_ISSUER_ORIGIN || 'https://foresight-paths-observatory.vercel.app';
  if (clientSecret.length < 32 || sessionSecret.length < 32 || !publicKey.includes('PUBLIC KEY')) {
    return noStore(NextResponse.json({ error: 'Wallet SSO server credentials are not configured.' }, { status: 503 }));
  }
  try {
    const response = await fetch(host + '/api/portals/sso/redeem', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Portal-Client-Id': 'pfo-wallet-testnet',
        Authorization: 'Bearer ' + clientSecret,
      },
      body: JSON.stringify({ code, state }),
      cache: 'no-store',
      signal: AbortSignal.timeout(7000),
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok || typeof payload?.assertion !== 'string') {
      return noStore(NextResponse.json({ error: 'The Testnet host rejected or could not redeem this handoff.' }, { status: response.status === 401 ? 401 : 503 }));
    }
    const verified = verifyWalletSsoAssertion(payload.assertion, publicKey);
    if (!verified) return noStore(NextResponse.json({ error: 'The host assertion is invalid.' }, { status: 401 }));
    const cookie = sealWalletSsoSession(verified, sessionSecret);
    const result = NextResponse.json({ authenticated: true, user: { username: verified.username, address: verified.walletAddress }, network: 'testnet' });
    result.cookies.set(WALLET_SSO_COOKIE, cookie, { httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: Math.max(1, verified.expiresAt - Math.floor(Date.now() / 1000)) });
    return noStore(result);
  } catch {
    return noStore(NextResponse.json({ error: 'The Testnet host is temporarily unavailable.' }, { status: 503 }));
  }
}

export async function GET(req: NextRequest) {
  if (process.env.NEXT_PUBLIC_PORTAL_NETWORK !== 'testnet' || process.env.PI_PORTAL_SSO_ENABLED !== 'true') {
    return noStore(NextResponse.json({ authenticated: false }, { status: 503 }));
  }
  const secret = process.env.PI_PORTAL_SSO_SESSION_SECRET || '';
  const cookie = req.cookies.get(WALLET_SSO_COOKIE)?.value || '';
  const session = secret.length >= 32 ? openWalletSsoSession(cookie, secret) : null;
  if (!session) return noStore(NextResponse.json({ authenticated: false }, { status: 401 }));
  const clientSecret = process.env.PI_PORTAL_SSO_CLIENT_SECRET || '';
  const host = process.env.PI_PORTAL_SSO_ISSUER_ORIGIN || 'https://foresight-paths-observatory.vercel.app';
  if (clientSecret.length < 32) return noStore(NextResponse.json({ authenticated: false }, { status: 503 }));
  try {
    const response = await fetch(host + '/api/portals/sso/introspect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Portal-Client-Id': 'pfo-wallet-testnet', Authorization: 'Bearer ' + clientSecret },
      body: JSON.stringify({ portalSessionId: session.portalSessionId }),
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok || payload?.active !== true || payload.user?.uid !== session.uid || payload.user?.walletAddress !== session.walletAddress) {
      return noStore(NextResponse.json({ authenticated: false }, { status: 401 }));
    }
    return noStore(NextResponse.json({ authenticated: true, user: { username: session.username, address: session.walletAddress }, network: 'testnet', expiresAt: session.expiresAt }));
  } catch {
    return noStore(NextResponse.json({ authenticated: false, error: 'Central session status unavailable.' }, { status: 503 }));
  }
}

export async function DELETE(req: NextRequest) {
  if (!sameOrigin(req)) return noStore(NextResponse.json({ revoked: false }, { status: 403 }));
  const secret = process.env.PI_PORTAL_SSO_SESSION_SECRET || '';
  const session = secret.length >= 32 ? openWalletSsoSession(req.cookies.get(WALLET_SSO_COOKIE)?.value || '', secret) : null;
  const response = NextResponse.json({ authenticated: false });
  if (session) {
    const clientSecret = process.env.PI_PORTAL_SSO_CLIENT_SECRET || '';
    const host = process.env.PI_PORTAL_SSO_ISSUER_ORIGIN || 'https://foresight-paths-observatory.vercel.app';
    try {
      const revoked = await fetch(host + '/api/portals/sso/introspect', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', 'X-Portal-Client-Id': 'pfo-wallet-testnet', Authorization: 'Bearer ' + clientSecret },
        body: JSON.stringify({ portalSessionId: session.portalSessionId }),
        cache: 'no-store',
        signal: AbortSignal.timeout(5000),
      });
      if (!revoked.ok) return noStore(NextResponse.json({ authenticated: false, error: 'Central logout could not be confirmed.' }, { status: 503 }));
    } catch {
      return noStore(NextResponse.json({ authenticated: false, error: 'Central logout is temporarily unavailable.' }, { status: 503 }));
    }
  }
  response.cookies.set(WALLET_SSO_COOKIE, '', { httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: 0 });
  return noStore(response);
}
