<template>
  <div v-if="visible === true" class="landing">
    <header class="public-header">
      <router-link to="/" class="brand"><img :src="logo" alt="MirrorDock" @error="logo = defaultLogo" /><span>MirrorDock</span></router-link>
      <div class="header-actions">
        <span v-if="isPreview" class="preview-chip">{{ t('md3.preview') }}</span>
        <el-dropdown v-if="menuItems.length" trigger="click"><button class="text-button public-menu" :aria-label="t('md3.menu')"><el-icon class="menu-symbol"><Operation /></el-icon><span>{{ t('md3.menu') }}</span><el-icon class="menu-caret"><ArrowDown /></el-icon></button>
          <template #dropdown><el-dropdown-menu><el-dropdown-item v-for="m in menuItems" :key="m.link"><a :href="m.link" :target="m.newTab ? '_blank' : '_self'" rel="noopener noreferrer">{{ m.text }}</a></el-dropdown-item></el-dropdown-menu></template>
        </el-dropdown>
        <LangSwitch />
        <el-dropdown trigger="click" @command="setMode"><button class="icon-button" :aria-label="t('layout.themeAuto')"><el-icon><Moon v-if="effective === 'dark'" /><Sunny v-else /></el-icon></button>
          <template #dropdown><el-dropdown-menu><el-dropdown-item command="light">{{ t('layout.themeLight') }}</el-dropdown-item><el-dropdown-item command="dark">{{ t('layout.themeDark') }}</el-dropdown-item><el-dropdown-item command="auto">{{ t('layout.themeAuto') }}</el-dropdown-item></el-dropdown-menu></template>
        </el-dropdown>
        <router-link to="/admin" class="console-link" :aria-label="t('md3.workspace')"><el-icon><Setting /></el-icon><span>{{ t('md3.workspace') }}</span></router-link>
      </div>
    </header>

    <main class="public-main">
      <div class="page-heading"><h1>{{ t('resources.title') }}</h1><p>{{ t('resources.subtitle') }}</p></div>
      <nav class="category-nav" :aria-label="t('resources.title')"><button v-for="key in ['containers', 'packages', 'academic', 'fonts', 'libraries', 'source', 'avatars']" :key="key" :aria-pressed="section === key" :class="{ active: section === key }" @click="section = key">{{ t('resources.categories.' + key) }}</button></nav>
      <template v-if="section === 'containers'">
      <nav class="primary-tabs" :aria-label="t('md3.publicSite')">
        <button v-for="item in tabs" :key="item.id" :class="{ active: tab === item.id }" :aria-current="tab === item.id ? 'page' : undefined" @click="tab = item.id"><el-icon><component :is="item.icon" /></el-icon>{{ item.label }}</button>
      </nav>

      <section v-if="tab === 'accelerate'" class="accelerator-layout">
        <div class="accelerator-form surface">
          <div class="section-heading"><span class="tonal-icon"><el-icon><Position /></el-icon></span><h2>{{ t('md3.imageAddress') }}</h2></div>
          <form @submit.prevent="generateCommands">
            <label for="image-address">{{ t('md3.imageAddress') }}</label>
            <div class="outlined-input"><el-icon><Box /></el-icon><input id="image-address" v-model="imageInput" placeholder="nginx:alpine" autocomplete="off" spellcheck="false" /></div>
            <div class="image-example"><button type="button" class="text-button" @click="imageInput = 'nginx:alpine'; generateCommands()">{{ t('md3.tryImage') }}<el-icon><ArrowRight /></el-icon></button></div>
            <button class="filled-button generate-button" type="submit"><el-icon><Position /></el-icon>{{ t('md3.generate') }}</button>
          </form>
          <p class="input-note">{{ t('md3.registryHint') }}</p>
        </div>
        <div class="command-panel surface" :class="{ 'has-command': commands.length }">
          <div class="command-toolbar"><span><el-icon><Monitor /></el-icon>{{ t('md3.commandReady') }}</span><span class="terminal-label">Docker CLI</span></div>
          <template v-if="commands.length">
            <div class="command-body"><span class="command-comment"># {{ registryName }}</span><div class="terminal-line"><span class="prompt" aria-hidden="true">$</span><pre>{{ quickCommandText }}</pre></div><button class="terminal-copy" :aria-label="t('landing.copyQuickCommands')" @click="copyCmd(quickCommandText)"><el-icon><CopyDocument /></el-icon>{{ t('landing.copyQuickCommands') }}</button></div>
            <div class="command-followup"><div class="followup-title">{{ t('md3.commandMore') }}</div><details v-for="c in commands.filter(command => command.type === 'original')" :key="c.type"><summary>{{ c.label }}<el-icon><ArrowDown /></el-icon></summary><div class="followup-code"><code>{{ c.text }}</code><button class="icon-button" :aria-label="t('common.copy')" @click="copyCmd(c.text)"><el-icon><CopyDocument /></el-icon></button></div></details>
              <div class="quick-copy"><span>{{ t('landing.quickExecTitle') }}</span><button v-for="q in quickCmds" :key="q.os" @click="copyCmd(q.text)">{{ q.os }}</button></div>
            </div>
          </template>
          <div v-else class="command-empty"><div class="terminal-illustration" aria-hidden="true"><span>&gt;_</span><i></i><i></i><i></i></div><p>{{ t('md3.commandPlaceholder') }}</p></div>
        </div>
        <section class="registry-section"><div class="section-header"><h2>{{ t('md3.registryTitle') }}</h2><span class="registry-count">{{ registries.length }} Registry</span></div>
          <div class="registry-grid"><div v-for="r in registries" :key="r.id" class="registry-tile"><span class="registry-symbol" :style="{ color: r.color || registryBrand(r.id).color }"><img v-if="isBrandRegistryIcon(r)" :src="registryIcon(r)" :alt="`${r.name} logo`" /><i v-else-if="isFontAwesomeBrand(r)" :class="registryIcon(r)" aria-hidden="true"></i><el-icon v-else><Box /></el-icon></span><div><strong>{{ r.name }}</strong><code>{{ r.proxyUrl || r.prefix }}</code></div><el-icon class="registry-enabled"><CircleCheck /></el-icon></div></div>
        </section>
      </section>

      <section v-else-if="tab === 'search'" class="search-section surface">
        <div class="search-controls"><el-select v-model="scope" :aria-label="t('landing.selectRegistryPlatform')" @change="changeScope"><el-option :label="t('common.all')" value="all" /><el-option v-for="r in registries" :key="r.id" :label="r.name" :value="r.id" /></el-select><form @submit.prevent="searchImages(1)"><el-input v-model="searchInput" :prefix-icon="Search" :aria-label="t('md3.searchLabel')" :placeholder="t('md3.searchLabel')" clearable /><button class="filled-button" :disabled="searching"><el-icon><Search /></el-icon>{{ t('common.search') }}</button></form></div>
        <div v-if="searchError" class="error-message" role="alert">{{ searchError }}<el-button @click="searchImages(1)">{{ t('landing.reload') }}</el-button></div>
        <div v-loading="searching" ref="resultsRef">
          <template v-if="!tagView">
            <div v-if="results.length" class="result-summary">{{ t('landing.foundAboutPrefix') }} {{ fmtCount(searchTotal) }} {{ t('landing.relatedImagesUnit') }}</div>
            <article v-for="r in results" :key="`${r.registryId}/${r.fullName}`" class="image-result"><div class="image-result-main"><div class="image-result-heading"><span class="tonal-icon"><el-icon><Box /></el-icon></span><h2>{{ r.fullName || r.name }}</h2><span v-if="r.isOfficial" class="official-chip">{{ t('landing.official') }}</span><span class="result-registry">{{ r.registry }}</span></div><div class="image-description" v-html="renderDescription(r.description)"></div><div class="image-metadata"><span v-if="r.stars || r.star_count"><el-icon><Star /></el-icon>{{ fmtCount(r.stars || r.star_count) }}</span><span v-if="r.pulls || r.pull_count"><el-icon><Download /></el-icon>{{ fmtCount(r.pulls || r.pull_count) }}</span><code>{{ upstreamRefFor(r) }}</code><button class="icon-button" :aria-label="t('landing.copyImageNameTitle')" @click="copyCmd(upstreamRefFor(r))"><el-icon><CopyDocument /></el-icon></button></div></div><div class="image-actions"><button class="tonal-button" @click="useImage(r)">{{ t('landing.useThisImage') }}</button><button v-if="canViewTags(r)" class="text-button" @click="openTags(r)">{{ t('landing.viewTags') }}<el-icon><ArrowRight /></el-icon></button></div></article>
            <div v-if="searched && !results.length && !searching && !searchError" class="search-empty"><el-icon><Search /></el-icon><p>{{ t('md3.searchEmpty') }}</p><p v-if="['ghcr', 'gcr', 'k8s', 'mcr', 'elastic', 'nvcr'].includes(scope)">{{ t('landing.noResultTip') }}</p></div>
            <div v-if="!searched" class="search-empty"><el-icon><Search /></el-icon><p>{{ t('landing.enterKeywordToSearch') }}</p></div>
            <div v-if="searchPages > 1" class="pager"><el-button :disabled="searchPage <= 1" @click="searchImages(searchPage - 1)">{{ t('landing.prevPage') }}</el-button><span>{{ searchPage }} / {{ searchPages }}</span><el-button :disabled="searchPage >= searchPages" @click="searchImages(searchPage + 1)">{{ t('landing.nextPage') }}</el-button></div>
          </template>
          <div v-else v-loading="tagView.loading" class="tag-panel"><button class="text-button" @click="tagView = null"><el-icon><ArrowLeft /></el-icon>{{ t('landing.backToResults') }}</button><h2>{{ tagView.imageName }}</h2><p class="image-description">{{ tagView.description }}</p>
            <el-alert v-if="tagView.source === 'github-release'" :title="t('landing.tagsDegradedFallback')" type="warning" :closable="false" />
            <el-alert v-else-if="tagView.metadataFailed" :title="t('landing.tagsDegradedPartial', { count: tagView.metadataFailed })" type="warning" :closable="false" />
            <div v-if="tagView.error" class="error-message" role="alert">{{ tagView.error }}<el-button @click="loadTagsPage(tagView.page)">{{ t('landing.reload') }}</el-button></div>
            <el-input v-model="tagFilter" :aria-label="t('landing.searchTagPlaceholder')" :placeholder="t('landing.searchTagPlaceholder')" :prefix-icon="Search" clearable class="tag-filter" />
            <template v-if="compactTags">
              <ul v-if="filteredTags.length" class="admin-records tag-cards">
                <li v-for="row in filteredTags" :key="tagNameOf(row)" class="admin-record">
                  <div class="admin-record-head">
                    <strong>{{ tagNameOf(row) }}</strong>
                    <el-button type="primary" plain @click="useTag(row)">{{ t('common.use') }}</el-button>
                  </div>
                  <span v-for="arch in tagArchitectures(row)" :key="arch" class="arch-chip">{{ arch }}</span>
                  <dl class="admin-record-fields">
                    <div><dt>{{ t('landing.thSize') }}</dt><dd>{{ formatBytes(row.size) }}</dd></div>
                    <div><dt>{{ t('landing.thUpdateTime') }}</dt><dd>{{ row.lastUpdated ? new Date(row.lastUpdated).toLocaleDateString() : '—' }}</dd></div>
                  </dl>
                </li>
              </ul>
              <el-empty v-else-if="!tagView.loading && !tagView.error" :image-size="60" />
            </template>
            <template v-else>
            <el-table :data="filteredTags"><el-table-column label="Tag" min-width="160"><template #default="{ row }"><strong>{{ tagNameOf(row) }}</strong></template></el-table-column><el-table-column label="OS / ARCH" min-width="220"><template #default="{ row }"><span v-if="!tagArchitectures(row).length">{{ t('landing.unknown') }}</span><span v-for="arch in tagArchitectures(row).slice(0, expandedArch[tagNameOf(row)] ? undefined : 3)" :key="arch" class="arch-chip">{{ arch }}</span><button v-if="tagArchitectures(row).length > 3" class="text-button" @click="expandedArch[tagNameOf(row)] = !expandedArch[tagNameOf(row)]">{{ expandedArch[tagNameOf(row)] ? t('landing.collapse') : '+' + (tagArchitectures(row).length - 3) }}</button></template></el-table-column><el-table-column :label="t('landing.thSize')" min-width="100"><template #default="{ row }">{{ formatBytes(row.size) }}</template></el-table-column><el-table-column :label="t('landing.thUpdateTime')" min-width="140"><template #default="{ row }">{{ row.lastUpdated ? new Date(row.lastUpdated).toLocaleDateString() : '—' }}</template></el-table-column><el-table-column :label="t('common.actions')" width="100"><template #default="{ row }"><el-button type="primary" plain size="small" @click="useTag(row)">{{ t('common.use') }}</el-button></template></el-table-column></el-table>
            </template>
            <div v-if="tagView.totalPages > 1" class="pager"><el-button :disabled="tagView.page <= 1" @click="loadTagsPage(tagView.page - 1)">{{ t('landing.prevPage') }}</el-button><span>{{ tagView.page }} / {{ tagView.totalPages }}</span><el-button :disabled="tagView.page >= tagView.totalPages" @click="loadTagsPage(tagView.page + 1)">{{ t('landing.nextPage') }}</el-button></div>
          </div>
        </div>
      </section>

      </template>
      <ResourceCatalog v-else :category="section" />
    </main>
    <footer class="public-footer"><span>MirrorDock</span><a v-if="icpConfig.enabled && icpConfig.number" class="icp-link" href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer">{{ icpConfig.number }}</a><a :href="githubUrl" target="_blank" rel="noopener noreferrer">GitHub <el-icon><TopRight /></el-icon></a></footer>
    <button v-if="showBackTop" class="back-top icon-button" :aria-label="t('landing.backToTop')" @click="scrollToTop"><el-icon><Top /></el-icon></button>
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted, onUnmounted, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import { ElMessage } from 'element-plus'
import { Box, Search, Position, Monitor, CopyDocument, ArrowRight, ArrowLeft, ArrowDown, Moon, Sunny, Setting, CircleCheck, Star, Download, TopRight, Top, Expand as Operation } from '@element-plus/icons-vue'
import { marked } from 'marked'
import { getConfig, getEnabledRegistryConfigs, getGoConfig, getMenuItems, getSiteInfo, getLandingVisible, searchAllRegistries, searchRegistry, getImageTags } from '../services'
import { sanitizeHtml } from '../lib/safeHtml'
import { useTheme } from '../composables/useTheme'
import LangSwitch from '../components/LangSwitch.vue'
import ResourceCatalog from './ResourceCatalog.vue'

