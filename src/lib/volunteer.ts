// ============================================================
// 志愿填报工具函数
// ============================================================
import type { VolunteerPreference } from './types';

/**
 * 将志愿按策略分组
 */
export function groupByStrategy(preferences: VolunteerPreference[]) {
  return {
    冲刺: preferences.filter(p => p.strategy === '冲刺'),
    稳妥: preferences.filter(p => p.strategy === '稳妥'),
    保底: preferences.filter(p => p.strategy === '保底'),
  };
}

/**
 * 校验志愿表完整性
 */
export interface VolunteerValidation {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export function validateVolunteerSheet(preferences: VolunteerPreference[]): VolunteerValidation {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (preferences.length === 0) {
    errors.push('志愿表不能为空，请至少添加1个志愿');
    return { valid: false, errors, warnings };
  }

  // 序号连续性检查
  const orders = preferences.map(p => p.order).sort((a, b) => a - b);
  for (let i = 0; i < orders.length; i++) {
    if (orders[i] !== i + 1) {
      errors.push(`志愿序号不连续，期望 ${i + 1}，实际 ${orders[i]}`);
    }
  }

  // 重复志愿检查
  const seen = new Set<string>();
  for (const p of preferences) {
    const key = `${p.collegeName}-${p.majorName}`;
    if (seen.has(key)) {
      warnings.push(`重复志愿：${p.collegeName} ${p.majorName}`);
    }
    seen.add(key);
  }

  // 策略分布建议
  const groups = groupByStrategy(preferences);
  if (groups.冲刺.length === 0) {
    warnings.push('建议至少添加1~2个冲刺志愿');
  }
  if (groups.保底.length === 0) {
    warnings.push('建议至少添加1~2个保底志愿，确保有学可上');
  }
  if (groups.冲刺.length > preferences.length / 2) {
    warnings.push('冲刺志愿占比超过50%，存在滑档风险');
  }

  return { valid: errors.length === 0, errors, warnings };
}

/**
 * 志愿自动排序建议
 * 按 冲刺→稳妥→保底 排序，同策略内保持原顺序
 */
export function autoSortPreferences(preferences: VolunteerPreference[]): VolunteerPreference[] {
  const strategyOrder = { '冲刺': 0, '稳妥': 1, '保底': 2 };
  const sorted = [...preferences].sort((a, b) => {
    return (strategyOrder[a.strategy] ?? 1) - (strategyOrder[b.strategy] ?? 1);
  });
  return sorted.map((p, i) => ({ ...p, order: i + 1 }));
}

/**
 * 生成志愿填报摘要
 */
export function summarizeVolunteerSheet(preferences: VolunteerPreference[]): string {
  const groups = groupByStrategy(preferences);
  const parts: string[] = [];
  if (groups.冲刺.length > 0) parts.push(`🔴 冲刺 ${groups.冲刺.length} 个：${groups.冲刺.map(p => p.collegeName).join('、')}`);
  if (groups.稳妥.length > 0) parts.push(`🟡 稳妥 ${groups.稳妥.length} 个：${groups.稳妥.map(p => p.collegeName).join('、')}`);
  if (groups.保底.length > 0) parts.push(`🟢 保底 ${groups.保底.length} 个：${groups.保底.map(p => p.collegeName).join('、')}`);
  return parts.join('\n');
}
