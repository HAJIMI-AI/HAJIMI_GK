// ============================================================
// 高考志愿填报助手 — 全局类型定义
// ============================================================

// --- 学生 ---
export interface Student {
  id: string;
  name: string;
  province: string;
  city: string;
  track: '文科' | '理科' | '综合改革';
  subjectGroup: string;
  graduationYear: number;
  notes: string;
  createdAt: number;
  updatedAt: number;
}

// --- 考试成绩 ---
export type ExamType = '高考' | '一模' | '二模' | '三模' | '联考' | '其他';

export interface SubjectScores {
  语文?: number;
  数学?: number;
  外语?: number;
  物理?: number;
  历史?: number;
  化学?: number;
  地理?: number;
  生物?: number;
  政治?: number;
  技术?: number;
}

export interface ExamScore {
  id: string;
  studentId: string;
  examType: ExamType;
  year: number;
  totalScore: number;
  subjectScores: SubjectScores;
  provinceRank?: number;
  scoreLine?: number;
  batchLine?: number;
  notes: string;
  examDate: number;
  createdAt: number;
}

// --- 一分一段表 ---
export interface ScoreSegment {
  score: number;
  count: number;
  cumulativeCount: number;
  rank: number;
}

export interface SegmentTable {
  id: string;
  year: number;
  province: string;
  track: string;
  segments: ScoreSegment[];
  updatedAt: number;
}

// --- 志愿 ---
export type StrategyType = '冲刺' | '稳妥' | '保底';

export interface VolunteerPreference {
  order: number;
  collegeName: string;       // 用户手填院校名
  majorName: string;          // 用户手填专业名
  strategy: StrategyType;
  admissionProbability?: number;
  notes?: string;
}

export interface VolunteerSheet {
  id: string;
  studentId: string;
  year: number;
  batch: string;
  preferences: VolunteerPreference[];
  status: '草稿' | '已提交' | '已录取';
  notes: string;
  createdAt: number;
  updatedAt: number;
}

// --- 插件包 ---
export interface PluginPackMeta {
  id: string;
  name: string;
  description: string;
  skillCount: number;
  enabled: boolean;
}

export interface PluginPackConfig {
  enabledPackIds: string[];
  updatedAt: number;
}

// --- 看板 ---
export interface DashboardStats {
  studentCount: number;
  scoreCount: number;
  volunteerCount: number;
  latestScores: ExamScore[];
  recentVolunteers: VolunteerSheet[];
}

// --- AI 对话 ---
export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}

// --- Tab ---
export type TabKey = 'dashboard' | 'students' | 'ranking' | 'volunteering' | 'plugins';

export interface TabItem {
  key: TabKey;
  label: string;
  icon: string;
}
