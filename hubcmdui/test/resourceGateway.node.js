// These HTTP scenarios cover the new public-resource boundary. Existing Jest
// tests do not exercise CSS/download URL rewriting or resource credential scope.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createResourceGateway } = require('../services/resourceGateway');

async function start(t, upstreamFetch) {
  const gateway = createResourceGateway({ fetch: upstreamFetch });
  const server = http.createServer(async (req, res) => {
    if (!await gateway(req, res)) res.writeHead(404).end();
  });
  t.after(() => new Promise(resolve => server.close(resolve)));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return `http://127.0.0.1:${server.address().port}`;
}

test('academic queries retain their parameters and bibliographic identifiers without sending credentials', async t => {
  const base = await start(t, async (url, { headers }) => {
    assert.equal(url.href, 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&id=25760099&retmode=json');
    assert.equal(headers.has('authorization'), false);
    return Response.json({ url: 'https://arxiv.org/pdf/1706.03762' });
  });
  const response = await fetch(base + '/academic/pubmed/esummary.fcgi?db=pubmed&id=25760099&retmode=json', { headers: { Authorization: 'Bearer test' } });
  assert.deepEqual(await response.json(), { url: 'https://arxiv.org/pdf/1706.03762' });
});

test('OpenML metadata leads to a local dataset through both download redirects', async t => {
  const base = await start(t, async url => {
    switch (url.href) {
      case 'https://www.openml.org/api/v1/json/data/61': return new Response(String.raw`{"url":"https:\/\/openml.org\/data\/v1\/download\/61\/iris.arff","parquet_url":"https:\/\/data.openml.org\/datasets\/0000\/0061\/dataset_61.pq"}`, { headers: { 'Content-Type': 'application/json' } });
      case 'https://openml.org/data/v1/download/61/iris.arff': return Response.redirect('https://www.openml.org/data/v1/download/61/iris.arff', 301);
      case 'https://www.openml.org/data/v1/download/61/iris.arff': return Response.redirect('https://www.openml.org/s3/datasets/0000/0061/dataset_61.arff');
      case 'https://www.openml.org/s3/datasets/0000/0061/dataset_61.arff': return new Response('@RELATION iris');
      default: throw new Error('Unexpected OpenML URL');
    }
  });
  const data = await (await fetch(base + '/academic/openml/api/v1/json/data/61')).json();
  assert.equal(data.url, base + '/academic/openml/data/v1/download/61/iris.arff');
  assert.equal(data.parquet_url, base + '/academic/openml/parquet/0000/0061/dataset_61.pq');
  const file = await fetch(data.url);
  assert.equal(new URL(file.url).origin, base);
  assert.equal(await file.text(), '@RELATION iris');
});

test('TensorFlow Hub follows Kaggle to a local signed archive without sharing credentials or caching the URL', async t => {
  const query = '?X-Goog-Credential=test%2Fscope&X-Goog-Signature=a%2Bb%3D';
  const base = await start(t, async (url, { headers }) => {
    assert.equal(headers.get('authorization'), null);
    assert.equal(headers.get('range'), 'bytes=0-1');
    if (url.href === 'https://tfhub.dev/google/example/1?tf-hub-format=compressed') {
      return Response.redirect('https://www.kaggle.com/models/google/example/1?tfhub-redirect=true');
    }
    if (url.href === 'https://www.kaggle.com/models/google/example/1?tfhub-redirect=true') {
      return Response.redirect('https://storage.googleapis.com/kaggle-models-data/12/archive.tar.gz' + query);
    }
    assert.equal(url.href, 'https://storage.googleapis.com/kaggle-models-data/12/archive.tar.gz' + query);
    return new Response(Uint8Array.of(31, 139), { status: 206, headers: { 'Cache-Control': 'public, max-age=600' } });
  });
  const options = { redirect: 'manual', headers: { Authorization: 'Bearer test', Range: 'bytes=0-1' } };
  let response = await fetch(base + '/academic/tfhub/google/example/1?tf-hub-format=compressed', options);
  for (const path of ['/academic/tfhub/models/google/example/1?tfhub-redirect=true', '/academic/tfhub/files/12/archive.tar.gz' + query]) {
    assert.equal(response.headers.get('location'), base + path);
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    response = await fetch(response.headers.get('location'), options);
  }
  assert.equal(response.status, 206);
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()), Uint8Array.of(31, 139));
});

