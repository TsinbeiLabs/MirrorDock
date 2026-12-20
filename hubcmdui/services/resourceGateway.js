const { createHash } = require('node:crypto');
const { Readable } = require('node:stream');
const { pipeline } = require('node:stream/promises');
const catalog = require('../lib/resourceCatalog.json');

const requestHeaders = ['accept', 'accept-language', 'user-agent', 'range', 'if-range', 'if-none-match', 'if-modified-since'];
const responseHeaders = ['content-type', 'cache-control', 'expires', 'last-modified', 'etag', 'content-range', 'accept-ranges', 'vary', 'content-disposition'];
const authResponseHeaders = ['WWW-Authenticate', 'Retry-After', 'X-RateLimit-Limit', 'X-RateLimit-Remaining', 'X-RateLimit-Reset', 'X-RateLimit-Used', 'X-RateLimit-Resource'];
const maxMetadataBytes = 32 * 1024 * 1024;
const routes = [...catalog].sort((a, b) => b.prefix.length - a.prefix.length);
const cdnjs = catalog.find(route => route.id === 'cdnjs');
const cdnjsParentURL = new URL('../', cdnjs.upstream);
const cdnjsParent = { ...cdnjs, prefix: cdnjsParentURL.pathname, upstream: cdnjsParentURL.href };
const directoryFilter = `
const input = document.getElementById('directory-search');
const count = document.getElementById('directory-count');
const empty = document.getElementById('directory-empty');
const entries = Array.from(document.querySelectorAll('[data-entry-name]'), row => ({
  row, name: row.dataset.entryName.toLowerCase()
}));
function filterEntries() {
  const query = input.value.trim().toLowerCase();
  let visible = 0;
  for (const { row, name } of entries) {
    row.hidden = !name.includes(query);
    if (!row.hidden) visible += 1;
  }
  count.textContent = query ? visible + ' of ' + entries.length + ' entries' : entries.length + ' entries';
  empty.hidden = visible !== 0;
}
input.addEventListener('input', filterEntries);
input.disabled = false;
filterEntries();
`;
const directoryFilterHash = createHash('sha256').update(directoryFilter).digest('base64');

function escapeHtml(value) {
  return String(value).replace(/[&<>'"]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[character]));
}

function formatDirectoryDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toISOString().replace('T', ' ').replace(/\.\d{3}Z$/, ' UTC');
}

function formatDirectorySize(value) {
  if (!Number.isFinite(value)) return '—';
  const units = ['B', 'KiB', 'MiB', 'GiB'];
  let size = value;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) { size /= 1024; unit += 1; }
  return `${unit ? size.toFixed(1) : size} ${units[unit]}`;
}

