// CI signing helper (Chris, 2026-12-08). Every TestFlight run used to start on a fresh Mac with no signing
// certificate, so Xcode made a new Apple Development certificate each time until Apple's limit stopped the build.
// Now the run makes one itself through the App Store Connect API, puts it in a temporary keychain so Xcode uses it
// instead of making another, and revokes it when the run ends. Nothing is stored: no key, no secret, no file.
//
//   node tools/ci/devcert.mjs create   makes the certificate and keychain; writes DEV_CERT_ID to $GITHUB_ENV
//   node tools/ci/devcert.mjs revoke   revokes DEV_CERT_ID and deletes the keychain
//
// The App Store build is signed for distribution at export, so revoking this development certificate afterwards
// doesn't touch the upload. Env: KEY_PATH (.p8), KEY_ID, ISSUER_ID. Never prints key material.

import { createSign, randomBytes } from 'node:crypto';
import { appendFileSync, readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const API = 'https://api.appstoreconnect.apple.com/v1';
const b64url = (b) => Buffer.from(b).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');

function token() {
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: 'ES256', kid: process.env.KEY_ID, typ: 'JWT' }));
  const body = b64url(JSON.stringify({ iss: process.env.ISSUER_ID, iat: now, exp: now + 600, aud: 'appstoreconnect-v1' }));
  const sig = createSign('SHA256').update(`${head}.${body}`).sign({ key: readFileSync(process.env.KEY_PATH, 'utf8'), dsaEncoding: 'ieee-p1363' });
  return `${head}.${body}.${b64url(sig)}`;
}

async function api(method, path, body) {
  const res = await fetch(API + path, { method, headers: { Authorization: `Bearer ${token()}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path}: HTTP ${res.status} ${text.slice(0, 400)}`);
  return text ? JSON.parse(text) : null;
}

const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], ...opts }).toString();
const KEYCHAIN = 'crystalien-ci.keychain-db';

async function create() {
  const dir = mkdtempSync(join(tmpdir(), 'devcert-'));
  const key = join(dir, 'key.pem'), csr = join(dir, 'csr.pem'), der = join(dir, 'cert.cer'), pem = join(dir, 'cert.pem'), p12 = join(dir, 'cert.p12');
  run('openssl', ['req', '-new', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-subj', '/CN=Crystalien CI/C=US', '-out', csr]);
  const res = await api('POST', '/certificates', { data: { type: 'certificates', attributes: { certificateType: 'DEVELOPMENT', csrContent: readFileSync(csr, 'utf8') } } });
  const { id } = res.data;
  console.log(`Created development certificate ${id} (${res.data.attributes.name}, expires ${res.data.attributes.expirationDate})`);
  if (process.env.GITHUB_ENV) appendFileSync(process.env.GITHUB_ENV, `DEV_CERT_ID=${id}\n`);
  writeFileSync(der, Buffer.from(res.data.attributes.certificateContent, 'base64'));
  run('openssl', ['x509', '-inform', 'DER', '-in', der, '-out', pem]);
  const pass = randomBytes(18).toString('hex');
  // macOS's own openssl (LibreSSL) writes a .p12 the keychain can import.
  run('/usr/bin/openssl', ['pkcs12', '-export', '-inkey', key, '-in', pem, '-out', p12, '-passout', `pass:${pass}`]);
  const kcPass = randomBytes(18).toString('hex');
  run('security', ['create-keychain', '-p', kcPass, KEYCHAIN]);
  run('security', ['set-keychain-settings', '-lut', '21600', KEYCHAIN]);
  run('security', ['unlock-keychain', '-p', kcPass, KEYCHAIN]);
  // Apple's intermediate, so the identity is valid on a fresh machine.
  const wwdr = join(dir, 'wwdr.cer');
  writeFileSync(wwdr, Buffer.from(await (await fetch('https://www.apple.com/certificateauthority/AppleWWDRCAG3.cer')).arrayBuffer()));
  try { run('security', ['import', wwdr, '-k', KEYCHAIN]); } catch { /* already trusted */ }
  run('security', ['import', p12, '-k', KEYCHAIN, '-P', pass, '-T', '/usr/bin/codesign', '-T', '/usr/bin/security']);
  run('security', ['set-key-partition-list', '-S', 'apple-tool:,apple:,codesign:', '-s', '-k', kcPass, KEYCHAIN]);
  const list = run('security', ['list-keychains', '-d', 'user']).split('\n').map((s) => s.trim().replace(/^"|"$/g, '')).filter(Boolean);
  run('security', ['list-keychains', '-d', 'user', '-s', KEYCHAIN, ...list]);
  console.log(run('security', ['find-identity', '-v', '-p', 'codesigning', KEYCHAIN]).split('\n').filter((l) => l.includes('valid identities')).join('\n'));
}

async function revoke() {
  const id = process.env.DEV_CERT_ID;
  if (id) { await api('DELETE', `/certificates/${id}`); console.log(`Revoked development certificate ${id}`); }
  try { run('security', ['delete-keychain', KEYCHAIN]); } catch { /* not there */ }
}

const mode = process.argv[2];
(mode === 'create' ? create() : mode === 'revoke' ? revoke() : Promise.reject(new Error('usage: create | revoke'))).catch((e) => {
  console.log(`::warning::devcert ${mode}: ${e.message}`);
  // Never fail the build over this: without it Xcode falls back to making its own certificate, as before.
  process.exit(0);
});
