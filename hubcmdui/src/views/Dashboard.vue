<template>
  <div class="dashboard">
    <div class="dash-head">
      <div>
        <h1 class="dash-title">{{ t('md3.overview') }}</h1>
        <p class="dash-sub"><span class="host-dot"></span>{{ hostName }}<span class="host-detail">{{ t('md3.uptime') }} {{ upTime }}</span></p>
      </div>
      <div class="dash-actions">
        <span class="live-dot"><i></i>{{ liveText }}</span>
        <el-button :icon="Refresh" :loading="loading" @click="refresh">{{ t('common.refresh') }}</el-button>
      </div>
    </div>

    <div class="dash-grid">
      <!-- KPI：CPU / 内存 / 磁盘 -->
      <div class="dash-card cell-kpi">
        <div class="metric-top"><span>CPU {{ t('dashboard.load') }}</span><el-icon><Cpu /></el-icon></div>
        <div class="metric-reading">{{ cpuVal.toFixed(1) }}<small>%</small></div>
        <div class="metric-track"><span :style="{ width: Math.min(100, cpuVal) + '%' }"></span></div>
        <div class="metric-detail">{{ cpuSub }}</div>
        <div class="kpi-footer">
          <div class="kpi-foot-hd">
            <span class="kpi-foot-lab">{{ t('dashboard.load') }}</span>
            <span class="kpi-foot-stat" :style="{ color: colors.cpu }">{{ t('dashboard.load1m') }} {{ cpuLoad1m }}</span>
          </div>
        </div>
      </div>
      <div class="dash-card cell-kpi">
        <div class="metric-top"><span>{{ t('dashboard.memUsage') }}</span><el-icon><Monitor /></el-icon></div>
        <div class="metric-reading">{{ memCenter.toFixed(1) }}<small>GB</small></div>
        <div class="metric-track memory-track"><span :style="{ width: Math.min(100, memVal) + '%' }"></span></div>
        <div class="metric-detail">{{ memSub }}</div>
        <div class="kpi-footer">
          <div class="kpi-foot-hd">
            <span class="kpi-foot-lab">{{ memVal.toFixed(0) }}%</span>
            <span class="kpi-foot-stat" :style="{ color: colors.mem }">{{ t('dashboard.available') }} {{ fmtGB(memAvailGb) }} GB</span>
          </div>
        </div>
      </div>
      <div class="dash-card cell-kpi">
        <div class="metric-top"><span>{{ t('dashboard.diskUsage') }}</span><el-icon><Files /></el-icon></div>
        <div class="metric-reading">{{ diskCenter.toFixed(0) }}<small>GB</small></div>
        <div class="metric-track disk-track"><span :style="{ width: Math.min(100, diskVal) + '%' }"></span></div>
        <div class="metric-detail">{{ diskSub }}</div>
        <div class="kpi-footer">
          <div class="kpi-foot-hd">
            <span class="kpi-foot-lab">{{ diskVal.toFixed(0) }}%</span>
            <span class="kpi-foot-stat" :style="{ color: colors.disk }">{{ t('dashboard.available') }} {{ fmtGB(diskAvailGb) }} GB</span>
          </div>
        </div>
      </div>

      <!-- Docker 状态 -->
      <div class="dash-card cell-docker" :class="dockerRunning ? 'is-ok' : 'is-bad'">
        <div class="docker-top">
          <div class="docker-ic"><el-icon><Box /></el-icon></div>
          <div class="docker-id">
            <div class="docker-title">Docker {{ t('dashboard.service') }}</div>
            <div class="docker-state" :style="{ color: dockerRunning ? pal.success : pal.danger }">
              <span class="state-dot"></span>{{ dockerRunning ? t('dashboard.running') : t('dashboard.unavailable') }}
            </div>
          </div>
        </div>
        <div class="docker-grid">
          <div class="dg">
            <div class="dg-num" :style="{ color: pal.success }">{{ runningCount }}</div>
            <div class="dg-lab">{{ t('dashboard.running') }}</div>
          </div>
          <div class="dg">
            <div class="dg-num">{{ containers.length }}</div>
            <div class="dg-lab">{{ t('dashboard.containerTotal') }}</div>
          </div>
        </div>
        <router-link class="docker-foot" :to="{ name: 'docker' }">{{ t('md3.manageContainers') }}<el-icon><ArrowRight /></el-icon></router-link>
      </div>

      <!-- 资源趋势 -->
      <div class="dash-card cell-trend">
        <div class="card-head">
          <h2 class="card-title">{{ t('md3.resourceTrend') }}</h2>
          <div class="resource-tabs" :aria-label="t('md3.resourceTrend')">
            <button v-for="kind in ['all', 'cpu', 'memory']" :key="kind" :aria-pressed="resourceKind === kind" :class="{ selected: resourceKind === kind }" @click="resourceKind = kind">{{ t('md3.' + ({ all: 'allSystems', cpu: 'cpuOnly', memory: 'memoryOnly' }[kind])) }}</button>
          </div>
        </div>
        <EChart :option="trendOption" :height="compact ? '220px' : '270px'" />
        <p class="chart-caption">{{ trendHint }}</p>
      </div>

      <!-- 容器状态分布 -->
      <div class="dash-card cell-donut">
        <div class="card-head">
          <span class="card-title"><el-icon><PieChart /></el-icon> {{ t('dashboard.containerDist') }}</span>
        </div>
        <EChart :option="donutOption" height="180px" />
      </div>

      <!-- 网络流量 -->
      <div class="dash-card cell-net">
        <div class="card-head">
          <h2 class="card-title">{{ t('dashboard.netTraffic') }}</h2>
          <span class="card-hint">{{ t('dashboard.netRealtime') }}</span>
        </div>
        <div class="net-body">
          <div class="net-row">
          <span class="net-ic down" aria-hidden="true">↓</span>
            <span class="net-lab">{{ t('dashboard.netDown') }}</span>
            <span class="net-val">{{ netRxDisplay.value }} <i class="net-unit">{{ netRxDisplay.unit }}</i></span>
          </div>
          <div class="net-row">
          <span class="net-ic up" aria-hidden="true">↑</span>
            <span class="net-lab">{{ t('dashboard.netUp') }}</span>
            <span class="net-val">{{ netTxDisplay.value }} <i class="net-unit">{{ netTxDisplay.unit }}</i></span>
          </div>
        </div>
        <div class="net-footer">
          <div class="net-foot-hd">
            <span class="net-foot-lab">{{ t('dashboard.miniTrend') }}</span>
            <span class="net-foot-stat down">{{ t('dashboard.netPeakDown') }} {{ netRxPeakDisplay.value }} {{ netRxPeakDisplay.unit }}</span>
          </div>
          <Sparkline :data="history.slice(-60).map(p => p.netRx)" :color="pal['--success']" :height="28" />
          <div class="net-foot-hd" style="margin-top: 8px;">
            <span class="net-foot-lab"></span>
            <span class="net-foot-stat up">{{ t('dashboard.netPeakUp') }} {{ netTxPeakDisplay.value }} {{ netTxPeakDisplay.unit }}</span>
          </div>
          <Sparkline :data="history.slice(-60).map(p => p.netTx)" :color="pal['--accent']" :height="28" />
        </div>
      </div>

      <!-- 容器列表 -->
      <div class="dash-card cell-list">
        <div class="card-head">
          <h2 class="card-title">{{ t('md3.containers') }} <span class="count-chip">{{ containers.length }}</span></h2>
          <el-input v-model="containerQuery" class="container-search" :prefix-icon="Search" :placeholder="t('md3.searchContainers')" :aria-label="t('md3.searchContainers')" clearable />
        </div>
        <ul v-if="compact && dockerRunning && filteredContainers.length" class="admin-records dashboard-containers">
          <li v-for="row in filteredContainers" :key="row.id || row.name" class="admin-record">
            <div class="admin-record-head"><strong>{{ row.name }}</strong><span class="container-state" :class="row.state"><i></i>{{ row.state }}</span></div>
            <dl class="admin-record-fields">
              <div class="container-image"><dt>{{ t('dashboard.colImage') }}</dt><dd><code>{{ row.image }}</code></dd></div>
              <div><dt>CPU</dt><dd>{{ row.cpu }}</dd></div>
              <div><dt>{{ t('dashboard.colMemory') }}</dt><dd>{{ row.memory }}</dd></div>
              <div class="container-created"><dt>{{ t('dashboard.colCreated') }}</dt><dd>{{ row.created }}</dd></div>
            </dl>
          </li>
        </ul>
        <el-table v-else-if="!compact && dockerRunning && containers.length" :data="filteredContainers" style="width: 100%">
          <el-table-column :label="t('common.name')" prop="name" min-width="180" show-overflow-tooltip><template #default="{ row }"><span class="container-name"><el-icon><Box /></el-icon>{{ row.name }}</span></template></el-table-column>
          <el-table-column :label="t('dashboard.colImage')" prop="image" min-width="240" show-overflow-tooltip />
          <el-table-column :label="t('common.status')" min-width="100">
            <template #default="{ row }">
              <span class="container-state" :class="row.state"><i></i>{{ row.state }}</span>
            </template>
          </el-table-column>
          <el-table-column label="CPU" prop="cpu" min-width="90" />
          <el-table-column :label="t('dashboard.colMemory')" prop="memory" min-width="100" />
          <el-table-column :label="t('dashboard.colCreated')" prop="created" min-width="170" show-overflow-tooltip />
        </el-table>
        <el-empty v-else :description="dockerRunning ? t(containerQuery.trim() && containers.length ? 'dashboard.noMatchingContainers' : 'dashboard.noContainer') : t('dashboard.dockerNotRunning')" />
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount, onActivated, onDeactivated } from 'vue'
import { useI18n } from 'vue-i18n'
import { ElMessage } from 'element-plus'
import { Box, Monitor, Cpu, Files, Refresh, PieChart, ArrowRight, Search } from '@element-plus/icons-vue'
import EChart from '../components/EChart.vue'
import Sparkline from '../components/Sparkline.vue'
import { useThemeColors } from '../composables/useThemeColors'
import { useCompactAdminLayout } from '../composables/useAdminLayout'
import { getSystemResources, getDockerStatus, getMetricsHistory } from '../services'

