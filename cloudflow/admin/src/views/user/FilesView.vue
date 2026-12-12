<template>
  <UserLayout
    title="文件管理"
    description="点击文件名预览或打开目录，勾选文件执行批量操作。"
    :items="userNavItems"
  >
    <section class="manager-toolbar card">
      <div class="path-block">
        <div class="top-actions">
          <button type="button" class="back-btn" v-if="canGoBack" @click="goBack">返回上级</button>
          <button type="button" class="plain-btn primary" :disabled="uploadTask.active" @click="openUploadDialog">上传文件</button>
          <button type="button" class="plain-btn" :disabled="uploadTask.active" @click="openMultiUploadDialog">
            批量上传
          </button>
          <button type="button" class="plain-btn" @click="createFolder">新建文件夹</button>
          <button type="button" class="plain-btn" v-if="selectedSingleFile" @click="downloadSelected">
            下载选中文件
          </button>
          <button type="button" class="plain-btn" v-if="selectedSingleFile" @click="toggleFavoriteSelected">
            {{ selectedSingleFile?.isFavorite ? '取消收藏' : '收藏文件' }}
          </button>
          <button type="button" class="plain-btn" v-if="selectedNodeIds.length" @click="batchDeleteSelected">
            批量删除（{{ selectedNodeIds.length }}）
          </button>
        </div>

        <input ref="uploadInputRef" type="file" class="hidden-input" @change="handleUploadChange" />
        <input ref="uploadMultiRef" type="file" multiple class="hidden-input" @change="handleMultiUploadChange" />

        <div class="breadcrumbs">
          <template v-for="(crumb, index) in breadcrumbs" :key="crumb.id">
            <button type="button" class="crumb" :disabled="index === breadcrumbs.length - 1" @click="navigateByCrumb(index)">
              {{ crumb.name }}
            </button>
            <span v-if="index < breadcrumbs.length - 1" class="separator">/</span>
          </template>
        </div>
        <div class="query-tools">
          <div class="search-box">
            <input v-model.trim="keywordInput" type="text" class="search-input" placeholder="搜索当前目录文件名" @keyup.enter="applySearch" />
            <button type="button" class="search-btn" aria-label="搜索" @click="applySearch">
              <Search aria-hidden="true" />
            </button>
            <button type="button" class="clear-btn" aria-label="清空搜索" :disabled="!keyword" @click="clearSearch">
              <span class="btn-icon">✕</span>
            </button>
          </div>
          <div class="filter-group">
            <div class="filter-item">
              <span class="filter-label">类型</span>
              <select v-model="typeFilter" class="filter-select" @change="onFilterChange">
                <option value="all">全部</option>
                <option value="document">文档</option>
                <option value="image">图片</option>
                <option value="video">视频</option>
                <option value="archive">压缩包</option>
                <option value="other">其他</option>
              </select>
            </div>
            <div class="filter-item">
              <span class="filter-label">收藏</span>
              <select v-model="favoriteFilter" class="filter-select" @change="onFilterChange">
                <option value="all">全部</option>
                <option value="favorite">仅收藏</option>
                <option value="unfavorite">未收藏</option>
              </select>
            </div>
            <div class="filter-item">
              <span class="filter-label">排序</span>
              <select v-model="sortValue" class="filter-select" @change="changeSort">
                <option value="name_asc">名称升序</option>
                <option value="name_desc">名称降序</option>
                <option value="updated_desc">时间降序</option>
                <option value="updated_asc">时间升序</option>
                <option value="size_desc">大小降序</option>
                <option value="size_asc">大小升序</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      <div v-if="clipboard" class="toolbar-actions">
        <button type="button" class="paste-btn" :disabled="!canPasteInCurrent" @click="pasteToCurrent">
          粘贴到当前目录
        </button>
        <p class="clipboard-tip">
          剪贴板：{{ clipboard.mode === 'copy' ? '复制' : '剪切' }} {{ clipboard.name }}
        </p>
      </div>
    </section>

    <section v-if="uploadTask.active || uploadTask.done" class="upload-progress-card card">
      <div class="progress-head">
        <span class="progress-name" :title="uploadTask.name">
          <span class="progress-badge">⬆</span>
          {{ uploadTask.name }}
          <small v-if="uploadTask.total > 1" class="progress-count">{{ uploadTask.index }}/{{ uploadTask.total }}</small>
        </span>
        <span class="progress-state" :class="uploadTask.phase">
          {{ uploadTask.phaseText }} · {{ uploadTask.percent }}%
        </span>
      </div>
      <div class="progress-track">
        <div class="progress-fill" :class="{ instant: uploadTask.phase === 'instant' }" :style="{ width: `${uploadTask.percent}%` }"></div>
      </div>
    </section>

    <section class="manager-list card">
      <header class="list-header">
        <h3>文件与文件夹</h3>
        <span>{{ filteredEntries.length }} / {{ entries.length }} 项</span>
      </header>

      <div v-if="isLoading" class="loading-state">
        <p>正在加载目录内容...</p>
      </div>

      <div v-else-if="loadError" class="error-state">
        <h4>目录加载失败</h4>
        <p>{{ loadError }}</p>
        <button type="button" @click="reloadCurrent">重新加载</button>
      </div>

      <div v-else-if="filteredEntries.length > 0" class="list-grid">
        <div class="grid-head">
          <span class="checkbox-col">
            <input type="checkbox" aria-label="全选" :checked="isAllSelected" @change="toggleSelectAll" />
          </span>
          <span>名称</span>
          <span>类型</span>
          <span>大小 / 子项</span>
          <span>更新时间</span>
          <span>操作</span>
        </div>

        <article
          v-for="item in filteredEntries"
          :key="item.id"
          class="grid-row"
          :class="{ selected: selectedId === item.id, 'drag-over': dragOverId === item.id, 'dragging': draggingId === item.id }"
          @click="selectEntry(item.id)"
          @dragstart="onDragStart($event, item)"
          @dragend="onDragEnd"
          @dragover.prevent="onDragOver($event, item)"
          @dragenter.prevent="onDragEnter($event, item)"
          @dragleave.prevent="onDragLeave"
          @drop.prevent="onDrop($event, item)"
          :draggable="item.type === 'file'"
        >
          <span class="checkbox-col" @click.stop>
            <input type="checkbox" :aria-label="item.name" :checked="selectedNodeIds.includes(item.id)" @change="toggleRowSelection(item.id)" />
          </span>

          <button type="button" class="name-cell" @click.stop="openEntry(item)" :title="item.name">
            <component :is="item.type === 'folder' ? Folder : Document" class="entry-icon" :class="item.type" aria-hidden="true" />
            <strong>{{ item.name }}</strong>
          </button>

          <span>{{ getTypeLabel(item) }}</span>
          <span>{{ getSizeLabel(item) }}</span>
          <span>{{ item.updatedAt }}</span>

          <div class="actions">
            <button type="button" @click.stop="renameEntry(item)">重命名</button>
            <button type="button" @click.stop="copyEntry(item)">复制</button>
            <button type="button" @click.stop="cutEntry(item)">剪切</button>
            <button type="button" @click.stop="shareEntry(item)">分享</button>
            <button type="button" class="danger" @click.stop="deleteEntry(item)">删除</button>
            <button v-if="isAiSupported(item)" type="button" class="ai-btn" @click.stop="runAiAnalysis(item)">
              AI 分析
            </button>
          </div>
        </article>
      </div>

      <div v-else class="empty-state">
        <h4>{{ keyword || typeFilter !== 'all' || favoriteFilter !== 'all' ? '未找到匹配文件' : '目录为空' }}</h4>
        <p>
          {{
            keyword || typeFilter !== 'all' || favoriteFilter !== 'all'
              ? '请调整搜索或筛选条件后重试。'
              : '可返回上级目录，或上传新文件到当前目录。'
          }}
        </p>
      </div>
    </section>

    <section v-if="preview.visible" class="preview-mask" @click.self="closePreview">
      <article class="preview-card">
        <header>
          <h4>{{ preview.fileName }}</h4>
          <button type="button" @click="closePreview">关闭</button>
        </header>
        <div class="preview-content">
          <img v-if="preview.type === 'image'" :src="preview.url" :alt="preview.fileName" />
          <video v-else controls :src="preview.url"></video>
        </div>
      </article>
    </section>
  </UserLayout>
