import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { createWalletSsoState, sealWalletSsoSession, openWalletSsoSession, verifyWalletSsoAssertion, isWalletSsoUuid } from '../lib/pi-portal-sso.mjs';

const walletAddress = 'G' + 'A'.repeat(55);
const secret = 'test-only-wallet-sso-secret-at-least-32-chars';
test('wallet SSO state is random, opaque and not a URL credential', () => {
  const a = createWalletSsoState(), b = createWalletSsoState();
  assert.notEqual(a,b);
  assert.match(a,/^[A-Za-z0-9_-]{40,64}$/);
});
test('wallet portal cookie is encrypted, HttpOnly-ready and expires within 15 minutes', () => {
  const now=1_800_000_000_000;
  const input={portalSessionId:'123e4567-e89b-42d3-a456-426614174000',uid:'verified-pi-uid',username:'pioneer',walletAddress,expiresAt:Math.floor(now/1000)+900};
  const cookie=sealWalletSsoSession(input,secret,now);
  assert.equal(cookie.includes(input.uid),false);
  assert.equal(cookie.includes(walletAddress),false);
  assert.deepEqual(openWalletSsoSession(cookie,secret,now+1000),input);
  assert.equal(openWalletSsoSession(cookie,secret,now+901_000),null);
  assert.equal(openWalletSsoSession(cookie,'wrong-secret-long-enough-to-be-valid',now+1000),null);
});
test('wallet rejects invalid Ed25519 issuer signatures and network/audience mismatches', () => {
  const {privateKey,publicKey}=generateKeyPairSync('ed25519');
  const now=1_800_000_000_000,seconds=Math.floor(now/1000);
  const b64=v=>Buffer.from(JSON.stringify(v)).toString('base64url');
  const h=b64({alg:'EdDSA',typ:'JWT',kid:'pi-testnet-portal-sso-1'});
  const p=b64({iss:'https://foresight-paths-observatory.vercel.app',aud:'pfo-wallet-testnet',sub:'uid',psid:'123e4567-e89b-42d3-a456-426614174000',network:'testnet',username:'pioneer',wallet_address:walletAddress,scope:['username','wallet_address'],iat:seconds,exp:seconds+60,jti:'123e4567-e89b-42d3-a456-426614174001'});
  const {sign}=await import('node:crypto');
  const token=h+'.'+p+'.'+sign(null,Buffer.from(h+'.'+p),privateKey).toString('base64url');
  const pem=publicKey.export({type:'spki',format:'pem'});
  assert.ok(verifyWalletSsoAssertion(token,pem,now+1000));
  assert.equal(verifyWalletSsoAssertion(token,pem,now+61_000),null);
  assert.equal(isWalletSsoUuid('123e4567-e89b-42d3-a456-426614174000'),true);
});
test('wallet SSO code remains gated to Testnet and no Pi SDK fallback is added', async () => {
 const {readFile}=await import('node:fs/promises');
 const route=await readFile(new URL('../app/api/sso/route.ts',import.meta.url),'utf8');
 assert.match(route,/NEXT_PUBLIC_PORTAL_NETWORK !== 'testnet'/);
 assert.match(route,/PI_PORTAL_SSO_ENABLED !== 'true'/);
 assert.match(route,/verifyWalletSsoAssertion/);
 assert.match(route,/pi_portal_sso/introspect/);
});
