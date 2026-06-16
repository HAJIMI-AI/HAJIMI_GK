// ============================================================
// 平台 API 封装
// appId 固定为 gk_assign，与 hsq.config.json 一致
// ============================================================

function ec(): any {
  return (window as any).eventCenter;
}

const APP_ID = 'gk_assign';

export function getAppId(): string {
  return APP_ID;
}

// 纯数据清洗：递归构建新对象，杜绝 bridge 引用
function clean<T>(v: T): T {
  if (v === null || v === undefined) return v;
  if (typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map(clean) as unknown as T;
  const out: any = {};
  for (const k of Object.keys(v as object)) {
    const val = (v as any)[k];
    if (val === undefined) continue;
    if (typeof val === 'function') continue;
    out[k] = clean(val);
  }
  return out;
}

// --- Storage (KV) ---

export async function storageGet<T = any>(key: string): Promise<T | null> {
  const result = await ec().storageGet({ appId: APP_ID, key });
  if (result && typeof result === 'object' && 'value' in result) {
    return clean(result.value) as T;
  }
  return clean(result) as T;
}

export async function storageSet<T = any>(key: string, value: T): Promise<void> {
  await ec().storageSet({ appId: APP_ID, key, value: clean(value) });
}

export async function storageRemove(key: string): Promise<void> {
  await ec().storageRemove({ appId: APP_ID, key });
}

export async function storageList(prefix: string = ''): Promise<string[]> {
  const result = await ec().storageList({ appId: APP_ID, prefix });
  if (Array.isArray(result)) return result;
  if (result && Array.isArray(result.keys)) return result.keys;
  return [];
}

// --- Agent ---

export async function runAgentWithModel(input: {
  agentName: string;
  prompt: string;
  allowTools?: boolean;
  permissionMode?: 'default' | 'acceptEdits' | 'plan' | 'bypassPermissions';
  plugins?: Array<{ type: string; path: string }>;
  images?: Array<{ base64: string; detail?: string }>;
  modelId?: string;
  cwd?: string;
  maxTurns?: number;
  /** 多轮对话：传入上次返回的 sessionId 可继续同一会话 */
  sessionId?: string;
}): Promise<any> {
  return ec().runAgentWithModel({ appId: APP_ID, ...input });
}

// --- Plugin Packs ---

export async function listPluginPacks(): Promise<any[]> {
  const result = await ec().listPluginPacks();
  return result?.packs || result || [];
}

export async function getPackPluginPath(packId: string): Promise<string | null> {
  const result = await ec().getPackPluginPath(packId);
  return result?.path || result || null;
}

export function getUserKey(): string {
  try { return ec().getUserKey(); } catch { return 'dev'; }
}
