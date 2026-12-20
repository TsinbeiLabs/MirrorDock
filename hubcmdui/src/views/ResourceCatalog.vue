<template>
  <div ref="directory" class="resource-directory" :class="{ 'compact-catalog': compact }">
    <nav v-if="!category" class="resource-category-nav" :aria-label="t('resources.title')"><button v-for="key in Object.keys(icons)" :key="key" :class="{ active: localCategory === key }" @click="localCategory = key">{{ t('resources.categories.' + key) }}</button></nav>
    <div v-if="error" class="resource-error" role="alert">{{ error }}<el-button @click="load">{{ t('common.refresh') }}</el-button></div>
    <el-form v-if="compact && services.length" label-position="top" class="resource-picker" @submit.prevent>
      <el-form-item :label="t('md3.service')">
        <el-select filterable default-first-option :model-value="selected?.id" @update:model-value="id => select(services.find(service => service.id === id))">
          <el-option v-for="service in services" :key="service.id" :label="service.name" :value="service.id" />
        </el-select>
      </el-form-item>
    </el-form>
    <div v-else v-loading="loading" class="service-browser">
      <el-input v-if="services.length > 1" v-model="query" clearable :prefix-icon="Search" :placeholder="t('resources.searchService')" :aria-label="t('resources.searchService')" @keydown.esc="query = ''" @keydown.enter="!$event.isComposing && matches.length && select(matches[0])" />
      <div class="resource-services" :key="query + (category || localCategory)">
      <p v-if="services.length && !matches.length" role="status" class="resource-note">{{ t('resources.noService') }}</p>
      <button v-for="service in matches" :key="service.id" class="service-item" :aria-pressed="selected?.id === service.id" :class="{ selected: selected?.id === service.id }" @click="select(service)">
         <span class="service-icon"><span v-if="isImageIcon(service.icon)" class="service-icon-image" role="img" :aria-label="`${service.name} logo`" :style="{ maskImage: `url(${service.icon})`, WebkitMaskImage: `url(${service.icon})` }"></span><el-icon v-else-if="isElementIcon(service.icon)"><component :is="elementIcon(service.icon)" /></el-icon><i v-else-if="service.icon" :class="service.icon" aria-hidden="true"></i><el-icon v-else><component :is="icons[service.category]" /></el-icon></span>
        <span class="service-text"><strong>{{ service.name }}</strong><code>{{ service.prefix }}</code></span>
        <el-icon><ArrowRight /></el-icon>
      </button>
      </div>
    </div>
    <section v-if="selected" class="resource-detail">
        <div class="detail-header"><span class="service-icon"><span v-if="isImageIcon(selected.icon)" class="service-icon-image" role="img" :aria-label="`${selected.name} logo`" :style="{ maskImage: `url(${selected.icon})`, WebkitMaskImage: `url(${selected.icon})` }"></span><el-icon v-else-if="isElementIcon(selected.icon)"><component :is="elementIcon(selected.icon)" /></el-icon><i v-else-if="selected.icon" :class="selected.icon" aria-hidden="true"></i><el-icon v-else><component :is="icons[selected.category]" /></el-icon></span><div><h2>{{ selected.name }}</h2><span>{{ upstreamHost }}</span></div></div>
      <div class="resource-routes"><code>{{ selected.prefix }}</code><code v-for="child in children" :key="child.id">{{ child.prefix }}</code></div>
      <el-form label-position="top" @submit.prevent>
        <el-form-item :label="t('resources.path')"><el-input v-model="path" spellcheck="false" :placeholder="selected.example" /></el-form-item>
      </el-form>
      <div class="resource-output"><div class="output-heading"><span>{{ t('resources.address') }}</span><el-button text size="small" :icon="CopyDocument" @click="copy(address)">{{ t('common.copy') }}</el-button></div><code>{{ address }}</code></div>
      <div class="resource-output"><div class="output-heading"><span>{{ t('resources.usage') }}</span><el-button text size="small" :icon="CopyDocument" @click="copy(usage)">{{ t('common.copy') }}</el-button></div><pre>{{ usage }}</pre></div>
      <p class="resource-note">{{ t('resources.readOnly') }} {{ selected.id === 'npm-registry' ? t('resources.npmNote') : '' }}</p>
      <p v-if="selected.id !== 'npm-registry' && (selected.authorization || children.some(child => child.authorization))" class="resource-note">{{ t(selected.authorization === 'required' ? 'resources.authRequired' : 'resources.authOptional') }}</p>
    </section>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { ElMessage } from 'element-plus'
