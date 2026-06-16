import { useState, useMemo, useRef } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow
} from '@/components/ui/table'
import {
  Plus, Search, Pencil, Trash2, Users, FileText,
  ChevronDown, ChevronUp, ChevronRight, Brain, CheckCircle2, AlertCircle, Loader2,
  Sparkles, Send, Bot, UserCircle
} from 'lucide-react'
import { useStudents } from '@/hooks/useStudents'
import { useScores } from '@/hooks/useScores'
import { saveScore } from '@/lib/storage'
import { runAgentWithModel, getPackPluginPath } from '@/lib/platform'
import { getPluginConfig, loadChatHistory, saveChatHistory, loadSessionId, saveSessionId, deleteSessionId } from '@/lib/storage'
import { useChatScroll } from '@/hooks/useChatScroll'
import { renderMarkdown } from '@/lib/markdown'
import type { Student, ExamType, SubjectScores, ChatMessage } from '@/lib/types'
import { PROVINCE_NAMES, EXAM_TYPES } from '@/data/provinces'

// --- Auto-deduction ---
const SUBJECT_CATEGORIES: Record<string, '理科倾向' | '文科倾向' | '通用'> = {
  '物理': '理科倾向', '化学': '理科倾向', '生物': '理科倾向', '技术': '理科倾向',
  '历史': '文科倾向', '地理': '文科倾向', '政治': '文科倾向',
  '语文': '通用', '数学': '通用', '外语': '通用',
}

function deduceTrack(scores: SubjectScores): { track: Student['track']; subjectGroup: string } {
  const subjects = Object.keys(scores).filter(k => (scores as any)[k] > 0)
  if (subjects.length === 0) return { track: '理科', subjectGroup: '' }
  let sciCount = 0, artCount = 0
  const sciSubjects: string[] = [], artSubjects: string[] = []
  for (const sub of subjects) {
    const cat = SUBJECT_CATEGORIES[sub]
    if (cat === '理科倾向') { sciCount++; sciSubjects.push(sub) }
    else if (cat === '文科倾向') { artCount++; artSubjects.push(sub) }
  }
  if (sciCount >= 2 && sciCount > artCount) return { track: '理科', subjectGroup: sciSubjects.join('') || '物化生' }
  if (artCount >= 2 && artCount > sciCount) return { track: '文科', subjectGroup: artSubjects.join('') || '史地政' }
  const all = [...sciSubjects, ...artSubjects]
  return { track: '综合改革', subjectGroup: all.length >= 3 ? all.slice(0, 6).join('') : '' }
}

// --- Form state ---
interface UnifiedForm {
  name: string; province: string; city: string; graduationYear: number; notes: string
  examType: ExamType; examYear: number; subjectScores: SubjectScores
  totalScore: number; provinceRank: string; scoreNotes: string
}

const EMPTY_FORM: UnifiedForm = {
  name: '', province: '', city: '', graduationYear: new Date().getFullYear(), notes: '',
  examType: '高考', examYear: new Date().getFullYear(), subjectScores: {},
  totalScore: 0, provinceRank: '', scoreNotes: '',
}

const ALL_SUBJECTS = ['语文', '数学', '外语', '物理', '化学', '生物', '历史', '地理', '政治', '技术']

interface Toast { message: string; type: 'success' | 'error' }