const { t } = useI18n()
const { effective, setMode } = useTheme()
const isPreview = import.meta.env.MODE === 'mock'
const defaultLogo = '/images/mirrordock.svg'
const logo = ref(defaultLogo)
const githubUrl = ref('https://github.com/TsinbeiLabs/MirrorDock')
const icpConfig = reactive({ enabled: false, number: '' })
const visible = ref(null)
const menuItems = ref([])
const registries = ref([])
const props = defineProps({ initialSection: { type: String, default: 'containers' } })
const section = ref(props.initialSection)
watch(() => props.initialSection, value => { section.value = value })
const tabs = computed(() => [{ id: 'accelerate', icon: Position, label: t('landing.accelerate') }, { id: 'search', icon: Search, label: t('md3.imageSearch') }])
function savedTab() {
  try { const saved = localStorage.getItem('hubcmdui_landing_tab'); return ['accelerate', 'search'].includes(saved) ? saved : 'accelerate' } catch { return 'accelerate' }
}
const tab = ref(savedTab())
watch(tab, value => { try { localStorage.setItem('hubcmdui_landing_tab', value) } catch { /* Private browsing can disable storage. */ } })
const imageInput = ref('')
const commands = ref([])
const registryName = ref('')
watch(imageInput, value => { if (!value.trim()) commands.value = [] })
const quickCmds = computed(() => {
  const selected = commands.value.filter(c => c.type !== 'original').map(c => c.text)
  return [{ os: 'Linux', text: selected.join('\n') }, { os: 'Windows', text: selected.join('\r\n') }, { os: 'Mac', text: selected.join('\n') }]
})
const clientPlatform = String(globalThis.navigator?.userAgentData?.platform || globalThis.navigator?.platform || globalThis.navigator?.userAgent || '')
const clientLineEnding = /win/i.test(clientPlatform) ? '\r\n' : '\n'
const quickCommandText = computed(() => commands.value.filter(command => command.type !== 'original').map(command => command.text).join(clientLineEnding))
const upstreamHosts = { 'docker-hub': 'docker.io', ghcr: 'ghcr.io', gcr: 'gcr.io', quay: 'quay.io', k8s: 'registry.k8s.io', mcr: 'mcr.microsoft.com', elastic: 'docker.elastic.co', nvcr: 'nvcr.io' }
const registryBrands = {
  'docker-hub': { icon: 'fab fa-docker', color: '#2496ed' },
  ghcr: { icon: 'fab fa-github', color: '#7c4dff' },
  gcr: { icon: 'fab fa-google', color: '#4285f4' },
  quay: { icon: '/images/registry/quay.svg', color: '#40b4e5' },
  k8s: { icon: '/images/registry/kubernetes.svg', color: '#326ce5' },
  mcr: { icon: 'fab fa-microsoft', color: '#0078d4' },
  elastic: { icon: '/images/registry/elastic.svg', color: '#fec514' },
  nvcr: { icon: '/images/registry/nvidia.svg', color: '#76b900' }
}
function registryBrand(id) { return registryBrands[String(id || '').toLowerCase()] || { icon: 'el-box', color: '#64748b' } }
function registryIcon(registry) {
  const icon = registry.icon || registryBrand(registry.id).icon
  return icon.startsWith('fas ') || icon.startsWith('far ') ? registryBrand(registry.id).icon : icon
}
function isBrandRegistryIcon(registry) { return registryIcon(registry).startsWith('/') }
function isFontAwesomeBrand(registry) { return registryIcon(registry).startsWith('fab ') }
function detectImage(image) {
  const rules = [
    { id: 'docker-hub', re: /^([^/]+\.)?(docker\.io|library)\//i }, { id: 'ghcr', re: /^ghcr\.io\//i },
    { id: 'gcr', re: /^gcr\.io\//i }, { id: 'quay', re: /^quay\.io\//i },
    { id: 'k8s', re: /^(registry\.k8s\.io|k8s\.gcr\.io)\//i }, { id: 'mcr', re: /^mcr\.microsoft\.com\//i },
    { id: 'elastic', re: /^docker\.elastic\.co\//i }, { id: 'nvcr', re: /^nvcr\.io\//i }
  ]
  for (const rule of rules) if (rule.re.test(image)) return { registryId: rule.id, path: image.replace(rule.re, '') }
  return { registryId: 'docker-hub', path: image.includes('/') ? image : `library/${image}` }
}
function normalizeProxyHost(url) { return (url || '').trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '') }
function liveProxyHost(config, registryId) {
  const name = registryId === 'docker-hub' ? 'dockerhub' : registryId
  const registry = config?.registries?.find(item => item?.name === name)
  const upstream = (() => { try { return new URL(registry?.upstream || '').hostname.toLowerCase() } catch { return '' } })()
  return (registry?.hosts || []).map(normalizeProxyHost).find(host => host && host !== upstream && !host.endsWith('.your_domain_name')) || ''
}
function resolveUpstreamPull(id, imagePath, pullCommand) {
  if (pullCommand) return pullCommand
  if (id === 'docker-hub') return imagePath
  const prefix = upstreamHosts[id] || normalizeProxyHost(registries.value.find(r => r.id === id)?.prefix)
  return prefix && !imagePath.startsWith(prefix + '/') ? `${prefix}/${imagePath}` : imagePath
}
function setCommands(id, imagePath, originalImage) {
  const registry = registries.value.find(r => r.id === id)
  const path = id === 'docker-hub' && !imagePath.includes('/') ? `library/${imagePath}` : imagePath
  const host = normalizeProxyHost(registry?.proxyUrl || registry?.prefix || upstreamHosts[id])
  const proxyImage = host ? `${host}/${path}` : path
  registryName.value = registry?.name || id
  commands.value = [
    { type: 'proxy', label: t('landing.proxyPull'), text: `docker pull ${proxyImage}` },
    { type: 'original', label: t('landing.originalPull'), text: `docker pull ${originalImage}` },
    { type: 'rename', label: t('landing.renameImage'), text: `docker tag ${proxyImage} ${originalImage}` },
    { type: 'rmi', label: t('landing.removeProxy'), text: `docker rmi ${proxyImage}` }
  ]
}
function generateCommands() {
  const image = imageInput.value.trim()
  if (!image) return ElMessage.warning(t('landing.pleaseEnterImage'))
  const detected = detectImage(image)
  setCommands(detected.registryId, detected.path, image)
}
async function copyCmd(text) {
  if (navigator.clipboard && window.isSecureContext) {
    try { await navigator.clipboard.writeText(text); ElMessage.success(t('landing.copiedToClipboard')); return } catch { /* HTTP deployments retain the existing selection-based copy path. */ }
  }
  const input = document.createElement('textarea')
  const focus = document.activeElement
  const selection = document.getSelection()
  const range = selection?.rangeCount ? selection.getRangeAt(0) : null
  input.value = text
  input.setAttribute('readonly', '')
  input.style.cssText = 'position:fixed;opacity:0;width:1px;height:1px'
  document.body.appendChild(input)
  input.select()
  try { if (document.execCommand('copy')) ElMessage.success(t('landing.copiedToClipboard')); else ElMessage.error(t('landing.copyFailedManual')) } catch { ElMessage.error(t('landing.copyFailedManual')) }
  finally { input.remove(); focus?.focus({ preventScroll: true }); if (range && selection) { selection.removeAllRanges(); selection.addRange(range) } }
}

const scope = ref('all')
const searchInput = ref('')
const searching = ref(false)
const searched = ref(false)
const searchError = ref('')
const results = ref([])
const searchPage = ref(1)
const searchPages = ref(0)
const searchTotal = ref(0)
const resultsRef = ref(null)
const pageSize = 20
watch(searchInput, value => { if (!value.trim()) { results.value = []; searchPages.value = 0; searched.value = false; tagView.value = null } })
function withFullName(item) { return { ...item, fullName: item.fullName || (item.namespace ? `${item.namespace}/${item.name}` : item.name) } }
async function searchImages(page = 1) {
  const keyword = searchInput.value.trim()
  if (!keyword) return ElMessage.warning(t('landing.pleaseEnterKeyword'))
  searching.value = true
  searched.value = true
  searchError.value = ''
  tagView.value = null
  try {
    if (scope.value === 'all') {
      const response = await searchAllRegistries(keyword, page, pageSize)
      results.value = (response.registries || []).flatMap(r => (r.results || []).map(item => ({ ...withFullName(item), registry: r.registryName || r.registry, registryId: r.registry }))).sort((a, b) => Number(!!b.isOfficial) - Number(!!a.isOfficial))
      searchTotal.value = Math.max(0, ...(response.registries || []).map(r => r.count || 0))
      searchPages.value = Math.ceil(searchTotal.value / (response.perRegistryLimit || pageSize))
    } else {
      const response = await searchRegistry(scope.value, keyword, page, pageSize)
      results.value = (response.results || []).map(item => ({ ...withFullName(item), registry: response.registryName || scope.value, registryId: scope.value }))
      searchTotal.value = response.count || results.value.length
      searchPages.value = Math.ceil(searchTotal.value / pageSize)
    }
    searchPage.value = page
    await nextTick()
    if (page > 1) resultsRef.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  } catch (error) { searchError.value = t('landing.searchFailedReason', { reason: error.response?.data?.error || error.message }) }
  finally { searching.value = false }
}
function changeScope() { tagView.value = null; if (searchInput.value.trim()) searchImages(1) }
function upstreamRefFor(result) { return resolveUpstreamPull(result.registryId, result.fullName || result.name, result.pullCommand) }
function useImage(result) {
  const original = upstreamRefFor(result)
  imageInput.value = original
  setCommands(result.registryId, result.fullName || result.name, original)
  tab.value = 'accelerate'
  window.scrollTo({ top: 0, behavior: 'smooth' })
}
function canViewTags(result) { return ['ghcr', 'gcr', 'k8s', 'mcr', 'elastic', 'nvcr'].includes(result.registryId) || (result.tagsAvailable !== false && ['docker-hub', 'quay'].includes(result.registryId)) }
const tagView = ref(null)
const tagWidth = window.matchMedia('(max-width: 879px)')
const compactTags = ref(tagWidth.matches)
function updateTagLayout(event) { compactTags.value = event.matches }
onMounted(() => tagWidth.addEventListener('change', updateTagLayout))
onUnmounted(() => tagWidth.removeEventListener('change', updateTagLayout))
const tagFilter = ref('')
const expandedArch = reactive({})
const tagNameOf = tag => typeof tag === 'string' ? tag : tag.name
const filteredTags = computed(() => (tagView.value?.tags || []).filter(tag => tagNameOf(tag).toLowerCase().includes(tagFilter.value.trim().toLowerCase())))
function tagArchitectures(tag) { return [...new Set((tag.images || []).filter(i => i.os && i.architecture && i.os !== 'unknown' && i.architecture !== 'unknown').map(i => `${i.os}/${i.architecture}${i.variant ? '/' + i.variant : ''}`))] }
async function openTags(result) {
  tagView.value = { imageName: result.fullName || result.name, registryId: result.registryId, sourceRepository: result.sourceRepository || '', description: result.description || '', tags: [], page: 1, totalPages: 1, loading: true }
  tagFilter.value = ''
  await loadTagsPage(1)
}
async function loadTagsPage(page) {
  const target = tagView.value
  target.loading = true
  target.error = ''
  try {
    const data = await getImageTags(target.registryId, target.imageName, page, pageSize, target.sourceRepository)
    target.tags = Array.isArray(data) ? data : data.results || []
    target.totalPages = Math.max(1, Math.ceil((data.count || target.tags.length) / pageSize))
    target.page = page
    target.source = data.source || 'registry'
    target.metadataFailed = data.metadataFailed || 0
  } catch (error) { target.error = t('landing.loadTagsFailed') + ': ' + (error.response?.data?.error || error.message) }
  finally { target.loading = false }
}
function useTag(tag) { useImage({ registryId: tagView.value.registryId, fullName: `${tagView.value.imageName}:${tagNameOf(tag)}` }) }
function fmtCount(number) { return new Intl.NumberFormat(undefined, { notation: 'compact' }).format(number || 0) }
function formatBytes(bytes) { if (!Number.isFinite(bytes) || bytes < 0) return '—'; const units = ['B', 'KB', 'MB', 'GB', 'TB']; const unit = Math.min(4, Math.max(0, Math.floor(Math.log2(bytes || 1) / 10))); return `${(bytes / 1024 ** unit).toFixed(1)} ${units[unit]}` }
function renderDescription(text) { return sanitizeHtml(marked.parseInline(text || '')) }
const showBackTop = ref(false)
function onScroll() { showBackTop.value = window.scrollY > 400 }
function scrollToTop() { window.scrollTo({ top: 0, behavior: 'smooth' }) }
onMounted(async () => {
  window.addEventListener('scroll', onScroll, { passive: true })
  const [visibility, config, registry, liveProxy, menu, site] = await Promise.allSettled([getLandingVisible(), getConfig(), getEnabledRegistryConfigs(), getGoConfig(), getMenuItems(), getSiteInfo()])
  visible.value = visibility.status === 'fulfilled' ? !!visibility.value?.visible : true
  if (config.status === 'fulfilled' && config.value?.logo) logo.value = config.value.logo
  if (registry.status === 'fulfilled') {
    const liveConfig = liveProxy.status === 'fulfilled' ? liveProxy.value : null
    registries.value = registry.value.filter(r => r.registryId).map(r => ({
      ...r,
      id: r.registryId,
      proxyUrl: liveProxyHost(liveConfig, r.registryId) || r.proxyUrl || '',
      icon: r.icon || registryBrand(r.registryId).icon,
      color: r.color || registryBrand(r.registryId).color
    }))
  }
  if (menu.status === 'fulfilled') menuItems.value = menu.value
  if (site.status === 'fulfilled') {
    if (site.value?.githubUrl) githubUrl.value = site.value.githubUrl
    Object.assign(icpConfig, site.value?.icpConfig || {})
  }
})
onUnmounted(() => window.removeEventListener('scroll', onScroll))
</script>

<style scoped>
.landing { min-height: 100vh; background: var(--bg-page); color: var(--fg); }
.public-header { max-width: 1280px; height: 96px; padding: 0 36px; margin: auto; display: flex; align-items: center; justify-content: space-between; gap: 16px; }
.brand { display: flex; align-items: center; gap: 12px; text-decoration: none; color: var(--fg); font-size: 20px; letter-spacing: -.5px; font-weight: 600; }
.brand img { width: 40px; height: 40px; }
.header-actions { display: flex; align-items: center; gap: 12px; }
.console-link { display: flex; align-items: center; gap: 8px; text-decoration: none; border: 1px solid var(--border); border-radius: 999px; padding: 10px 18px; font-size: 13px; color: var(--md-primary); }
.console-link:hover { background: var(--md-primary-container); }
.preview-chip { border: 1px solid var(--border); border-radius: 6px; padding: 3px 7px; font-size: 11px; color: var(--muted); }
.public-main { max-width: 1208px; padding: 40px 36px 60px; margin: auto; }
.page-heading h1 { font-size: 44px; font-weight: 500; letter-spacing: -1.6px; margin: 0; line-height: 1.2; }
.page-heading p { color: var(--muted); font-size: 15px; line-height: 1.6; margin: 14px 0 32px; }
.primary-tabs { display: flex; gap: 8px; margin-bottom: 28px; border-bottom: 1px solid var(--border); }
.category-nav { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 32px; }
.category-nav button { border: 1px solid var(--border); border-radius: 999px; padding: 11px 22px; background: transparent; color: var(--fg-2); font-size: 13px; }
.category-nav button.active { background: var(--md-primary-container); color: var(--md-on-primary-container); border-color: transparent; font-weight: 600; }
.primary-tabs button { display: flex; align-items: center; gap: 10px; border: 0; background: transparent; color: var(--muted); padding: 16px 24px; font-size: 14px; position: relative; }
.primary-tabs button:hover { background: var(--bg-hover); border-radius: 12px 12px 0 0; }
.primary-tabs button.active { color: var(--md-primary); font-weight: 600; }
.primary-tabs button.active::after { content: ''; position: absolute; bottom: -1px; height: 3px; border-radius: 3px 3px 0 0; background: var(--md-primary); left: 24px; right: 24px; }
.primary-tabs .el-icon { font-size: 20px; }
.surface { background: var(--bg-card); border-radius: 28px; }
.accelerator-layout { display: grid; grid-template-columns: 1fr 1.15fr; gap: 24px; }
.accelerator-form { padding: 32px; align-self: start; }
.section-heading { display: flex; align-items: center; gap: 12px; margin-bottom: 32px; }
.section-heading h2 { font-weight: 500; font-size: 20px; margin: 0; }
.tonal-icon { width: 40px; height: 40px; border-radius: 14px; background: var(--md-primary-container); color: var(--md-primary); display: inline-grid; place-items: center; font-size: 21px; flex-shrink: 0; }
label { display: block; font-size: 12px; font-weight: 500; color: var(--muted); margin-bottom: 8px; }
.outlined-input { display: flex; align-items: center; gap: 12px; min-height: 58px; border: 1px solid var(--border-strong); border-radius: 12px; padding: 0 18px; color: var(--muted); }
.outlined-input:focus-within { border-color: var(--md-primary); box-shadow: inset 0 0 0 1px var(--md-primary); }
.outlined-input input { border: 0; outline: none; min-width: 0; width: 100%; background: transparent; color: var(--fg); font-size: 17px; }
.outlined-input input::placeholder { color: var(--muted); }
.image-example { display: flex; justify-content: flex-end; margin: 10px 0 28px; }
.filled-button, .tonal-button { display: inline-flex; align-items: center; justify-content: center; gap: 10px; border: 0; border-radius: 999px; padding: 14px 24px; font-size: 14px; font-weight: 500; min-height: 48px; background: var(--md-primary); color: var(--md-on-primary); transition: box-shadow .15s; }
.filled-button:hover { box-shadow: var(--shadow-hover); }
.filled-button:disabled { opacity: .5; }
.generate-button { width: 100%; }
.text-button { display: inline-flex; align-items: center; justify-content: center; gap: 8px; padding: 6px 2px; background: transparent; border: 0; font-size: 12px; color: var(--md-primary); }
.text-button:hover { text-decoration: underline; }
.icon-button { display: inline-grid; place-items: center; width: 40px; height: 40px; border-radius: 50%; border: 0; background: transparent; color: var(--muted); font-size: 20px; }
.icon-button:hover { background: var(--bg-hover); }
.input-note { color: var(--muted); text-align: center; font-size: 12px; margin: 16px 0 0; line-height: 1.6; }
.command-panel { overflow: hidden; border: 1px solid var(--border); }
.command-toolbar { display: flex; justify-content: space-between; align-items: center; padding: 22px 28px; border-bottom: 1px solid var(--border); font-size: 13px; color: var(--fg-2); }
.command-toolbar > span:first-child { display: flex; align-items: center; gap: 10px; }
.terminal-label { color: var(--muted); font-size: 11px; }
.command-empty { min-height: 302px; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 24px; color: var(--muted); }
.command-empty p { font-size: 13px; margin-top: 24px; }
.terminal-illustration { width: 130px; height: 100px; border-radius: 18px; border: 1px solid var(--border); padding: 20px; background: var(--bg-card-2); }
.terminal-illustration span { font-size: 24px; color: var(--md-primary); font-family: Consolas, monospace; }
.terminal-illustration i { display: block; border-radius: 999px; height: 4px; background: var(--border); margin-top: 8px; width: 72%; }
.terminal-illustration i:last-child { width: 42%; }
.command-body { padding: 28px; background: var(--md-primary-container); position: relative; }
.command-comment { font-size: 12px; color: var(--muted); }
.terminal-line { display: flex; gap: 14px; align-items: flex-start; margin-top: 20px; }
.terminal-line pre { margin: 0; flex: 1; min-width: 0; font: 16px/1.8 Consolas, "SFMono-Regular", monospace; color: var(--md-on-primary-container); white-space: pre-wrap; overflow-wrap: anywhere; }
.prompt { color: var(--md-primary); font-family: Consolas, monospace; line-height: 1.8; }
.terminal-copy { display: flex; gap: 8px; align-items: center; background: var(--bg-card); color: var(--md-primary); border: 0; border-radius: 999px; padding: 8px 14px; margin: 24px 0 0 auto; font-size: 12px; }
.command-followup { padding: 24px 28px; }
.followup-title { font-size: 12px; color: var(--muted); margin-bottom: 10px; }
details { border-bottom: 1px solid var(--border); }
summary { cursor: pointer; display: flex; justify-content: space-between; align-items: center; font-size: 13px; padding: 14px 0; color: var(--fg-2); list-style: none; }
summary::-webkit-details-marker { display: none; }
details[open] summary .el-icon { transform: rotate(180deg); }
.followup-code { display: flex; align-items: center; padding: 12px; border-radius: 8px; background: var(--bg-card-2); margin-bottom: 12px; }
.followup-code code { flex: 1; font-size: 12px; overflow-wrap: anywhere; }
.quick-copy { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin-top: 20px; font-size: 12px; color: var(--muted); }
.quick-copy button { border: 1px solid var(--border); border-radius: 999px; padding: 6px 12px; color: var(--fg-2); background: transparent; }
.registry-section { grid-column: span 2; margin-top: 12px; }
.section-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px; }
.section-header h2 { font-size: 18px; font-weight: 500; margin: 0; }
.registry-count { color: var(--muted); font-size: 12px; }
.registry-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
.registry-tile { display: flex; align-items: center; gap: 12px; background: var(--bg-card); border-radius: 16px; padding: 20px 16px; min-width: 0; }
.registry-symbol { font-size: 24px; width: 30px; text-align: center; display: inline-grid; place-items: center; }
html.dark .registry-symbol .fa-github { color: var(--fg); }
.registry-symbol img { width: 24px; height: 24px; object-fit: contain; }
.registry-tile > div { min-width: 0; flex: 1; }
.registry-tile strong { font-size: 13px; font-weight: 500; display: block; }
.registry-tile code { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11px; color: var(--muted); margin-top: 5px; }
.registry-enabled { font-size: 16px; color: var(--success); }
.search-section { padding: 32px; }
.search-controls { display: flex; gap: 12px; margin-bottom: 28px; }
.search-controls > .el-select { width: 180px; flex-shrink: 0; }
.search-controls form { display: flex; gap: 12px; flex: 1; min-width: 0; }
.search-controls .filled-button { flex-shrink: 0; }
.result-summary { color: var(--muted); font-size: 12px; margin-bottom: 12px; }
.image-result { display: flex; justify-content: space-between; gap: 24px; padding: 24px 0; border-bottom: 1px solid var(--border); }
.image-result-main { flex: 1; min-width: 0; }
.image-result-heading { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.image-result-heading h2 { font-size: 17px; font-weight: 500; margin: 0; overflow-wrap: anywhere; }
.official-chip { border: 1px solid var(--border); color: var(--md-primary); border-radius: 6px; font-size: 11px; padding: 3px 6px; }
.result-registry { color: var(--muted); font-size: 12px; }
.image-description { color: var(--muted); font-size: 13px; line-height: 1.7; margin: 12px 0; }
.image-metadata { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; color: var(--muted); font-size: 12px; }
.image-metadata span { display: flex; align-items: center; gap: 6px; }
.image-metadata code { overflow-wrap: anywhere; }
.image-metadata .icon-button { width: 28px; height: 28px; font-size: 14px; }
.image-actions { display: flex; flex-direction: column; justify-content: center; gap: 12px; flex-shrink: 0; }
.tonal-button { background: var(--md-primary-container); color: var(--md-on-primary-container); min-height: 40px; padding: 10px 18px; font-size: 12px; }
.search-empty { padding: 70px 24px; text-align: center; color: var(--muted); font-size: 14px; }
.search-empty > .el-icon { font-size: 40px; color: var(--md-primary); }
.search-empty p { max-width: 480px; margin: 16px auto; line-height: 1.6; }
.error-message { display: flex; align-items: center; justify-content: space-between; gap: 16px; color: var(--danger); padding: 20px 0; font-size: 13px; }
.pager { display: flex; align-items: center; justify-content: center; gap: 16px; margin-top: 24px; font-size: 13px; color: var(--muted); }
.tag-panel h2 { font-size: 24px; font-weight: 500; }
.tag-filter { max-width: 280px; display: block; margin: 20px 0; }
.arch-chip { display: inline-block; background: var(--bg-card-2); border-radius: 6px; padding: 3px 6px; font-size: 11px; margin: 2px 4px 2px 0; }
.docs-layout { display: grid; grid-template-columns: 220px minmax(0, 1fr); padding: 32px; gap: 32px; min-height: 400px; }
.docs-layout aside { border-right: 1px solid var(--border); padding-right: 24px; }
.docs-layout aside h2 { font-size: 14px; font-weight: 500; color: var(--muted); margin-bottom: 20px; }
.docs-layout aside button { display: flex; align-items: center; gap: 8px; text-align: left; border: 0; color: var(--fg-2); background: transparent; width: 100%; border-radius: 999px; padding: 12px; margin-top: 4px; }
.docs-layout aside button.selected { color: var(--md-on-primary-container); background: var(--md-primary-container); }
.docs-layout article h1 { font-size: 28px; font-weight: 500; margin-top: 0; }
.markdown-body { line-height: 1.8; color: var(--fg-2); font-size: 14px; overflow-wrap: anywhere; }
.markdown-body :deep(pre) { background: var(--code-bg); border-radius: 12px; padding: 20px; overflow: auto; }
.markdown-body :deep(img) { max-width: 100%; }
.public-footer { max-width: 1136px; padding: 24px 0; margin: 0 auto; display: flex; align-items: center; justify-content: space-between; border-top: 1px solid var(--border); font-size: 12px; color: var(--muted); }
.public-footer a { display: flex; align-items: center; gap: 6px; color: var(--muted); text-decoration: none; }
.icp-link { color: var(--muted); }
.back-top { position: fixed; right: 24px; bottom: 24px; background: var(--md-primary-container); box-shadow: var(--shadow-hover); }
.public-menu .menu-symbol { display: none; }
.header-actions { white-space: nowrap; }
.tag-panel h2, .image-description { overflow-wrap: anywhere; }
.tag-cards .admin-record-head { align-items: center; margin-bottom: 8px; }
.tag-cards .admin-record-head .el-button { min-height: 44px; flex-shrink: 0; }
.tag-cards .admin-record-fields { grid-template-columns: 1fr 1fr; }
@media (max-width: 1000px) {
  .registry-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .public-menu .menu-symbol { display: inline-flex; }
  .public-menu span, .public-menu .menu-caret { display: none; }
  .header-actions .public-menu { width: 40px; height: 40px; font-size: 20px; color: var(--fg-2); }
  .public-main { padding-top: 24px; }
}
@media (max-width: 700px) {
  .public-header { height: 64px; padding: 0 16px; gap: 4px; }
  .brand { font-size: 16px; gap: 8px; }
  .brand img { width: 32px; height: 32px; }
  .header-actions { gap: 0; }
  .header-actions .preview-chip, .header-actions .console-link .el-icon { display: none; }
  .console-link { padding: 8px 12px; font-size: 12px; }
  .public-main { padding: 16px 16px 40px; }
  .page-heading p { margin: 8px 0 20px; }
  .category-nav { gap: 6px; margin-bottom: 20px; }
  .category-nav button { min-height: 44px; padding: 8px 12px; }
  .page-heading h1 { font-size: 32px; letter-spacing: -1px; }
  .primary-tabs { gap: 0; }
  .primary-tabs button { flex: 1; justify-content: center; padding: 14px 6px; gap: 6px; font-size: 12px; }
  .primary-tabs button.active::after { left: 12px; right: 12px; }
  .accelerator-layout { grid-template-columns: 1fr; gap: 20px; }
  .accelerator-form, .search-section { padding: 24px; }
  .registry-section { grid-column: auto; }
  .command-empty { min-height: 220px; }
  .registry-tile { padding: 16px 12px; gap: 8px; }
  .registry-symbol { font-size: 20px; width: 24px; }
  .registry-symbol img { width: 20px; height: 20px; }
  .registry-enabled { display: none; }
  .search-controls { flex-direction: column; }
  .search-controls > .el-select { width: 100%; }
  .search-controls form { gap: 8px; width: 100%; }
  .search-controls .filled-button { padding-inline: 16px; }
  .image-result { flex-direction: column; gap: 12px; }
  .image-actions { flex-direction: row; justify-content: flex-start; flex-wrap: wrap; }
  .pager { gap: 6px; flex-wrap: wrap; }
  .image-actions button, .terminal-copy, .quick-copy button, .command-followup summary { min-height: 44px; }
  .docs-layout { grid-template-columns: 1fr; padding: 24px; gap: 24px; }
  .docs-layout aside { border-right: 0; border-bottom: 1px solid var(--border); padding: 0 0 20px; }
  .public-footer { margin: 0 16px; gap: 10px; flex-wrap: wrap; }
}
@media (max-width: 440px) {
  .public-header { padding-inline: 12px; }
  .console-link span { display: none; }
  .header-actions .console-link .el-icon { display: inline-flex; }
  .console-link { width: 40px; height: 40px; justify-content: center; padding: 0; font-size: 19px; border: none; }
  .registry-grid { grid-template-columns: 1fr; }
  .search-section, .accelerator-form, .command-body, .command-followup { padding: 16px; }
  .search-controls .filled-button { padding-inline: 12px; }
}
</style>
