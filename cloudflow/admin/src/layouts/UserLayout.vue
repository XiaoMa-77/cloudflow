<template>
  <div class="user-layout">
    <aside class="sidebar">
      <div class="brand">
        <Cloudy class="brand-mark" aria-hidden="true" />
        <div>
          <div class="brand-title">CloudFlow</div>
          <div class="brand-subtitle">个人工作区</div>
        </div>
      </div>

      <nav class="nav-list" aria-label="工作区导航">
        <router-link v-for="item in items" :key="item.path" :to="item.path" class="nav-item">
          <component :is="item.icon" class="nav-icon" aria-hidden="true" />
          <span class="nav-label">{{ item.label }}</span>
        </router-link>
      </nav>

      <div class="storage-card">
        <small>存储空间</small>
        <strong>{{ sidebarUsagePercent }}%</strong>
        <div class="storage-meta">
          <span>已用 {{ sidebarUsedStorage }}</span>
          <span>总量 {{ sidebarTotalStorage }}</span>
        </div>
        <div class="progress">
          <span :style="{ width: `${sidebarUsagePercent}%` }"></span>
        </div>
      </div>
    </aside>

    <div class="main-panel">
      <header class="topbar">
        <div class="topbar-left">
          <h1 class="topbar-title">{{ title }}</h1>
          <p class="topbar-description">{{ description }}</p>
        </div>
        <div class="topbar-right">
          <div class="user-info">
            <div class="user-avatar">{{ userInitial }}</div>
            <div class="user-details">
              <span class="user-label">当前用户</span>
              <strong class="user-name">{{ currentUserName }}</strong>
            </div>
          </div>
          <slot name="header-actions" />
          <button type="button" class="logout-btn" @click="handleLogout">
            <span class="logout-icon">↪</span>
            退出登录
          </button>
        </div>
      </header>

      <section class="content">
        <slot />
      </section>
    </div>
  </div>
</template>

<script setup>
import { Cloudy } from '@element-plus/icons-vue'
import { computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAppStore } from '@/stores/app'

const props = defineProps({
  title: {
    type: String,
    default: '',
  },
  description: {
    type: String,
    default: '',
  },
  items: {
    type: Array,
    default: () => [],
  },
  usedStorage: {
    type: String,
    default: '0GB',
  },
  totalStorage: {
    type: String,
    default: '0GB',
  },
  usagePercent: {
    type: Number,
    default: 0,
  },
})

const router = useRouter()
const appStore = useAppStore()

const currentUserName = computed(() => {
  if (appStore.user?.name) {
    return appStore.user.name
  }
  const raw = localStorage.getItem('auth_session')
  if (!raw) {
    return '未登录'
  }
  try {
    const parsed = JSON.parse(raw)
    return parsed?.name || '云盘用户'
  } catch (error) {
    return '云盘用户'
  }
})

const userInitial = computed(() => currentUserName.value?.trim()?.slice(0, 1) || 'U')

const sidebarUsedStorage = computed(() => (appStore.user ? appStore.usedStorageText : props.usedStorage))
const sidebarTotalStorage = computed(() => (appStore.user ? appStore.totalStorageText : props.totalStorage))
const sidebarUsagePercent = computed(() => (appStore.user ? appStore.usagePercent : props.usagePercent))

onMounted(() => {
  const active = document.querySelector('.nav-list .router-link-active')
  if (active) active.parentElement.scrollLeft = active.offsetLeft - (active.parentElement.clientWidth - active.clientWidth) / 2
  appStore.restoreSession().catch(() => {
    // Router guard will redirect on unauthorized state.
  })
})

const handleLogout = async () => {
  await appStore.logout()
  router.push('/login')
}
</script>

<style scoped>
.user-layout {
  --brand: #205bc4;
  --line: #dfe6f0;
  --ink: #152841;
  --muted: #53657e;
  min-height: 100vh;
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr);
  color: var(--ink);
  background: #f5f7fb;
  font: 14px/1.5 "Segoe UI", "PingFang SC", "Microsoft YaHei UI", sans-serif;
}
.sidebar {
  display: flex;
  flex-direction: column;
  gap: 28px;
  background: white;
  border-right: 1px solid var(--line);
  padding: 28px 16px;
  min-width: 0;
}
.brand, .user-info, .nav-item, .topbar-right, .topbar, .storage-meta {
  display: flex;
  align-items: center;
  gap: 12px;
}
.brand { padding: 0 10px; }
.brand-mark { background: var(--brand); color: white; width: 38px; padding: 6px; border-radius: 10px; }
.brand-title { font-size: 20px; font-weight: 700; letter-spacing: -.5px; }
.brand-subtitle, .storage-meta, .user-label { font-size: 12px; color: var(--muted); }
.nav-list { display: flex; flex-direction: column; gap: 4px; }
.nav-item { padding: 11px 16px; border-radius: 7px; color: #41546e; white-space: nowrap; }
.nav-icon { width: 18px; flex-shrink: 0; }
.nav-item:hover { background: #f3f6fb; transform: none; }
.nav-item.router-link-active { color: var(--brand); background: #e9f1ff; font-weight: 600; }
.storage-card { margin: auto 9px 0; padding-top: 22px; border-top: 1px solid var(--line); }
.storage-card small { font-size: 14px; }
.storage-card strong { float: right; }
.storage-meta { justify-content: space-between; gap: 3px; margin: 12px 0; }
.progress { background: #e5ecf5; border-radius: 5px; overflow: hidden; }
.progress span { display: block; height: 6px; background: var(--brand); }
.main-panel { min-width: 0; width: 100%; max-width: 1570px; margin: 0 auto; padding: 32px clamp(20px, 3vw, 52px); }
.topbar { justify-content: space-between; margin-bottom: 26px; }
.topbar-title { margin: 0; font-size: 28px; font-weight: 700; letter-spacing: -.5px; }
.topbar-description { font-size: 14px; color: var(--muted); margin: 5px 0 0; }
.topbar-right { flex-shrink: 0; gap: 24px; }
.user-avatar { background: #dbe9ff; color: var(--brand); text-transform: uppercase; border-radius: 50%; width: 38px; line-height: 38px; text-align: center; font-weight: 700; }
.user-details { display: grid; }
.user-name { max-width: 130px; overflow: hidden; text-overflow: ellipsis; }
.logout-btn { background: white; border: 1px solid var(--line); border-radius: 7px; padding: 9px 13px; color: var(--muted); cursor: pointer; }
.logout-btn:hover { border-color: var(--brand); color: var(--brand); }
.content { display: grid; min-width: 0; grid-template-columns: minmax(0, 1fr); gap: 18px; }
@media (max-width: 1040px) {
  .user-layout { display: block; }
  .sidebar { padding: 14px 18px 0; border: 0; border-bottom: 1px solid var(--line); gap: 10px; }
  .brand { padding: 0; }
  .brand-mark { width: 30px; }
  .brand-subtitle, .storage-card { display: none; }
  .nav-list { flex-direction: row; overflow-x: auto; padding-bottom: 9px; }
  .nav-item { gap: 6px; padding: 9px 11px; }
  .nav-icon { width: 16px; }
}
@media (max-width: 720px) {
  .main-panel { padding: 18px 14px; }
  .topbar { flex-wrap: wrap; margin-bottom: 16px; }
  .topbar-right { gap: 10px; }
  .topbar-title { font-size: 23px; }
  .topbar-description, .user-details { display: none; }
  .user-avatar { width: 32px; line-height: 32px; }
  .content { gap: 12px; }
}
</style>
