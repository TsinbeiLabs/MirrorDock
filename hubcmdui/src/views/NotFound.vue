<template>
  <main class="not-found">
    <router-link :to="{ name: 'landing' }" class="brand">
      <img src="/images/mirrordock.svg" alt="" width="36" height="36" />
      <span>MirrorDock</span>
    </router-link>
    <section class="error-card" aria-labelledby="error-title">
      <div class="error-code" aria-label="HTTP 404">404</div>
      <div class="error-content">
        <h1 id="error-title">{{ t('notFound.title') }}</h1>
        <p>{{ t('notFound.description') }}</p>
        <code>{{ route.path }}</code>
        <div class="error-actions">
          <router-link :to="{ name: 'landing' }" class="home-link">{{ t('notFound.home') }}</router-link>
          <router-link :to="{ name: 'public-resources' }">{{ t('notFound.resources') }}</router-link>
        </div>
      </div>
    </section>
  </main>
</template>

<script setup>
import { onUnmounted, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { useTheme } from '../composables/useTheme'

const { t } = useI18n()
const route = useRoute()
useTheme()

const previousTitle = document.title
watchEffect(() => { document.title = `404 · ${t('notFound.title')} · MirrorDock` })
onUnmounted(() => { document.title = previousTitle })
</script>

<style scoped>
.not-found { width: min(100%, 1024px); margin-inline: auto; padding: clamp(24px, 5vw, 64px); }
.brand { display: inline-flex; align-items: center; gap: 12px; color: var(--fg); font-size: 20px; font-weight: 650; text-decoration: none; }
.error-card { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 3fr); margin-block-start: clamp(32px, 8vh, 84px); border: 1px solid var(--border); border-radius: var(--md-radius-xl); overflow: hidden; background: var(--bg-card); box-shadow: var(--shadow-card); }
.error-code { display: grid; place-items: center; min-height: 150px; background: var(--accent-soft); color: var(--md-on-primary-container); font-size: clamp(68px, 12vw, 140px); font-weight: 700; line-height: 1; letter-spacing: -.07em; font-variant-numeric: tabular-nums; }
.error-content { min-width: 0; padding: clamp(24px, 5vw, 56px); }
h1 { margin: 0; font-size: clamp(26px, 4.5vw, 44px); font-weight: 650; line-height: 1.17; }
p { margin: 12px 0 20px; color: var(--fg-2); line-height: 1.6; }
code { display: block; padding: 10px 12px; border-radius: var(--md-radius-sm); background: var(--code-bg); color: var(--fg-2); overflow-wrap: anywhere; }
.error-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 20px; margin-top: 28px; }
.error-actions a { font-weight: 600; text-underline-offset: 4px; }
.error-actions .home-link { padding: 11px 20px; border-radius: 999px; background: var(--md-primary); color: var(--md-on-primary); text-decoration: none; }
@media (max-width: 650px) { .error-card { grid-template-columns: minmax(0, 1fr); } }
</style>
