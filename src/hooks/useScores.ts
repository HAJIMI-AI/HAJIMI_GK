// ============================================================
// 成绩管理 Hook — 乐观更新 + 静默刷新
// ============================================================
import { useState, useEffect, useCallback } from 'react';
import type { ExamScore } from '@/lib/types';
import { listScores, saveScore, deleteScore as deleteSc } from '@/lib/storage';

export function useScores(studentId?: string) {
  const [scores, setScores] = useState<ExamScore[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (sid?: string) => {
    const data = await listScores(sid);
    setScores(data);
  }, []);

  // 初始加载
  useEffect(() => {
    setLoading(true);
    load(studentId).finally(() => setLoading(false));
  }, [load, studentId]);

  const add = useCallback(async (score: ExamScore) => {
    setScores(prev => [...prev, score]);
    await saveScore(score);
    // 静默刷新
    const data = await listScores(studentId);
    setScores(data);
  }, [studentId]);

  const update = useCallback(async (score: ExamScore) => {
    setScores(prev => prev.map(s => s.id === score.id ? score : s));
    await saveScore(score);
    const data = await listScores(studentId);
    setScores(data);
  }, [studentId]);

  const remove = useCallback(async (id: string) => {
    setScores(prev => prev.filter(s => s.id !== id));
    await deleteSc(id);
    const data = await listScores(studentId);
    setScores(data);
  }, [studentId]);

  return { scores, loading, add, update, remove };
}
