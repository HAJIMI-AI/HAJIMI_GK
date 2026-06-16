// ============================================================
// 业务数据存储层 — 每个方法独立 try/catch，精确定位错误
// 所有 bridge 进出数据均过 clean() 清洗
// ============================================================
import { storageGet, storageSet } from './platform';
import type { Student, ExamScore, VolunteerSheet, SegmentTable, PluginPackConfig, ChatMessage } from './types';

// --- helpers ---
const COL = (name: string) => `col:${name}`;

// 读整个 collection（一个 key 存整个 map）
async function readMap<T>(name: string): Promise<Record<string, T>> {
  try {
    const data = await storageGet<Record<string, T>>(COL(name));
    return data || {};
  } catch (e) {
    console.error(`[storage] readMap("${name}") failed:`, e);
    return {};
  }
}

// 写整个 collection
async function writeMap<T>(name: string, map: Record<string, T>): Promise<void> {
  try {
    await storageSet(COL(name), map);
  } catch (e) {
    console.error(`[storage] writeMap("${name}") failed:`, e);
    throw e;
  }
}

// --- Students ---

export async function listStudents(): Promise<Student[]> {
  const map = await readMap<Student>('students');
  return Object.values(map);
}

export async function getStudent(id: string): Promise<Student | null> {
  const map = await readMap<Student>('students');
  return map[id] || null;
}

export async function saveStudent(s: Student): Promise<void> {
  const map = await readMap<Student>('students');
  map[s.id] = s;
  await writeMap('students', map);
}

export async function deleteStudent(id: string): Promise<void> {
  const map = await readMap<Student>('students');
  delete map[id];
  await writeMap('students', map);
}

// --- Scores ---

export async function listScores(studentId?: string): Promise<ExamScore[]> {
  const map = await readMap<ExamScore>('scores');
  const all = Object.values(map);
  if (studentId) return all.filter(s => s.studentId === studentId);
  return all.sort((a, b) => b.examDate - a.examDate);
}

export async function getScore(id: string): Promise<ExamScore | null> {
  const map = await readMap<ExamScore>('scores');
  return map[id] || null;
}

export async function saveScore(s: ExamScore): Promise<void> {
  const map = await readMap<ExamScore>('scores');
  map[s.id] = s;
  await writeMap('scores', map);
}

export async function deleteScore(id: string): Promise<void> {
  const map = await readMap<ExamScore>('scores');
  delete map[id];
  await writeMap('scores', map);
}

// --- Volunteers ---

export async function listVolunteers(studentId?: string): Promise<VolunteerSheet[]> {
  const map = await readMap<VolunteerSheet>('volunteers');
  const all = Object.values(map);
  if (studentId) return all.filter(v => v.studentId === studentId);
  return all.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getVolunteer(id: string): Promise<VolunteerSheet | null> {
  const map = await readMap<VolunteerSheet>('volunteers');
  return map[id] || null;
}

export async function saveVolunteer(v: VolunteerSheet): Promise<void> {
  const map = await readMap<VolunteerSheet>('volunteers');
  map[v.id] = v;
  await writeMap('volunteers', map);
}

export async function deleteVolunteer(id: string): Promise<void> {
  const map = await readMap<VolunteerSheet>('volunteers');
  delete map[id];
  await writeMap('volunteers', map);
}

// --- Segment Tables ---

export async function listSegmentTables(): Promise<SegmentTable[]> {
  const map = await readMap<SegmentTable>('segments');
  return Object.values(map);
}

export async function getSegmentTable(id: string): Promise<SegmentTable | null> {
  const map = await readMap<SegmentTable>('segments');
  return map[id] || null;
}

export async function saveSegmentTable(t: SegmentTable): Promise<void> {
  const map = await readMap<SegmentTable>('segments');
  map[t.id] = t;
  await writeMap('segments', map);
}

// --- Chat History ---

export async function loadChatHistory(namespace: string): Promise<ChatMessage[]> {
  try {
    const data = await storageGet<ChatMessage[]>(`chat:${namespace}`);
    return Array.isArray(data) ? data : [];
  } catch { return []; }
}

export async function saveChatHistory(namespace: string, messages: ChatMessage[]): Promise<void> {
  try {
    await storageSet(`chat:${namespace}`, messages);
  } catch (e) {
    console.error(`[storage] saveChatHistory("${namespace}") failed:`, e);
  }
}

export async function deleteChatHistory(namespace: string): Promise<void> {
  try {
    await storageSet(`chat:${namespace}`, []);
  } catch { /* ignore */ }
}

// --- Session ID（多轮对话） ---

export async function loadSessionId(namespace: string): Promise<string | null> {
  try {
    const data = await storageGet<string>(`session:${namespace}`);
    return typeof data === 'string' && data.length > 0 ? data : null;
  } catch { return null; }
}

export async function saveSessionId(namespace: string, sessionId: string): Promise<void> {
  try {
    await storageSet(`session:${namespace}`, sessionId);
  } catch { /* ignore */ }
}

export async function deleteSessionId(namespace: string): Promise<void> {
  try {
    await storageSet(`session:${namespace}`, null);
  } catch { /* ignore */ }
}

// --- Plugin Config ---
const KEY_PLUGIN = 'settings:pluginPacks';

export async function getPluginConfig(): Promise<PluginPackConfig> {
  try {
    const data = await storageGet<PluginPackConfig>(KEY_PLUGIN);
    return data || { enabledPackIds: [], updatedAt: 0 };
  } catch {
    return { enabledPackIds: [], updatedAt: 0 };
  }
}

export async function savePluginConfig(config: PluginPackConfig): Promise<void> {
  config.updatedAt = Date.now();
  await storageSet(KEY_PLUGIN, config);
}
