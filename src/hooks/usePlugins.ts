// ============================================================
// 插件包管理 Hook
// ============================================================
import { useState, useEffect, useCallback } from 'react';
import type { PluginPackConfig, PluginPackMeta } from '@/lib/types';
import { getPluginConfig, savePluginConfig } from '@/lib/storage';
import { listPluginPacks as fetchPacks } from '@/lib/platform';

export function usePlugins() {
  const [packs, setPacks] = useState<PluginPackMeta[]>([]);
  const [config, setConfig] = useState<PluginPackConfig>({ enabledPackIds: [], updatedAt: 0 });
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [platformPacks, savedConfig] = await Promise.all([
        fetchPacks(),
        getPluginConfig(),
      ]);

      setConfig(savedConfig);

      // 将平台插件包映射为本地状态
      const metas: PluginPackMeta[] = (platformPacks || []).map((p: any) => ({
        id: p.id || p.name || 'unknown',
        name: p.name || p.id || '未知插件包',
        description: p.description || '',
        skillCount: p.skills?.length || p.skillCount || 0,
        enabled: savedConfig.enabledPackIds.includes(p.id || p.name),
      }));

      setPacks(metas);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const togglePack = useCallback(async (packId: string) => {
    const newConfig: PluginPackConfig = {
      enabledPackIds: config.enabledPackIds.includes(packId)
        ? config.enabledPackIds.filter(id => id !== packId)
        : [...config.enabledPackIds, packId],
      updatedAt: Date.now(),
    };

    await savePluginConfig(newConfig);
    setConfig(newConfig);

    setPacks(prev =>
      prev.map(p =>
        p.id === packId ? { ...p, enabled: newConfig.enabledPackIds.includes(packId) } : p
      )
    );
  }, [config]);

  const enabledCount = packs.filter(p => p.enabled).length;

  return { packs, config, loading, refresh, togglePack, enabledCount };
}