</template>

<script setup>
import { Folder, Document, Search } from '@element-plus/icons-vue'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'

import { runAiAnalysisApi } from '@/api/aiAnalysis'
import {
  batchDeleteNodesApi,
  createFolderApi,
  deleteNodeApi,
  downloadNodeApi,
  fetchWorkspaceApi,
  pasteNodeApi,
  previewNodeApi,
  renameNodeApi,
  shareNodeApi,
  toggleFavoriteApi,
} from '@/api/files'
import { smartUploadFile } from '@/api/uploader'
import UserLayout from '@/layouts/UserLayout.vue'
import { userNavItems } from '@/constants/userNavigation'

const AI_SUPPORTED_EXTENSIONS = new Set(['txt', 'doc', 'docx', 'md', 'csv', 'xls', 'xlsx', 'pdf', 'jpg', 'jpeg', 'png', 'gif', 'webp'])
const UPLOAD_PHASE_TEXT = {
  hashing: '计算内容指纹',
  instant: '秒传完成',
  uploading: '上传中',
  merging: '合并分片',
  done: '上传完成',
}
const route = useRoute()

const uploadInputRef = ref(null)
const uploadMultiRef = ref(null)
const uploadTask = ref({
  active: false,
  done: false,
  name: '',
  phase: '',
  phaseText: '',
  percent: 0,
  index: 0,
  total: 0,
})
const currentFolderId = ref(null)
const entries = ref([])
const breadcrumbs = ref([])
const selectedId = ref('')
const selectedNodeIds = ref([])
const clipboard = ref(null)
const isLoading = ref(false)
const loadError = ref('')
const keywordInput = ref('')
const keyword = ref('')
const typeFilter = ref('all')
const favoriteFilter = ref('all')
const sortValue = ref('name_asc')
const preview = ref({
  visible: false,
  type: '',
  url: '',
  fileName: '',
})

