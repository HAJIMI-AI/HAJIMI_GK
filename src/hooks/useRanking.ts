// ============================================================
// 位次估算 Hook — 多轮 AI 对话 + 本地聊天记录
// 按 studentId + scoreId 隔离保存
// ============================================================
import { useState, useCallback, useRef } from 'react';
import type { ExamScore, ChatMessage } from '@/lib/types';
import { runAgentWithModel, getPackPluginPath } from '@/lib/platform';
import { getPluginConfig, loadChatHistory, saveChatHistory, deleteChatHistory, loadSessionId, saveSessionId, deleteSessionId } from '@/lib/storage';

export function useRanking() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 当前对话命名空间 & 多轮 sessionId
  const nsRef = useRef<string>('');
  const sessionIdRef = useRef<string | null>(null);
  const ctxRef = useRef<{
    score: ExamScore;
    province: string;
    track: string;
    studentName: string;
    subjectGroup: string;
    graduationYear: number;
  } | null>(null);

  /** 启动新对话 / 恢复历史记录 */
  const startChat = useCallback(async (
    score: ExamScore,
    province: string,
    track: string,
    studentName: string,
    subjectGroup: string,
    graduationYear: number,
  ) => {
    setError(null);
    setBusy(true);
    const ns = `ranking:${score.studentId}:${score.id}`;
    nsRef.current = ns;
    ctxRef.current = { score, province, track, studentName, subjectGroup, graduationYear };

    // 尝试加载历史记录 & sessionId
    const history = await loadChatHistory(ns);
    const sid = await loadSessionId(ns);
    sessionIdRef.current = sid;
    if (history.length > 0) {
      setMessages(history);
      setBusy(false);
      return;
    }

    // 无历史记录，创建初始欢迎消息
    const sysMsg: ChatMessage = {
      role: 'assistant',
      content: `👋 你好，${studentName}！我是高考志愿分析助手。

我已获取你的信息：
- **省份**：${province} | **科类**：${track} | **选科**：${subjectGroup || '未定'} | **届别**：${graduationYear}
- **成绩**：${score.examType} ${score.year}年 **${score.totalScore}分**${score.provinceRank ? `（省排名第${score.provinceRank.toLocaleString()}名）` : ''}

你可以问我：
- 📊 位次估算 — 分数换算省排名区间
- 🏫 院校推荐 — 冲/稳/保三段策略
- 📈 批次线分析 — 各批次报考可行性
- 🎯 专业方向 — 结合选科推荐专业`,
      timestamp: Date.now(),
    };
    const initial = [sysMsg];
    setMessages(initial);
    await saveChatHistory(ns, initial);
    setBusy(false);
  }, []);

  /** 发送消息（多轮对话） */
  const sendMessage = useCallback(async (text: string) => {
    const ctx = ctxRef.current;
    if (!text.trim() || busy || !ctx) return;

    const userMsg: ChatMessage = { role: 'user', content: text, timestamp: Date.now() };
    const withUser = [...messages, userMsg];
    setMessages(withUser);
    setBusy(true);
    setError(null);

    try {
      let plugins: Array<{ type: string; path: string }> = [];
      try {
        const pluginConfig = await getPluginConfig();
        if (pluginConfig.enabledPackIds.length > 0) {
          const paths = await Promise.all(
            pluginConfig.enabledPackIds.map(id => getPackPluginPath(id))
          );
          plugins = paths
            .filter((p): p is string => !!p)
            .map(path => ({ type: 'local' as const, path }));
        }
      } catch { /* no plugins */ }

      const { score, province, track, studentName, subjectGroup, graduationYear } = ctx;

      const subs = Object.entries(score.subjectScores)
        .filter(([, v]) => (v as number) > 0)
        .map(([k, v]) => `${k}${v}分`)
        .join('、');

      const systemPrompt = `你是一位资深高考志愿填报专家，正在为${studentName}提供一对一咨询。

## 学生档案（每次回复都以此为准）
- 省份：${province}
- 科类：${track}
- 选科组合：${subjectGroup || '未定'}
- 毕业年份：${graduationYear}
- 成绩：${score.examType} ${score.year}年 总分${score.totalScore}分${score.provinceRank ? `，省排名第${score.provinceRank}名` : ''}
- 各科：${subs || '无'}

## 回复要求
1. 使用 Markdown 格式，结构清晰
2. 数据化分析，给出具体数字
3. 如涉及院校，说明推荐依据
4. 每次回复末尾用 --- 分隔，列出 2-3 个后续追问方向`;

      const prompt = `${systemPrompt}\n\n## 用户问题\n${text}\n\n请根据上述学生信息和回复要求进行专业分析。`;

      const aiResult = await runAgentWithModel({
        agentName: 'claude',
        prompt,
        allowTools: true,
        permissionMode: 'bypassPermissions',
        plugins: plugins.length > 0 ? plugins : undefined,
        sessionId: sessionIdRef.current ?? undefined,
      });

      // 持久化平台返回的 sessionId
      if (aiResult?.sessionId) {
        sessionIdRef.current = aiResult.sessionId;
        await saveSessionId(nsRef.current, aiResult.sessionId);
      }

      let reply = '';
      if (aiResult?.ok && aiResult.result) {
        reply = typeof aiResult.result === 'string' ? aiResult.result : JSON.stringify(aiResult.result);
      } else if (typeof aiResult === 'string') {
        reply = aiResult;
      } else {
        reply = aiResult?.error?.message || aiResult?.error || 'AI 服务暂不可用，请检查模型配置。';
      }

      const updated = [...withUser, { role: 'assistant' as const, content: reply, timestamp: Date.now() }];
      setMessages(updated);
      await saveChatHistory(nsRef.current, updated);
    } catch (e: any) {
      setError(e?.message || '对话失败');
    } finally {
      setBusy(false);
    }
  }, [busy, messages]);

  /** 清空对话 */
  const clearChat = useCallback(async () => {
    await deleteChatHistory(nsRef.current);
    await deleteSessionId(nsRef.current);
    sessionIdRef.current = null;
    setMessages([]);
    setError(null);
    ctxRef.current = null;
    nsRef.current = '';
  }, []);

  return { messages, busy, error, setError, startChat, sendMessage, clearChat };
}
