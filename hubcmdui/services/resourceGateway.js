const { Readable } = require('node:stream');
const { pipeline } = require('node:stream/promises');
const catalog = require('../lib/resourceCatalog.json');

const requestHeaders = ['accept', 'accept-language', 'user-agent', 'range', 'if-range', 'if-none-match', 'if-modified-since'];
const responseHeaders = ['content-type', 'cache-control', 'expires', 'last-modified', 'etag', 'content-range', 'accept-ranges', 'vary', 'content-disposition'];
const maxMetadataBytes = 32 * 1024 * 1024;
const routes = [...catalog].sort((a, b) => b.prefix.length - a.prefix.length);

function localURL(upstream, origin) {
  const parsed = new URL(upstream);
  const match = routes.find(route => {
    const base = new URL(route.upstream);
    return parsed.origin === base.origin && parsed.pathname.startsWith(base.pathname);
  });
  if (!match) return null;
  const base = new URL(match.upstream);
  return `${origin}${match.prefix}${parsed.pathname.slice(base.pathname.length)}${parsed.search}${parsed.hash}`;
}

function rewriteMetadata(text, origin) {
  // Match only catalogued URL bases; never accept a host supplied in a query string.
  const byUpstream = [...catalog].sort((a, b) => b.upstream.length - a.upstream.length);
  for (const route of byUpstream) {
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
    const route = routes.find(item => incoming.pathname.startsWith(item.prefix));
    if (!route) return false;
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Range, If-Range, If-None-Match, If-Modified-Since');
    res.setHeader('Access-Control-Expose-Headers', 'Content-Range, Accept-Ranges, ETag, Last-Modified');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return true; }
    if (!['GET', 'HEAD'].includes(req.method)) { res.setHeader('Allow', 'GET, HEAD, OPTIONS'); res.writeHead(405); res.end('Read-only resource service'); return true; }

    const base = new URL(route.upstream);
    const target = new URL(incoming.pathname.slice(route.prefix.length), base);
    target.search = incoming.search;
    if (target.origin !== base.origin || !target.pathname.startsWith(base.pathname)) { res.writeHead(400); res.end('Invalid resource path'); return true; }
    const headers = new Headers({ 'accept-encoding': 'identity' });
    for (const key of requestHeaders) if (req.headers[key]) headers.set(key, req.headers[key]);
    const abort = new AbortController();
    const onClose = () => abort.abort();
    res.once('close', onClose);
    try {
      const upstream = await upstreamFetch(target, { method: req.method, headers, redirect: 'manual', signal: abort.signal });
      const location = upstream.headers.get('location');
      if (location && upstream.status >= 300 && upstream.status < 400) {
        const redirected = localURL(new URL(location, target), origin);
        await upstream.body?.cancel();
        if (!redirected) { res.writeHead(502); res.end('Upstream redirect is outside the resource catalog'); return true; }
        res.writeHead(upstream.status, { Location: redirected }); res.end(); return true;
      }
      for (const key of responseHeaders) if (upstream.headers.has(key)) res.setHeader(key, upstream.headers.get(key));
      // Native fetch can decode a response; do not forward an encoded length or encoding.
      const type = (upstream.headers.get('content-type') || '').split(';')[0].trim();
      if (type === 'text/html') res.setHeader('Content-Security-Policy', "sandbox; default-src 'none'; style-src 'unsafe-inline'");
      const rewrite = req.method === 'GET' && upstream.status === 200 && route.rewriteTypes.includes(type);
      if (rewrite) {
        const text = rewriteMetadata(await readMetadata(upstream.body), origin);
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