function directoryPage({ origin, pathname, items, sortColumn, sortOrder }) {
  const sorted = [...items].sort((left, right) => {
    if (left.type !== right.type) return left.type === 'directory' ? -1 : 1;
    let comparison = 0;
    if (sortColumn === 'S') comparison = (left.size || 0) - (right.size || 0);
    else if (sortColumn === 'M') comparison = new Date(left.mtime || 0) - new Date(right.mtime || 0);
    else comparison = String(left.name || '').localeCompare(String(right.name || ''), 'en', { numeric: true });
    return sortOrder === 'D' ? comparison * -1 : comparison;
  });
  const nextOrder = column => sortColumn === column && sortOrder === 'A' ? 'D' : 'A';
  const indicator = column => sortColumn === column ? (sortOrder === 'A' ? ' ↑' : ' ↓') : '';
  const parent = pathname.replace(/[^/]+\/$/, '') || '/';
  const rows = [`<tr><td><a href="${escapeHtml(parent)}">← Parent directory</a></td><td>—</td><td>—</td></tr>`, ...sorted.map(item => {
    const name = String(item.name || '');
    const isDirectory = item.type === 'directory';
    const href = `${pathname}${encodeURIComponent(name)}${isDirectory ? '/' : ''}`;
    return `<tr data-entry-name="${escapeHtml(name)}"><td><a href="${escapeHtml(href)}">${escapeHtml(name)}${isDirectory ? '/' : ''}</a></td><td>${isDirectory ? 'Directory' : escapeHtml(formatDirectorySize(item.size))}</td><td>${escapeHtml(formatDirectoryDate(item.mtime))}</td></tr>`;
  })].join('');
  const crumbs = pathname.startsWith(cdnjs.prefix) && pathname !== cdnjs.prefix
    ? `<a href="${cdnjs.prefix}">libs/</a><span>${escapeHtml(pathname.slice(cdnjs.prefix.length))}</span>`
    : `<span>${escapeHtml(pathname.slice(cdnjsParent.prefix.length))}</span>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>cdnjs · MirrorDock</title><style>
:root{color-scheme:light;--page:#f7f9fc;--surface:#fff;--surface-2:#eef3f8;--text:#101827;--muted:#5f6b7a;--primary:#2f80ed;--border:#d7e0ea}*{box-sizing:border-box}body{margin:0;background:var(--page);color:var(--text);font:15px/1.6 Inter,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}.shell{max-width:1120px;margin:0 auto;padding:32px 24px 64px}.topbar{display:flex;align-items:center;justify-content:space-between;gap:20px;margin-bottom:48px}.brand{display:flex;align-items:center;gap:12px;color:var(--text);text-decoration:none;font-weight:650;font-size:20px}.brand-mark{width:40px;height:40px;border-radius:12px;background:var(--surface-2);display:grid;place-items:center;color:var(--primary);font-weight:800}.topbar a:last-child{color:var(--muted);text-decoration:none}.eyebrow{color:var(--primary);font-size:13px;font-weight:650;letter-spacing:.04em}.hero{margin-bottom:28px}.hero h1{font-size:clamp(28px,4vw,44px);line-height:1.12;margin:8px 0}.hero p{color:var(--muted);margin:0}.crumbs{display:flex;gap:8px;align-items:center;flex-wrap:wrap;color:var(--muted);font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:13px;margin:24px 0}.crumbs a{color:var(--primary);text-decoration:none}.panel{background:var(--surface);border:1px solid var(--border);border-radius:20px;overflow:hidden}.panel-head{display:flex;justify-content:space-between;align-items:center;gap:16px;padding:18px 22px;background:var(--surface-2);color:var(--muted);font-size:13px}.panel-head a{color:var(--primary);text-decoration:none}.table-wrap{overflow:auto}table{border-collapse:collapse;width:100%;min-width:640px}th,td{text-align:left;padding:15px 22px;border-bottom:1px solid var(--border)}th{font-size:12px;color:var(--muted);font-weight:650}td:first-child{font-family:ui-monospace,SFMono-Regular,Consolas,monospace}td a{color:var(--text);text-decoration:none}td a:hover{color:var(--primary)}tr:last-child td{border-bottom:0}.footer{color:var(--muted);font-size:12px;margin-top:20px}.footer a{color:var(--primary);text-decoration:none}@media(max-width:640px){.shell{padding:20px 14px 40px}.topbar{margin-bottom:32px}.topbar a:last-child{display:none}.panel-head{align-items:flex-start;flex-direction:column}}
.panel-head{flex-wrap:wrap}.directory-toolbar{display:flex;align-items:center;gap:12px;min-width:0;max-width:100%}.directory-toolbar input{width:min(15rem,55vw);min-width:0;padding:9px 12px;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--text);font:inherit}.directory-toolbar input:focus-visible{outline:2px solid var(--primary);outline-offset:2px}.directory-toolbar [role=status]{white-space:nowrap;font-variant-numeric:tabular-nums}
</style></head><body><main class="shell">
<nav class="topbar"><a class="brand" href="${escapeHtml(origin)}/"><span class="brand-mark">M</span><span>MirrorDock</span></a><a href="${escapeHtml(origin)}/resources">Resource mirror</a></nav>
<section class="hero"><div class="eyebrow">CDNJS LIBRARY MIRROR</div><h1>Public file directory</h1><p>Browse cached frontend libraries through MirrorDock.</p></section>
<nav class="crumbs" aria-label="Directory path"><a href="${cdnjsParent.prefix}">${cdnjsParent.prefix}</a>${crumbs}</nav>
<section class="panel">
  <div class="panel-head">
    <div class="directory-toolbar">
      <input id="directory-search" type="search" aria-label="Filter this directory" placeholder="Filter this directory" autocomplete="off" spellcheck="false" disabled>
      <span id="directory-count" role="status">${sorted.length} entries</span>
    </div>
    <span><a href="?C=N&O=${nextOrder('N')}">Name${indicator('N')}</a> · <a href="?C=S&O=${nextOrder('S')}">Size${indicator('S')}</a> · <a href="?C=M&O=${nextOrder('M')}">Modified${indicator('M')}</a></span>
  </div>
  <div class="table-wrap"><table><thead><tr><th>File name</th><th>Size</th><th>Modified</th></tr></thead><tbody>${rows}<tr id="directory-empty"${sorted.length ? ' hidden' : ''}><td colspan="3">No matching entries</td></tr></tbody></table></div>
</section>
<p class="footer">Powered by <a href="${escapeHtml(origin)}/">MirrorDock</a> · Upstream cdnjs</p>
</main><script>${directoryFilter}</script></body></html>`;
}

