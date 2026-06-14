// ============================================================
// 学生管理 Hook — 乐观更新 + KV 持久化
// ============================================================
import { useState, useEffect, useCallback, useRef } from 'react';
import type { Student } from '@/lib/types';
import {
  listStudents as loadAll,
  getStudent as getOne,
  saveStudent as saveOne,
  deleteStudent as deleteOne,
} from '@/lib/storage';

export function useStudents() {
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const didInitialLoad = useRef(false);

  // 静默刷新 — 不触发 loading，不卸载 DOM
  const silentRefresh = useCallback(async () => {
    try {
      const data = await loadAll();
      setStudents(data);
    } catch { /* ignore */ }
  }, []);

  // 首次加载
  useEffect(() => {
    (async () => {
      setLoading(true);
      const data = await loadAll();
      setStudents(data);
      setLoading(false);
      didInitialLoad.current = true;
    })();
  }, []);

  const add = useCallback(async (student: Student) => {
    setStudents(prev => [...prev, student]);
    await saveOne(student);
    // 后台静默校验，不切 loading
    silentRefresh();
  }, [silentRefresh]);

  const update = useCallback(async (student: Student) => {
    setStudents(prev => prev.map(s => s.id === student.id ? student : s));
    await saveOne(student);
    silentRefresh();
  }, [silentRefresh]);

  const remove = useCallback(async (id: string) => {
    setStudents(prev => prev.filter(s => s.id !== id));
    await deleteOne(id);
    silentRefresh();
  }, [silentRefresh]);

  return { students, loading, add, update, remove, getOne };
}

export function useStudentDetail(id: string | null) {
  const [student, setStudent] = useState<Student | null>(null);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!id) { setStudent(null); return; }
    setLoading(true);
    try {
      const data = await getOne(id);
      setStudent(data);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { refresh(); }, [refresh]);

  return { student, loading, refresh };
}