// 拖动相关状态
const draggingId = ref('')
const dragOverId = ref('')

const canGoBack = computed(() => breadcrumbs.value.length > 1)
const canPasteInCurrent = computed(() => canPasteToFolder(currentFolderId.value))
const filteredEntries = computed(() =>
  entries.value.filter((item) => {
    if (item.type === 'folder') {
      return typeFilter.value === 'all' && favoriteFilter.value === 'all'
    }

    if (typeFilter.value !== 'all' && getFileCategory(item) !== typeFilter.value) {
      return false
    }
    if (favoriteFilter.value === 'favorite' && !item.isFavorite) {
      return false
    }
    if (favoriteFilter.value === 'unfavorite' && item.isFavorite) {
      return false
    }
    return true
  }),
)
const isAllSelected = computed(
  () => filteredEntries.value.length > 0 && selectedNodeIds.value.length === filteredEntries.value.length,
)
const selectedSingleFile = computed(() => {
  if (selectedNodeIds.value.length !== 1) {
    return null
  }
  const selected = entries.value.find((item) => item.id === selectedNodeIds.value[0])
  if (!selected || selected.type !== 'file') {
    return null
  }
  return selected
})

const loadWorkspace = async (folderId) => {
  isLoading.value = true
  loadError.value = ''

  try {
    const data = await fetchWorkspaceApi({
      folderId,
      keyword: keyword.value,
      sort: sortValue.value,
    })
    currentFolderId.value = data.currentFolder.id
    entries.value = data.items || []
    breadcrumbs.value = data.breadcrumbs || []
    keywordInput.value = data.keyword || keyword.value
    keyword.value = data.keyword || keyword.value
    sortValue.value = data.sort || sortValue.value

    selectedNodeIds.value = selectedNodeIds.value.filter((id) => entries.value.some((item) => item.id === id))
    if (!entries.value.some((item) => item.id === selectedId.value)) {
      selectedId.value = ''
    }
    onFilterChange()
  } catch (error) {
    loadError.value = error?.message || '目录加载失败'
    entries.value = []
    selectedNodeIds.value = []
  } finally {
    isLoading.value = false
  }
}

const reloadCurrent = () => {
  if (currentFolderId.value) {
    loadWorkspace(currentFolderId.value)
    return
  }
  loadWorkspace(undefined)
}

const selectEntry = (id) => {
  selectedId.value = id
}

const toggleRowSelection = (id) => {
  if (selectedNodeIds.value.includes(id)) {
    selectedNodeIds.value = selectedNodeIds.value.filter((nodeId) => nodeId !== id)
    return
  }
  selectedNodeIds.value = [...selectedNodeIds.value, id]
}

const toggleSelectAll = () => {
  if (isAllSelected.value) {
    selectedNodeIds.value = []
    return
  }
  selectedNodeIds.value = filteredEntries.value.map((item) => item.id)
}

const navigateByCrumb = (index) => {
  const target = breadcrumbs.value[index]
  if (!target || target.id === currentFolderId.value) {
    return
  }
  loadWorkspace(target.id)
}

const openEntry = (item) => {
  if (item.type === 'folder') {
    loadWorkspace(item.id)
    return
  }
  if (item.previewType) {
    openPreview(item)
    return
  }
  ElMessage.info('当前文件暂不支持在线预览，可使用下载功能')
}

const goBack = () => {
  if (!canGoBack.value) {
    return
  }

  const parent = breadcrumbs.value[breadcrumbs.value.length - 2]
  if (parent) {
    loadWorkspace(parent.id)
  }
}

const openUploadDialog = () => {
  uploadInputRef.value?.click()
}

const applySearch = () => {
  keyword.value = keywordInput.value.trim()
  loadWorkspace(currentFolderId.value)
}

const clearSearch = () => {
  keywordInput.value = ''
  keyword.value = ''
  loadWorkspace(currentFolderId.value)
}

