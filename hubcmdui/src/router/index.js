import { createRouter, createWebHistory } from 'vue-router'
import { ElMessageBox } from 'element-plus'

import Landing from '../views/Landing.vue'
import Login from '../views/Login.vue'
import AdminShell from '../views/AdminShell.vue'
import i18n from '../i18n'
import { useAuth } from '../composables/useAuth'
import paths from '../../lib/sitePaths.json'

const routes = [
  // 公开落地页
  { path: paths.landing, name: 'landing', component: Landing },
  { path: paths.publicResources, name: 'public-resources', component: Landing, props: { initialSection: 'libraries' } },

  // 登录页（兼容旧链接 /admin/login）；已登录用户进入会自动跳转到 /admin
  { path: paths.adminLogin, name: 'admin-login', component: Login },

  // 后台管理：由 AdminShell 在「未登录」时原地展示登录页（URL 保持 /admin，不再跳转 /admin/login?redirect=...）
  {
    path: paths.dashboard,
    component: AdminShell,
    children: [
      // 把 /admin 本身作为系统看板，避免额外跳到 /admin/dashboard 导致地址栏出现额外段
      { path: '', name: 'dashboard', component: () => import('../views/Dashboard.vue') },
      // 兼容旧链接：/admin/dashboard → /admin
      { path: paths.dashboardAlias, redirect: { name: 'dashboard' } },
      { path: paths.basic, name: 'basic', component: () => import('../views/BasicConfig.vue') },
      {
        path: paths.runtimeSettings,
        name: 'runtimeSettings',
        component: () => import('../views/RuntimeSettings.vue'),
        meta: { requiresFreshPassword: true }
      },
      { path: paths.docker, name: 'docker', component: () => import('../views/Docker.vue') },
      { path: paths.goproxy, name: 'goproxy', component: () => import('../views/GoProxy.vue') },
      { path: paths.resources, name: 'resources', component: () => import('../views/ResourceCatalog.vue') },
      { path: paths.cache, name: 'cache', component: () => import('../views/CacheManagement.vue') },
      { path: paths.ipaccess, name: 'ipaccess', component: () => import('../views/IpAccess.vue') },
      { path: paths.menu, name: 'menu', component: () => import('../views/Menu.vue') },
      { path: paths.network, name: 'network', component: () => import('../views/NetworkTest.vue') },
      { path: paths.traffic, name: 'traffic', component: () => import('../views/NetworkTraffic.vue') },
      { path: paths.monitoring, name: 'monitoring', component: () => import('../views/Monitoring.vue') },
      { path: paths.user, name: 'user', component: () => import('../views/UserCenter.vue') }
    ]
  },

  // 兜底
  { path: '/:pathMatch(.*)*', name: 'not-found', component: () => import('../views/NotFound.vue') }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

// 默认密码用户进入敏感页面前先说明原因，再引导到用户中心。
// 该守卫负责交互体验；后端 requireFreshPassword 仍保留为不可绕过的安全兜底。
router.beforeEach(async (to) => {
  if (!to.matched.some(record => record.meta.requiresFreshPassword)) return true

  const { authed, ready, requireChangePassword, refresh } = useAuth()
  if (!ready.value) await refresh()

  if (!authed.value || !requireChangePassword.value) return true

  const t = i18n.global.t
  await ElMessageBox.alert(
    t('login.passwordRequired'),
    t('login.securityTitle'),
    {
      confirmButtonText: t('login.changePasswordNow'),
      closeOnClickModal: false,
      closeOnPressEscape: false,
      showClose: false,
      type: 'warning'
    }
  )

  return { name: 'user', query: { forceChange: '1' } }
})

export default router