function localRedirect(parsed, origin, source) {
  const match = routes.find(route => {
    const base = new URL(route.upstream);
    return parsed.origin === base.origin && parsed.pathname.startsWith(base.pathname);
  });
  if (!match) return null;
  if (match.authorization && source.credentialScope !== match.credentialScope) return null;
  const base = new URL(match.upstream);
  return `${origin}${match.prefix}${parsed.pathname.slice(base.pathname.length)}${parsed.search}${parsed.hash}`;
}

function rewriteMetadata(text, origin, source) {
  // Match only catalogued URL bases; never accept a host supplied in a query string.
  const byUpstream = [...catalog].sort((a, b) => b.upstream.length - a.upstream.length);
  for (const route of byUpstream) {
    // Keep research identifiers and citations intact. Only localize file links.
    if (source.category === 'academic' || route.category === 'academic') {
      if (source.category !== route.category || !route.id.startsWith(source.id + '-')) continue;
      // OpenML serializes URLs with escaped slashes. Preserve all other JSON bytes.
      text = text.replaceAll(route.upstream.replaceAll('/', '\\/'), origin + route.prefix);
    }
    if (route.rewriteMetadata === false) continue;
    const local = origin + route.prefix;
    text = text.replaceAll(route.upstream, local);
    text = text.replaceAll(route.upstream.replace(/^https:/, ''), local.replace(/^https?:/, ''));
    text = text.replaceAll(JSON.stringify(route.upstream.slice(0, -1)), JSON.stringify(local.slice(0, -1)));
  }
  return text;
}

