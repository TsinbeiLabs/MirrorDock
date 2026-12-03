import resourceCatalog from '../lib/resourceCatalog.json'

const registries = [
  { registryId: 'docker-hub', name: 'Docker Hub', icon: 'fab fa-docker', color: '#2496ed', prefix: 'docker.io' },
  { registryId: 'ghcr', name: 'GHCR', icon: 'fab fa-github', color: '#7c4dff', prefix: 'ghcr.io' },
  { registryId: 'quay', name: 'Quay', icon: '/images/registry/quay.svg', color: '#40b4e5', prefix: 'quay.io' },
  { registryId: 'k8s', name: 'Kubernetes', icon: '/images/registry/kubernetes.svg', color: '#326ce5', prefix: 'registry.k8s.io' },
  { registryId: 'gcr', name: 'Google Container Registry', icon: 'fab fa-google', color: '#4285f4', prefix: 'gcr.io' },
  { registryId: 'mcr', name: 'Microsoft Container Registry', icon: 'fab fa-microsoft', color: '#0078d4', prefix: 'mcr.microsoft.com' },
  { registryId: 'elastic', name: 'Elastic', icon: '/images/registry/elastic.svg', color: '#fec514', prefix: 'docker.elastic.co' },
  { registryId: 'nvcr', name: 'NVIDIA NGC', icon: '/images/registry/nvidia.svg', color: '#76b900', prefix: 'nvcr.io' }
]

const containers = [
  { id: 'proxy', name: 'docker-proxy', image: 'ghcr.io/tsinbei/docker-proxy:latest', state: 'running', cpu: '2.8%', memory: '148 MB', created: '今天 09:14' },
  { id: 'caddy', name: 'caddy', image: 'caddy:2-alpine', state: 'running', cpu: '0.4%', memory: '36 MB', created: '昨天 18:42' },
  { id: 'watchtower', name: 'watchtower', image: 'containrrr/watchtower:latest', state: 'paused', cpu: '0.0%', memory: '—', created: '11 月 28 日' },
  { id: 'backup', name: 'config-backup', image: 'restic/restic:latest', state: 'exited', cpu: '—', memory: '—', created: '11 月 27 日' }
]

const points = Array.from({ length: 30 }, (_, i) => ({
  ts: Date.now() - (29 - i) * 5 * 60 * 1000,
  cpu: 18 + Math.round(Math.sin(i / 2) * 7 + i % 4),
  memory: 38 + Math.round(Math.cos(i / 3) * 4 + i % 3),
  disk: 62 + Math.round(Math.sin(i / 5) * 2),
  netRx: 180000 + i * 4300,
  netTx: 74000 + i * 1900
}))

const json = (res, data, status = 200) => {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(data))
}

