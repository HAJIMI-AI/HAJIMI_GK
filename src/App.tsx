import { useState } from 'react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { TooltipProvider } from '@/components/ui/tooltip'
import {
  LayoutDashboard, Users, TrendingUp, ClipboardCheck, Puzzle, Cat
} from 'lucide-react'
import type { TabKey, TabItem } from '@/lib/types'
import Dashboard from '@/features/dashboard/Dashboard'
import StudentManager from '@/features/students/StudentManager'
import RankingEstimate from '@/features/ranking/RankingEstimate'
import VolunteerMain from '@/features/volunteering/VolunteerMain'
import PluginConfig from '@/features/plugins/PluginConfig'
import './App.css'

const tabs: TabItem[] = [
  { key: 'dashboard', label: '使用提示', icon: 'dashboard' },
  { key: 'students', label: '学生档案', icon: 'users' },
  { key: 'ranking', label: '位次估算', icon: 'trending-up' },
  { key: 'volunteering', label: '志愿填报', icon: 'clipboard-check' },
  { key: 'plugins', label: '插件配置', icon: 'puzzle' },
]

const iconMap: Record<string, React.ReactNode> = {
  dashboard: <LayoutDashboard className="w-4 h-4" />,
  users: <Users className="w-4 h-4" />,
  'trending-up': <TrendingUp className="w-4 h-4" />,
  'clipboard-check': <ClipboardCheck className="w-4 h-4" />,
  puzzle: <Puzzle className="w-4 h-4" />,
}

function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('dashboard')

  return (
    <TooltipProvider>
      <div className="app-root">
        <header className="app-header">
          <div className="header-inner">
            <div className="header-brand">
              <span className="header-logo">🎓</span>
              <h1 className="header-title">高考志愿填报助手</h1>
            </div>
            <p className="header-subtitle">
              学生档案 · 位次估算 · 志愿填报 · AI 分析
            </p>
          </div>
        </header>

        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as TabKey)} className="tabs-root">
          <div className="tabs-nav-wrapper">
            <TabsList className="tabs-list">
              {tabs.map(tab => (
                <TabsTrigger key={tab.key} value={tab.key} className="tab-trigger">
                  {iconMap[tab.icon]}
                  <span>{tab.label}</span>
                </TabsTrigger>
              ))}
            </TabsList>
          </div>

          <main className="tabs-content-area">
            <TabsContent value="dashboard" className="tab-content" forceMount hidden={activeTab !== 'dashboard'}>
              <Dashboard onNavigate={(v) => setActiveTab(v as TabKey)} />
            </TabsContent>
            <TabsContent value="students" className="tab-content" forceMount hidden={activeTab !== 'students'}>
              <StudentManager />
            </TabsContent>
            <TabsContent value="ranking" className="tab-content" forceMount hidden={activeTab !== 'ranking'}>
              <RankingEstimate />
            </TabsContent>
            <TabsContent value="volunteering" className="tab-content" forceMount hidden={activeTab !== 'volunteering'}>
              <VolunteerMain />
            </TabsContent>
            <TabsContent value="plugins" className="tab-content" forceMount hidden={activeTab !== 'plugins'}>
              <PluginConfig />
            </TabsContent>
          </main>
        </Tabs>

        <footer className="app-footer">
          <span className="footer-item">
            <Cat className="w-3 h-3" /> 哈基米助手 · 高考志愿填报
          </span>
          <span className="footer-divider">·</span>
          <span className="footer-item">数据本地存储，安全无忧</span>
        </footer>
      </div>
    </TooltipProvider>
  )
}

export default App
