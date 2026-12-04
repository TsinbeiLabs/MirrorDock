<template>
  <div class="admin-root" :class="{ 'sidebar-expanded': sidebarExpanded }">
    <button v-if="menuOpen" class="drawer-scrim" :aria-label="t('md3.closeMenu')" @click="menuOpen = false"></button>
    <aside id="workspace-navigation" class="admin-aside" :class="{ 'is-open': menuOpen }">
      <router-link to="/" class="brand" @click="menuOpen = false">
        <img :src="logo || '/images/mirrordock.svg'" :alt="t('layout.brandName')" />
        <span><strong>MirrorDock</strong></span>
      </router-link>
      <nav class="side-nav" :aria-label="t('md3.workspace')">
        <section v-for="group in groups" :key="group.label">
          <div class="nav-label">{{ t('md3.' + group.label) }}</div>
          <router-link v-for="item in group.items" :key="item.name" :to="{ name: item.name }"
            class="side-link" :class="{ active: route.name === item.name }"
            :aria-current="route.name === item.name ? 'page' : undefined"
            :title="t('nav.' + item.name)" @click="menuOpen = false">
            <el-icon><component :is="item.icon" /></el-icon>
            <span>{{ item.name === 'dashboard' ? t('md3.overview') : t('nav.' + item.name) }}</span>
          </router-link>
        </section>
      </nav>
      <div class="aside-foot">
        <button class="side-link sidebar-toggle" :title="sidebarActionLabel" :aria-label="sidebarActionLabel" :aria-expanded="sidebarExpanded || menuOpen" aria-controls="workspace-navigation" @click="toggleSidebar"><el-icon><Fold v-if="sidebarExpanded || menuOpen" /><Expand v-else /></el-icon><span>{{ sidebarActionLabel }}</span></button>
      </div>
    </aside>
    <div class="admin-body">
      <header class="admin-header">
        <div class="header-left">
          <button class="icon-button mobile-menu" :aria-label="t('md3.openMenu')" @click="menuOpen = true"><el-icon><Expand /></el-icon></button>
          <span class="breadcrumb">{{ currentTitle }}</span>
        </div>
        <div class="header-right">
          <span v-if="isPreview" class="preview-chip">{{ t('md3.preview') }}</span>
          <LangSwitch />
          <el-dropdown trigger="click" @command="setMode">
            <button class="icon-button" :aria-label="t('layout.themeAuto')" :title="t('layout.themeAuto')"><el-icon><Moon v-if="effectiveDark" /><Sunny v-else /></el-icon></button>
            <template #dropdown><el-dropdown-menu>
              <el-dropdown-item command="light">{{ t('layout.themeLight') }}</el-dropdown-item>
              <el-dropdown-item command="dark">{{ t('layout.themeDark') }}</el-dropdown-item>
              <el-dropdown-item command="auto">{{ t('layout.themeAuto') }}</el-dropdown-item>
            </el-dropdown-menu></template>
          </el-dropdown>
          <el-dropdown trigger="click" @command="onUserCommand">
            <button class="user-button" :aria-label="t('nav.user')"><span class="avatar">{{ (username || 'U').slice(0, 1).toUpperCase() }}</span><span class="username">{{ username }}</span><el-icon><ArrowDown /></el-icon></button>
            <template #dropdown><el-dropdown-menu>
              <el-dropdown-item command="user">{{ t('nav.user') }}</el-dropdown-item>
              <el-dropdown-item command="logout" divided>{{ t('layout.logout') }}</el-dropdown-item>
            </el-dropdown-menu></template>
          </el-dropdown>
        </div>
      </header>
      <main ref="main" class="admin-main"><slot /></main>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount, provide } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { Odometer, Cpu, Connection, Document, Operation, Histogram, Monitor, User, Sunny, Moon, Setting, DataLine, Lock, Tools, Files, Fold, Expand, ArrowDown, Collection } from '@element-plus/icons-vue'
import { getConfig, getUserInfo, logout } from '../services'
import { useTheme } from '../composables/useTheme'
import { useAuth } from '../composables/useAuth'
import { adminContentWidth } from '../composables/useAdminLayout'
import LangSwitch from '../components/LangSwitch.vue'

const groups = [
  { label: 'workspace', items: [
    { name: 'dashboard', icon: Odometer }, { name: 'docker', icon: Cpu },
    { name: 'traffic', icon: DataLine }, { name: 'network', icon: Histogram }
  ] },
  { label: 'service', items: [
    { name: 'goproxy', icon: Connection }, { name: 'resources', icon: Collection }, { name: 'basic', icon: Setting },
    { name: 'cache', icon: Files }, { name: 'ipaccess', icon: Lock }, { name: 'monitoring', icon: Monitor }
  ] },
  { label: 'manage', items: [
    { name: 'menu', icon: Operation },
    { name: 'runtimeSettings', icon: Tools }, { name: 'user', icon: User }
  ] }
]
const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const { effective, setMode } = useTheme()
const { authed } = useAuth()
const effectiveDark = computed(() => effective.value === 'dark')
const logo = ref('')
const username = ref('')
const menuOpen = ref(false)
const main = ref(null)
const contentWidth = ref(0)
provide(adminContentWidth, contentWidth)
const resize = new ResizeObserver(([entry]) => { contentWidth.value = entry.contentRect.width })
onMounted(() => resize.observe(main.value))
onBeforeUnmount(() => resize.disconnect())
const sidebarExpanded = ref(window.matchMedia('(min-width: 1101px)').matches)
const sidebarActionLabel = computed(() => t(sidebarExpanded.value || menuOpen.value ? 'md3.collapseSidebar' : 'md3.expandSidebar'))
function toggleSidebar() {
  if (window.matchMedia('(max-width: 700px)').matches) menuOpen.value = false
  else sidebarExpanded.value = !sidebarExpanded.value
}
const isPreview = import.meta.env.MODE === 'mock'
const currentTitle = computed(() => route.name === 'dashboard' ? t('md3.overview') : t('nav.' + route.name))