test('academic redirects cannot target unrelated storage buckets or a credential-forwarding route', async t => {
  const base = await start(t, async url => Response.redirect(url.pathname.endsWith('/other')
    ? 'https://storage.googleapis.com/unrelated/file.zip' : 'https://api.github.com/user'));
  for (const name of ['other', 'github']) {
    const response = await fetch(base + '/academic/kaggle/download/' + name, { redirect: 'manual' });
    assert.equal(response.status, 502);
    assert.equal(response.headers.get('location'), null);
  }
});

test('Julia registry discovery and archive redirects keep the client on the configured package server', async t => {
  const base = await start(t, async (url, { headers }) => {
    switch (url.href) {
      case 'https://us-east.pkg.julialang.org/registries': return Response.redirect('https://us-east.pkg.julialang.org/registries.conservative');
      case 'https://us-east.pkg.julialang.org/registries.conservative': return new Response('/registry/general/hash\n');
      case 'https://us-east.pkg.julialang.org/registry/general/hash': return Response.redirect('https://storage.julialang.net/registry/general/hash');
      case 'https://storage.julialang.net/registry/general/hash':
        if (headers.get('user-agent') === 'Python-urllib/3.8') return new Response(null, { status: 403 });
        return new Response('archive');
      default: throw new Error('Unexpected Julia URL');
    }
  });
  const server = base + '/packages/julia';
  const index = await fetch(server + '/registries');
  const archive = await fetch(server + (await index.text()).trim(), { headers: { 'User-Agent': 'Python-urllib/3.8' } });
  assert.equal(archive.url, server + '/storage/registry/general/hash');
  assert.equal(await archive.text(), 'archive');
});

test('PyTorch model download keeps its byte range on the R2 hop', async t => {
  const base = await start(t, async (url, { headers }) => {
    assert.equal(headers.get('range'), 'bytes=0-1');
    if (url.host === 'download.pytorch.org') return Response.redirect('https://download-r2.pytorch.org/models/test.pth', 301);
    assert.equal(url.href, 'https://download-r2.pytorch.org/models/test.pth');
    return new Response('PK', { status: 206, headers: { 'Content-Range': 'bytes 0-1/100' } });
  });
  const file = await fetch(base + '/academic/pytorch/models/test.pth', { headers: { Range: 'bytes=0-1' } });
  assert.equal(file.status, 206);
  assert.equal(file.headers.get('content-range'), 'bytes 0-1/100');
  assert.equal(await file.text(), 'PK');
});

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

test('npm authenticates package metadata and its rewritten download, while public metadata remains cacheable', async t => {
  const requests = [];
  const upstream = {
    '/@org%2fprivate': Response.json({ dist: { tarball: 'https://registry.npmjs.org/@org/private/-/private-1.0.0.tgz' } }, { headers: { 'Content-Type': 'application/vnd.npm.install-v1+json', 'Cache-Control': 'public, max-age=300', Vary: 'Accept' } }),
    '/@org/private/-/private-1.0.0.tgz': new Response('private tarball'),
    '/vue': Response.json({}, { headers: { 'Cache-Control': 'public, max-age=300' } })
  };
  const base = await start(t, async (url, options) => {
    requests.push([url.host, options.headers.get('authorization'), options.headers.get('cookie')]);
    return upstream[url.pathname];
  });
  const headers = { Authorization: 'Bearer npm-test-token', Cookie: 'session=private' };
  const metadata = await fetch(base + '/packages/npm/@org%2fprivate', { headers });
  const download = await fetch((await metadata.json()).dist.tarball, { headers });
  const publicMetadata = await fetch(base + '/packages/npm/vue');
  assert.equal(await download.text(), 'private tarball');
  assert.equal(metadata.headers.get('cache-control'), 'private, no-store');
  assert.equal(publicMetadata.headers.get('cache-control'), 'public, max-age=300');
  assert.match(publicMetadata.headers.get('vary'), /\bAuthorization\b/i);
  assert.deepEqual(requests, [
    ['registry.npmjs.org', 'Bearer npm-test-token', null],
    ['registry.npmjs.org', 'Bearer npm-test-token', null],
    ['registry.npmjs.org', null, null]
  ]);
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
    return new Response('{}', { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=60', 'X-RateLimit-Remaining': '4999' } });
  });
  const response = await fetch(base + '/github/api/repos/vuejs/core', { headers: { Authorization: 'Bearer client-token' } });
  assert.equal(response.status, 200);
  assert.equal(target, 'https://api.github.com/repos/vuejs/core');
  assert.equal(authorization, 'Bearer client-token');
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  assert.equal(response.headers.get('x-ratelimit-remaining'), '4999');
});

