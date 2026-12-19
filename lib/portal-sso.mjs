import { createPublicKey, verify } from 'node:crypto';

export const PI_PORTAL_SSO_CLIENT_ID = 'pfo-wallet-testnet';
export const PI_PORTAL_SSO_ISSUER = 'https://foresight-paths-observatory.vercel.app';
export const PI_PORTAL_SSO_HOST_ORIGIN = 'https://foresight-paths-observatory.vercel.app';
export const PI_PORTAL_SSO_PORTAL_ORIGIN = 'https://pfo-wallet-testnet-portal.vercel.app';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PI_ADDRESS = /^G[A-Z2-7]{55}$/;

export function isPiPortalSsoEnabled(env = process.env) {
  return env.NEXT_PUBLIC_PORTAL_NETWORK === 'testnet'
    && env.PI_PORTAL_SSO_ENABLED === 'true';
}

export function getPiPortalSsoConfig(env = process.env) {
  if (!isPiPortalSsoEnabled(env)) return null;
  const clientSecret = typeof env.PI_PORTAL_SSO_CLIENT_SECRET === 'string'
    ? env.PI_PORTAL_SSO_CLIENT_SECRET
    : '';
  const publicKeyPem = typeof env.PI_PORTAL_SSO_VERIFICATION_PUBLIC_KEY_PEM === 'string'
    ? env.PI_PORTAL_SSO_VERIFICATION_PUBLIC_KEY_PEM
    : '';
  if (clientSecret.length < 32 || !publicKeyPem.includes('PUBLIC KEY')) return null;
  return {
    clientId: PI_PORTAL_SSO_CLIENT_ID,
    issuer: PI_PORTAL_SSO_ISSUER,
    hostOrigin: PI_PORTAL_SSO_HOST_ORIGIN,
    portalOrigin: PI_PORTAL_SSO_PORTAL_ORIGIN,
    clientSecret,
    publicKeyPem,
  };
}

export function isPiPortalSsoSessionId(value) {
  return typeof value === 'string' && UUID.test(value);
}

/** @param {string} token @param {{ publicKeyPem: string, expectedClientId?: string, expectedIssuer?: string, now?: number }} options */
export function verifyPiPortalSsoAssertion(token, {
  publicKeyPem,
  expectedClientId = PI_PORTAL_SSO_CLIENT_ID,
  expectedIssuer = PI_PORTAL_SSO_ISSUER,
  now = Date.now(),
} = {}) {
  if (typeof token !== 'string' || token.length > 8192
    || typeof publicKeyPem !== 'string' || !publicKeyPem.includes('PUBLIC KEY')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    const signature = Buffer.from(parts[2], 'base64url');
    if (header?.alg !== 'EdDSA' || header?.typ !== 'JWT'
      || header?.kid !== 'pi-testnet-portal-sso-1' || signature.length !== 64) return null;
    if (!verify(
      null,
      Buffer.from(parts[0] + '.' + parts[1], 'utf8'),
      createPublicKey(publicKeyPem),
      signature,
    )) return null;

    const nowSeconds = Math.floor(now / 1000);
    if (payload?.iss !== expectedIssuer
      || payload?.aud !== expectedClientId
      || payload?.network !== 'testnet'
      || typeof payload.sub !== 'string' || !payload.sub.trim() || payload.sub.length > 256
      || !isPiPortalSsoSessionId(payload.psid)
      || typeof payload.username !== 'string' || !payload.username.trim() || payload.username.length > 64
      || typeof payload.wallet_address !== 'string' || !PI_ADDRESS.test(payload.wallet_address)
      || !Array.isArray(payload.scope) || !payload.scope.includes('username')
      || !payload.scope.includes('wallet_address')
      || typeof payload.jti !== 'string' || !UUID.test(payload.jti)
      || !Number.isSafeInteger(payload.iat) || !Number.isSafeInteger(payload.exp)
      || payload.iat > nowSeconds + 30 || payload.exp <= nowSeconds
      || payload.exp - payload.iat > 60) return null;

    return {
      uid: payload.sub,
      username: payload.username,
      walletAddress: payload.wallet_address,
      portalSessionId: payload.psid,
      network: payload.network,
      scopes: [...payload.scope],
      expiresAt: payload.exp,
      tokenId: payload.jti,
    };
  } catch {
    return null;
  }
}