export default function StudentManager() {
  const { students, loading, add, update, remove } = useStudents()
  const { scores: allScores, remove: removeScore } = useScores()
  const [search, setSearch] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [form, setForm] = useState<UnifiedForm>({ ...EMPTY_FORM })
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formErrors, setFormErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState<Toast | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null)
  const [expandedStudents, setExpandedStudents] = useState<Set<string>>(new Set())
  const [addingScoreFor, setAddingScoreFor] = useState<string | null>(null)
  const [addScoreForm, setAddScoreForm] = useState({
    examType: '高考' as ExamType, year: new Date().getFullYear(),
    totalScore: 0, subjectScores: {} as SubjectScores, provinceRank: '', notes: '',
  })

  // AI Chat state
  const [chatStudentId, setChatStudentId] = useState<string | null>(null)
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
  const [chatInput, setChatInput] = useState('')
  const [chatBusy, setChatBusy] = useState(false)
  const chatNsRef = useRef('')
  const sessionIdRef = useRef<string | null>(null)
  const { containerRef, atBottom, atTop, scrollToBottom, scrollToTop } = useChatScroll(chatMessages)

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 3000)
  }

  const filtered = useMemo(() => students.filter(s => {
    if (search && !s.name.includes(search) && !s.subjectGroup.includes(search)) return false
    return true
  }), [students, search])

  const resetForm = () => {
    setForm({ ...EMPTY_FORM, graduationYear: new Date().getFullYear(), examYear: new Date().getFullYear() })
    setEditingId(null); setFormErrors({})
  }

  const openAdd = () => { resetForm(); setDialogOpen(true) }
  const openEdit = (s: Student) => {
    setEditingId(s.id); setFormErrors({})
    setForm({ name: s.name, province: s.province, city: s.city, graduationYear: s.graduationYear, notes: s.notes, examType: '高考', examYear: new Date().getFullYear(), subjectScores: {}, totalScore: 0, provinceRank: '', scoreNotes: '' })
    setDialogOpen(true)
  }

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {}
    if (!form.name.trim()) errors.name = '请输入学生姓名'
    if (!form.province) errors.province = '请选择省份'
    setFormErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleSave = async () => {
    if (!validateForm()) return
    setSaving(true)
    try {
      const now = Date.now()
      const { track, subjectGroup } = deduceTrack(form.subjectScores)
      const student: Student = {
        id: editingId || crypto.randomUUID(), name: form.name.trim(), province: form.province,
        city: form.city.trim(), track, subjectGroup, graduationYear: form.graduationYear,
        notes: form.notes.trim(),
        createdAt: editingId ? (students.find(s => s.id === editingId)?.createdAt ?? now) : now,
        updatedAt: now,
      }
      if (editingId) await update(student); else await add(student)

      const hasScores = Object.values(form.subjectScores).some(v => (v as number) > 0) || form.totalScore > 0
      if (hasScores) {
        const total = form.totalScore > 0 ? form.totalScore : Object.values(form.subjectScores).reduce((sum: number, v) => sum + (v as number || 0), 0)
        await saveScore({
          id: crypto.randomUUID(), studentId: student.id, examType: form.examType, year: form.examYear,
          totalScore: total, subjectScores: { ...form.subjectScores },
          provinceRank: form.provinceRank ? parseInt(form.provinceRank) : undefined,
          notes: form.scoreNotes.trim(), examDate: now, createdAt: now,
        })
      }
      setDialogOpen(false); resetForm()
      showToast(editingId ? `已更新 ${student.name}` : `已创建 ${student.name}，数据已保存`, 'success')
    } catch (e: any) {
      showToast(e?.message || '保存失败', 'error')
    } finally { setSaving(false) }
  }

  const handleDelete = async (id: string) => {
    const name = students.find(s => s.id === id)?.name || ''
    await remove(id); setDeleteConfirm(null)
    showToast(`已删除 ${name}`, 'success')
  }

  const toggleExpand = (id: string) => {
    const next = new Set(expandedStudents)
    if (next.has(id)) next.delete(id); else next.add(id)
    setExpandedStudents(next)
  }

  // --- Add score ---
  const openAddScore = (studentId: string) => {
    setAddingScoreFor(studentId)
    setAddScoreForm({ examType: '高考', year: new Date().getFullYear(), totalScore: 0, subjectScores: {}, provinceRank: '', notes: '' })
  }

  const handleAddScore = async () => {
    if (!addingScoreFor) return
    const total = addScoreForm.totalScore > 0 ? addScoreForm.totalScore : Object.values(addScoreForm.subjectScores).reduce((sum, v) => sum + (v as number || 0), 0)
    if (total <= 0) return
    const now = Date.now()
    await saveScore({
      id: crypto.randomUUID(), studentId: addingScoreFor, examType: addScoreForm.examType,
      year: addScoreForm.year, totalScore: total, subjectScores: { ...addScoreForm.subjectScores },
      provinceRank: addScoreForm.provinceRank ? parseInt(addScoreForm.provinceRank) : undefined,
      notes: addScoreForm.notes.trim(), examDate: now, createdAt: now,
    })
    setAddingScoreFor(null)
    const student = students.find(s => s.id === addingScoreFor)
    if (student && Object.keys(addScoreForm.subjectScores).length > 0) {
      const { track, subjectGroup } = deduceTrack(addScoreForm.subjectScores)
      if (track !== student.track || subjectGroup !== student.subjectGroup) {
        await update({ ...student, track, subjectGroup, updatedAt: now })
      }
    }
    showToast('成绩已保存', 'success')
  }

  // --- AI Chat ---
  const openAIChat = async (studentId: string) => {
    const student = students.find(s => s.id === studentId)
    if (!student) return

    const ns = `chat:student:${studentId}`
    chatNsRef.current = ns

    // 尝试加载历史记录 & sessionId
    const history = await loadChatHistory(ns)
    const sid = await loadSessionId(ns)
    sessionIdRef.current = sid
    if (history.length > 0) {
      setChatStudentId(studentId)
      setChatMessages(history)
      setChatInput('')
      return
    }

    const scores = allScores.filter(s => s.studentId === studentId).sort((a, b) => b.examDate - a.examDate)
    const latest = scores[0]

    const contextParts = [
      `学生：${student.name}，${student.province}${student.city}，${student.track}，选科${student.subjectGroup || '未定'}，${student.graduationYear}届`,
    ]
    if (latest) {
      contextParts.push(`最新成绩：${latest.examType} ${latest.year}年 总分${latest.totalScore}分`)
      const subs = Object.entries(latest.subjectScores).filter(([, v]) => (v as number) > 0).map(([k, v]) => `${k}${v}`).join('，')
      if (subs) contextParts.push(`各科：${subs}`)
      if (latest.provinceRank) contextParts.push(`省排名：第${latest.provinceRank}名`)
    }
    if (scores.length > 1) {
      contextParts.push(`历史考试：${scores.map(s => `${s.examType}(${s.totalScore}分)`).join('、')}`)
    }

    const initial: ChatMessage[] = [{
      role: 'assistant',
      content: `我是高考志愿分析助手。当前分析对象：\n\n${contextParts.join('\n')}\n\n你可以问我：\n- 位次估算与院校推荐\n- 志愿冲/稳/保策略分析\n- 根据成绩推荐合适的大学和专业\n- 历年录取数据分析`,
      timestamp: Date.now(),
    }]

    setChatStudentId(studentId)
    setChatMessages(initial)
    setChatInput('')
    await saveChatHistory(ns, initial)
  }

  const handleChatSend = async () => {
    const text = chatInput.trim()
    if (!text || chatBusy || !chatStudentId) return

    const userMsg: ChatMessage = { role: 'user', content: text, timestamp: Date.now() }
    const withUser = [...chatMessages, userMsg]
    setChatMessages(withUser)
    setChatInput('')
    setChatBusy(true)

    try {
      const student = students.find(s => s.id === chatStudentId)
      const scores = allScores.filter(s => s.studentId === chatStudentId).sort((a, b) => b.examDate - a.examDate)

      const prompt = `你是一位资深高考志愿填报专家，正在帮助一名学生分析志愿填报策略。

## 学生信息
姓名：${student?.name}
省份：${student?.province}，城市：${student?.city}
科类：${student?.track}，选科组合：${student?.subjectGroup || '未定'}
毕业年份：${student?.graduationYear}

## 历史成绩
${scores.map((s, i) => `${i + 1}. ${s.examType} ${s.year}年：总分${s.totalScore}分${s.provinceRank ? `，省排名第${s.provinceRank}名` : ''}${Object.entries(s.subjectScores).filter(([,v]) => (v as number) > 0).map(([k,v]) => `${k}${v}`).join('，') ? '（' + Object.entries(s.subjectScores).filter(([,v]) => (v as number) > 0).map(([k,v]) => `${k}${v}`).join('，') + '）' : ''}`).join('\n')}

## 用户问题
${text}

请使用 Markdown 格式给出专业、具体、有针对性的分析和建议。如涉及院校推荐，请说明推荐的依据（如位次匹配度、历年录取情况等）。`

      let plugins: Array<{ type: string; path: string }> = []
      try {
        const config = await getPluginConfig()
        if (config.enabledPackIds.length > 0) {
          const paths = await Promise.all(config.enabledPackIds.map(id => getPackPluginPath(id)))
          plugins = paths.filter((p): p is string => !!p).map(path => ({ type: 'local' as const, path }))
        }
      } catch { /* no plugins */ }

      const result = await runAgentWithModel({
        agentName: 'claude',
        prompt,
        allowTools: true,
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
        content: `❌ 调用失败：${e?.message || '未知错误'}\n\n请确认哈基米平台已配置 AI 模型（设置 → 模型管理）。`,
        timestamp: Date.now(),
      }])
    } finally {
      setChatBusy(false)
    }
  }

  const studentScores = (studentId: string) =>
    allScores.filter(s => s.studentId === studentId).sort((a, b) => b.examDate - a.examDate)

  if (loading) return <div className="loading-center">⏳ 加载中...</div>

  return (
    <div>
      {/* Toast */}
      {toast && (
        <div style={{
          position: 'fixed', top: 12, right: 16, zIndex: 100,
          display: 'flex', alignItems: 'center', gap: '0.5rem',
          padding: '0.65rem 1rem', borderRadius: 'var(--radius-md)',
          background: toast.type === 'success' ? 'oklch(0.45 0.12 150 / 0.95)' : 'oklch(0.5 0.15 20 / 0.95)',
          color: 'white', fontSize: '0.85rem', fontWeight: 500,
          boxShadow: '0 4px 20px rgba(0,0,0,0.15)',
        }}>
          {toast.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          {toast.message}
        </div>
      )}

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
        <h2 style={{ fontSize: '1.2rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem', margin: 0 }}>
          <Users className="w-5 h-5" />学生档案 <Badge variant="secondary">{filtered.length} 人</Badge>
        </h2>
        <div className="filter-bar">
          <div style={{ position: 'relative', width: 200 }}>
            <Search className="w-4 h-4" style={{ position: 'absolute', left: 8, top: 8, color: 'var(--muted-foreground)' }} />
            <Input placeholder="搜索姓名/选科..." value={search} onChange={e => setSearch(e.target.value)} style={{ paddingLeft: 32 }} />
          </div>
          <Button onClick={openAdd} size="sm"><Plus className="w-4 h-4" /> 新建档案</Button>
        </div>
      </div>

      {/* Student Cards */}
      {filtered.length === 0 ? (
        <Card><CardContent style={{ padding: '3rem', textAlign: 'center' }}>
          <div className="empty-state-icon">👩‍🎓</div>
          <div className="empty-state-text">暂无学生档案，点击"新建档案"开始录入</div>
          <Button onClick={openAdd} style={{ marginTop: '0.75rem' }}><Plus className="w-4 h-4" /> 新建档案</Button>
        </CardContent></Card>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {filtered.map(student => {
            const scores = studentScores(student.id)
            const latest = scores[0]
            const expanded = expandedStudents.has(student.id)
            return (
              <Card key={student.id} style={{ borderColor: expanded ? 'oklch(0.5 0.15 265 / 0.2)' : undefined }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '1rem', cursor: 'pointer' }}
                  onClick={() => toggleExpand(student.id)}>
                  <div style={{ flexShrink: 0 }}>{expanded ? <ChevronDown className="w-4 h-4 text-muted-foreground" /> : <ChevronRight className="w-4 h-4 text-muted-foreground" />}</div>
                  <div style={{ width: 44, height: 44, borderRadius: '50%', background: 'oklch(0.5 0.15 265 / 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '1rem', color: 'oklch(0.5 0.15 265)', flexShrink: 0 }}>{student.name.charAt(0)}</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <span style={{ fontWeight: 700, fontSize: '1rem' }}>{student.name}</span>
                      <Badge variant="outline">{student.track}</Badge>
                      <span style={{ fontSize: '0.8rem', color: 'var(--muted-foreground)' }}>{student.province} {student.city}</span>
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)', marginTop: 2 }}>{student.subjectGroup || '选科未定'} · {student.graduationYear}届</div>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    {latest ? (
                      <>
                        <div style={{ fontWeight: 700, fontSize: '1.1rem', color: 'oklch(0.5 0.15 265)' }}>{latest.totalScore}</div>
                        <div style={{ fontSize: '0.7rem', color: 'var(--muted-foreground)' }}>{latest.examType} {latest.year}</div>
                      </>
                    ) : <span style={{ fontSize: '0.8rem', color: 'var(--muted-foreground)' }}>暂无成绩</span>}
                  </div>
                  <div style={{ flexShrink: 0, textAlign: 'center' }}>
                    <div style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)' }}><FileText className="w-3 h-3 inline mr-1" />{scores.length} 次</div>
                    <div style={{ display: 'flex', gap: 4, marginTop: 4 }} onClick={e => e.stopPropagation()}>
                      {/* AI Analysis Button */}
                      <Button variant="ghost" size="icon-xs" onClick={() => openAIChat(student.id)} title="AI 分析">
                        <Sparkles className="w-3 h-3" style={{ color: 'oklch(0.5 0.15 265)' }} />
                      </Button>
                      <Button variant="ghost" size="icon-xs" onClick={() => openAddScore(student.id)} title="录入成绩">
                        <Plus className="w-3 h-3" />
                      </Button>
                      <Button variant="ghost" size="icon-xs" onClick={() => openEdit(student)} title="编辑">
                        <Pencil className="w-3 h-3" />
                      </Button>
                      <Button variant="ghost" size="icon-xs" onClick={() => setDeleteConfirm(student.id)} title="删除">
                        <Trash2 className="w-3 h-3 text-red-500" />
                      </Button>
                    </div>
                  </div>
                </div>
                {expanded && (
                  <div style={{ padding: '0 1rem 1rem 3.25rem' }}>
                    <Separator style={{ marginBottom: '0.75rem' }} />
                    {scores.length === 0 ? (
                      <div style={{ fontSize: '0.85rem', color: 'var(--muted-foreground)', textAlign: 'center', padding: '1rem' }}>暂无成绩记录，点击 + 按钮录入</div>
                    ) : (
                      <>
                        {scores.length > 1 && (
                          <div style={{ display: 'flex', alignItems: 'flex-end', gap: '0.5rem', height: 90, padding: '0.5rem 0', marginBottom: '0.75rem' }}>
                            {[...scores].reverse().map(s => {
                              const maxScore = Math.max(...scores.map(x => x.totalScore), 750)
                              return (
                                <div key={s.id} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
                                  <span style={{ fontSize: '0.7rem', fontWeight: 600 }}>{s.totalScore}</span>
                                  <div style={{ width: '100%', maxWidth: 40, height: Math.max(6, (s.totalScore / maxScore) * 80), background: 'oklch(0.55 0.15 265 / 0.5)', borderRadius: '4px 4px 0 0' }} />
                                  <span style={{ fontSize: '0.6rem', color: 'var(--muted-foreground)' }}>{s.examType}</span>
                                </div>
                              )
                            })}
                          </div>
                        )}
                        <Table>
                          <TableHeader><TableRow><TableHead>考试</TableHead><TableHead>年份</TableHead><TableHead>总分</TableHead><TableHead>排名</TableHead><TableHead>各科</TableHead><TableHead style={{ width: 50 }}></TableHead></TableRow></TableHeader>
                          <TableBody>
                            {scores.map(s => {
                              const subs = Object.entries(s.subjectScores).filter(([, v]) => (v as number) > 0).map(([k, v]) => `${k}:${v}`).join(' / ')
                              return (
                                <TableRow key={s.id}>
                                  <TableCell><Badge variant="outline">{s.examType}</Badge></TableCell>
                                  <TableCell>{s.year}</TableCell>
                                  <TableCell style={{ fontWeight: 700, color: 'oklch(0.5 0.15 265)' }}>{s.totalScore}</TableCell>
                                  <TableCell>{s.provinceRank?.toLocaleString() || '-'}</TableCell>
                                  <TableCell style={{ fontSize: '0.78rem', color: 'var(--muted-foreground)' }}>{subs || '-'}</TableCell>
                                  <TableCell><Button variant="ghost" size="icon-xs" onClick={() => removeScore(s.id)}><Trash2 className="w-3 h-3 text-red-500" /></Button></TableCell>
                                </TableRow>
                              )
                            })}
                          </TableBody>
                        </Table>
                      </>
                    )}
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      )}

      {/* === Create/Edit Dialog === */}
      <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm() }}>
        <DialogContent style={{ maxWidth: 600, maxHeight: '85vh', overflow: 'auto' }}>
          <DialogHeader><DialogTitle style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>{editingId ? <><Pencil className="w-5 h-5" />编辑学生档案</> : <><Plus className="w-5 h-5" />新建学生档案</>}</DialogTitle></DialogHeader>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div>
              <h4 style={{ fontSize: '0.9rem', fontWeight: 700, marginBottom: '0.5rem', color: 'oklch(0.5 0.15 265)' }}>📋 基本信息</h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                <div>
                  <Label>姓名 *</Label>
                  <Input value={form.name} onChange={e => { setForm({ ...form, name: e.target.value }); if (formErrors.name) setFormErrors(prev => { const n = { ...prev }; delete n.name; return n }) }} placeholder="学生姓名" autoFocus style={formErrors.name ? { borderColor: 'oklch(0.5 0.15 20 / 0.5)' } : undefined} />
                  {formErrors.name && <p style={{ color: 'oklch(0.5 0.15 20)', fontSize: '0.75rem', marginTop: 3 }}>{formErrors.name}</p>}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
                  <div>
                    <Label>省份 *</Label>
                    <Select value={form.province} onValueChange={v => { setForm({ ...form, province: v }); if (formErrors.province) setFormErrors(prev => { const n = { ...prev }; delete n.province; return n }) }}>
                      <SelectTrigger style={formErrors.province ? { borderColor: 'oklch(0.5 0.15 20 / 0.5)' } : undefined}><SelectValue placeholder="选择省份" /></SelectTrigger>
                      <SelectContent>{PROVINCE_NAMES.map(p => (<SelectItem key={p} value={p}>{p}</SelectItem>))}</SelectContent>
                    </Select>
                    {formErrors.province && <p style={{ color: 'oklch(0.5 0.15 20)', fontSize: '0.75rem', marginTop: 3 }}>{formErrors.province}</p>}
                  </div>
                  <div><Label>城市</Label><Input value={form.city} onChange={e => setForm({ ...form, city: e.target.value })} placeholder="所在城市" /></div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
                  <div><Label>毕业年份</Label><Input type="number" value={form.graduationYear} onChange={e => setForm({ ...form, graduationYear: parseInt(e.target.value) || new Date().getFullYear() })} /></div>
                  <div>
                    <Label>科类 / 选科</Label>
                    <div style={{ padding: '0.45rem 0.75rem', background: 'var(--muted)', borderRadius: 'var(--radius-md)', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <Brain className="w-4 h-4 text-muted-foreground" />
                      {Object.keys(form.subjectScores).filter(k => (form.subjectScores as any)[k] > 0).length > 0 ? (
                        <>{deduceTrack(form.subjectScores).track}<Badge variant="secondary" style={{ fontSize: '0.7rem' }}>{deduceTrack(form.subjectScores).subjectGroup || '推导中...'}</Badge></>
                      ) : <span style={{ color: 'var(--muted-foreground)' }}>填写下方成绩后自动推导</span>}
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <Separator />
            <div>
              <h4 style={{ fontSize: '0.9rem', fontWeight: 700, marginBottom: '0.5rem', color: 'oklch(0.5 0.15 265)' }}>📝 首次考试成绩（选填）</h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.65rem' }}>
                  <div><Label>考试类型</Label><Select value={form.examType} onValueChange={v => setForm({ ...form, examType: v as ExamType })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{EXAM_TYPES.map(t => (<SelectItem key={t} value={t}>{t}</SelectItem>))}</SelectContent></Select></div>
                  <div><Label>考试年份</Label><Input type="number" value={form.examYear} onChange={e => setForm({ ...form, examYear: parseInt(e.target.value) || new Date().getFullYear() })} /></div>
                  <div><Label>省排名（已知填）</Label><Input value={form.provinceRank} onChange={e => setForm({ ...form, provinceRank: e.target.value })} placeholder="如 5000" /></div>
                </div>
                <div>
                  <Label>各科成绩 <span style={{ fontWeight: 400, color: 'var(--muted-foreground)' }}>（填写后自动推导科类）</span></Label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '0.4rem', marginTop: 4 }}>
                    {ALL_SUBJECTS.map(sub => (
                      <div key={sub} style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                        <span style={{ fontSize: '0.75rem', width: 28, textAlign: 'right', flexShrink: 0 }}>{sub}</span>
                        <Input type="number" style={{ height: 30, fontSize: '0.8rem', padding: '2px 4px', width: '100%' }}
                          value={(form.subjectScores as any)[sub] ?? ''}
                          onChange={e => {
                            const val = e.target.value ? parseInt(e.target.value) : 0
                            const newScores = { ...form.subjectScores, [sub]: val > 0 ? val : undefined }
                            if (val <= 0) delete (newScores as any)[sub]
                            const total = Object.values(newScores).reduce((sum, v) => sum + (v as number), 0)
                            setForm({ ...form, subjectScores: newScores, totalScore: total })
                          }} placeholder="0" />
                      </div>
                    ))}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '0.5rem 0.75rem', background: 'var(--muted)', borderRadius: 'var(--radius-md)' }}>
                  <span style={{ fontSize: '0.85rem', fontWeight: 500 }}>自动总分：</span>
                  <span style={{ fontWeight: 700, fontSize: '1.1rem', color: 'oklch(0.5 0.15 265)' }}>{form.totalScore}</span>
                </div>
                <div><Label>手动调整总分</Label><Input type="number" value={form.totalScore || ''} onChange={e => setForm({ ...form, totalScore: parseInt(e.target.value) || 0 })} style={{ maxWidth: 200 }} /></div>
                <div><Label>备注</Label><Input value={form.scoreNotes} onChange={e => setForm({ ...form, scoreNotes: e.target.value })} placeholder="备注信息..." /></div>
              </div>
            </div>
          </div>
          <DialogFooter style={{ marginTop: '1rem' }}>
            <Button variant="outline" onClick={() => { setDialogOpen(false); resetForm() }}>取消</Button>
            <Button onClick={handleSave} disabled={saving}>{saving ? <><Loader2 className="w-4 h-4 animate-spin mr-1" />保存中...</> : editingId ? '保存修改' : '创建档案'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* === Add Score Dialog === */}
      <Dialog open={!!addingScoreFor} onOpenChange={() => setAddingScoreFor(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle><FileText className="w-5 h-5 inline mr-1" />录入新成绩</DialogTitle></DialogHeader>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.65rem' }}>
              <div><Label>考试类型</Label><Select value={addScoreForm.examType} onValueChange={v => setAddScoreForm({ ...addScoreForm, examType: v as ExamType })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{EXAM_TYPES.map(t => (<SelectItem key={t} value={t}>{t}</SelectItem>))}</SelectContent></Select></div>
              <div><Label>年份</Label><Input type="number" value={addScoreForm.year} onChange={e => setAddScoreForm({ ...addScoreForm, year: parseInt(e.target.value) || new Date().getFullYear() })} /></div>
              <div><Label>省排名</Label><Input value={addScoreForm.provinceRank} onChange={e => setAddScoreForm({ ...addScoreForm, provinceRank: e.target.value })} placeholder="选填" /></div>
            </div>
            <div>
              <Label>各科成绩</Label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '0.4rem', marginTop: 4 }}>
                {ALL_SUBJECTS.map(sub => (
                  <div key={sub} style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                    <span style={{ fontSize: '0.75rem', width: 28, textAlign: 'right', flexShrink: 0 }}>{sub}</span>
                    <Input type="number" style={{ height: 30, fontSize: '0.8rem', padding: '2px 4px', width: '100%' }}
                      value={(addScoreForm.subjectScores as any)[sub] ?? ''}
                      onChange={e => {
                        const val = e.target.value ? parseInt(e.target.value) : 0
                        const newScores = { ...addScoreForm.subjectScores, [sub]: val > 0 ? val : undefined }
                        if (val <= 0) delete (newScores as any)[sub]
                        setAddScoreForm({ ...addScoreForm, subjectScores: newScores, totalScore: Object.values(newScores).reduce((sum, v) => sum + (v as number), 0) })
                      }} placeholder="0" />
                  </div>
                ))}
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '0.4rem 0.75rem', background: 'var(--muted)', borderRadius: 'var(--radius-md)' }}>
              <span style={{ fontSize: '0.85rem', fontWeight: 500 }}>总分：</span><span style={{ fontWeight: 700, fontSize: '1rem', color: 'oklch(0.5 0.15 265)' }}>{addScoreForm.totalScore}</span>
            </div>
            <div><Label>手动调整总分</Label><Input type="number" value={addScoreForm.totalScore || ''} onChange={e => setAddScoreForm({ ...addScoreForm, totalScore: parseInt(e.target.value) || 0 })} style={{ maxWidth: 200 }} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddingScoreFor(null)}>取消</Button>
            <Button onClick={handleAddScore} disabled={addScoreForm.totalScore <= 0}>保存成绩</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* === AI Chat Dialog === */}
      <Dialog open={!!chatStudentId} onOpenChange={() => setChatStudentId(null)}>
        <DialogContent style={{ maxWidth: 640, height: '70vh', display: 'flex', flexDirection: 'column' }}>
          <DialogHeader>
            <DialogTitle style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Sparkles className="w-5 h-5" style={{ color: 'oklch(0.5 0.15 265)' }} />
              AI 志愿分析
              {chatStudentId && (
                <Badge variant="secondary">{students.find(s => s.id === chatStudentId)?.name}</Badge>
              )}
            </DialogTitle>
          </DialogHeader>

          {/* Messages */}
          <div ref={containerRef} style={{
            flex: 1, overflow: 'auto', padding: '0.5rem',
            display: 'flex', flexDirection: 'column', gap: '0.75rem',
          }}>
            {chatMessages.map((msg, i) => (
              <div key={i} style={{ display: 'flex', gap: '0.5rem', justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start' }}>
                {msg.role === 'assistant' && (
                  <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'oklch(0.5 0.15 265 / 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <Bot className="w-4 h-4" style={{ color: 'oklch(0.5 0.15 265)' }} />
                  </div>
                )}
                <div style={{
                  maxWidth: '85%', padding: '0.65rem 0.85rem',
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
                <div style={{ padding: '0.65rem 0.85rem', borderRadius: '16px 16px 16px 4px', background: 'var(--muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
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

          {/* Input */}
          <div style={{ display: 'flex', gap: '0.5rem', padding: '0.5rem 0 0', borderTop: '1px solid var(--border)' }}>
            <Input
              value={chatInput}
              onChange={e => setChatInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleChatSend() } }}
              placeholder="输入问题，如：根据成绩推荐适合的大学..."
              disabled={chatBusy}
            />
            <Button onClick={handleChatSend} disabled={chatBusy || !chatInput.trim()} size="sm">
              <Send className="w-4 h-4" />
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <Dialog open={!!deleteConfirm} onOpenChange={() => setDeleteConfirm(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>确认删除</DialogTitle></DialogHeader>
          <p className="text-muted-foreground text-sm">删除学生将同时删除其所有成绩和志愿数据，此操作不可撤销。</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirm(null)}>取消</Button>
            <Button variant="destructive" onClick={() => deleteConfirm && handleDelete(deleteConfirm)}>确认删除</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