test('GitHub Raw and crates.io API forward their own credentials without reformatting them', async t => {
  const requests = [];
  const base = await start(t, async (url, options) => {
    requests.push([url.host, options.headers.get('authorization')]);
    return new Response('upstream response');
  });
  const raw = await fetch(base + '/github/raw/org/repo/main/file', { headers: { Authorization: 'token github-test-token' } });
  const cargo = await fetch(base + '/packages/cargo/api/api/v1/me/tokens/123', { headers: { Authorization: 'cargo-test-token' } });
  assert.equal(raw.status, 200);
  assert.equal(cargo.status, 200);
  assert.deepEqual(requests, [['raw.githubusercontent.com', 'token github-test-token'], ['crates.io', 'cargo-test-token']]);
});

test('GitHub Gist files and archive downloads use dedicated local routes', async t => {
  const requests = [];
  const base = await start(t, async (url, options) => {
    requests.push([url.origin, url.pathname, options.headers.get('authorization')]);
    return new Response('archive-or-gist');
  });
  const gist = await fetch(base + '/github/gist/user/gist-id/raw/file.txt', { headers: { Authorization: 'Bearer gist-token' } });
  const archive = await fetch(base + '/github/archive/owner/repo/tar.gz/refs/tags/v1.0.0', { headers: { Authorization: 'Bearer archive-token' } });
  assert.equal(await gist.text(), 'archive-or-gist');
  assert.equal(await archive.text(), 'archive-or-gist');
  assert.deepEqual(requests, [
    ['https://gist.githubusercontent.com', '/user/gist-id/raw/file.txt', 'Bearer gist-token'],
    ['https://codeload.github.com', '/owner/repo/tar.gz/refs/tags/v1.0.0', 'Bearer archive-token']
  ]);
});

test('GitHub API download redirects stay inside MirrorDock for release assets and archives', async t => {
  const base = await start(t, async url => {
    if (url.origin === 'https://api.github.com') {
      return new Response(null, { status: 302, headers: { Location: url.pathname.includes('/tarball/') ? 'https://codeload.github.com/owner/repo/tar.gz/v1.0.0' : 'https://release-assets.githubusercontent.com/github-production-release-asset/file' } });
    }
    throw new Error('Redirect target should not be fetched by the gateway');
  });
  const asset = await fetch(base + '/github/api/repos/owner/repo/releases/assets/123', { redirect: 'manual', headers: { Accept: 'application/octet-stream', Authorization: 'Bearer asset-token' } });
  const archive = await fetch(base + '/github/api/repos/owner/repo/tarball/v1.0.0', { redirect: 'manual', headers: { Authorization: 'Bearer archive-token' } });
  assert.equal(asset.status, 302);
  assert.equal(asset.headers.get('location'), base + '/github/assets/github-production-release-asset/file');
  assert.equal(archive.status, 302);
  assert.equal(archive.headers.get('location'), base + '/github/archive/owner/repo/tar.gz/v1.0.0');
});

test('Hugging Face Hub metadata rewrites model file URLs to the local route', async t => {
  const base = await start(t, async url => {
    assert.equal(url.origin, 'https://huggingface.co');
    assert.equal(url.pathname, '/api/models/gpt2');
    return Response.json({ siblings: [{ rfilename: 'config.json', url: 'https://huggingface.co/gpt2/resolve/main/config.json' }] });
  });
  const response = await fetch(base + '/huggingface/api/models/gpt2');
  assert.deepEqual(await response.json(), { siblings: [{ rfilename: 'config.json', url: base + '/huggingface/gpt2/resolve/main/config.json' }] });
});

