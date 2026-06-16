import { useState, useMemo } from 'react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { SearchableSelect } from '@/components/ui/searchable-select'
import type { SearchableSelectOption } from '@/components/ui/searchable-select'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { TrendingUp, Loader2, Brain, Bot, Target, Send, UserCircle, RefreshCw, ChevronUp, ChevronDown } from 'lucide-react'
import { useScores } from '@/hooks/useScores'
import { useStudents } from '@/hooks/useStudents'
import { useRanking } from '@/hooks/useRanking'
import { useChatScroll } from '@/hooks/useChatScroll'
import { renderMarkdown } from '@/lib/markdown'

export default function RankingEstimate() {
  const { students } = useStudents()
  const [selectedStudentId, setSelectedStudentId] = useState('')
  const [selectedScoreId, setSelectedScoreId] = useState('')
  const { scores } = useScores(selectedStudentId || undefined)
  const { messages, busy, error, startChat, sendMessage, clearChat } = useRanking()

  const [input, setInput] = useState('')
  const { containerRef, atTop, scrollToTop } = useChatScroll(messages)

  const selectedStudent = students.find(s => s.id === selectedStudentId)
  const selectedScore = scores.find(s => s.id === selectedScoreId)

  // 学生检索选项：姓名 + 省份 + 科类 均可命中
  const studentOptions = useMemo<SearchableSelectOption[]>(() =>
    students.map(s => ({
      value: s.id,
      label: `${s.name} — ${s.province} ${s.track}`,
      keywords: `${s.name} ${s.province} ${s.track} ${s.subjectGroup}`,
    })),
    [students],
  )

  const handleStart = async () => {
    if (!selectedStudent || !selectedScore) return
    await startChat(
      selectedScore,
      selectedStudent.province,
      selectedStudent.track,
      selectedStudent.name,
      selectedStudent.subjectGroup,
      selectedStudent.graduationYear,
    )
  }

  const handleSend = async () => {
    if (!input.trim() || busy) return
    const text = input.trim()
    setInput('')
    await sendMessage(text)
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const hasChat = messages.length > 0

  return (
    <div>
      {/* 选择面板 — 对话开始前或顶部常驻 */}
      <Card style={{ marginBottom: '1rem' }}>
        <CardHeader>
          <CardTitle className="card-title-row">
            <TrendingUp className="w-5 h-5" />
            位次估算 · 多轮对话
          </CardTitle>
          <CardDescription>基于 AI 智能分析，支持追问、深入探讨。选择学生和成绩后开始对话。</CardDescription>
        </CardHeader>
        <CardContent>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '0.5rem' }}>
            <div>
              <label style={{ fontSize: '0.85rem', fontWeight: 500, marginBottom: 4, display: 'block' }}>1. 选择学生</label>
              <SearchableSelect
                options={studentOptions}
                value={selectedStudentId}
                onChange={v => { setSelectedStudentId(v); setSelectedScoreId(''); }}
                placeholder="检索学生..."
                emptyText="无匹配学生"
              />
            </div>
            <div>
              <label style={{ fontSize: '0.85rem', fontWeight: 500, marginBottom: 4, display: 'block' }}>2. 选择成绩</label>
              <Select value={selectedScoreId} onValueChange={setSelectedScoreId} disabled={!selectedStudentId}>
                <SelectTrigger><SelectValue placeholder="选择成绩记录" /></SelectTrigger>
                <SelectContent>
                  {scores.map(s => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.examType} {s.year} — {s.totalScore}分
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: '0.5rem' }}>
              <Button
                onClick={handleStart}
                disabled={!selectedScoreId || busy}
                style={{ flex: 1 }}
              >
                {busy ? (
                  <><Loader2 className="w-4 h-4 animate-spin mr-1" /> AI 分析中...</>
                ) : (
                  <><Brain className="w-4 h-4 mr-1" /> 开始 AI 分析</>
                )}
              </Button>
              {hasChat && (
                <Button variant="outline" size="icon" onClick={clearChat} title="重置对话">
                  <RefreshCw className="w-4 h-4" />
                </Button>
              )}
            </div>
          </div>

          {selectedStudent && selectedScore && (
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <Badge variant="secondary">{selectedStudent.name}</Badge>
              <Badge variant="outline">{selectedStudent.province}</Badge>
              <Badge variant="outline">{selectedStudent.track}</Badge>
              <Badge variant="outline">{selectedScore.examType} {selectedScore.year}</Badge>
              <Badge style={{ background: 'oklch(0.5 0.15 265 / 0.1)', color: 'oklch(0.5 0.15 265)' }}>
                总分 {selectedScore.totalScore}
              </Badge>
              {selectedScore.provinceRank && (
                <Badge style={{ background: 'oklch(0.45 0.15 150 / 0.1)', color: 'oklch(0.45 0.15 150)' }}>
                  已知排名 {selectedScore.provinceRank.toLocaleString()}
                </Badge>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 错误提示 */}
      {error && (
        <Card style={{ marginBottom: '1rem', borderColor: 'oklch(0.5 0.15 20 / 0.4)' }}>
          <CardContent style={{ padding: '1rem', color: 'oklch(0.5 0.15 20)' }}>❌ {error}</CardContent>
        </Card>
      )}

      {/* 对话区域 */}
      {hasChat && (
        <Card>
          <CardHeader style={{ paddingBottom: '0.5rem' }}>
            <CardTitle style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1rem' }}>
              <Bot className="w-5 h-5" style={{ color: 'oklch(0.5 0.15 265)' }} />
              AI 位次分析对话
              <Badge variant="secondary">{messages.length} 轮</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent style={{ paddingTop: 0 }}>
            {/* 消息列表 */}
            <div ref={containerRef} style={{
              maxHeight: 520, overflow: 'auto',
              padding: '0.5rem 0',
              display: 'flex', flexDirection: 'column', gap: '0.75rem',
            }}>
              {messages.map((msg, i) => (
                <div key={i} style={{
                  display: 'flex', gap: '0.5rem',
                  justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start',
                }}>
                  {msg.role === 'assistant' && (
                    <div style={{
                      width: 32, height: 32, borderRadius: '50%',
                      background: 'oklch(0.5 0.15 265 / 0.1)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                    }}>
                      <Bot className="w-4 h-4" style={{ color: 'oklch(0.5 0.15 265)' }} />
                    </div>
                  )}
                  <div style={{
                    maxWidth: '88%',
                    padding: '0.65rem 0.9rem',
                    borderRadius: msg.role === 'user' ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
                    background: msg.role === 'user' ? 'oklch(0.5 0.15 265)' : 'var(--muted)',
                    color: msg.role === 'user' ? 'white' : 'var(--foreground)',
                    fontSize: '0.85rem', lineHeight: 1.7,
                  }}>
                    {msg.role === 'assistant' ? (
                      <div
                        className="markdown-body"
                        dangerouslySetInnerHTML={{ __html: renderMarkdown(msg.content) }}
                      />
                    ) : (
                      msg.content
                    )}
                  </div>
                  {msg.role === 'user' && (
                    <div style={{
                      width: 32, height: 32, borderRadius: '50%',
                      background: 'oklch(0.5 0.15 265 / 0.15)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                    }}>
                      <UserCircle className="w-4 h-4" style={{ color: 'oklch(0.5 0.15 265)' }} />
                    </div>
                  )}
                </div>
              ))}
              {busy && (
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <div style={{
                    width: 32, height: 32, borderRadius: '50%',
                    background: 'oklch(0.5 0.15 265 / 0.1)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                    <Bot className="w-4 h-4" style={{ color: 'oklch(0.5 0.15 265)' }} />
                  </div>
                  <div style={{
                    padding: '0.65rem 0.9rem', borderRadius: '16px 16px 16px 4px',
                    background: 'var(--muted)', display: 'flex', alignItems: 'center', gap: 6,
                  }}>
                    <Loader2 className="w-4 h-4 animate-spin" style={{ color: 'oklch(0.5 0.15 265)' }} />
                    <span style={{ fontSize: '0.8rem', color: 'var(--muted-foreground)' }}>AI 分析中...</span>
                  </div>
                </div>
              )}
            </div>

            {/* 浮动滚顶按钮 — 相对于 CardContent */}
            <div style={{ position: 'relative' }}>
              {!atTop && (
                <div style={{ position: 'absolute', bottom: 4, right: 0, zIndex: 10 }}>
                  <button onClick={scrollToTop} title="滚动到顶部" style={{ width: 26, height: 26, borderRadius: '50%', border: '1px solid var(--border)', background: 'var(--card)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', boxShadow: '0 2px 6px rgba(0,0,0,0.1)' }}>
                    <ChevronUp className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            {/* 输入框 */}
            <div style={{
              display: 'flex', gap: '0.5rem', padding: '0.5rem 0 0',
              borderTop: '1px solid var(--border)',
            }}>
              <Input
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={busy ? 'AI 正在回复...' : '追问：如"分析一本预科的可能性"、"推荐江浙沪院校"...'}
                disabled={busy}
                style={{ flex: 1 }}
              />
              <Button onClick={handleSend} disabled={!input.trim() || busy}>
                <Send className="w-4 h-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 空状态 */}
      {!hasChat && !busy && !error && (
        <div className="empty-state">
          <div className="empty-state-icon">📈</div>
          <div className="empty-state-text">选择学生和成绩后，点击"开始 AI 分析"进入多轮对话</div>
        </div>
      )}
    </div>
  )
}
