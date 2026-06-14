// ============================================================
// 一分一段表示例模板 & 插值算法
// ============================================================
import type { ScoreSegment } from '@/lib/types';

/**
 * 根据已知分段数据进行线性插值，估算分数对应的位次
 * 分段数组按 score 降序排列
 */
export function estimateRank(score: number, segments: ScoreSegment[]): number | null {
  if (!segments || segments.length === 0) return null;

  const sorted = [...segments].sort((a, b) => b.score - a.score);

  // 超出最高分
  if (score > sorted[0].score) return sorted[0].cumulativeCount;
  // 低于最低分
  if (score < sorted[sorted.length - 1].score) return sorted[sorted.length - 1].cumulativeCount;

  // 精确匹配
  const exact = sorted.find(s => s.score === score);
  if (exact) return exact.rank;

  // 线性插值：找到上下相邻分段
  for (let i = 0; i < sorted.length - 1; i++) {
    const high = sorted[i];
    const low = sorted[i + 1];
    if (score < high.score && score > low.score) {
      const ratio = (high.score - score) / (high.score - low.score);
      return Math.round(high.rank + ratio * (low.rank - high.rank));
    }
  }

  return null;
}

/**
 * 根据位次反查分数（线性插值）
 */
export function estimateScore(rank: number, segments: ScoreSegment[]): number | null {
  if (!segments || segments.length === 0) return null;

  const sorted = [...segments].sort((a, b) => a.rank - b.rank);

  if (rank <= sorted[0].rank) return sorted[0].score;
  if (rank >= sorted[sorted.length - 1].rank) return sorted[sorted.length - 1].score;

  for (let i = 0; i < sorted.length - 1; i++) {
    if (rank >= sorted[i].rank && rank <= sorted[i + 1].rank) {
      const ratio = (rank - sorted[i].rank) / (sorted[i + 1].rank - sorted[i].rank);
      return Math.round(sorted[i].score - ratio * (sorted[i].score - sorted[i + 1].score));
    }
  }

  return null;
}

/**
 * 从原始数据构建 ScoreSegment（累计人数由 count 累加得到）
 * 输入格式：{ score, count }，按 score 降序排列
 */
export function buildSegments(raw: Array<{ score: number; count: number }>): ScoreSegment[] {
  const sorted = [...raw].sort((a, b) => b.score - a.score);
  let cumulative = 0;
  const segments: ScoreSegment[] = [];

  for (const item of sorted) {
    cumulative += item.count;
    segments.push({
      score: item.score,
      count: item.count,
      cumulativeCount: cumulative,
      rank: cumulative,
    });
  }

  return segments;
}

/**
 * 计算某分段在总分中的占比（用于生成模拟数据）
 */
export function computePercentile(score: number, segments: ScoreSegment[]): number {
  const sorted = [...segments].sort((a, b) => b.score - a.score);
  const total = sorted[0]?.cumulativeCount ?? 1;
  const rank = estimateRank(score, segments) ?? total;
  return rank / total;
}

// 全国统一卷满分 750 时的一分一段模拟数据（示例用）
// 实际使用时建议通过 AI 插件查询真实数据
export const SEGMENT_TABLE_750_2024 = buildSegments([
  { score: 750, count: 1 },   { score: 749, count: 0 },   { score: 748, count: 1 },
  { score: 745, count: 3 },   { score: 740, count: 8 },   { score: 735, count: 15 },
  { score: 730, count: 28 },  { score: 725, count: 45 },  { score: 720, count: 70 },
  { score: 710, count: 120 }, { score: 700, count: 210 }, { score: 690, count: 350 },
  { score: 680, count: 520 }, { score: 670, count: 720 }, { score: 660, count: 980 },
  { score: 650, count: 1200 },{ score: 640, count: 1500 },{ score: 630, count: 1800 },
  { score: 620, count: 2200 },{ score: 610, count: 2600 },{ score: 600, count: 3000 },
  { score: 590, count: 3500 },{ score: 580, count: 4000 },{ score: 570, count: 4500 },
  { score: 560, count: 5000 },{ score: 550, count: 5500 },{ score: 540, count: 6000 },
  { score: 530, count: 6500 },{ score: 520, count: 7000 },{ score: 510, count: 7500 },
  { score: 500, count: 8000 },{ score: 480, count: 18000 },{ score: 460, count: 20000 },
  { score: 440, count: 22000 },{ score: 420, count: 25000 },{ score: 400, count: 28000 },
  { score: 380, count: 30000 },{ score: 360, count: 32000 },{ score: 340, count: 34000 },
]);
