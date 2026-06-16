// ============================================================
// 志愿管理 Hook — 乐观更新 + 静默刷新
// ============================================================
import { useState, useEffect, useCallback } from 'react';
import type { VolunteerSheet } from '@/lib/types';
import { listVolunteers, saveVolunteer, deleteVolunteer } from '@/lib/storage';

export function useVolunteers(studentId?: string) {
  const [volunteers, setVolunteers] = useState<VolunteerSheet[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (sid?: string) => {
    const data = await listVolunteers(sid);
    setVolunteers(data);
  }, []);

  useEffect(() => {
    setLoading(true);
    load(studentId).finally(() => setLoading(false));
  }, [load, studentId]);

  const add = useCallback(async (volunteer: VolunteerSheet) => {
    setVolunteers(prev => [...prev, volunteer]);
    await saveVolunteer(volunteer);
    const data = await listVolunteers(studentId);
    setVolunteers(data);
  }, [studentId]);

  const update = useCallback(async (volunteer: VolunteerSheet) => {
    setVolunteers(prev => prev.map(v => v.id === volunteer.id ? volunteer : v));
    await saveVolunteer({ ...volunteer, updatedAt: Date.now() });
    const data = await listVolunteers(studentId);
    setVolunteers(data);
  }, [studentId]);

  const remove = useCallback(async (id: string) => {
    setVolunteers(prev => prev.filter(v => v.id !== id));
    await deleteVolunteer(id);
    const data = await listVolunteers(studentId);
    setVolunteers(data);
  }, [studentId]);

  return { volunteers, loading, add, update, remove };
}