async function readMetadata(body) {
  const chunks = [];
  let size = 0;
  for await (const chunk of body) {
    size += chunk.length;
    if (size > maxMetadataBytes) throw new Error('Upstream metadata exceeds 32 MiB');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

// The transport is the single external boundary. Express and the local preview
// use the same handler; tests replace only the upstream fetch transport.
function createResourceGateway({ fetch: upstreamFetch = globalThis.fetch } = {}) {
  return async function resourceGateway(req, res) {
    const origin = `${req.protocol || (req.socket.encrypted ? 'https' : 'http')}://${req.headers.host}`;
    const incoming = new URL(req.originalUrl || req.url, origin);
    const directoryAlias = [cdnjsParent, cdnjs].find(item => `${incoming.pathname}/` === item.prefix);
    const route = directoryAlias || (incoming.pathname === cdnjsParent.prefix ? cdnjsParent : routes.find(item => incoming.pathname.startsWith(item.prefix)));
    if (!route) return false;
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
    const forwardsAuthorization = Boolean(route.authorization);
    const allowedHeaders = 'Range, If-Range, If-None-Match, If-Modified-Since';
    res.setHeader('Access-Control-Allow-Headers', forwardsAuthorization ? `Authorization, ${allowedHeaders}` : allowedHeaders);
    const exposedHeaders = ['Content-Range', 'Accept-Ranges', 'ETag', 'Last-Modified'];
    if (forwardsAuthorization) exposedHeaders.push(...authResponseHeaders);
    res.setHeader('Access-Control-Expose-Headers', exposedHeaders.join(', '));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return true; }
    if (!['GET', 'HEAD'].includes(req.method)) { res.setHeader('Allow', 'GET, HEAD, OPTIONS'); res.writeHead(405); res.end('Read-only resource service'); return true; }
    if (directoryAlias) {
      res.writeHead(308, { Location: directoryAlias.prefix + incoming.search });
      res.end();
      return true;
    }
    const authorization = req.headers.authorization?.trim();
    const credential = forwardsAuthorization ? authorization : undefined;
    const signedDownload = route.category === 'academic' && (incoming.searchParams.has('X-Goog-Signature') || incoming.searchParams.has('auth_key'));
    const privateResponse = Boolean(credential) || route.authorization === 'required' || signedDownload;
    if (forwardsAuthorization) res.setHeader('Vary', 'Authorization');
    if (privateResponse) res.setHeader('Cache-Control', 'private, no-store');
    if (route.authorization === 'required' && !credential) {
      res.setHeader('WWW-Authenticate', `Bearer realm="${route.name}"`);
      res.writeHead(401); res.end('This resource requires an Authorization header'); return true;
    }

    const base = new URL(route.upstream);
    const target = new URL(incoming.pathname.slice(route.prefix.length), base);
    target.search = incoming.search;
    if (target.origin !== base.origin || !target.pathname.startsWith(base.pathname)) { res.writeHead(400); res.end('Invalid resource path'); return true; }
    const headers = new Headers({ 'accept-encoding': 'identity' });
    for (const key of requestHeaders) if (req.headers[key]) headers.set(key, req.headers[key]);
    if (route.category === 'academic' || route.id === 'bioconductor' || route.id === 'julia-storage') {
      headers.set('user-agent', 'MirrorDock/1.0');
    }
    const directoryRequest = route.directory && incoming.pathname.endsWith('/');
    if (directoryRequest) {
      headers.delete('if-none-match');
      headers.delete('if-modified-since');
    }
    if (credential) headers.set('authorization', credential);
    const abort = new AbortController();
    const onClose = () => abort.abort();
    res.once('close', onClose);
    try {
      const upstream = await upstreamFetch(target, { method: req.method, headers, redirect: 'manual', signal: abort.signal });
      if (route.directory && upstream.status === 404) {
        await upstream.body?.cancel();
        return false;
      }
      const location = upstream.headers.get('location');
      if (location && upstream.status >= 300 && upstream.status < 400) {
        const redirected = localRedirect(new URL(location, target), origin, route);
        await upstream.body?.cancel();
        if (!redirected) { res.writeHead(502); res.end('Resource upstream redirect unavailable'); return true; }
        if (route.category === 'academic') res.setHeader('Cache-Control', 'private, no-store');
        res.writeHead(upstream.status, { Location: redirected }); res.end(); return true;
      }
      for (const key of responseHeaders) {
        if (privateResponse && (key === 'cache-control' || key === 'expires')) continue;
        if (forwardsAuthorization && key === 'vary') continue;
        if (upstream.headers.has(key)) res.setHeader(key, upstream.headers.get(key));
      }
      if (forwardsAuthorization) {
        res.setHeader('Vary', [upstream.headers.get('vary'), 'Authorization'].filter(Boolean).join(', '));
        for (const key of authResponseHeaders) {
          if (upstream.headers.has(key)) res.setHeader(key, upstream.headers.get(key));
        }
      }
      // Native fetch can decode a response; do not forward an encoded length or encoding.
      const type = (upstream.headers.get('content-type') || '').split(';')[0].trim();
      if (directoryRequest && upstream.ok && type === 'application/json') {
        res.setHeader('Cache-Control', 'no-store');
        for (const key of ['ETag', 'Last-Modified', 'Expires']) res.removeHeader(key);
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Content-Security-Policy', `default-src 'none'; script-src 'sha256-${directoryFilterHash}'; style-src 'unsafe-inline'; img-src 'self' data:`);
        if (req.method === 'HEAD') { res.writeHead(upstream.status); res.end(); return true; }
        const data = JSON.parse(await readMetadata(upstream.body));
        const urlSort = incoming.searchParams.get('C');
        const urlOrder = incoming.searchParams.get('O');
        const html = directoryPage({ origin, pathname: incoming.pathname, items: Array.isArray(data) ? data : [], sortColumn: ['N', 'S', 'M'].includes(urlSort) ? urlSort : 'N', sortOrder: urlOrder === 'D' ? 'D' : 'A' });
        res.writeHead(upstream.status); res.end(html); return true;
      }
      if (forwardsAuthorization || route.category === 'academic' || type === 'text/html') res.setHeader('Content-Security-Policy', "sandbox; default-src 'none'; style-src 'unsafe-inline'");
      const rewrite = req.method === 'GET' && upstream.status === 200 && route.rewriteTypes.includes(type);
      if (rewrite) {
        const text = rewriteMetadata(await readMetadata(upstream.body), origin, route);
        res.removeHeader('ETag');
        res.setHeader('Content-Type', `${type}; charset=utf-8`);
        res.writeHead(upstream.status); res.end(text);
      } else {
        res.writeHead(upstream.status);
        if (req.method === 'HEAD' || !upstream.body) res.end();
        else await pipeline(Readable.fromWeb(upstream.body), res);
      }
    } catch (error) {
      if (!res.headersSent) { res.writeHead(502); res.end('Resource upstream unavailable'); }
      else res.destroy(error);
    } finally { res.removeListener('close', onClose); }
    return true;
  };
}

module.exports = { catalog, createResourceGateway };