async function onUserCommand(command) {
  if (command === 'user') return router.push({ name: 'user' })
  try { await logout() } finally {
    authed.value = false
    router.replace('/admin')
  }
}
onMounted(async () => {
  const [config, user] = await Promise.allSettled([getConfig(), getUserInfo()])
  if (config.status === 'fulfilled') logo.value = config.value?.logo || ''
  if (user.status === 'fulfilled') username.value = user.value?.username || user.value?.name || ''
})
</script>

<style scoped>
.admin-root { display: flex; height: 100dvh; overflow: hidden; }
.admin-aside { width: 256px; flex: 0 0 256px; display: flex; flex-direction: column; padding: 24px 16px 16px; }
.brand { display: flex; align-items: center; gap: 12px; padding: 0 14px 24px; text-decoration: none; color: var(--fg); }
.brand img { width: 40px; height: 40px; }
.brand span { display: flex; flex-direction: column; gap: 3px; }
.brand strong { font-size: 18px; font-weight: 650; letter-spacing: -.4px; }
.brand small { font-size: 12px; color: var(--muted); }
.side-nav { overflow-y: auto; flex: 1; scrollbar-width: thin; }
.side-nav section + section { margin-top: 20px; }
.nav-label { padding: 6px 18px 10px; font-size: 12px; font-weight: 600; color: var(--muted); }
.side-link { display: flex; align-items: center; min-height: 46px; gap: 14px; border-radius: 999px; padding: 10px 18px; color: var(--fg-2); text-decoration: none; font-size: 14px; margin: 2px 0; transition: background .15s; }
.side-link .el-icon { font-size: 20px; flex: 0 0 20px; }
.side-link:hover { background: var(--bg-hover); }
.side-link.active { background: var(--md-primary-container); color: var(--md-on-primary-container); font-weight: 600; }
.aside-foot { padding-top: 16px; }
.sidebar-toggle { border: 0; width: 100%; background: transparent; text-align: left; }
.admin-body { display: flex; flex-direction: column; flex: 1; min-width: 0; padding-right: 16px; }
.admin-header { height: 80px; flex: 0 0 80px; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 0 24px; }
.header-left, .header-right { display: flex; align-items: center; gap: 12px; }
.breadcrumb { font-size: 13px; color: var(--muted); }
.breadcrumb span { padding: 0 12px; color: var(--border-strong); }
.icon-button { width: 40px; height: 40px; display: grid; place-items: center; border: 0; border-radius: 50%; color: var(--fg-2); background: transparent; font-size: 20px; }
.icon-button:hover, .user-button:hover { background: var(--bg-hover); }
.user-button { border: 0; background: transparent; color: var(--fg-2); display: flex; align-items: center; gap: 10px; border-radius: 999px; padding: 4px 10px 4px 4px; }
.avatar { width: 32px; height: 32px; display: grid; place-items: center; background: var(--md-primary-container); color: var(--md-on-primary-container); border-radius: 50%; font-size: 13px; font-weight: 600; }
.username { font-size: 13px; }
.preview-chip { border: 1px solid var(--border); border-radius: 6px; color: var(--muted); padding: 3px 7px; font-size: 11px; }
.admin-main { flex: 1; min-height: 0; overflow: auto; background: var(--bg-page); padding: 12px 24px 32px; }
.mobile-menu, .drawer-scrim { display: none; }
@media (min-width: 701px) {
  .admin-root:not(.sidebar-expanded) .admin-aside { width: 84px; flex-basis: 84px; padding-inline: 10px; }
  .admin-root:not(.sidebar-expanded) .brand { padding-inline: 12px; }
  .admin-root:not(.sidebar-expanded) .brand span, .admin-root:not(.sidebar-expanded) .side-link span, .admin-root:not(.sidebar-expanded) .nav-label { display: none; }
  .admin-root:not(.sidebar-expanded) .side-link { justify-content: center; padding-inline: 0; }
  .admin-root:not(.sidebar-expanded) .side-nav section + section { margin-top: 16px; padding-top: 16px; border-top: 1px solid var(--border); }
}
@media (max-width: 700px) {
  .admin-aside { position: fixed; z-index: 30; inset: 0 auto 0 0; width: min(280px, 88vw); background: var(--bg-card); transform: translateX(-100%); transition: transform .2s; border-radius: 0 24px 24px 0; visibility: hidden; }
  .admin-aside.is-open { transform: translateX(0); visibility: visible; }
  .brand span, .side-link span, .nav-label { display: block; }
  .side-link { justify-content: flex-start; padding-inline: 18px; }
  .drawer-scrim { display: block; position: fixed; inset: 0; border: 0; background: rgba(15,23,42,.4); z-index: 29; }
  .mobile-menu { display: grid; }
  .admin-body { padding: 0; }
  .admin-header { height: 64px; flex-basis: 64px; padding: 0 16px; }
  .header-right { gap: 4px; }
  .username, .user-button > .el-icon, .preview-chip { display: none; }
  .header-left { min-width: 0; gap: 4px; }
  .mobile-menu, .header-right { flex-shrink: 0; }
  .breadcrumb { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .admin-main { padding: 12px 12px 24px; }
}
</style>