export function mockApiPlugin() {
  let authenticated = true
  let monitoring = { isEnabled: true, notificationType: 'telegram', telegramToken: '', telegramChatId: '', monitorInterval: 60, enableTrafficAlert: true, rxRateThreshold: 100, txRateThreshold: 100, dailyTrafficThreshold: 500, singleIpDailyThreshold: 100 }
  let goConfig = { server: { listen: ':5000', read_timeout: 30, write_timeout: 60, idle_timeout: 120 }, default: 'docker-hub', registries: registries.map(r => ({ name: r.registryId, hosts: [`${r.registryId}.example.com`], upstream: `https://${r.prefix}`, auth: { type: 'token' }, enabled: true })) }
  return {
    name: 'docker-proxy-mock-api',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/api', (req, res) => {
        const url = new URL(req.url, 'http://localhost')
        const path = url.pathname
        if (path === '/registry/search-all' || path.startsWith('/registry/search/')) {
          const keyword = (url.searchParams.get('term') || '').toLowerCase()
          const results = [
            { name: 'nginx', fullName: 'library/nginx', description: 'Official NGINX container image. High-performance web server and reverse proxy.', isOfficial: true, stars: 20400, pulls: 1000000000 },
            { name: 'nginx-unprivileged', fullName: 'nginxinc/nginx-unprivileged', description: 'NGINX image that runs as an unprivileged user.', stars: 740, pulls: 50000000 },
            { name: 'redis', fullName: 'library/redis', description: 'Redis is an open source key-value store.', isOfficial: true, stars: 13400, pulls: 1000000000 }
          ].filter(r => r.fullName.includes(keyword))
          const result = { registry: path.split('/').pop() === 'search-all' ? 'docker-hub' : path.split('/').pop(), registryName: 'Docker Hub', count: results.length, results }
          return json(res, path === '/registry/search-all' ? { registries: [result], perRegistryLimit: 20 } : result)
        }
        if (path.startsWith('/registry/tags/')) return json(res, { count: 3, results: ['latest', 'alpine', 'stable'].map(name => ({ name, size: 48700000, lastUpdated: '2026-12-02T08:20:00Z', images: [{ os: 'linux', architecture: 'amd64' }, { os: 'linux', architecture: 'arm64' }] })) })
        if (path === '/documentation/1') return json(res, { id: 1, title: '开始使用', content: '## 拉取镜像\n\n在「镜像加速」中填写 `nginx:alpine`，生成并复制拉取命令。\n\n```sh\ndocker pull hub.example.com/library/nginx:alpine\n```\n\n预览中的 example.com 是示例域名，请在部署时配置自己的代理地址。' })
        const routes = {
          '/resources': resourceCatalog,
          '/check-session': { success: authenticated, requireChangePassword: false },
          '/config': { logo: '', siteName: 'Docker Proxy' },
          '/site': { githubUrl: 'https://github.com/TsinbeiLabs/Docker-Proxy' },
          '/site/landing-visible': { visible: true },
          '/user-info': { username: 'admin' },
          '/runtimeSettings': { settings: { hostName: 'proxy-edge-01', secureCookieMode: 'auto', registryTagCacheTtlMs: 1800000, registryTagMetadataConcurrency: 8, registryTagsMax: 5000, registryCacheMaxEntries: 512, registryTokenCacheMaxEntries: 256, registryCacheCleanupIntervalMs: 60000 }, fields: {}, startup: { goProxyAdminUrl: 'http://go-proxy:5001', goProxyAdminTokenConfigured: true, sessionSecretSource: 'file' } },
          '/monitoring-config': monitoring,
          '/stopped-containers': containers.filter(c => c.state === 'exited'),
          '/ipAccess': { mode: 'off', whitelist: [], blacklist: [] },
          '/cache': { config: { enabled: true, backend: 'disk', dir: '/app/cache', max_size_gb: 50, blob_ttl: 0, manifest_ttl: 300, tags_ttl: 300 }, stats: { enabled: true, hits: 8420, misses: 430, hitRate: 95.1, entries: 182, sizeBytes: 18 * 1024 ** 3, bytesServed: 42 * 1024 ** 3 } },
          '/documentation/documents': [{ id: 1, title: '开始使用', published: true, content: '## 拉取镜像\n\n在镜像加速页填写镜像地址，生成对应的拉取命令。' }],
          '/captcha': { captcha: 'MD3', captchaId: 'preview' },
          '/menu/items': [{ text: 'GitHub', link: 'https://github.com/TsinbeiLabs/Docker-Proxy', icon: 'github', newTab: true }],
          '/config/registry-configs/enabled': registries.map(r => ({ ...r, proxyUrl: `${r.registryId}.example.com`, enabled: true })),
          '/config/registry-configs': registries.map(r => ({ ...r, proxyUrl: `${r.registryId}.example.com`, enabled: true })),
          '/goProxy/config': goConfig,
          '/network-traffic': { current: { rxSec: 2516582, txSec: 655360, rxBytes: 782 * 1024 ** 3, txBytes: 124 * 1024 ** 3, activeInterfaces: ['eth0'] }, history: { window: { rxTotal: 34 * 1024 ** 3, txTotal: 12 * 1024 ** 3 }, points: points.map(p => ({ ts: p.ts, rxRate: p.netRx, txRate: p.netTx })) } },
          '/registry/list': registries,
          '/documentation/published': [{ id: 1, title: '开始使用', content: '# 开始使用\n\n把镜像地址填入加速器，就能生成对应的 Docker 配置。' }],
          '/metrics/history': { points },
          '/system-resources': {
            cpu: { usage: 22, cores: 8, loadAvg: [1.76, 1.42, 1.31], temp: 48 },
            memory: { usedPercentage: 44, used: 18 * 1024 ** 3, total: 40 * 1024 ** 3, available: 22 * 1024 ** 3 },
            diskSpace: { usedPercentage: 62, used: 124 * 1024 ** 3, size: 200 * 1024 ** 3, available: 76 * 1024 ** 3 },
            network: { rxSec: 2.4 * 1024 ** 2, txSec: 640 * 1024 },
            system: { hostname: 'proxy-edge-01', uptime: 86400 * 12 + 3600 * 4 + 60 * 28 }
          },
          '/docker/status': containers,
          '/goProxy/status': { running: true, version: '1.4.0', uptime: '12 天 4 小时' },
          '/goProxy/stats': { requests: 18420, bytes: 782 * 1024 ** 3, errors: 12 }
        }
        if (req.method === 'GET' && routes[path] !== undefined) return json(res, routes[path])
        if (req.method === 'POST' && ['/monitoring-config', '/toggle-monitoring', '/test-notification'].includes(path)) {
          let body = ''
          req.on('data', chunk => { body += chunk })
          req.on('end', () => {
            try { const data = JSON.parse(body); if (path !== '/test-notification') monitoring = { ...monitoring, ...data }; json(res, { success: true }) }
            catch { json(res, { error: 'Invalid data' }, 400) }
          })
          return
        }
        if (path.startsWith('/docker/logs-poll/')) return json(res, '2026-12-03 09:14:00 server started\n2026-12-03 09:14:01 registry route ready\n2026-12-03 09:14:12 GET /v2/library/nginx/manifests/alpine 200')
        if (req.method === 'POST' && path.startsWith('/docker/containers/')) {
          const [, , , id, action] = path.split('/')
          const item = containers.find(c => c.id === id)
          if (!item) return json(res, { error: 'Container not found' }, 404)
          if (action === 'remove') containers.splice(containers.indexOf(item), 1)
          else item.state = action === 'stop' ? 'exited' : 'running'
          return json(res, { success: true })
        }
        if (req.method === 'PUT' && path === '/goProxy/config') {
          let body = ''
          req.on('data', chunk => { body += chunk })
          req.on('end', () => { try { goConfig = JSON.parse(body); json(res, { success: true }) } catch { json(res, { error: 'Invalid data' }, 400) } })
          return
        }
        if (req.method === 'POST' && path === '/goProxy/reload') return json(res, { success: true })
        if (req.method === 'POST' && path === '/login') { authenticated = true; return json(res, { success: true }) }
        if (req.method === 'POST' && path === '/logout') { authenticated = false; return json(res, { success: true }) }
        return json(res, { error: 'Mock API: route not implemented' }, 404)
      })
    }
  }
}
