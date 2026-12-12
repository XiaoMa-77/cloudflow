import { House, List, Calendar, Lock, Folder, Share, Star, Delete, DataAnalysis, Search, User } from '@element-plus/icons-vue'

export const userNavItems = [
  { label: '首页', path: '/user/home', icon: House },
  { label: '待办事项', path: '/user/todo', icon: List },
  { label: '长期任务', path: '/user/long-term-tasks', icon: Calendar },
  { label: '密码本', path: '/user/passwords', icon: Lock },
  { label: '文件管理', path: '/user/files', icon: Folder },
  { label: '我的分享', path: '/user/share', icon: Share },
  { label: '我的收藏', path: '/user/favorites', icon: Star },
  { label: '回收站', path: '/user/recycle', icon: Delete },
  { label: 'AI 分析', path: '/user/ai-analysis', icon: DataAnalysis },
  { label: '智能搜索', path: '/user/smart-search', icon: Search },
  { label: '个人中心', path: '/user/profile', icon: User },
]