const onFilterChange = () => {
  const visibleIds = new Set(filteredEntries.value.map((item) => item.id))
  selectedNodeIds.value = selectedNodeIds.value.filter((id) => visibleIds.has(id))
  if (selectedId.value && !visibleIds.has(selectedId.value)) {
    selectedId.value = ''
  }
}

const changeSort = () => {
  loadWorkspace(currentFolderId.value)
}

const resetUploadTask = () => {
  uploadTask.value = {
    active: false,
    done: false,
    name: '',
    phase: '',
    phaseText: '',
    percent: 0,
    index: 0,
    total: 0,
  }
}

const openMultiUploadDialog = () => {
  uploadMultiRef.value?.click()
}

const uploadFilesSequentially = async (fileList) => {
  const files = Array.from(fileList || [])
  if (!files.length) {
    return
  }

  uploadTask.value = {
    active: true,
    done: false,
    name: files[0].name,
    phase: 'hashing',
    phaseText: UPLOAD_PHASE_TEXT.hashing,
    percent: 0,
    index: 1,
    total: files.length,
  }

  let successCount = 0
  let instantCount = 0
  for (let index = 0; index < files.length; index += 1) {
    const file = files[index]
    uploadTask.value.name = file.name
    uploadTask.value.index = index + 1
    uploadTask.value.phase = 'hashing'
    uploadTask.value.phaseText = UPLOAD_PHASE_TEXT.hashing
    uploadTask.value.percent = 0

    try {
      const { instant } = await smartUploadFile({
        file,
        parentId: currentFolderId.value,
        onProgress: ({ phase, percent }) => {
          uploadTask.value.phase = phase
          uploadTask.value.phaseText = UPLOAD_PHASE_TEXT[phase] || '处理中'
          uploadTask.value.percent = percent
        },
      })
      successCount += 1
      if (instant) {
        instantCount += 1
      }
    } catch (error) {
      ElMessage.warning(`${file.name} 上传失败：${error?.message || '未知错误'}`)
    }
  }

  uploadTask.value.active = false
  uploadTask.value.done = true
  uploadTask.value.phase = 'done'
  uploadTask.value.phaseText = UPLOAD_PHASE_TEXT.done
  uploadTask.value.percent = 100

  if (successCount > 0) {
    ElMessage.success(
      `上传完成：成功 ${successCount} 个${instantCount > 0 ? `（秒传 ${instantCount} 个）` : ''}`,
    )
    await loadWorkspace(currentFolderId.value)
  }

  setTimeout(() => {
    if (uploadTask.value.done && !uploadTask.value.active) {
      resetUploadTask()
    }
  }, 4000)
}

const handleUploadChange = async (event) => {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file) {
    return
  }

  try {
    uploadTask.value = {
      active: true,
      done: false,
      name: file.name,
      phase: 'hashing',
      phaseText: UPLOAD_PHASE_TEXT.hashing,
      percent: 0,
      index: 1,
      total: 1,
    }

    const { instant } = await smartUploadFile({
      file,
      parentId: currentFolderId.value,
      onProgress: ({ phase, percent }) => {
        uploadTask.value.phase = phase
        uploadTask.value.phaseText = UPLOAD_PHASE_TEXT[phase] || '处理中'
        uploadTask.value.percent = percent
      },
    })

    uploadTask.value.active = false
    uploadTask.value.done = true
    uploadTask.value.phase = 'done'
    uploadTask.value.phaseText = UPLOAD_PHASE_TEXT.done
    uploadTask.value.percent = 100

    ElMessage.success(instant ? '文件秒传成功（内容已去重）' : '文件上传成功')
    await loadWorkspace(currentFolderId.value)

    setTimeout(() => {
      if (uploadTask.value.done && !uploadTask.value.active) {
        resetUploadTask()
      }
    }, 4000)
  } catch (error) {
    resetUploadTask()
    ElMessage.warning(error?.message || '文件上传失败')
  }
}

const handleMultiUploadChange = async (event) => {
  const files = event.target.files
  event.target.value = ''
  if (!files || files.length === 0) {
    return
  }
  await uploadFilesSequentially(files)
}

const createFolder = async () => {
  try {
    const { value } = await ElMessageBox.prompt('请输入文件夹名称', '新建文件夹', {
      inputValue: '新建文件夹',
      confirmButtonText: '创建',
      cancelButtonText: '取消',
      inputValidator: (input) => Boolean(input?.trim()),
      inputErrorMessage: '名称不能为空',
    })

    await createFolderApi({
      parentId: currentFolderId.value,
      name: value.trim(),
    })
    ElMessage.success('文件夹创建成功')
    await loadWorkspace(currentFolderId.value)
  } catch (error) {
    if (error === 'cancel' || error?.message === 'cancel') {
      return
    }
    ElMessage.warning(error?.message || '创建失败')
  }
}

