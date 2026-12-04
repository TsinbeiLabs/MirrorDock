// These HTTP scenarios cover the new public-resource boundary. Existing Jest
// tests do not exercise CSS/download URL rewriting or resource credential scope.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createResourceGateway } = require('../services/resourceGateway');

async function start(t, upstreamFetch) {
  const server = http.createServer(createResourceGateway({ fetch: upstreamFetch }));
  t.after(() => new Promise(resolve => server.close(resolve)));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return `http://127.0.0.1:${server.address().port}`;
}

test('Google Fonts CSS rewrites file URLs and preserves query/user agent without credentials', async t => {
  let target;
  let headers;
  const base = await start(t, async (url, options) => {
    target = url.toString(); headers = options.headers;
    return new Response('@font-face{src:url(https://fonts.gstatic.com/s/roboto/file.woff2)}', { headers: { 'Content-Type': 'text/css', ETag: 'original', 'Set-Cookie': 'private=1' } });
  });
  const response = await fetch(base + '/fonts/google/css2?family=Roboto&display=swap', { headers: { 'User-Agent': 'FontBrowser', Cookie: 'session=private', Authorization: 'Bearer private' } });
  assert.equal(await response.text(), `@font-face{src:url(${base}/fonts/google/files/s/roboto/file.woff2)}`);
  assert.equal(target, 'https://fonts.googleapis.com/css2?family=Roboto&display=swap');
  assert.equal(headers.get('user-agent'), 'FontBrowser');
  assert.equal(headers.get('authorization'), null);
  assert.equal(headers.get('cookie'), null);
  assert.equal(response.headers.get('etag'), null);
  assert.equal(response.headers.get('set-cookie'), null);
});

test('npm metadata rewrites tarball links while retaining package integrity', async t => {
  const base = await start(t, async () => new Response(JSON.stringify({ dist: { tarball: 'https://registry.npmjs.org/vue/-/vue-3.5.13.tgz', integrity: 'sha512-content' } }), { headers: { 'Content-Type': 'application/json' } }));
  const response = await fetch(base + '/packages/npm/vue');
  assert.deepEqual(await response.json(), { dist: { tarball: base + '/packages/npm/vue/-/vue-3.5.13.tgz', integrity: 'sha512-content' } });
});

test('PyPI HTML wheel links stay local and the index is sandboxed', async t => {
  const base = await start(t, async () => new Response('<a href="https://files.pythonhosted.org/packages/wheel.whl#sha256=verified">wheel</a>', { headers: { 'Content-Type': 'text/html' } }));
  const response = await fetch(base + '/packages/pypi/simple/example/');
  assert.equal(await response.text(), `<a href="${base}/packages/pypi/files/packages/wheel.whl#sha256=verified">wheel</a>`);
  assert.match(response.headers.get('content-security-policy'), /sandbox/);
});

test('Cargo text/plain config rewrites slashless download and API bases', async t => {
  const base = await start(t, async () => new Response('{"dl":"https://static.crates.io/crates","api":"https://crates.io"}', { headers: { 'Content-Type': 'text/plain' } }));
  const response = await fetch(base + '/packages/cargo/index/config.json');
  assert.deepEqual(await response.json(), { dl: base + '/packages/cargo/files', api: base + '/packages/cargo/api' });
});

test('jsDelivr /gh keeps its path and does not rewrite source bytes', async t => {
  let target;
  const base = await start(t, async url => { target = url.toString(); return new Response('const site="https://registry.npmjs.org/";', { headers: { 'Content-Type': 'application/javascript' } }); });
  const response = await fetch(base + '/gh/owner/project@tag/file.js');
  assert.equal(target, 'https://cdn.jsdelivr.net/gh/owner/project@tag/file.js');
  assert.equal(await response.text(), 'const site="https://registry.npmjs.org/";');
});

test('jsDelivr /npm is distinct from the npm registry', async t => {
  let target;
  const base = await start(t, async url => { target = url.toString(); return new Response('package file'); });
  await (await fetch(base + '/npm/vue@3/dist/vue.global.js')).text();
  assert.equal(target, 'https://cdn.jsdelivr.net/npm/vue@3/dist/vue.global.js');
});