import { Box, Reading, Document, User, Collection, ArrowRight, CopyDocument, Connection, Lightning, Cpu, Cloudy, Search } from '@element-plus/icons-vue'
import { getResourceCatalog } from '../services'

const props = defineProps({ category: { type: String, default: '' } })
const directory = ref(null)
const compact = ref(false)
const observer = new ResizeObserver(([entry]) => { compact.value = entry.contentRect.width < 680 })
onMounted(() => observer.observe(directory.value))
onUnmounted(() => observer.disconnect())
const localCategory = ref('packages')
const { t } = useI18n()
const catalog = ref([])
const loading = ref(false)
const error = ref('')
const selected = ref(null)
const path = ref('')
const icons = { packages: Box, academic: Reading, fonts: Reading, libraries: Collection, source: Document, avatars: User }
const elementIcons = { 'el-reading': Reading, 'el-box': Box, 'el-connection': Connection, 'el-lightning': Lightning, 'el-cpu': Cpu, 'el-user': User, 'el-cloudy': Cloudy }
function isElementIcon(icon) { return Boolean(elementIcons[icon]) }
function isImageIcon(icon) { return typeof icon === 'string' && icon.startsWith('/') }
function elementIcon(icon) { return elementIcons[icon] || Box }
const services = computed(() => catalog.value.filter(service => !service.parent && service.category === (props.category || localCategory.value)))
const query = ref('')
const matches = computed(() => {
  const term = query.value.trim().toLowerCase()
  return services.value.filter(service => `${service.name} ${service.prefix}`.toLowerCase().includes(term))
})
watch([services, compact], () => { query.value = '' })
const upstreamHost = computed(() => selected.value ? new URL(selected.value.upstream).host : '')
const children = computed(() => catalog.value.filter(service => service.parent === selected.value?.id))
const origin = window.location.origin
const address = computed(() => selected.value ? `${origin}${selected.value.prefix}${path.value.replace(/^\/+/, '')}` : '')
const usage = computed(() => {
  if (!selected.value) return ''
  const base = origin + selected.value.prefix
  switch (selected.value.id) {
    case 'conda': case 'conda-forge': return `conda install --override-channels -c ${base} numpy`
    case 'julia': return `export JULIA_PKG_SERVER="${base.slice(0, -1)}"`
    case 'tfhub': return `curl -fSL "${address.value}" -o model.tar.gz`
    case 'kaggle': if (path.value.replace(/^\/+/, '').startsWith('download/')) return `curl -fSL "${address.value}" -o dataset.zip`
      return `curl -fSL "${address.value}"`
    case 'cran': return `options(repos = c(CRAN = "${base}"))`
    case 'bioconductor': return `options(repos = c(BioC = "${base}release/bioc", CRAN = "${origin}/packages/cran/"))`
    case 'arxiv': return `curl -fSL "${address.value}" -o paper.pdf`
    case 'arxiv-source': return `curl -fSL "${address.value}" -o source.tar.gz`
    case 'modelscope': case 'tiktoken': case 'openmmlab': case 'datahub':
    case 'pytorch': case 'pdb-files': case 'alphafold-files': case 'openml-data': return `curl -fSLO "${address.value}"`
    case 'npm-registry': return `registry=${base}\n# ${base.replace(/^https?:/, '')}:_authToken=\${NPM_TOKEN}`
    case 'pypi': return `python -m pip install requests --index-url ${base}simple/`
    case 'go-modules': return `go env -w GOPROXY=${base},direct`
    case 'cargo-index': return `[source.crates-io]\nreplace-with = "resource-proxy"\n\n[source.resource-proxy]\nregistry = "sparse+${base}"`
    case 'github-api': return `curl -fS -H "Authorization: Bearer $GITHUB_TOKEN" "${address.value}"`
    case 'maven': return `<mirror>\n  <id>resource-proxy</id>\n  <mirrorOf>central</mirrorOf>\n  <url>${base}</url>\n</mirror>`
    case 'google-fonts': return `<link rel="stylesheet" href="${address.value}">`
    case 'jsdelivr-npm': case 'jsdelivr-github': case 'cdnjs': case 'google-libraries': return `<script src="${address.value}"><` + '/script>'
    default: return `curl -fSL "${address.value}"`
  }
})
function select(service) {
  if (selected.value === service) return
  selected.value = service
  path.value = service.example
}
watch(services, value => { if (value.length) select(value[0]); else selected.value = null })
async function load() {
  loading.value = true
  error.value = ''
  try { catalog.value = await getResourceCatalog() }
  catch { error.value = t('resources.loadError') }
  finally { loading.value = false }
}
async function copy(value) {
  try { await navigator.clipboard.writeText(value); ElMessage.success(t('landing.copiedToClipboard')) }
  catch { ElMessage.error(t('landing.copyFailedManual')) }
}
onMounted(load)
</script>

