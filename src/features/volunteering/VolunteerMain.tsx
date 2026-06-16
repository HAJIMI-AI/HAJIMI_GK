import { useState, useRef, useMemo } from 'react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { SearchableSelect } from '@/components/ui/searchable-select'
import type { SearchableSelectOption } from '@/components/ui/searchable-select'
import {
  ClipboardCheck, Plus, Trash2, ArrowUpDown,
  Target, ShieldCheck, Zap, Sparkles, Send, Bot, UserCircle, Loader2,
  ChevronUp, ChevronDown, Edit3, MessageSquare,
} from 'lucide-react'
import { useVolunteers } from '@/hooks/useVolunteers'
import { useStudents } from '@/hooks/useStudents'
import { useScores } from '@/hooks/useScores'
import { runAgentWithModel, getPackPluginPath } from '@/lib/platform'
import { getPluginConfig, loadChatHistory, saveChatHistory, deleteChatHistory, loadSessionId, saveSessionId, deleteSessionId } from '@/lib/storage'
import { autoSortPreferences } from '@/lib/volunteer'
import { useChatScroll } from '@/hooks/useChatScroll'
import { renderMarkdown } from '@/lib/markdown'
import type { VolunteerSheet, VolunteerPreference, StrategyType, ChatMessage } from '@/lib/types'

const EMPTY_SHEET: VolunteerSheet = {
  id: '', studentId: '', year: new Date().getFullYear(), batch: '本科批',
  preferences: [], status: '草稿', notes: '', createdAt: 0, updatedAt: 0,
}

const STRATEGY_ICON: Record<StrategyType, React.ReactNode> = {
  '冲刺': <Zap className="w-4 h-4 text-red-500" />,
  '稳妥': <Target className="w-4 h-4 text-amber-500" />,
  '保底': <ShieldCheck className="w-4 h-4 text-green-500" />,
}

const STRATEGY_COLOR: Record<StrategyType, string> = {
  '冲刺': 'strategy-rush', '稳妥': 'strategy-steady', '保底': 'strategy-safe',
}