const renameEntry = async (item) => {
  try {
    const { value } = await ElMessageBox.prompt('请输入新名称', '重命名', {
      inputValue: item.name,
      confirmButtonText: '确认',
      cancelButtonText: '取消',
      inputValidator: (input) => Boolean(input?.trim()),
      inputErrorMessage: '名称不能为空',
    })

    await renameNodeApi(item.id, value.trim())
    ElMessage.success('重命名成功')
    await loadWorkspace(currentFolderId.value)
  } catch (error) {
    if (error === 'cancel' || error?.message === 'cancel') {
      return
    }
    ElMessage.warning(error?.message || '重命名失败')
  }
}

const downloadEntry = async (item) => {
  try {
    const data = await downloadNodeApi(item.id)
    const url = URL.createObjectURL(data.blob)
    const link = document.createElement('a')
    link.href = url
    link.download = data.fileName
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
    ElMessage.success('下载已开始')
  } catch (error) {
    ElMessage.warning(error?.message || '下载失败')
  }
}

const downloadSelected = async () => {
  if (!selectedSingleFile.value) {
    return
  }
  await downloadEntry(selectedSingleFile.value)
}

const openPreview = async (item) => {
  try {
    const data = await previewNodeApi(item.id)
    const url = URL.createObjectURL(data.blob)
    closePreview()
    preview.value = {
      visible: true,
      type: item.previewType || (data.mimeType.startsWith('video/') ? 'video' : 'image'),
      url,
      fileName: item.name,
    }
  } catch (error) {
    ElMessage.warning(error?.message || '预览失败')
  }
}

const closePreview = () => {
  if (preview.value.url) {
    URL.revokeObjectURL(preview.value.url)
  }
  preview.value = {
    visible: false,
    type: '',
    url: '',
    fileName: '',
  }
}

const copyEntry = (item) => {
  clipboard.value = {
    mode: 'copy',
    sourceId: item.id,
    name: item.name,
  }
  ElMessage.success(`已复制 ${item.name}`)
}

const cutEntry = (item) => {
  clipboard.value = {
    mode: 'move',
    sourceId: item.id,
    name: item.name,
  }
  ElMessage.success(`已剪切 ${item.name}`)
}

const pasteToCurrent = () => {
  pasteIntoFolder(currentFolderId.value)
}

const pasteIntoFolder = async (targetFolderId) => {
  if (!canPasteToFolder(targetFolderId)) {
    ElMessage.warning('当前不可执行粘贴')
    return
  }

  try {
    await pasteNodeApi({
      sourceId: clipboard.value.sourceId,
      targetFolderId,
      mode: clipboard.value.mode,
    })

    const message = clipboard.value.mode === 'copy' ? '复制并粘贴成功' : '剪切并粘贴成功'
    if (clipboard.value.mode === 'move') {
      clipboard.value = null
    }

    ElMessage.success(message)
    await loadWorkspace(currentFolderId.value)
  } catch (error) {
    ElMessage.warning(error?.message || '粘贴失败')
  }
}

const deleteEntry = async (item) => {
  try {
    await ElMessageBox.confirm(`确认删除 ${item.name} 吗？`, '删除文件', {
      confirmButtonText: '删除',
      cancelButtonText: '取消',
      type: 'warning',
    })
  } catch (error) {
    return
  }

  try {
    await deleteNodeApi(item.id)
    ElMessage.success('删除成功')
    selectedNodeIds.value = selectedNodeIds.value.filter((id) => id !== item.id)
    if (selectedId.value === item.id) {
      selectedId.value = ''
    }
    await loadWorkspace(currentFolderId.value)
  } catch (error) {
    ElMessage.warning(error?.message || '删除失败')
  }
}

const batchDeleteSelected = async () => {
  if (selectedNodeIds.value.length === 0) {
    return
  }

  try {
    await ElMessageBox.confirm(`确认删除选中的 ${selectedNodeIds.value.length} 项吗？`, '批量删除', {
      confirmButtonText: '删除',
      cancelButtonText: '取消',
      type: 'warning',
    })
  } catch (error) {
    return
  }

  try {
    await batchDeleteNodesApi(selectedNodeIds.value)
    ElMessage.success('批量删除成功')
    selectedNodeIds.value = []
    await loadWorkspace(currentFolderId.value)
  } catch (error) {
    ElMessage.warning(error?.message || '批量删除失败')
  }
}