// 必须显式声明 name，keep-alive 的 include 才能匹配到本组件
defineOptions({ name: 'Dashboard' })

const { palette: pal } = useThemeColors()
const { t } = useI18n()
const compact = useCompactAdminLayout(940)

// ---------- 数据 ----------
const cpuVal = ref(0)
const memVal = ref(0)
const diskVal = ref(0)
const cpuSub = ref('—')
const memSub = ref('—')
const diskSub = ref('—')
const cpuLoad1m = ref('—')
const memAvailGb = ref(null)
const diskAvailGb = ref(null)
const netRx = ref(0) // bytes/sec
const netTx = ref(0) // bytes/sec
const hostName = ref('—')
const upTime = ref('—')

const dockerRunning = ref(false)
const containers = ref([])
const containerQuery = ref('')
const resourceKind = ref('all')
const filteredContainers = computed(() => containers.value.filter(c => `${c.name} ${c.image}`.toLowerCase().includes(containerQuery.value.trim().toLowerCase())))
const runningCount = computed(() => containers.value.filter(c => c.state === 'running').length)
const loading = ref(false)

// 内存 / 磁盘环形中心显示值（已用 GB）
const memCenter = ref(0)
const diskCenter = ref(0)

// 趋势历史：内存中保留全部（最长 24h），并节流持久化到 localStorage（分钟级降采样）。
// 这样刷新页面 / 重开浏览器后，仍能恢复近 24 小时的曲线，而不是每次都从零开始累积。
const TREND_KEY = 'hubcmdui.trend.v2'
const TREND_WINDOW = 24 * 3600 * 1000 // 保留 24 小时
const PERSIST_INTERVAL = 60 * 1000    // 至少每 60 秒落盘一次
const SAMPLE_STEP = 60 * 1000         // 落盘时按 60 秒降采样，控制 localStorage 体积
const history = ref([])               // 每项为 { ts, cpu, mem, disk, netRx, netTx }
let lastPersistTs = 0
// 历史数据来源：'server' = 后端统一落库；'local' = 浏览器本地兜底；'none' = 无数据
const historySource = ref('none')

