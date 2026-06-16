// ============================================================
// 位次估算核心算法
// ============================================================
import type { ExamScore, SegmentTable } from './types';
import { estimateRank as interpolateRank } from '@/data/scoreSegments';

/**
 * 根据考试成绩估算省排名
 * 优先使用已知排名，否则用一分一段表插值
 */
export function getEstimatedRank(
  score: ExamScore,
  segmentTable?: SegmentTable | null
): { rank: number; method: 'known' | 'interpolated'; confidence: 'high' | 'medium' | 'low' } | null {
  // 1. 优先使用已知排名
  if (score.provinceRank) {
    return { rank: score.provinceRank, method: 'known', confidence: 'high' };
  }

  // 2. 用分段表插值
  if (segmentTable && segmentTable.segments.length > 0) {
    const rank = interpolateRank(score.totalScore, segmentTable.segments);
    if (rank !== null) {
      return { rank, method: 'interpolated', confidence: 'medium' };
    }
  }

  return null;
}

/**
 * 基于位次分析志愿策略
 * 返回 冲刺/稳妥/保底 三档建议
 */
export interface StrategyRecommendation {
  strategy: '冲刺' | '稳妥' | '保底';
  label: string;
  rankRange: [number, number];  // 推荐位次区间 [min, max]
  description: string;
}

export function getStrategyRecommendations(studentRank: number): StrategyRecommendation[] {
  return [
    {
      strategy: '冲刺',
      label: '🔴 冲刺',
      rankRange: [Math.max(1, studentRank - studentRank * 0.15), studentRank],
      description: `位次 ${Math.round(studentRank * 0.85)} ~ ${studentRank}，录取概率 20~40%，适合梦想院校`,
    },
    {
      strategy: '稳妥',
      label: '🟡 稳妥',
      rankRange: [Math.max(1, studentRank - studentRank * 0.05), Math.round(studentRank * 1.1)],
      description: `位次 ${Math.round(studentRank * 0.95)} ~ ${Math.round(studentRank * 1.1)}，录取概率 40~70%，适合实力院校`,
    },
    {
      strategy: '保底',
      label: '🟢 保底',
      rankRange: [Math.round(studentRank * 1.05), Math.round(studentRank * 1.4)],
      description: `位次 ${Math.round(studentRank * 1.05)} ~ ${Math.round(studentRank * 1.4)}，录取概率 70~95%，确保有学上`,
    },
  ];
}

/**
 * 计算录取概率（基于位次差）
 */
export function computeAdmissionProbability(
  studentRank: number,
  collegeMinRank: number,
  _enrollmentQuota: number = 1
): number {
  const diff = collegeMinRank - studentRank;

  if (diff <= 0) {
    // 学生位次低于最低录取位次 → 概率很低
    return Math.max(0.01, 0.5 * Math.exp(diff / (collegeMinRank * 0.02)));
  }

  // 学生位次高于最低录取位次 → 计算优势
  const ratio = diff / collegeMinRank;

  if (ratio > 0.2) return 0.95;   // 远超录取线
  if (ratio > 0.1) return 0.85;
  if (ratio > 0.05) return 0.75;
  if (ratio > 0.02) return 0.65;
  if (ratio > 0) return 0.55;

  return 0.50;
}

/**
 * 根据录取概率分档
 */
export function classifyStrategy(probability: number): '冲刺' | '稳妥' | '保底' {
  if (probability <= 0.40) return '冲刺';
  if (probability <= 0.70) return '稳妥';
  return '保底';
}

/**
 * 生成志愿填报建议提示
 */
export function generateVolunteerAdvice(
  _studentRank: number,
  _targetRank: number,
  probability: number
): { strategy: '冲刺' | '稳妥' | '保底'; tip: string } {
  const strategy = classifyStrategy(probability);

  const tips: Record<string, string[]> = {
    '冲刺': [
      '该校近三年录取位次均高于你的预估位次，建议放在志愿表前2位',
      '冲刺院校建议选择招生计划数较多的专业，增加录取概率',
      '关注该校是否有扩招或新增专业，可能降低录取门槛',
    ],
    '稳妥': [
      '你的位次在该校录取区间内，录取希望较大',
      '建议选择招生计划数 > 3 的专业，更加稳妥',
      '可以作为志愿中间位置的稳妥选择',
    ],
    '保底': [
      '你的位次明显高于该校录取线，录取很有把握',
      '建议放在志愿表后2位，确保有学上',
      '保底院校也要选择自己能接受的专业，不要随便填',
    ],
  };

  const pool = tips[strategy];
  const tip = pool[Math.floor(Math.random() * pool.length)];

  return { strategy, tip };
}

/**
 * 位次置信区间计算
 */
export function rankConfidenceInterval(rank: number, _sampleSize: number = 1000): [number, number] {
  // 简化：±5% 作为置信区间
  const margin = Math.round(rank * 0.05);
  return [rank - margin, rank + margin];
}
