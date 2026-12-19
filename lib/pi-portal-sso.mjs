import { createCipheriv, createDecipheriv, createHash, randomBytes, randomUUID, createPublicKey, verify } from 'node:crypto';

const COOKIE = 'pfo_wallet_pi_sso';
const MAX_TTL = 15 * 60;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PI_ADDRESS = /^G[A-Z2-7]{55}$/;
export const WALLET_SSO_COOKIE = COOKIE;

function key(secret: string) {
  if (typeof secret !== 'string' || secret.length < 32) throw new Error('Wallet SSO session secret is not configured.');
  return createHash('sha256').update(secret, 'utf8').digest();
}
export function createWalletSsoState() { return randomBytes(32).toString('base64url'); }
export function createWalletSsoSessionId() { return randomUUID(); }
export function isWalletSsoUuid(value: unknown): value is string { return typeof value === 'string' && UUID.test(value); }

export function sealWalletSsoSession(input: {
  portalSessionId: string; username: string; uid: string; walletAddress: string; expiresAt: number;
}, secret: string, now = Date.now()) {
  if (!isWalletSsoUuid(input.portalSessionId) || !input.uid || input.uid.length > 256
    || !input.username || input.username.length > 64 || !PI_ADDRESS.test(input.walletAddress)
    || !Number.isSafeInteger(input.expiresAt) || input.expiresAt <= Math.floor(now / 1000)
    || input.expiresAt > Math.floor(now / 1000) + MAX_TTL) throw new TypeError('Invalid Testnet wallet session.');
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(secret), iv);
  const payload = Buffer.from(JSON.stringify({ v: 1, ...input }), 'utf8');
  const encrypted = Buffer.concat([cipher.update(payload), cipher.final()]);
  return ['v1', iv.toString('base64url'), encrypted.toString('base64url'), cipher.getAuthTag().toString('base64url')].join('.');
}
export function openWalletSsoSession(value: string, secret: string, now = Date.now()) {
  if (typeof value !== 'string' || value.length > 4096) return null;
  const parts = value.split('.');
  if (parts.length !== 4 || parts[0] !== 'v1') return null;
  try {
    const iv = Buffer.from(parts[1], 'base64url');
    const encrypted = Buffer.from(parts[2], 'base64url');
    const tag = Buffer.from(parts[3], 'base64url');
    if (iv.length !== 12 || tag.length !== 16 || !encrypted.length) return null;
    const decipher = createDecipheriv('aes-256-gcm', key(secret), iv);
    decipher.setAuthTag(tag);
    const payload = JSON.parse(Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8'));
    const nowSeconds = Math.floor(now / 1000);
    if (payload.v !== 1 || !isWalletSsoUuid(payload.portalSessionId)
      || typeof payload.uid !== 'string' || !payload.uid || payload.uid.length > 256
      || typeof payload.username !== 'string' || !payload.username || payload.username.length > 64
      || typeof payload.walletAddress !== 'string' || !PI_ADDRESS.test(payload.walletAddress)
      || !Number.isSafeInteger(payload.expiresAt) || payload.expiresAt <= nowSeconds
      || payload.expiresAt - nowSeconds > MAX_TTL) return null;
    return { portalSessionId: payload.portalSessionId, uid: payload.uid, username: payload.username, walletAddress: payload.walletAddress, expiresAt: payload.expiresAt };
  } catch { return null; }
}

export function verifyWalletSsoAssertion(token: string, publicKeyPem: string, now = Date.now()) {
  if (typeof token !== 'string' || token.length > 8192 || typeof publicKeyPem !== 'string' || !publicKeyPem.includes('PUBLIC KEY')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    if (header.alg !== 'EdDSA' || header.typ !== 'JWT' || header.kid !== 'pi-testnet-portal-sso-1') return null;
    const { createPublicKey, verify } = requireCrypto();
    if (!verify(null, Buffer.from(parts[0] + '.' + parts[1]), createPublicKey(publicKeyPem), Buffer.from(parts[2], 'base64url'))) return null;
    const seconds = Math.floor(now / 1000);
    if (payload.iss !== 'https://foresight-paths-observatory.vercel.app'
      || payload.aud !== 'pfo-wallet-testnet' || payload.network !== 'testnet'
      || typeof payload.sub !== 'string' || !payload.sub || payload.sub.length > 256
      || !isWalletSsoUuid(payload.psid) || typeof payload.username !== 'string'
      || !payload.username || payload.username.length > 64
      || typeof payload.wallet_address !== 'string' || !PI_ADDRESS.test(payload.wallet_address)
      || !Array.isArray(payload.scope) || !payload.scope.includes('username') || !payload.scope.includes('wallet_address')
      || !isWalletSsoUuid(payload.jti) || !Number.isSafeInteger(payload.iat) || !Number.isSafeInteger(payload.exp)
      || payload.iat > seconds + 30 || payload.exp <= seconds || payload.exp - payload.iat > 60) return null;
    return { portalSessionId: payload.psid, uid: payload.sub, username: payload.username, walletAddress: payload.wallet_address, expiresAt: payload.exp };
  } catch { return null; }
}
function requireCrypto() {
  // Imported lazily to keep this helper safe for the Node.js route runtime only.
  return { createPublicKey: (globalThis as never), verify: (globalThis as never) } as never;
}