function loadHistory() {
  try {
    const raw = localStorage.getItem(TREND_KEY)
    if (!raw) return []
    const arr = JSON.parse(raw)
    if (!Array.isArray(arr)) return []
    const cut = Date.now() - TREND_WINDOW
    return arr.filter(p => p && typeof p.ts === 'number' && p.ts >= cut)
  } catch (_) {
    return []
  }
}

// 按时间窗口降采样：相同 step 窗口只保留最后一个点，避免 localStorage 无限膨胀
function downsample(list, stepMs) {
  const buckets = new Map()
  for (const p of list) {
    if (!p || typeof p.ts !== 'number') continue
    buckets.set(Math.floor(p.ts / stepMs), p)
  }
  return [...buckets.values()].sort((a, b) => a.ts - b.ts)
}

function saveHistory() {
  try {
    const sampled = downsample(history.value, SAMPLE_STEP)
    localStorage.setItem(TREND_KEY, JSON.stringify(sampled))
  } catch (_) { /* 隐私模式 / 容量超限时忽略 */ }
}

function numOrNull(v) {
  const n = parseFloat(v)
  return isFinite(n) ? n : null
}

// 解析百分比：兼容数字（92）或字符串（"92.0%" / "92%"）
function parsePercent(v) {
  if (v == null) return null
  if (typeof v === 'number') return v
  const m = String(v).match(/([\d.]+)/)
  return m ? parseFloat(m[1]) : null
}

