import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import {
  PI_PORTAL_SSO_CLIENT_ID,
  PI_PORTAL_SSO_ISSUER,
  isPiPortalSsoEnabled,
  getPiPortalSsoConfig,
  isPiPortalSsoSessionId,
  verifyPiPortalSsoAssertion,
} from '../lib/portal-sso.mjs';

const walletAddress = 'G' + 'A'.repeat(55);
const runtime = {
  NEXT_PUBLIC_PORTAL_NETWORK: 'testnet',
  PI_PORTAL_SSO_ENABLED: 'true',
  PI_PORTAL_SSO_CLIENT_SECRET: 'test-wallet-client-secret-123456789012345',
  PI_PORTAL_SSO_VERIFICATION_PUBLIC_KEY_PEM: '-----BEGIN PUBLIC KEY-----\nTEST\n-----END PUBLIC KEY-----',
};

function encode(value) {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

function issueAssertion(privateKey, overrides = {}, now = 1_800_000_000_000) {
  const header = encode({ alg: 'EdDSA', typ: 'JWT', kid: 'pi-testnet-portal-sso-1' });
  const payload = encode({
    iss: PI_PORTAL_SSO_ISSUER,
    aud: PI_PORTAL_SSO_CLIENT_ID,
    sub: 'pi-testnet-subject',
    psid: '123e4567-e89b-42d3-a456-426614174000',
    network: 'testnet',
    username: 'pioneer',
    wallet_address: walletAddress,
    scope: ['username', 'wallet_address'],
    iat: Math.floor(now / 1000),
    exp: Math.floor(now / 1000) + 60,
    jti: '123e4567-e89b-42d3-a456-426614174001',
    ...overrides,
  });
  const input = header + '.' + payload;
  return input + '.' + sign(null, Buffer.from(input), privateKey).toString('base64url');
}

test('wallet SSO is enabled only on the direct Testnet project with explicit server flag', () => {
  assert.equal(isPiPortalSsoEnabled(runtime), true);
  assert.equal(isPiPortalSsoEnabled({ ...runtime, NEXT_PUBLIC_PORTAL_NETWORK: 'mainnet' }), false);
  assert.equal(isPiPortalSsoEnabled({ ...runtime, PI_PORTAL_SSO_ENABLED: 'false' }), false);
  assert.equal(isPiPortalSsoEnabled({ ...runtime, NEXT_PUBLIC_PORTAL_NETWORK: 'sandbox' }), false);
  const config = getPiPortalSsoConfig(runtime);
  assert.equal(config.clientId, PI_PORTAL_SSO_CLIENT_ID);
  assert.equal(config.issuer, PI_PORTAL_SSO_ISSUER);
  assert.equal(config.hostOrigin, 'https://foresight-paths-observatory.vercel.app');
  assert.equal(getPiPortalSsoConfig({ ...runtime, PI_PORTAL_SSO_CLIENT_SECRET: '' }), null);
});

test('portal-local session IDs must be UUIDs and remain opaque', () => {
  assert.equal(isPiPortalSsoSessionId('123e4567-e89b-42d3-a456-426614174000'), true);
  assert.equal(isPiPortalSsoSessionId('not-a-session'), false);
  assert.equal(isPiPortalSsoSessionId(''), false);
});

test('wallet portal verifies only issuer-signed, audience-bound Pi Testnet assertions', () => {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  const now = 1_800_000_000_000;
  const token = issueAssertion(privateKey, {}, now);
  const verified = verifyPiPortalSsoAssertion(token, {
    publicKeyPem: publicKey.export({ type: 'spki', format: 'pem' }),
    expectedClientId: PI_PORTAL_SSO_CLIENT_ID,
    expectedIssuer: PI_PORTAL_SSO_ISSUER,
    now: now + 1000,
  });
  assert.equal(verified.uid, 'pi-testnet-subject');
  assert.equal(verified.username, 'pioneer');
  assert.equal(verified.walletAddress, walletAddress);
  assert.equal(verified.portalSessionId, '123e4567-e89b-42d3-a456-426614174000');
  assert.equal(verified.network, 'testnet');
});

test('wallet portal rejects invalid signature, audience, issuer, scope, network and expiry', () => {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  const publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' });
  const now = 1_800_000_000_000;
  const options = { publicKeyPem, expectedClientId: PI_PORTAL_SSO_CLIENT_ID, now: now + 1000 };

  assert.equal(verifyPiPortalSsoAssertion(issueAssertion(privateKey, { aud: 'other' }, now), options), null);
  assert.equal(verifyPiPortalSsoAssertion(issueAssertion(privateKey, { iss: 'https://evil.example' }, now), options), null);
  assert.equal(verifyPiPortalSsoAssertion(issueAssertion(privateKey, { network: 'mainnet' }, now), options), null);
  assert.equal(verifyPiPortalSsoAssertion(issueAssertion(privateKey, { scope: ['username'] }, now), options), null);
  assert.equal(verifyPiPortalSsoAssertion(issueAssertion(privateKey, { exp: Math.floor(now / 1000) + 100 }, now), options), null);
  assert.equal(verifyPiPortalSsoAssertion(issueAssertion(privateKey, { wallet_address: 'G-bad' }, now), options), null);

  const token = issueAssertion(privateKey, {}, now);
  const parts = token.split('.');
  parts[1] = encode({ tampered: true });
  assert.equal(verifyPiPortalSsoAssertion(parts.join('.'), options), null);
  assert.equal(verifyPiPortalSsoAssertion(token, {
    ...options, now: now + 61_000,
  }), null);
});

test('wallet SSO routes never expose the assertion or host client secret to browser responses', async () => {
  const { readFile } = await import('node:fs/promises');
  const read = path => readFile(new URL(path, import.meta.url), 'utf8');
  const redeem = await read('../app/api/auth/sso/redeem/route.ts');
  const session = await read('../app/api/auth/sso/session/route.ts');
  assert.match(redeem, /verifyPiPortalSsoAssertion/);
  assert.match(redeem, /httpOnly: true/);
  assert.match(redeem, /secure: true/);
  assert.match(redeem, /sameSite: 'lax'/);
  assert.match(redeem, /portalSessionId/);
  assert.doesNotMatch(redeem, /return NextResponse\.json\(\{[^}]*assertion/);
  assert.match(session, /callPiPortalSsoHost/);
  assert.match(session, /active/);
  assert.match(session, /revoked/);
  assert.doesNotMatch(redeem, /localStorage|sessionStorage/);
});