test('Hugging Face Hub redirects large files to a local Xet route and preserves credentials', async t => {
  const requests = [];
  const base = await start(t, async (url, options) => {
    requests.push([url.origin, url.pathname, url.search, options.headers.get('authorization'), options.headers.get('range')]);
    if (url.origin === 'https://huggingface.co') {
      return new Response(null, { status: 302, headers: { Location: 'https://us.aws.cdn.hf.co/xet-bridge-us/model/file?signature=abc' } });
    }
    return new Response(new Uint8Array([1, 2, 3]), { status: 206, headers: { 'Content-Type': 'application/octet-stream', 'Content-Range': 'bytes 0-2/3' } });
  });
  const first = await fetch(base + '/huggingface/gpt2/resolve/main/pytorch_model.bin', { redirect: 'manual', headers: { Authorization: 'Bearer hf-test', Range: 'bytes=0-2' } });
  assert.equal(first.status, 302);
  assert.equal(first.headers.get('location'), base + '/huggingface/xet/xet-bridge-us/model/file?signature=abc');
  const second = await fetch(first.headers.get('location'), { headers: { Authorization: 'Bearer hf-test', Range: 'bytes=0-2' } });
  assert.equal(second.status, 206);
  assert.deepEqual(requests, [
    ['https://huggingface.co', '/gpt2/resolve/main/pytorch_model.bin', '', 'Bearer hf-test', 'bytes=0-2'],
    ['https://us.aws.cdn.hf.co', '/xet-bridge-us/model/file', '?signature=abc', 'Bearer hf-test', 'bytes=0-2']
  ]);
});

test('a cross-upstream redirect cannot carry an npm token into another authenticated mirror', async t => {
  const requests = [];
  const base = await start(t, async (url, options) => {
    requests.push([url.host, options.headers.get('authorization')]);
    return new Response(null, { status: 302, headers: { Location: 'https://api.github.com/user' } });
  });
  const response = await fetch(base + '/packages/npm/redirect', { redirect: 'manual', headers: { Authorization: 'Bearer npm-test-token' } });
  assert.equal(response.status, 502);
  assert.deepEqual(requests, [['registry.npmjs.org', 'Bearer npm-test-token']]);
});

test('cdnjs /ajax/libs renders upstream directory JSON with MirrorDock styling', async t => {
  let target;
  let conditional;
  const base = await start(t, async (url, options) => {
    target = url.toString();
    conditional = options.headers.get('if-none-match');
    return Response.json([{ name: 'jquery', type: 'directory', mtime: '2026-01-01T00:00:00Z' }, { name: 'README.txt', type: 'file', size: 12 }], { headers: { 'Cache-Control': 'max-age=31536000', ETag: '"upstream-list"', 'Last-Modified': 'Thu, 01 Jan 2026 00:00:00 GMT' } });
  });
  const response = await fetch(base + '/ajax/libs/', { headers: { 'If-None-Match': '"upstream-list"' } });
  const html = await response.text();
  assert.equal(target, 'https://cdnjs.loli.net/ajax/libs/');
  assert.equal(conditional, null);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('etag'), null);
  assert.equal(response.headers.get('last-modified'), null);
  assert.match(html, /MirrorDock/);
  assert.match(html, /\/ajax\/libs\/jquery\//);
  assert.match(html, /README\.txt/);
});

test('cdnjs canonical directory URLs preserve query parameters and expose the parent listing', async t => {
  const targets = [];
  const base = await start(t, async url => {
    targets.push(url.href);
    return Response.json([{ name: 'libs', type: 'directory' }]);
  });
  const parentRedirect = await fetch(base + '/ajax?C=N&O=D', { redirect: 'manual' });
  const librariesRedirect = await fetch(base + '/ajax/libs?C=M&O=A', { redirect: 'manual' });
  assert.equal(parentRedirect.status, 308);
  assert.equal(parentRedirect.headers.get('location'), '/ajax/?C=N&O=D');
  assert.equal(librariesRedirect.status, 308);
  assert.equal(librariesRedirect.headers.get('location'), '/ajax/libs/?C=M&O=A');
  const parent = await fetch(base + parentRedirect.headers.get('location'));
  assert.equal(parent.status, 200);
  assert.match(parent.headers.get('content-type'), /^text\/html\b/);
  assert.match(await parent.text(), /href="\/ajax\/libs\/">libs\//);
  assert.deepEqual(targets, ['https://cdnjs.loli.net/ajax/?C=N&O=D']);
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