// 统一把「字节数字」或「带单位字符串（如 12Gi / 33.11 GB / 926Gi）」转换为 GB 数值
function toGB(v) {
  if (v == null) return null
  if (typeof v === 'number') return v / (1024 ** 3) // 默认按字节处理
  const m = String(v).trim().match(/([\d.]+)\s*([A-Za-z]*)/)
  if (!m) return null
  const num = parseFloat(m[1])
  const unit = (m[2] || 'B').toUpperCase()
  // 以 1024 为进制，Gi/Gib 视为 G（近似）
  const exp = { B: 0, KB: 1, KIB: 1, MB: 2, MIB: 2, GB: 3, GIB: 3, GI: 3, TB: 4, TIB: 4, PB: 5 }[unit]
  if (exp == null) return num // 无法识别单位时，原样返回数字
  return num * (1024 ** (exp - 3))
}

// 格式化 GB 显示，空值回退 —
function fmtGB(v) {
  return (v != null && isFinite(v)) ? v.toFixed(1) : '—'
}

// 把 bytes/sec 自适应格式化为 { value, unit }
function formatSpeed(bps) {
  const n = Number(bps) || 0
  if (n >= 1024 * 1024) return { value: (n / 1024 / 1024).toFixed(2), unit: 'MB/s' }
  if (n >= 1024) return { value: (n / 1024).toFixed(2), unit: 'KB/s' }
  return { value: n.toFixed(2), unit: 'B/s' }
}
const netRxDisplay = computed(() => formatSpeed(netRx.value))
const netTxDisplay = computed(() => formatSpeed(netTx.value))

// 近 60 个采样点（约 5 分钟）的峰值，用于网络流量卡片底部填充
const netRxPeak = computed(() => Math.max(0, ...history.value.slice(-60).map(p => p.netRx || 0)))
const netTxPeak = computed(() => Math.max(0, ...history.value.slice(-60).map(p => p.netTx || 0)))
const netRxPeakDisplay = computed(() => formatSpeed(netRxPeak.value))
const netTxPeakDisplay = computed(() => formatSpeed(netTxPeak.value))

function pushHistory(cpu, mem, disk, rx, tx) {
  const now = Date.now()
  history.value.push({
    ts: now,
    cpu: numOrNull(cpu),
    mem: numOrNull(mem),
    disk: numOrNull(disk),
    netRx: numOrNull(rx),
    netTx: numOrNull(tx)
  })
  // 丢弃超过 24 小时的旧点
  const cut = now - TREND_WINDOW
  while (history.value.length && history.value[0].ts < cut) history.value.shift()
  // 节流落盘：每分钟最多写一次，写入的是分钟级降采样副本（约 1440 点）
  if (now - lastPersistTs >= PERSIST_INTERVAL) {
    lastPersistTs = now
    saveHistory()
  }
}