const shareEntry = async (item) => {
  try {
    const { value } = await ElMessageBox.prompt('请输入分享有效期（1-30 天）', '创建分享', {
      inputValue: '7',
      confirmButtonText: '创建链接',
      cancelButtonText: '取消',
      inputValidator: (input) => {
        const days = Number(input)
        return Number.isInteger(days) && days >= 1 && days <= 30
      },
      inputErrorMessage: '请输入 1 到 30 之间的整数',
    })

    const data = await shareNodeApi(item.id, { expireDays: Number(value) })
    if (data?.link) {
      navigator.clipboard?.writeText(data.link)
    }
    ElMessage.success(`分享链接已创建（到期：${data?.expireAt || '--'}）`)
  } catch (error) {
    if (error === 'cancel' || error?.message === 'cancel') {
      return
    }
    ElMessage.warning(error?.message || '分享失败')
  }
}

const runAiAnalysis = (item) => {
  runAiAnalysisApi(item.id)
    .then(() => {
      ElMessage.success('AI 分析任务已提交，请前往 AI 分析页查看进度')
    })
    .catch((error) => {
      ElMessage.warning(error?.message || 'AI 分析失败')
    })
}

const toggleFavorite = async (item) => {
  try {
    const data = await toggleFavoriteApi(item.id)
    item.isFavorite = Boolean(data.favorited)
    ElMessage.success(data.favorited ? '已加入收藏' : '已取消收藏')
  } catch (error) {
    ElMessage.warning(error?.message || '收藏操作失败')
  }
}

const toggleFavoriteSelected = async () => {
  if (!selectedSingleFile.value) {
    return
  }
  await toggleFavorite(selectedSingleFile.value)
}

const canPasteToFolder = (targetFolderId) => {
  if (!clipboard.value || !targetFolderId) {
    return false
  }
  if (clipboard.value.mode === 'move' && clipboard.value.sourceId === targetFolderId) {
    return false
  }
  return true
}

const isAiSupported = (item) => {
  if (item.type !== 'file') {
    return false
  }
  if (item.canAiAnalyze !== undefined) {
    return item.canAiAnalyze
  }
  return AI_SUPPORTED_EXTENSIONS.has((item.extension || '').toLowerCase())
}

const getTypeLabel = (item) => {
  if (item.type === 'folder') {
    return '文件夹'
  }

  const extension = (item.extension || '').toUpperCase()
  return extension || '文件'
}

const getFileCategory = (item) => {
  const extension = (item.extension || '').toLowerCase()
  if (['txt', 'doc', 'docx', 'md', 'csv', 'xls', 'xlsx', 'pdf', 'ppt', 'pptx'].includes(extension)) {
    return 'document'
  }
  if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(extension)) {
    return 'image'
  }
  if (['mp4', 'webm'].includes(extension)) {
    return 'video'
  }
  if (['zip', 'rar', '7z'].includes(extension)) {
    return 'archive'
  }
  return 'other'
}

const getSizeLabel = (item) => {
  if (item.type === 'folder') {
    return `${item.childrenCount || 0} 项`
  }
  return formatBytes(item.sizeBytes || 0)
}

const formatBytes = (bytes) => {
  if (bytes < 1024) {
    return `${bytes} B`
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`
  }
  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`
}

onMounted(() => {
  const folderId = parseFolderId(route.params.id)
  loadWorkspace(folderId)
})

onBeforeUnmount(() => {
  closePreview()
})

watch(
  () => route.params.id,
  (value, previous) => {
    if (value === previous) {
      return
    }
    const folderId = parseFolderId(value)
    loadWorkspace(folderId)
  },
)

const parseFolderId = (value) => {
  const parsed = Number(value)
  if (Number.isInteger(parsed) && parsed > 0) {
    return parsed
  }
  return undefined
}

const getFileIcon = (item) => {
  const extension = (item.extension || '').toLowerCase()
  if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(extension)) {
    return '🖼️'
  }
  if (['txt', 'doc', 'docx', 'md', 'pdf'].includes(extension)) {
    return '📄'
  }
  if (['xls', 'xlsx', 'csv'].includes(extension)) {
    return '📊'
  }
  if (['zip', 'rar', '7z'].includes(extension)) {
    return '📦'
  }
  if (['mp4', 'webm'].includes(extension)) {
    return '🎬'
  }
  return '📄'
}

// 拖动相关方法
const onDragStart = (event, item) => {
  if (item.type === 'file') {
    draggingId.value = item.id
    event.dataTransfer.setData('text/plain', item.id)
    // 添加拖动效果
    event.target.style.opacity = '0.5'
  }
}

const onDragEnd = (event) => {
  draggingId.value = ''
  dragOverId.value = ''
  event.target.style.opacity = '1'
}

const onDragOver = (event, item) => {
  if (item.type === 'folder' && draggingId.value !== '') {
    event.preventDefault()
  }
}

const onDragEnter = (event, item) => {
  if (item.type === 'folder' && draggingId.value !== '') {
    event.preventDefault()
    dragOverId.value = item.id
  }
}