test('GitHub API rejects anonymous resource requests', async t => {
  const base = await start(t, async () => { throw new Error('Anonymous request reached upstream'); });
  const response = await fetch(base + '/github/api/repos/vuejs/core');
  assert.equal(response.status, 401);
  assert.match(response.headers.get('www-authenticate'), /Bearer/);
});

test('GitHub API forwards the client credential only to the GitHub route', async t => {
  let authorization;
  let target;
  const base = await start(t, async (url, options) => {
    target = url.toString();
    authorization = options.headers.get('authorization');
    return new Response('{}', { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=60' } });
  });
  const response = await fetch(base + '/github/api/repos/vuejs/core', { headers: { Authorization: 'Bearer client-token' } });
  assert.equal(response.status, 200);
  assert.equal(target, 'https://api.github.com/repos/vuejs/core');
  assert.equal(authorization, 'Bearer client-token');
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
});

test('cdnjs /ajax/libs renders upstream directory JSON with MirrorDock styling', async t => {
  let target;
  const base = await start(t, async url => {
    target = url.toString();
    return new Response(JSON.stringify([{ name: 'jquery', type: 'directory', mtime: '2026-01-01T00:00:00Z' }, { name: 'README.txt', type: 'file', size: 12 }]), { headers: { 'Content-Type': 'application/json' } });
  });
  const response = await fetch(base + '/ajax/libs/');
  const html = await response.text();
  assert.equal(target, 'https://cdnjs.loli.net/ajax/libs/');
  assert.match(html, /MirrorDock/);
  assert.match(html, /\/ajax\/libs\/jquery\//);
  assert.match(html, /README\.txt/);
});

test('binary range responses retain bytes and Content-Range', async t => {
  let range;
  const base = await start(t, async (url, options) => { range = options.headers.get('range'); return new Response(new Uint8Array([0, 255, 80, 75]), { status: 206, headers: { 'Content-Type': 'application/octet-stream', 'Content-Range': 'bytes 0-3/100', 'Accept-Ranges': 'bytes' } }); });
  const response = await fetch(base + '/packages/maven/group/artifact.jar', { headers: { Range: 'bytes=0-3' } });
  assert.equal(range, 'bytes=0-3');
  assert.equal(response.status, 206);
  assert.equal(response.headers.get('content-range'), 'bytes 0-3/100');
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()), new Uint8Array([0, 255, 80, 75]));
});

test('unlisted redirect destinations are rejected, not followed', async t => {
  let calls = 0;
  const base = await start(t, async () => { calls += 1; return new Response(null, { status: 302, headers: { Location: 'http://127.0.0.1/private' } }); });
  const response = await fetch(base + '/packages/npm/example');
  assert.equal(response.status, 502);
  assert.equal(calls, 1);
  assert.equal(response.headers.get('location'), null);
});

test('a catalogued upstream redirect returns a local download URL', async t => {
  const base = await start(t, async () => new Response(null, { status: 302, headers: { Location: 'https://files.pythonhosted.org/packages/file.whl' } }));
  const response = await fetch(base + '/packages/pypi/package', { redirect: 'manual' });
  assert.equal(response.status, 302);
  assert.equal(response.headers.get('location'), base + '/packages/pypi/files/packages/file.whl');
});

test('publish requests are refused before contacting an upstream', async t => {
  const base = await start(t, async () => { throw new Error('Unexpected upstream access'); });
  const response = await fetch(base + '/packages/npm/private', { method: 'PUT', body: 'publish' });
  assert.equal(response.status, 405);
  assert.equal(response.headers.get('allow'), 'GET, HEAD, OPTIONS');
});

test('absolute-path escape cannot change the configured upstream', async t => {
  const base = await start(t, async () => { throw new Error('Unexpected upstream access'); });
  const response = await fetch(base + '/packages/npm///attacker.example/resource');
  assert.equal(response.status, 400);
});
