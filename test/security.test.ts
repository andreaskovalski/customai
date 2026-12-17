import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isPrivateAddress, assertSafeUrlSyntax } from '../src/core/netGuard';
import { resolveScopedStorePaths, buildScopeKey } from '../src/core/runtimeScope';
import { requireAuth, isProtectedPath } from '../src/apps/web/middleware/security';

test('private and loopback addresses are blocked', () => {
  for (const a of ['127.0.0.1', '10.1.2.3', '172.20.0.1', '192.168.1.5', '169.254.169.254', '100.64.0.1', '::1', 'fd00::1', 'fe80::1', '::ffff:127.0.0.1', '0.0.0.0']) {
    assert.equal(isPrivateAddress(a), true, a);
  }
  for (const a of ['8.8.8.8', '1.1.1.1', '2606:4700:4700::1111']) assert.equal(isPrivateAddress(a), false, a);
});

test('URL syntax guard rejects non-http, localhost and IP literals', () => {
  for (const u of ['file:///etc/passwd', 'ftp://x.com', 'http://localhost:3000', 'http://127.0.0.1/', 'http://169.254.169.254/latest', 'http://[::1]/']) {
    assert.throws(() => assertSafeUrlSyntax(u), u);
  }
  assert.doesNotThrow(() => assertSafeUrlSyntax('https://example.com/page'));
});

test('scope keys cannot escape the runtime directory', () => {
  assert.throws(() => resolveScopedStorePaths(buildScopeKey('web', '../../../../tmp/pwn')));
  assert.throws(() => resolveScopedStorePaths('a/b__c'));
  assert.doesNotThrow(() => resolveScopedStorePaths(buildScopeKey('web', 'assistant')));
});

function run(method: string, path: string, headers: Record<string, string>, remote = '127.0.0.1') {
  let status = 0; let nexted = false;
  const req: any = { method, path, socket: { remoteAddress: remote }, header: (n: string) => headers[n.toLowerCase()] };
  const res: any = { status(c: number) { status = c; return this; }, json() { return this; } };
  requireAuth(req, res, () => { nexted = true; });
  return { status, nexted };
}

test('API requires ADMIN_TOKEN when it is set', () => {
  process.env.ADMIN_TOKEN = 'secret';
  assert.equal(run('PUT', '/admin/config', {}).status, 401);
  assert.equal(run('PUT', '/admin/config', { authorization: 'Bearer wrong' }).status, 401);
  assert.equal(run('PUT', '/admin/config', { authorization: 'Bearer secret' }).nexted, true);
  assert.equal(run('GET', '/admin', {}).nexted, true); // SPA deep link stays public
  delete process.env.ADMIN_TOKEN;
});

test('without ADMIN_TOKEN only direct loopback is served', () => {
  delete process.env.ADMIN_TOKEN;
  assert.equal(run('POST', '/chat', {}).nexted, true);
  assert.equal(run('POST', '/chat', {}, '203.0.113.9').status, 401);
  assert.equal(run('POST', '/chat', { 'x-forwarded-for': '203.0.113.9' }).status, 401);
  assert.equal(isProtectedPath('GET', '/chat'), false);
});