const onDragLeave = () => {
  dragOverId.value = ''
}

const onDrop = async (event, item) => {
  if (item.type === 'folder' && draggingId.value !== '') {
    event.preventDefault()
    dragOverId.value = ''
    
    try {
      await pasteNodeApi({
        sourceId: draggingId.value,
        targetFolderId: item.id,
        mode: 'move'
      })
      
      ElMessage.success('文件已移动到文件夹')
      await loadWorkspace(currentFolderId.value)
    } catch (error) {
      ElMessage.warning(error?.message || '移动文件失败')
    }
  }
}
</script>

<style scoped>
.card { background: white; border: 1px solid var(--line); border-radius: 12px; min-width: 0; box-shadow: none; }
.card::before { display: none; }
.card:hover, button:hover { transform: none; box-shadow: none; }
.manager-toolbar { padding: 20px 24px; }
.top-actions, .breadcrumbs, .query-tools, .toolbar-actions, .actions, .filter-group, .filter-item, .list-header, .name-cell {
  display: flex; align-items: center; gap: 10px; flex-wrap: wrap;
}
.top-actions button, .paste-btn, .filter-select, .search-input {
  font: inherit; font-size: 14px; color: var(--ink); background: white;
  border: 1px solid #ccd7e6; border-radius: 7px; height: 38px; padding: 0 14px;
}
button:disabled { cursor: default; opacity: .6; }
.top-actions button.primary { background: var(--brand); border-color: var(--brand); color: white; font-weight: 600; }
.top-actions button:hover:not(:disabled), .filter-select:hover { border-color: var(--brand); }
.hidden-input { display: none; }
.breadcrumbs { margin: 18px 0 12px; color: var(--muted); }
.crumb, .search-btn, .clear-btn, .name-cell, .actions button {
  font: inherit; color: var(--brand); padding: 0; border: 0; background: none; border-radius: 2px;
}
.crumb:disabled { opacity: 1; color: var(--ink); font-weight: 600; }
.crumb { overflow-wrap: anywhere; }
.query-tools { justify-content: space-between; gap: 14px; }
.search-box { position: relative; flex: 1; min-width: min(235px, 100%); max-width: 460px; }
.search-input { width: 100%; padding: 0 40px; }
.search-btn, .clear-btn { position: absolute; top: 0; width: 38px; height: 38px; color: var(--muted); display: grid; place-items: center; }
.search-btn { left: 0; }
.search-btn svg { width: 18px; }
.clear-btn { right: 0; }
.filter-item { font-size: 13px; color: var(--muted); gap: 7px; }
.filter-item select { width: auto; font-size: 13px; padding: 0 8px; }
.filter-group { gap: 18px; }
.toolbar-actions { margin-top: 14px; overflow-wrap: anywhere; }
.manager-list { overflow: hidden; padding: 0; }
.list-header { padding: 19px 24px; justify-content: space-between; }
.list-header h3 { margin: 0; font-size: 17px; font-weight: 600; }
.list-header span { color: var(--muted); font-size: 13px; }
.grid-head, .grid-row {
  display: grid;
  grid-template-columns: 24px minmax(140px, 1.5fr) .58fr .58fr minmax(128px, 1fr) minmax(273px, 1.5fr);
  align-items: center; gap: 12px; padding: 14px 23px;
  border-top: 1px solid #e8edf5; color: var(--muted); font-size: 13px;
  font-variant-numeric: tabular-nums;
}
.grid-head { background: #f7f9fc; padding-block: 11px; }
.grid-row:hover, .grid-row.selected { background: #f4f8ff; }
.grid-row.dragging { opacity: .55; }
.grid-row.drag-over { outline: 2px dashed var(--brand); outline-offset: -3px; }
.checkbox-col input { width: 16px; height: 16px; margin: 0; accent-color: var(--brand); }
.name-cell { color: var(--ink); flex-wrap: nowrap; font-size: 15px; min-width: 0; text-align: left; }
.name-cell:hover, .actions button:hover { color: var(--brand); text-decoration: underline; }
.name-cell strong { font-size: inherit; margin: 0; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.entry-icon { flex: none; width: 22px; color: #536b8a; }
.entry-icon.folder { color: var(--brand); }
.actions { gap: 4px 14px; }
.actions button { color: #305b92; min-height: 34px; }
.actions button.danger { color: #af3342; }
@media (max-width: 1170px) {
  .grid-head, .grid-row { grid-template-columns: 22px minmax(110px,1fr) 80px 85px 140px; }
  .grid-head span:last-child { display: none; }
  .actions { grid-column: 2 / -1; }
}
@media (max-width: 720px) {
  .manager-toolbar, .list-header { padding: 14px; }
  .top-actions { gap: 7px; }
  .top-actions button { font-size: 13px; padding: 0 9px; }
  .filter-group { width: 100%; gap: 8px; }
  .filter-item { display: grid; flex: 1; gap: 4px; min-width: 0; }
  .filter-item select { width: 100%; padding: 0 3px; }
  .breadcrumbs { margin: 12px 0 8px; }
  .search-box { max-width: none; }
  .grid-head { display: flex; gap: 8px; padding: 10px 14px; }
  .grid-head span:nth-child(n+3) { display: none; }
  .grid-row { grid-template-columns: 18px 1fr 1fr; padding: 14px; gap: 7px 9px; }
  .name-cell { grid-column: 2 / -1; }
  .grid-row > span:nth-child(3) { grid-column: 2; }
  .grid-row > span:nth-child(5) { grid-column: 2 / -1; }
  .actions { gap: 4px 12px; }
}
.loading-state,
.error-state,
.empty-state {
  min-height: 200px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 40px 20px;
}

.loading-spinner {
  width: 40px;
  height: 40px;
  border: 3px solid #f1f5f9;
  border-top: 3px solid #3b82f6;
  border-radius: 50%;
  animation: spin 1s linear infinite;
  margin-bottom: 16px;
}

.error-icon {
  font-size: 48px;
  margin-bottom: 16px;
}

.empty-icon {
  font-size: 64px;
  margin-bottom: 16px;
  opacity: 0.5;
}

.error-state h4,
.empty-state h4 {
  margin: 0 0 12px;
  color: #0f172a;
  font-size: 18px;
}

.loading-state p,
.error-state p,
.empty-state p {
  margin: 0;
  color: #64748b;
  font-size: 14px;
  line-height: 1.6;
}

.retry-btn {
  margin-top: 20px;
  border: 1px solid #3b82f6;
  border-radius: 12px;
  padding: 10px 20px;
  background: #3b82f6;
  color: white;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s ease;
}

.retry-btn:hover {
  background: #2563eb;
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(59, 130, 246, 0.3);
}

.preview-mask {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.5);
  display: grid;
  place-items: center;
  z-index: 1000;
  backdrop-filter: blur(8px);
}

.preview-card {
  width: min(860px, calc(100vw - 28px));
  max-height: calc(100vh - 28px);
  background: #ffffff;
  border-radius: 16px;
  overflow: hidden;
  border: 1px solid #e2e8f0;
  box-shadow: 0 24px 64px rgba(15, 23, 42, 0.3);
  display: flex;
  flex-direction: column;
  animation: fadeIn 0.3s ease-out forwards;
}

.preview-card header {
  padding: 16px 20px;
  border-bottom: 1px solid #e2e8f0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  background: #f8fafc;
}

.preview-card h4 {
  margin: 0;
  font-size: 16px;
  color: #0f172a;
  font-weight: 600;
}

.close-btn {
  border: 1px solid #d1d5db;
  border-radius: 8px;
  background: #ffffff;
  color: #334155;
  font-size: 14px;
  padding: 8px 12px;
  cursor: pointer;
  transition: all 0.3s ease;
  display: flex;
  align-items: center;
  gap: 4px;
}

.close-btn:hover {
  background: #f8fafc;
  border-color: #94a3b8;
  transform: translateY(-1px);
}

.preview-content {
  padding: 20px;
  overflow: auto;
  display: grid;
  place-items: center;
  flex: 1;
}

.preview-content img,
.preview-content video {
  max-width: 100%;
  max-height: calc(100vh - 180px);
  border-radius: 12px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.1);
  transition: all 0.3s ease;
}

.preview-content img:hover,
.preview-content video:hover {
  transform: scale(1.02);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.15);
}

.upload-progress-card {
  padding: 14px 18px;
  margin-top: 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  border-left: 4px solid #8b5cf6;
}

.progress-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.progress-name {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #0f172a;
  font-size: 14px;
  font-weight: 600;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.progress-badge {
  width: 24px;
  height: 24px;
  border-radius: 6px;
  background: linear-gradient(135deg, #ede9fe, #ddd6fe);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  flex-shrink: 0;
}

.progress-count {
  color: #64748b;
  font-weight: 500;
}

.progress-state {
  font-size: 13px;
  font-weight: 500;
  color: #4338ca;
  white-space: nowrap;
}

.progress-state.instant {
  color: #059669;
}

.progress-state.done {
  color: #16a34a;
}

.progress-track {
  height: 8px;
  border-radius: 999px;
  background: #e2e8f0;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #8b5cf6, #6d28d9);
  transition: width 0.3s ease;
}

.progress-fill.instant {
  background: linear-gradient(90deg, #34d399, #059669);
}
</style>
