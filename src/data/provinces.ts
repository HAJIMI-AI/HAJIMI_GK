// ============================================================
// 省份与科类元数据
// ============================================================

export interface ProvinceMeta {
  name: string;
  trackTypes: string[];
  batches: string[];
}

export const PROVINCES: ProvinceMeta[] = [
  { name: '北京', trackTypes: ['综合改革'], batches: ['本科提前批', '本科批', '专科批'] },
  { name: '天津', trackTypes: ['综合改革'], batches: ['本科提前批', '本科批', '专科批'] },
  { name: '河北', trackTypes: ['文科', '理科'], batches: ['本科提前批', '本科批', '专科批'] },
  { name: '山西', trackTypes: ['文科', '理科'], batches: ['本科提前批', '本科批', '专科批'] },
  { name: '内蒙古', trackTypes: ['文科', '理科'], batches: ['本科提前批A', '本科提前批B', '本科一批', '本科二批', '专科批'] },
  { name: '辽宁', trackTypes: ['综合改革'], batches: ['本科提前批', '本科批', '专科批'] },
  { name: '吉林', trackTypes: ['文科', '理科'], batches: ['本科提前批', '本科一批A', '本科一批B', '本科二批A', '本科二批B', '专科批'] },
  { name: '黑龙江', trackTypes: ['文科', '理科'], batches: ['本科提前批', '本科一批A', '本科一批B', '本科二批A', '本科二批B', '专科批'] },
  { name: '上海', trackTypes: ['综合改革'], batches: ['本科提前批', '本科批', '专科批'] },
  { name: '江苏', trackTypes: ['综合改革'], batches: ['本科提前批', '本科批', '专科批'] },
  { name: '浙江', trackTypes: ['综合改革'], batches: ['本科提前批', '本科批', '专科批'] },
  { name: '安徽', trackTypes: ['文科', '理科'], batches: ['本科提前批', '本科一批', '本科二批', '专科批'] },
  { name: '福建', trackTypes: ['综合改革'], batches: ['本科提前批', '本科批', '专科批'] },
  { name: '江西', trackTypes: ['文科', '理科'], batches: ['本科提前批', '本科一批', '本科二批', '专科批'] },
  { name: '山东', trackTypes: ['综合改革'], batches: ['本科提前批', '本科批', '专科批'] },
  { name: '河南', trackTypes: ['文科', '理科'], batches: ['本科提前批', '本科一批', '本科二批', '专科批'] },
  { name: '湖北', trackTypes: ['综合改革'], batches: ['本科提前批', '本科批', '专科批'] },
  { name: '湖南', trackTypes: ['综合改革'], batches: ['本科提前批', '本科批', '专科批'] },
  { name: '广东', trackTypes: ['综合改革'], batches: ['本科提前批', '本科批', '专科批'] },
  { name: '广西', trackTypes: ['文科', '理科'], batches: ['本科提前批', '本科一批', '本科二批', '专科批'] },
  { name: '海南', trackTypes: ['综合改革'], batches: ['本科提前批', '本科批', '专科批'] },
  { name: '重庆', trackTypes: ['综合改革'], batches: ['本科提前批', '本科批', '专科批'] },
  { name: '四川', trackTypes: ['文科', '理科'], batches: ['本科提前批', '本科一批', '本科二批', '专科批'] },
  { name: '贵州', trackTypes: ['文科', '理科'], batches: ['本科提前批', '本科一批', '本科二批', '专科批'] },
  { name: '云南', trackTypes: ['文科', '理科'], batches: ['本科提前批', '本科一批', '本科二批', '专科批'] },
  { name: '西藏', trackTypes: ['文科', '理科'], batches: ['本科提前批', '本科一批', '本科二批', '专科批'] },
  { name: '陕西', trackTypes: ['文科', '理科'], batches: ['本科提前批', '本科一批', '本科二批', '专科批'] },
  { name: '甘肃', trackTypes: ['文科', '理科'], batches: ['本科提前批', '本科一批A', '本科一批B', '本科二批', '专科批'] },
  { name: '青海', trackTypes: ['文科', '理科'], batches: ['本科提前批', '本科一批', '本科二批', '专科批'] },
  { name: '宁夏', trackTypes: ['文科', '理科'], batches: ['本科提前批', '本科一批', '本科二批', '专科批'] },
  { name: '新疆', trackTypes: ['文科', '理科'], batches: ['本科提前批', '本科一批', '本科二批', '专科批'] },
];

export const PROVINCE_NAMES = PROVINCES.map(p => p.name);

export function getProvince(name: string): ProvinceMeta | undefined {
  return PROVINCES.find(p => p.name === name);
}

export const EXAM_TYPES = ['高考', '一模', '二模', '三模', '联考', '其他'] as const;

export const COLLEGE_TYPES = [
  { value: '985', label: '985', color: 'bg-red-100 text-red-700' },
  { value: '211', label: '211', color: 'bg-orange-100 text-orange-700' },
  { value: '双一流', label: '双一流', color: 'bg-amber-100 text-amber-700' },
  { value: '一本', label: '一本', color: 'bg-blue-100 text-blue-700' },
  { value: '二本', label: '二本', color: 'bg-green-100 text-green-700' },
  { value: '专科', label: '专科', color: 'bg-gray-100 text-gray-700' },
] as const;

export const MAJOR_CATEGORIES = [
  '哲学', '经济学', '法学', '教育学', '文学', '历史学',
  '理学', '工学', '农学', '医学', '管理学', '艺术学',
  '计算机类', '电子信息类', '机械类', '土木类', '金融类',
  '临床医学', '口腔医学', '法学类', '新闻传播类', '数学类',
];

export const COMMON_BATCHES = [
  '本科提前批', '本科批', '本科一批', '本科一批A', '本科一批B',
  '本科二批', '本科二批A', '本科二批B', '专科提前批', '专科批',
];