export default function VolunteerMain() {
  const { students } = useStudents()
  const { volunteers, loading, add, update, remove } = useVolunteers()
  const [selectedStudentId, setSelectedStudentId] = useState('')
  const { scores } = useScores(selectedStudentId || undefined)
  const [expandedSheetId, setExpandedSheetId] = useState<string | null>(null)

  // Edit dialog
  const [editingSheet, setEditingSheet] = useState<VolunteerSheet>({ ...EMPTY_SHEET })
  const [dialogOpen, setDialogOpen] = useState(false)
  const [addPrefDialog, setAddPrefDialog] = useState(false)
  const [newCollegeName, setNewCollegeName] = useState('')
  const [newMajorName, setNewMajorName] = useState('')

  // AI Chat
  const [chatOpen, setChatOpen] = useState(false)
  const [chatSheetId, setChatSheetId] = useState<string | null>(null)
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
  const [chatInput, setChatInput] = useState('')
  const [chatBusy, setChatBusy] = useState(false)
  const chatNsRef = useRef('')
  const sessionIdRef = useRef<string | null>(null)
  const closingPrefRef = useRef(false) // 防止内层弹窗关闭时触发外层关闭
  const { containerRef, atBottom, atTop, scrollToBottom, scrollToTop } = useChatScroll(chatMessages)

  const selectedStudent = students.find(s => s.id === selectedStudentId)
  const studentVolunteers = volunteers.filter(v => v.studentId === selectedStudentId)

  const studentOptions = useMemo<SearchableSelectOption[]>(() =>
    students.map(s => ({
      value: s.id,
      label: `${s.name} (${s.province})`,
      keywords: `${s.name} ${s.province} ${s.track} ${s.subjectGroup}`,
    })),
    [students],
  )

  // --- 方案列表操作 ---

  const openNewSheet = () => {
    if (!selectedStudentId) return
    setEditingSheet({
      ...EMPTY_SHEET, id: crypto.randomUUID(), studentId: selectedStudentId,
      createdAt: Date.now(), updatedAt: Date.now(),
    })
    setDialogOpen(true)
  }

  const openEditSheet = (sheet: VolunteerSheet) => {
    setEditingSheet({ ...sheet })
    setDialogOpen(true)
  }

  const handleSaveSheet = async () => {
    if (!editingSheet.studentId) return
    const now = Date.now()
    const data = { ...editingSheet, updatedAt: now }
    const exists = studentVolunteers.find(v => v.id === data.id)
    if (exists) {
      await update(data)
    } else {
      await add(data)
    }
    setDialogOpen(false)
    setExpandedSheetId(data.id)
  }

  const handleDeleteSheet = async (id: string) => {
    await remove(id)
    if (expandedSheetId === id) setExpandedSheetId(null)
    // 同时删除该方案的聊天记录和 sessionId
    const ns = `volunteer:${selectedStudentId}:${id}`
    await Promise.all([deleteChatHistory(ns), deleteSessionId(ns)])
  }

  // --- 志愿排序 ---

  const movePref = (index: number, direction: -1 | 1) => {
    const prefs = [...editingSheet.preferences]
    const target = index + direction
    if (target < 0 || target >= prefs.length) return
    ;[prefs[index], prefs[target]] = [prefs[target], prefs[index]]
    // 重新编号
    prefs.forEach((p, i) => p.order = i + 1)
    setEditingSheet({ ...editingSheet, preferences: prefs })
  }

  const handleAddPreference = () => {
    if (!newCollegeName.trim()) return
    closingPrefRef.current = true
    const pref: VolunteerPreference = {
      order: editingSheet.preferences.length + 1,
      collegeName: newCollegeName.trim(),
      majorName: newMajorName.trim() || '未选专业',
      strategy: '稳妥',
    }
    setEditingSheet({ ...editingSheet, preferences: [...editingSheet.preferences, pref] })
    setAddPrefDialog(false)
    setNewCollegeName('')
    setNewMajorName('')
  }

  const handleRemovePreference = (index: number) => {
    const updated = editingSheet.preferences.filter((_, i) => i !== index).map((p, i) => ({ ...p, order: i + 1 }))
    setEditingSheet({ ...editingSheet, preferences: updated })
  }

  const handleAutoSort = () => {
    setEditingSheet({ ...editingSheet, preferences: autoSortPreferences(editingSheet.preferences) })
  }

  const setPrefStrategy = (index: number, strategy: StrategyType) => {
    const prefs = [...editingSheet.preferences]
    prefs[index] = { ...prefs[index], strategy }
    setEditingSheet({ ...editingSheet, preferences: prefs })
  }

  // --- AI 聊天 ---

  const openAIChat = async (sheet: VolunteerSheet) => {
    setChatSheetId(sheet.id)
    const ns = `volunteer:${selectedStudentId}:${sheet.id}`
    chatNsRef.current = ns

    // 尝试加载历史记录 & sessionId
    const history = await loadChatHistory(ns)
    const sid = await loadSessionId(ns)
    sessionIdRef.current = sid
    if (history.length > 0) {
      setChatMessages(history)
      setChatOpen(true)
      setChatInput('')
      return
    }

    // 无历史，创建初始消息
    const student = selectedStudent
    const studentScores = scores.sort((a, b) => b.examDate - a.examDate)
    const latest = studentScores[0]
    const prefs = (sheet.preferences || []).map((p, i) =>
      `第${i + 1}志愿：${p.collegeName} · ${p.majorName} [${p.strategy}]`
    ).join('\n')

    const contextParts = []
    if (student) {
      contextParts.push(`**学生**：${student.name}，${student.province}${student.city}，${student.track}，选科${student.subjectGroup || '未定'}，${student.graduationYear}届`)
    }
    if (latest) {
      contextParts.push(`**最新成绩**：${latest.examType} ${latest.year}年 总分${latest.totalScore}分${latest.provinceRank ? ` 省排名第${latest.provinceRank}名` : ''}`)
    }
    if (prefs) {
      contextParts.push(`**志愿列表**：\n${prefs}`)
    }

    const sysMsg: ChatMessage = {
      role: 'assistant',
      content: `我是高考志愿分析助手。正在分析「${sheet.batch}」方案：

${contextParts.join('\n\n')}

你可以问我：
- 该方案的冲/稳/保结构是否合理
- 根据成绩推荐更匹配的院校
- 志愿排序优化建议
- 各院校/专业录取前景分析`,
      timestamp: Date.now(),
    }
    const initial = [sysMsg]
    setChatMessages(initial)
    await saveChatHistory(ns, initial)
    setChatOpen(true)
    setChatInput('')
  }

  const handleChatSend = async () => {
    const text = chatInput.trim()
    if (!text || chatBusy || !chatSheetId) return

    const userMsg: ChatMessage = { role: 'user', content: text, timestamp: Date.now() }
    const withUser = [...chatMessages, userMsg]
    setChatMessages(withUser)
    setChatInput('')
    setChatBusy(true)

    try {
      const student = selectedStudent
      const studentScores = scores.sort((a, b) => b.examDate - a.examDate)
      const latest = studentScores[0]
      const sheet = studentVolunteers.find(v => v.id === chatSheetId)

      const prompt = `你是一位资深高考志愿填报专家。

## 学生信息
姓名：${student?.name}，省份：${student?.province}，科类：${student?.track}
选科：${student?.subjectGroup || '未定'}，毕业年份：${student?.graduationYear}

## 成绩
${latest ? `${latest.examType} ${latest.year}年 总分${latest.totalScore}分${latest.provinceRank ? ` 省排名${latest.provinceRank}` : ''}` : '暂无成绩'}

## 当前志愿方案
批次：${sheet?.batch || '未设置'}
${(sheet?.preferences || []).map((p, i) => `${i + 1}. ${p.collegeName} · ${p.majorName} [${p.strategy}]`).join('\n') || '（空）'}

## 用户问题
${text}

请使用 Markdown 格式给出专业、具体的分析和建议。`

      let plugins: Array<{ type: string; path: string }> = []
      try {
        const config = await getPluginConfig()
        if (config.enabledPackIds.length > 0) {
          const paths = await Promise.all(config.enabledPackIds.map(id => getPackPluginPath(id)))
          plugins = paths.filter((p): p is string => !!p).map(path => ({ type: 'local' as const, path }))
        }
      } catch { /* no plugins */ }

      const result = await runAgentWithModel({
        agentName: 'claude', prompt, allowTools: true,
        permissionMode: 'bypassPermissions',
        plugins: plugins.length > 0 ? plugins : undefined,
        sessionId: sessionIdRef.current ?? undefined,
      })

      // 持久化平台返回的 sessionId
      if (result?.sessionId) {
        sessionIdRef.current = result.sessionId;
        await saveSessionId(chatNsRef.current, result.sessionId);
      }

      let reply = ''
      if (result?.ok && result.result) {
        reply = typeof result.result === 'string' ? result.result : JSON.stringify(result.result)
      } else if (typeof result === 'string') {
        reply = result
      } else {
        reply = result?.error?.message || result?.error || 'AI 服务暂不可用，请检查模型配置。'
      }

      const updated = [...withUser, { role: 'assistant' as const, content: reply, timestamp: Date.now() }]
      setChatMessages(updated)
      await saveChatHistory(chatNsRef.current, updated)
    } catch (e: any) {
      setChatMessages(prev => [...prev, {
        role: 'assistant',
        content: `❌ 调用失败：${e?.message || '未知错误'}\n\n请确认哈基米平台已配置 AI 模型。`,
        timestamp: Date.now(),
      }])
    } finally { setChatBusy(false) }
  }

  if (loading) return <div className="loading-center">⏳ 加载中...</div>

  return (
    <div>
      {/* 顶部：选择学生 */}
      <Card style={{ marginBottom: '1rem' }}>
        <CardHeader className="card-header-flex">
          <CardTitle className="card-title-row">
            <ClipboardCheck className="w-5 h-5" />志愿填报
          </CardTitle>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <SearchableSelect
              options={studentOptions}
              value={selectedStudentId}
              onChange={v => { setSelectedStudentId(v); setExpandedSheetId(null) }}
              placeholder="检索学生..."
              emptyText="无匹配学生"
            />
          </div>
        </CardHeader>
      </Card>

      {!selectedStudentId ? (
        <div className="empty-state">
          <div className="empty-state-icon">📋</div>
          <div className="empty-state-text">请先选择学生，再管理志愿方案</div>
        </div>
      ) : (
        <>
          {/* 方案列表 + 新建按钮 */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <div style={{ fontWeight: 600, fontSize: '0.95rem' }}>
              {selectedStudent?.name} 的志愿方案
              <Badge variant="secondary" style={{ marginLeft: 8 }}>{studentVolunteers.length} 套</Badge>
            </div>
            <Button onClick={openNewSheet} size="sm">
              <Plus className="w-4 h-4 mr-1" />新建方案
            </Button>
          </div>

          {/* 方案列表 */}
          {studentVolunteers.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">📝</div>
              <div className="empty-state-text">暂无志愿方案，点击"新建方案"开始</div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {studentVolunteers.map(sheet => {
                const isExpanded = expandedSheetId === sheet.id
                const rush = sheet.preferences.filter(p => p.strategy === '冲刺').length
                const steady = sheet.preferences.filter(p => p.strategy === '稳妥').length
                const safe = sheet.preferences.filter(p => p.strategy === '保底').length
                return (
                  <Card key={sheet.id} style={{ cursor: 'default' }}>
                    <CardContent style={{ padding: '0.75rem 1rem' }}>
                      {/* 方案概要行 */}
                      <div
                        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}
                        onClick={() => setExpandedSheetId(isExpanded ? null : sheet.id)}
                      >
                        <div style={{ flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.2rem' }}>
                            <span style={{ fontWeight: 700, fontSize: '0.95rem' }}>{sheet.batch}</span>
                            <Badge variant={sheet.status === '已录取' ? 'default' : sheet.status === '已提交' ? 'secondary' : 'outline'}>
                              {sheet.status}
                            </Badge>
                            <Badge variant="secondary">{sheet.preferences.length} 个志愿</Badge>
                            {isExpanded && <ChevronUp className="w-3.5 h-3.5 text-muted-foreground" />}
                            {!isExpanded && <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />}
                          </div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)', display: 'flex', gap: '0.75rem' }}>
                            <span>冲刺 {rush} · 稳妥 {steady} · 保底 {safe}</span>
                            <span>{new Date(sheet.updatedAt).toLocaleDateString()}</span>
                            {sheet.notes && <span>📝 {sheet.notes}</span>}
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: '0.35rem' }} onClick={e => e.stopPropagation()}>
                          <Button variant="ghost" size="icon-xs" onClick={() => openAIChat(sheet)} title="AI 分析">
                            <MessageSquare className="w-3.5 h-3.5" style={{ color: 'oklch(0.5 0.15 265)' }} />
                          </Button>
                          <Button variant="ghost" size="icon-xs" onClick={() => openEditSheet(sheet)} title="编辑方案">
                            <Edit3 className="w-3.5 h-3.5" />
                          </Button>
                          <Button variant="ghost" size="icon-xs" onClick={() => handleDeleteSheet(sheet.id)} title="删除方案">
                            <Trash2 className="w-3.5 h-3.5 text-red-500" />
                          </Button>
                        </div>
                      </div>

                      {/* 展开：志愿详情 */}
                      {isExpanded && (
                        <div style={{ marginTop: '0.75rem', paddingTop: '0.75rem', borderTop: '1px solid var(--border)' }}>
                          {sheet.preferences.length === 0 ? (
                            <div style={{ fontSize: '0.83rem', color: 'var(--muted-foreground)', textAlign: 'center', padding: '0.75rem' }}>
                              暂无志愿，点击编辑添加
                            </div>
                          ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                              {sheet.preferences.map((pref, i) => (
                                <div key={i} style={{
                                  display: 'flex', alignItems: 'center', gap: '0.6rem',
                                  padding: '0.5rem 0.6rem', background: 'var(--muted)',
                                  borderRadius: 'var(--radius-md)', fontSize: '0.85rem',
                                }}>
                                  <span style={{ fontWeight: 700, width: 20, textAlign: 'center', color: 'var(--muted-foreground)' }}>
                                    {pref.order}
                                  </span>
                                  <span style={{ fontWeight: 600, flex: 1 }}>{pref.collegeName}</span>
                                  <span style={{ color: 'var(--muted-foreground)', flex: 1 }}>{pref.majorName}</span>
                                  <Badge className={STRATEGY_COLOR[pref.strategy]}>
                                    {STRATEGY_ICON[pref.strategy]}
                                    <span style={{ marginLeft: 3 }}>{pref.strategy}</span>
                                  </Badge>
                                  {pref.admissionProbability !== undefined && (
                                    <span style={{ fontWeight: 700, fontSize: '0.8rem', minWidth: 40, textAlign: 'right' }}>
                                      {pref.admissionProbability}%
                                    </span>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}
        </>
      )}

      {/* ===== Edit Sheet Dialog ===== */}
      <Dialog open={dialogOpen} onOpenChange={(open) => {
        // 内层弹窗正在关闭时忽略外层关闭事件，防止误关闭
        if (!open && closingPrefRef.current) {
          closingPrefRef.current = false
          return
        }
        setDialogOpen(open)
      }}>
        <DialogContent style={{ maxWidth: 620 }}>
          <DialogHeader><DialogTitle>编辑志愿方案</DialogTitle></DialogHeader>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', maxHeight: '65vh', overflow: 'auto' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <div>
                <Label>批次</Label>
                <Select value={editingSheet.batch} onValueChange={v => setEditingSheet({ ...editingSheet, batch: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="本科提前批">本科提前批</SelectItem>
                    <SelectItem value="本科批">本科批</SelectItem>
                    <SelectItem value="本科一批">本科一批</SelectItem>
                    <SelectItem value="本科二批">本科二批</SelectItem>
                    <SelectItem value="专科批">专科批</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>状态</Label>
                <Select value={editingSheet.status} onValueChange={v => setEditingSheet({ ...editingSheet, status: v as VolunteerSheet['status'] })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="草稿">草稿</SelectItem>
                    <SelectItem value="已提交">已提交</SelectItem>
                    <SelectItem value="已录取">已录取</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label>备注</Label>
              <Input value={editingSheet.notes} onChange={e => setEditingSheet({ ...editingSheet, notes: e.target.value })} placeholder="备注信息" />
            </div>
            <Separator />

            {/* 志愿列表 — 可排序 */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <Label>志愿列表</Label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <Button variant="outline" size="xs" onClick={handleAutoSort} disabled={editingSheet.preferences.length < 2}>
                    <ArrowUpDown className="w-3 h-3 mr-1" />自动排序
                  </Button>
                  <Button size="xs" onClick={() => { setNewCollegeName(''); setNewMajorName(''); setAddPrefDialog(true) }}>
                    <Plus className="w-3 h-3 mr-1" />添加志愿
                  </Button>
                </div>
              </div>

              {editingSheet.preferences.length === 0 ? (
                <div style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--muted-foreground)', fontSize: '0.85rem', border: '1px dashed var(--border)', borderRadius: 'var(--radius-md)' }}>
                  暂无志愿，点击"添加志愿"
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', maxHeight: 280, overflow: 'auto' }}>
                  {editingSheet.preferences.map((pref, i) => (
                    <div key={i} style={{
                      display: 'flex', alignItems: 'center', gap: '0.4rem',
                      padding: '0.4rem 0.5rem', background: 'var(--muted)',
                      borderRadius: 'var(--radius-md)', fontSize: '0.85rem',
                    }}>
                      {/* 上下排序按钮 */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
                        <button
                          onClick={() => movePref(i, -1)}
                          disabled={i === 0}
                          style={{ border: 'none', background: 'none', cursor: i === 0 ? 'default' : 'pointer', padding: 0, lineHeight: 1, opacity: i === 0 ? 0.3 : 1 }}
                        >
                          <ChevronUp className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => movePref(i, 1)}
                          disabled={i === editingSheet.preferences.length - 1}
                          style={{ border: 'none', background: 'none', cursor: i === editingSheet.preferences.length - 1 ? 'default' : 'pointer', padding: 0, lineHeight: 1, opacity: i === editingSheet.preferences.length - 1 ? 0.3 : 1 }}
                        >
                          <ChevronDown className="w-3 h-3" />
                        </button>
                      </div>
                      <span style={{ fontWeight: 700, width: 18, textAlign: 'center', color: 'var(--muted-foreground)' }}>{pref.order}</span>
                      <div style={{ flex: 1 }}>
                        <span style={{ fontWeight: 600 }}>{pref.collegeName}</span>
                        <span style={{ color: 'var(--muted-foreground)', marginLeft: 6 }}>{pref.majorName}</span>
                      </div>
                      <Select value={pref.strategy} onValueChange={v => setPrefStrategy(i, v as StrategyType)}>
                        <SelectTrigger style={{ height: 26, fontSize: '0.75rem', minWidth: 70 }}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="冲刺">冲刺</SelectItem>
                          <SelectItem value="稳妥">稳妥</SelectItem>
                          <SelectItem value="保底">保底</SelectItem>
                        </SelectContent>
                      </Select>
                      <Button variant="ghost" size="icon-xs" onClick={() => handleRemovePreference(i)}>
                        <Trash2 className="w-3 h-3 text-red-500" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>取消</Button>
            <Button onClick={handleSaveSheet}>保存方案</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ===== Add Preference Dialog ===== */}
      <Dialog open={addPrefDialog} onOpenChange={(open) => {
        if (!open) closingPrefRef.current = true
        setAddPrefDialog(open)
      }}>
        <DialogContent>
          <DialogHeader><DialogTitle>添加志愿</DialogTitle></DialogHeader>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <div>
              <Label>院校名称 *</Label>
              <Input value={newCollegeName} onChange={e => setNewCollegeName(e.target.value)} placeholder="如：清华大学" autoFocus />
            </div>
            <div>
              <Label>专业名称</Label>
              <Input value={newMajorName} onChange={e => setNewMajorName(e.target.value)} placeholder="如：计算机科学与技术" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { closingPrefRef.current = true; setAddPrefDialog(false) }}>取消</Button>
            <Button onClick={handleAddPreference} disabled={!newCollegeName.trim()}>添加</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ===== AI Chat Dialog ===== */}
      <Dialog open={chatOpen} onOpenChange={setChatOpen}>
        <DialogContent style={{ maxWidth: 680, height: '72vh', display: 'flex', flexDirection: 'column' }}>
          <DialogHeader>
            <DialogTitle style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Sparkles className="w-5 h-5" style={{ color: 'oklch(0.5 0.15 265)' }} />
              AI 志愿方案分析
              {selectedStudent && <Badge variant="secondary">{selectedStudent.name}</Badge>}
              {chatSheetId && (() => {
                const s = studentVolunteers.find(v => v.id === chatSheetId)
                return s ? <Badge variant="outline">{s.batch}</Badge> : null
              })()}
              <div style={{ flex: 1 }} />
            </DialogTitle>
          </DialogHeader>
          <div ref={containerRef} style={{ flex: 1, overflow: 'auto', padding: '0.5rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {chatMessages.map((msg, i) => (
              <div key={i} style={{ display: 'flex', gap: '0.5rem', justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start' }}>
                {msg.role === 'assistant' && (
                  <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'oklch(0.5 0.15 265 / 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <Bot className="w-4 h-4" style={{ color: 'oklch(0.5 0.15 265)' }} />
                  </div>
                )}
                <div style={{
                  maxWidth: '88%', padding: '0.65rem 0.9rem',
                  borderRadius: msg.role === 'user' ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
                  background: msg.role === 'user' ? 'oklch(0.5 0.15 265)' : 'var(--muted)',
                  color: msg.role === 'user' ? 'white' : 'var(--foreground)',
                  fontSize: '0.85rem', lineHeight: 1.7,
                }}>
                  {msg.role === 'assistant' ? (
                    <div className="markdown-body" dangerouslySetInnerHTML={{ __html: renderMarkdown(msg.content) }} />
                  ) : (
                    msg.content
                  )}
                </div>
                {msg.role === 'user' && (
                  <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'oklch(0.5 0.15 265 / 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <UserCircle className="w-4 h-4" style={{ color: 'oklch(0.5 0.15 265)' }} />
                  </div>
                )}
              </div>
            ))}
            {chatBusy && (
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'oklch(0.5 0.15 265 / 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Bot className="w-4 h-4" style={{ color: 'oklch(0.5 0.15 265)' }} />
                </div>
                <div style={{ padding: '0.65rem 0.9rem', borderRadius: '16px 16px 16px 4px', background: 'var(--muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Loader2 className="w-4 h-4 animate-spin" style={{ color: 'oklch(0.5 0.15 265)' }} />
                  <span style={{ fontSize: '0.8rem', color: 'var(--muted-foreground)' }}>分析中...</span>
                </div>
              </div>
            )}
          </div>

          {/* 浮动滚顶/滚底按钮 */}
          {(!atTop || !atBottom) && (
            <div style={{ position: 'relative' }}>
              <div style={{ position: 'absolute', bottom: 4, right: 4, display: 'flex', flexDirection: 'column', gap: 3, zIndex: 10 }}>
                {!atTop && (
                  <button onClick={scrollToTop} title="滚动到顶部" style={{ width: 26, height: 26, borderRadius: '50%', border: '1px solid var(--border)', background: 'var(--card)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', boxShadow: '0 2px 6px rgba(0,0,0,0.1)' }}>
                    <ChevronUp className="w-3.5 h-3.5" />
                  </button>
                )}
                {!atBottom && (
                  <button onClick={scrollToBottom} title="滚动到底部" style={{ width: 26, height: 26, borderRadius: '50%', border: '1px solid var(--border)', background: 'var(--card)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', boxShadow: '0 2px 6px rgba(0,0,0,0.1)' }}>
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}

          <div style={{ display: 'flex', gap: '0.5rem', padding: '0.5rem 0 0', borderTop: '1px solid var(--border)' }}>
            <Input
              value={chatInput}
              onChange={e => setChatInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleChatSend() } }}
              placeholder={chatBusy ? 'AI 正在回复...' : '输入问题...'}
              disabled={chatBusy}
              style={{ flex: 1 }}
            />
            <Button onClick={handleChatSend} disabled={chatBusy || !chatInput.trim()} size="sm">
              <Send className="w-4 h-4" />
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
