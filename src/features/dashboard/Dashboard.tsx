import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import {
  Users, FileText, TrendingUp, ClipboardCheck, Puzzle,
  ArrowRight, Bot, Brain, Sparkles, MessageSquare,
} from 'lucide-react'

const steps = [
  {
    icon: <Users className="w-5 h-5" />,
    title: '1. 添加学生档案',
    desc: '录入学生基本信息：姓名、省份、科类、选科组合、毕业年份。每个学生独立管理，数据隔离。',
    tab: 'students',
  },
  {
    icon: <FileText className="w-5 h-5" />,
    title: '2. 录入考试成绩',
    desc: '为学生录入高考、一模、二模等成绩（总分 + 各科分数）。支持已知省排名，多位学生批量管理。',
    tab: 'students',
  },
  {
    icon: <TrendingUp className="w-5 h-5" />,
    title: '3. 位次估算（AI 分析）',
    desc: '选择学生和某次成绩，AI 自动参考历年一分一段表换算省排名区间，判断批次线，给出冲/稳/保志愿策略。支持多轮追问，对话记录自动保存。',
    tab: 'ranking',
  },
  {
    icon: <ClipboardCheck className="w-5 h-5" />,
    title: '4. 志愿填报',
    desc: '为每个学生创建多套志愿方案（本科批/提前批等），手动录入院校和专业。AI 可逐方案分析合理性，对话记录按方案自动保存。',
    tab: 'volunteering',
  },
  {
    icon: <Puzzle className="w-5 h-5" />,
    title: '5. 插件配置（可选）',
    desc: '启用 AI 技能插件包（如一分一段表查询、院校数据库等），增强 AI 分析的专业度和准确性。',
    tab: 'plugins',
  },
]

const tips = [
  { emoji: '💡', text: '先录入学生和成绩，再进行位次估算，最后做志愿填报——这个顺序分析效果最好。' },
  { emoji: '🔍', text: '位次估算和志愿填报都支持检索 —— 在"选择学生"处输入姓名、省份或科类即可快速定位。' },
  { emoji: '💬', text: 'AI 分析支持多轮对话，可以追问"分析一本预科"、"推荐江浙沪院校"等，记录自动保存。' },
  { emoji: '⚡', text: '确认哈基米平台已配置模型（设置 → 模型管理）并启用了插件包，AI 才能正常工作。' },
  { emoji: '📋', text: '同一学生可以创建多套志愿方案（如"冲稳保方案A"、"保守方案B"），方便对比。' },
]

export default function Dashboard() {
  return (
    <div>
      {/* 欢迎 */}
      <Card style={{ marginBottom: '1rem', background: 'linear-gradient(135deg, oklch(0.5 0.15 265 / 0.08), oklch(0.45 0.15 150 / 0.05))' }}>
        <CardHeader>
          <CardTitle style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1.15rem' }}>
            <Sparkles className="w-5 h-5" style={{ color: 'oklch(0.5 0.15 265)' }} />
            使用提示
          </CardTitle>
          <CardDescription>
            按以下步骤操作，即可完成从成绩分析到志愿填报的全流程。所有数据存储在本地，安全无忧。
          </CardDescription>
        </CardHeader>
      </Card>

      {/* 操作流程 */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '1rem' }}>
        {steps.map((step, i) => (
          <Card key={i}>
            <CardContent style={{ padding: '1rem', display: 'flex', gap: '1rem', alignItems: 'flex-start' }}>
              <div style={{
                width: 40, height: 40, borderRadius: 'var(--radius-md)',
                background: 'oklch(0.5 0.15 265 / 0.08)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: 'oklch(0.5 0.15 265)', flexShrink: 0,
              }}>
                {step.icon}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600, fontSize: '0.95rem', marginBottom: '0.2rem' }}>{step.title}</div>
                <div style={{ fontSize: '0.83rem', color: 'var(--muted-foreground)', lineHeight: 1.6 }}>{step.desc}</div>
              </div>
              <ArrowRight className="w-4 h-4 text-muted-foreground shrink-0" style={{ marginTop: 12 }} />
            </CardContent>
          </Card>
        ))}
      </div>

      {/* 小贴士 */}
      <Card>
        <CardHeader>
          <CardTitle style={{ fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <Brain className="w-4 h-4" style={{ color: 'oklch(0.5 0.15 265)' }} />
            使用小贴士
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            {tips.map((tip, i) => (
              <div key={i} style={{
                fontSize: '0.83rem', lineHeight: 1.6,
                padding: '0.5rem 0.75rem',
                background: 'var(--muted)',
                borderRadius: 'var(--radius-md)',
              }}>
                <span style={{ marginRight: '0.5rem' }}>{tip.emoji}</span>
                {tip.text}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
