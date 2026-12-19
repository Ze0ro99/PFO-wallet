import { NextRequest, NextResponse } from 'next/server';
import { readBoundedJsonObject } from '@/lib/bounded-json.mjs';
import { getPiPortalSsoConfig, verifyPiPortalSsoAssertion } from '@/lib/portal-sso.mjs';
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

export async function POST(req: NextRequest) {
  const config = getPiPortalSsoConfig();
  if (!config) return noStore(NextResponse.json({ error: 'Pi Testnet single sign-on is not enabled.' }, { status: 503 }));
  if (!isSameWalletPortalOrigin(req)) {
    return noStore(NextResponse.json({ error: 'Same-origin portal authentication is required.' }, { status: 403 }));
  }

  const parsed = await readBoundedJsonObject(req, 2048);
  if (!parsed.ok) return noStore(NextResponse.json({ error: parsed.error }, { status: parsed.status }));
  const code = typeof parsed.value.code === 'string' ? parsed.value.code : '';
  const state = typeof parsed.value.state === 'string' ? parsed.value.state : '';
  if (!/^[A-Za-z0-9_-]{40,64}$/.test(code) || !/^[A-Za-z0-9_-]{32,128}$/.test(state)) {
    return noStore(NextResponse.json({ error: 'The Foresight one-time handoff is invalid.' }, { status: 400 }));
  }

  try {
    const result = await callPiPortalSsoHost('/api/portals/sso/redeem', 'POST', { code, state });
    const verified = verifyPiPortalSsoAssertion(result?.assertion, {
      publicKeyPem: config.publicKeyPem,
      expectedClientId: config.clientId,
      expectedIssuer: config.issuer,
    });
    if (!verified) {
      return noStore(NextResponse.json({ error: 'The Foresight Testnet assertion could not be verified.' }, { status: 401 }));
    }

    const response = NextResponse.json({
      authenticated: true,
      user: {
        uid: verified.uid,
        username: verified.username,
        walletAddress: verified.walletAddress,
      },
      network: 'testnet',
      expiresAt: verified.expiresAt,
    });
    response.cookies.set(COOKIE, verified.portalSessionId, {
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 15 * 60,
    });
    return noStore(response);
  } catch {
    return noStore(NextResponse.json({
      error: 'The one-time Foresight Testnet handoff was already used, expired, or unavailable.',
    }, { status: 503 }));
  }
}