function norm(list) {
  return (list || []).map(c => ({
    id: c.id || c.Id,
    name: c.name || (Array.isArray(c.Names) ? c.Names[0] : (c.Name || '-')).replace(/^\//, ''),
    image: c.image || c.Image || '-',
    state: c.state || c.State || c.status || t('dashboard.unknown'),
    cpu: c.cpu || 'N/A',
    memory: c.memory || 'N/A',
    created: c.created || '-'
  }))
}

function statusType(state) {
  if (state === 'running') return 'success'
  if (state === 'paused') return 'warning'
  if (state === 'exited' || state === 'dead') return 'danger'
  if (state === 'error') return 'info'
  return 'info'
}

async function refresh() {
  loading.value = true
  // 系统资源与 Docker 状态并行拉取：Docker 直连守护进程较慢，不应拖慢系统资源的展示
  await Promise.allSettled([
    (async () => {
      const r = await getSystemResources()
      const cpu = r.cpu || {}
      const mem = r.memory || {}
      // 兼容两种后端字段命名：diskSpace / disk
      const disk = r.diskSpace || r.disk || {}
      const sys = r.system || {}

      // CPU：优先 usage（systeminformation 真实占用率），其次 percent，最后用 loadAvg 估算
      const cpuPct = numOrNull(cpu.usage)
        ?? parsePercent(cpu.percent)
        ?? (cpu.loadAvg && cpu.cores ? Math.round(cpu.loadAvg[0] / cpu.cores * 100) : null)
        ?? 0
      cpuVal.value = cpuPct
      cpuSub.value = `${cpu.cores || '?'} ${t('dashboard.core')} · 1m ${cpu.loadAvg ? cpu.loadAvg[0].toFixed(2) : (cpu.load1 ?? '—')}${cpu.temp != null ? ' · ' + cpu.temp + '°C' : ''}`

      // 内存：环形百分比用 percent，中心显示已用 GB
      memVal.value = parsePercent(mem.usedPercentage ?? mem.percent) || 0
      const memUsedGb = toGB(mem.used)
      const memTotalGb = toGB(mem.total)
      memCenter.value = memUsedGb ?? 0
      memSub.value = `${fmtGB(memUsedGb)} / ${fmtGB(memTotalGb)} GB`

      // 磁盘：环形百分比用 percent，中心显示已用 GB
      diskVal.value = parsePercent(disk.usedPercentage ?? disk.percent) || 0
      const diskUsedGb = toGB(disk.used)
      const diskTotalGb = toGB(disk.size ?? disk.total)
      diskCenter.value = diskUsedGb ?? 0
      diskSub.value = `${fmtGB(diskUsedGb)} / ${fmtGB(diskTotalGb)} GB`

      // KPI 卡片底部副指标（填充卡片底部空白）
      cpuLoad1m.value = cpu.loadAvg ? cpu.loadAvg[0].toFixed(2) : (cpu.load1 ?? '—')
      memAvailGb.value = toGB(mem.available)
      diskAvailGb.value = toGB(disk.available) ?? (diskTotalGb - diskUsedGb)

      // 网络吞吐（systeminformation 实测 rx/tx，单位 bytes/sec，前端自适应单位展示）
      const net = r.network || {}
      netRx.value = net.rxSec || 0
      netTx.value = net.txSec || 0

      hostName.value = sys.hostname || r.hostname || '—'
      upTime.value = formatUptime(typeof r.uptime === 'number' ? r.uptime : (sys.uptime || 0))
      pushHistory(cpuVal.value, memVal.value, diskVal.value, netRx.value, netTx.value)
    })().catch(e => {
      ElMessage.error(t('dashboard.fetchSysFailed') + (e.response?.data?.error || e.message))
    }),
    (async () => {
      const d = await getDockerStatus()
      // 后端返回的是数组（每个容器一项，不可用时有 error 标记）
      const arr = Array.isArray(d) ? d : []
      dockerRunning.value = arr.length > 0 && !arr[0].error
      containers.value = norm(arr.filter(c => !c.error))
    })().catch(() => {
      dockerRunning.value = false
      containers.value = []
    })
  ])
  loading.value = false
}

// ---------- 配色 ----------
const colors = computed(() => ({ cpu: pal.value['--accent'], mem: pal.value['--accent-2'], disk: pal.value['--warning'] }))

// ---------- 趋势图 ----------
const trendHint = computed(() => {
  const h = history.value
  if (!h.length) return t('dashboard.noData')
  const spanMs = h[h.length - 1].ts - h[0].ts
  const spanText = spanMs >= 3600000
    ? (spanMs / 3600000).toFixed(1) + ' ' + t('dashboard.hour')
    : Math.max(1, Math.round(spanMs / 60000)) + ' ' + t('dashboard.minute')
  const src = historySource.value === 'server' ? t('dashboard.srcServer') : t('dashboard.srcLocal')
  return `${src} ${spanText} · ${t('dashboard.realtime5s')}`
})

const trendOption = computed(() => {
  const p = pal.value
  const axis = p['--muted-2'] || '#94a3b8'
  const split = p['--border'] || '#e2e8f0'
  const mk = (name, data, color) => ({
    name, type: 'line', smooth: true, showSymbol: false,
    sampling: 'lttb', large: true, data,
    lineStyle: { width: 2.5, color },
    itemStyle: { color },
    areaStyle: { color, opacity: .035 }
  })
  return {
    grid: { left: 44, right: 16, top: 36, bottom: 28 },
    tooltip: {
      trigger: 'axis',
      backgroundColor: p['--bg-card'] || '#fff',
      borderColor: split,
      textStyle: { color: p['--fg'] || '#0f172a' },
      valueFormatter: v => (v == null ? '—' : v + '%')
    },
    legend: {
      data: ['CPU', t('dashboard.colMemory'), t('dashboard.legendDisk')], top: 4, right: 8,
      textStyle: { color: p['--fg-2'] || '#334155' },
      itemWidth: 8, itemHeight: 8, icon: 'circle',
      selected: { CPU: resourceKind.value !== 'memory', [t('dashboard.colMemory')]: resourceKind.value !== 'cpu', [t('dashboard.legendDisk')]: resourceKind.value === 'all' }
    },
    xAxis: {
      type: 'time',
      axisLine: { lineStyle: { color: split } },
      axisLabel: { color: axis, fontSize: 11 },
      axisTick: { show: false },
      splitLine: { show: false }
    },
    yAxis: {
      type: 'value', min: 0, max: 100,
      axisLabel: { color: axis, fontSize: 11, formatter: '{value}%' },
      splitLine: { lineStyle: { color: split, type: 'dashed' } }
    },
    series: [
      mk('CPU', history.value.map(p => [p.ts, p.cpu]), colors.value.cpu),
      mk(t('dashboard.colMemory'), history.value.map(p => [p.ts, p.mem]), colors.value.mem),
      mk(t('dashboard.legendDisk'), history.value.map(p => [p.ts, p.disk]), colors.value.disk)
    ]
  }
})

// ---------- 容器状态饼图 ----------
const donutOption = computed(() => {
  const p = pal.value
  const buckets = [
    { name: t('dashboard.running'), color: p['--success'] || '#16a34a', n: 0 },
    { name: t('dashboard.paused'), color: p['--warning'] || '#d97706', n: 0 },
    { name: t('dashboard.stopped'), color: p['--danger'] || '#dc2626', n: 0 },
    { name: t('dashboard.other'), color: p['--muted-2'] || '#94a3b8', n: 0 }
  ]
  containers.value.forEach(c => {
    const s = (c.state || '').toLowerCase()
    if (s === 'running') buckets[0].n++
    else if (s === 'paused') buckets[1].n++
    else if (s === 'exited' || s === 'dead') buckets[2].n++
    else buckets[3].n++
  })
  const data = buckets.filter(b => b.n > 0)
  return {
    tooltip: {
      trigger: 'item',
      backgroundColor: p['--bg-card'] || '#fff',
      borderColor: p['--border'] || '#e2e8f0',
      textStyle: { color: p['--fg'] || '#0f172a' },
      formatter: '{b}: {c} ({d}%)'
    },
    legend: {
      bottom: 0, left: 'center',
      textStyle: { color: p['--fg-2'] || '#334155' },
      itemWidth: 12, itemHeight: 12, icon: 'circle'
    },
    series: [{
      type: 'pie', radius: ['52%', '74%'], center: ['50%', '44%'],
      avoidLabelOverlap: true, padAngle: 2,
      itemStyle: { borderRadius: 6, borderColor: p['--bg-card'] || '#fff', borderWidth: 2 },
      label: {
        show: true, position: 'center',
        formatter: () => `{a|${containers.value.length}}\n{b|${t('dashboard.containerTotal')}}`,
        rich: {
          a: { fontSize: 30, fontWeight: 700, color: p['--fg'] || '#0f172a' },
          b: { fontSize: 12, color: p['--muted'] || '#64748b', padding: [4, 0, 0, 0] }
        }
      },
      emphasis: { label: { show: true }, scaleSize: 6 },
      data: data.map(b => ({ name: b.name, value: b.n, itemStyle: { color: b.color } }))
    }]
  }
})

// ---------- 自动刷新 ----------
const liveText = computed(() => t('dashboard.live'))
let timer = null
function startTimer() {
  if (timer) clearInterval(timer)
  timer = setInterval(refresh, 5000)
}
function stopTimer() {
  if (timer) { clearInterval(timer); timer = null }
}
onMounted(async () => {
  // 优先从后端加载近 24 小时统一历史（跨设备/跨会话共享）；
  // 后端接口不可达时回退到浏览器本地 localStorage，保证看板依然可用。
  try {
    const data = await getMetricsHistory(24)
    const pts = data && Array.isArray(data.points) ? data.points : []
    if (pts.length) {
      history.value = pts.map(p => ({
        ts: p.ts,
        cpu: p.cpu,
        mem: p.memory,
        disk: p.disk,
        netRx: p.netRx ?? null,
        netTx: p.netTx ?? null
      }))
      historySource.value = 'server'
    } else {
      history.value = loadHistory()
      historySource.value = history.value.length ? 'local' : 'none'
    }
  } catch (_) {
    history.value = loadHistory()
    historySource.value = history.value.length ? 'local' : 'none'
  }
  lastPersistTs = history.value.length ? history.value[history.value.length - 1].ts : 0
  refresh()
  startTimer()
})
// keep-alive 下切出系统看板：暂停轮询，避免后台空转（组件实例与数据保留，切回时无需重新加载）
onDeactivated(() => stopTimer())
// keep-alive 下切回系统看板：立刻用上次缓存的数据显示（无需等待），再静默刷新一次
onActivated(() => {
  refresh()
  startTimer()
})
onBeforeUnmount(() => stopTimer())

// 把秒数格式化为「x天 x小时 x分钟 x秒」
function formatUptime(seconds) {
  const s = Number(seconds) || 0
  const days = Math.floor(s / 86400)
  const hours = Math.floor((s % 86400) / 3600)
  const minutes = Math.floor((s % 3600) / 60)
  const secs = Math.floor(s % 60)
  const parts = []
  if (days > 0) parts.push(`${days}${t('dashboard.day')}`)
  if (hours > 0 || days > 0) parts.push(`${hours}${t('dashboard.hour')}`)
  if (minutes > 0 || hours > 0 || days > 0) parts.push(`${minutes}${t('dashboard.minute')}`)
  if (parts.length === 0) parts.push(`${secs}${t('dashboard.second')}`)
  return parts.join(' ')
}
</script>

<style scoped>
.dashboard { max-width: 1480px; margin: 0 auto; display: flex; flex-direction: column; gap: 28px; }
.dash-head { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
.dash-title { margin: 0; font-size: 34px; font-weight: 500; letter-spacing: -1px; }
.dash-sub { margin: 10px 0 0; display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--muted); }
.host-detail { margin-left: 14px; }
.host-dot, .live-dot i, .state-dot, .container-state i { width: 6px; height: 6px; border-radius: 50%; background: var(--success); display: inline-block; flex-shrink: 0; }
.dash-actions { display: flex; align-items: center; gap: 16px; }
.live-dot { display: flex; align-items: center; gap: 8px; font-size: 12px; color: var(--muted); }
.dash-grid { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: 20px; }
.dash-card { background: var(--bg-card); border: 0; border-radius: 24px; padding: 24px; min-width: 0; }
.cell-kpi, .cell-docker { grid-column: span 3; }
.cell-trend { grid-column: span 8; grid-row: span 2; }
.cell-donut, .cell-net { grid-column: span 4; }
.cell-net { grid-column: 9 / 13; }
.cell-list { grid-column: span 12; }
.cell-kpi { display: flex; flex-direction: column; }
.metric-top { display: flex; align-items: center; justify-content: space-between; color: var(--muted); font-size: 13px; }
.metric-top .el-icon { font-size: 20px; color: var(--md-primary); }
.metric-reading { font-size: 40px; font-weight: 500; letter-spacing: -1.5px; line-height: 1.25; margin: 14px 0; font-variant-numeric: tabular-nums; }
.metric-reading small { font-size: 16px; color: var(--muted); margin-left: 6px; font-weight: 400; letter-spacing: 0; }
.metric-track { background: var(--md-primary-container); border-radius: 999px; height: 5px; overflow: hidden; }
.metric-track span { display: block; height: 100%; background: var(--md-primary); border-radius: inherit; }
.memory-track span { background: var(--accent-2); }
.disk-track span { background: var(--warning); }
.metric-detail { margin-top: 10px; font-size: 12px; color: var(--muted); }
.kpi-footer { padding-top: 18px; margin-top: auto; }
.kpi-foot-hd { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 12px; color: var(--muted); }
.card-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 20px; flex-wrap: wrap; }
.card-title { margin: 0; display: flex; align-items: center; gap: 8px; font-size: 16px; font-weight: 500; color: var(--fg); }
.card-hint, .chart-caption { font-size: 12px; color: var(--muted); }
.chart-caption { padding: 4px 0 0; margin: 0; }
.cell-trend :deep(.echart) { min-height: 320px; }
.resource-tabs { display: flex; border: 1px solid var(--border); border-radius: 999px; overflow: hidden; }
.resource-tabs button { border: 0; background: transparent; color: var(--muted); padding: 8px 14px; font-size: 12px; }
.resource-tabs button + button { border-left: 1px solid var(--border); }
.resource-tabs button.selected { color: var(--md-on-primary-container); background: var(--md-primary-container); }
.docker-top { display: flex; align-items: center; gap: 12px; }
.docker-ic { width: 40px; height: 40px; display: grid; place-items: center; border-radius: 14px; background: var(--md-primary-container); color: var(--md-primary); font-size: 22px; }
.docker-title { font-size: 13px; color: var(--muted); }
.docker-state { display: flex; align-items: center; gap: 6px; font-size: 14px; margin-top: 5px; }
.cell-docker.is-bad .state-dot { background: var(--danger); }
.docker-grid { display: flex; gap: 28px; margin: 18px 0; }
.dg-num { font-size: 32px; font-weight: 500; font-variant-numeric: tabular-nums; }
.dg-lab { color: var(--muted); font-size: 12px; margin-top: 3px; }
.docker-foot { display: flex; justify-content: space-between; text-decoration: none; font-size: 12px; padding-top: 12px; border-top: 1px solid var(--border); color: var(--md-primary); }
.net-body { display: flex; flex-direction: column; gap: 18px; }
.net-row { display: flex; align-items: center; gap: 8px; }
.net-ic { width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; color: var(--md-primary); background: var(--md-primary-container); }
.net-lab { font-size: 13px; color: var(--muted); }
.net-val { margin-left: auto; font-size: 21px; font-weight: 500; font-variant-numeric: tabular-nums; }
.net-unit { font-size: 11px; font-style: normal; color: var(--muted); }
.net-footer { padding-top: 20px; }
.net-foot-hd { display: flex; justify-content: space-between; gap: 8px; font-size: 11px; color: var(--muted); }
.net-foot-lab { display: none; }
.container-search { width: 240px; max-width: 100%; }
.container-search :deep(.el-input__wrapper) { min-height: 48px; border-radius: 4px 4px 0 0; background: var(--bg-card-2); box-shadow: inset 0 -1px var(--md-outline); }
.count-chip { font-size: 12px; padding: 3px 8px; background: var(--bg-card-2); color: var(--muted); border-radius: 6px; }
.container-name { display: flex; align-items: center; gap: 10px; font-weight: 500; }
.container-name .el-icon { color: var(--muted); font-size: 18px; }
.container-state { display: inline-flex; align-items: center; gap: 6px; color: var(--muted); font-size: 12px; }
.container-state.paused i { background: var(--warning); }
.container-state.exited i, .container-state.dead i { background: var(--muted); }
.dashboard-containers .admin-record-fields { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.dashboard-containers :is(.container-image, .container-created) { grid-column: 1 / -1; }
@media (max-width: 1200px) { .cell-kpi, .cell-docker { grid-column: span 6; } .cell-trend { grid-column: span 12; grid-row: auto; } .cell-net, .cell-donut { grid-column: span 6; } }
@media (max-width: 600px) {
  .dashboard { gap: 20px; }
  .dash-title { font-size: 28px; }
  .host-detail, .live-dot { display: none; }
  .dash-grid { gap: 12px; }
  .dash-card { padding: 18px; border-radius: 20px; }
  .cell-net, .cell-donut { grid-column: span 12; }
  .metric-reading { font-size: 32px; }
  .metric-detail { overflow-wrap: anywhere; }
  .kpi-foot-hd { display: block; }
  .kpi-foot-lab { display: none; }
  .docker-grid { gap: 18px; }
  .container-search { width: 100%; }
}
@media (max-width: 420px) {
  .cell-kpi, .cell-docker { grid-column: span 12; }
}
</style>