<style scoped>
.resource-directory { display: grid; grid-template-columns: minmax(220px, .75fr) minmax(0, 1.25fr); gap: 24px; align-items: start; }
.resource-category-nav { grid-column: 1 / -1; display: flex; gap: 8px; flex-wrap: wrap; }
.resource-category-nav button { border: 1px solid var(--border); border-radius: 999px; padding: 10px 20px; background: transparent; color: var(--fg-2); }
.resource-category-nav button.active { background: var(--md-primary-container); color: var(--md-on-primary-container); border-color: transparent; }
.service-browser { display: grid; gap: 12px; min-width: 0; }
.resource-services { display: flex; flex-direction: column; gap: 8px; min-height: 100px; max-height: 66vh; overflow-y: auto; }
.service-item:focus-visible { outline-offset: -3px; }
.service-item:hover:not(.selected) { background: var(--bg-card-2); }
.service-item { display: flex; gap: 14px; align-items: center; width: 100%; border: 0; background: var(--bg-card); padding: 20px; border-radius: 16px; text-align: left; color: var(--fg-2); }
.service-item.selected { background: var(--md-primary-container); color: var(--md-on-primary-container); }
.service-icon { display: grid; place-items: center; width: 40px; height: 40px; border-radius: 14px; background: var(--bg-card-2); color: var(--md-primary); font-size: 20px; flex-shrink: 0; }
.service-icon-image { width: 25px; height: 25px; display: block; background: currentColor; mask-repeat: no-repeat; mask-position: center; mask-size: contain; -webkit-mask-repeat: no-repeat; -webkit-mask-position: center; -webkit-mask-size: contain; }
.service-text { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.service-text strong { display: block; font-weight: 500; font-size: 14px; }
.service-text code { display: block; color: var(--muted); font-size: 12px; margin-top: 6px; overflow-wrap: anywhere; }
.resource-detail { background: var(--bg-card); border-radius: 24px; padding: 28px; }
.detail-header { display: flex; gap: 12px; align-items: center; margin-bottom: 20px; }
.detail-header h2 { margin: 0 0 5px; font-size: 22px; font-weight: 500; }
.detail-header > div > span { color: var(--muted); font-size: 12px; }
.detail-header, .resource-routes { overflow-wrap: anywhere; }
.compact-catalog .output-heading .el-button { min-height: 44px; }
.resource-routes { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 28px; }
.resource-routes code { font-size: 11px; border: 1px solid var(--border); color: var(--muted); border-radius: 6px; padding: 5px 8px; }
.resource-output { padding: 18px; background: var(--bg-card-2); border-radius: 12px; margin-top: 16px; overflow-wrap: anywhere; }
.output-heading { display: flex; justify-content: space-between; align-items: center; gap: 12px; color: var(--muted); font-size: 12px; margin-bottom: 12px; }
.resource-output > code, .resource-output pre { margin: 0; font-family: ui-monospace, Consolas, monospace; line-height: 1.8; font-size: 12px; white-space: pre-wrap; overflow-wrap: anywhere; }
.resource-note { margin: 20px 0 0; color: var(--muted); font-size: 12px; line-height: 1.8; max-width: 65ch; }
.resource-error { grid-column: 1 / -1; color: var(--danger); display: flex; align-items: center; gap: 16px; }
@media (max-width: 750px) { .resource-directory { grid-template-columns: 1fr; gap: 20px; } .resource-services { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); } .service-item { padding: 16px; gap: 8px; } .service-item > .el-icon { display: none; } .resource-detail { padding: 24px; } }
@media (max-width: 450px) { .resource-services { grid-template-columns: 1fr; } }
.compact-catalog { grid-template-columns: minmax(0, 1fr); gap: 14px; }
.compact-catalog .resource-category-nav { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 115px), 1fr)); }
.compact-catalog .resource-category-nav button { min-height: 44px; padding: 8px; }
.resource-picker { padding: 16px; border-radius: var(--md-radius-md); background: var(--bg-card); }
.resource-picker .el-form-item { margin-bottom: 0; }
.compact-catalog .resource-detail { min-width: 0; padding: 16px; overflow-wrap: anywhere; }
</style>
