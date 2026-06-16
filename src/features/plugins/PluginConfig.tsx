import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import { Puzzle, RefreshCw, CheckCircle2, AlertTriangle, Info, Zap, Package } from 'lucide-react'
import { usePlugins } from '@/hooks/usePlugins'

export default function PluginConfig() {
  const { packs, loading, refresh, togglePack, enabledCount } = usePlugins()

  if (loading) return <div className="loading-center">⏳ 加载中...</div>

  return (
    <div>
      {/* Status Card */}
      <Card style={{ marginBottom: '1rem' }}>
        <CardHeader>
          <CardTitle className="card-title-row">
            <Puzzle className="w-5 h-5" />
            插件包配置
          </CardTitle>
          <CardDescription>启用插件包后，AI 分析（位次估算、志愿推荐）将获得对应能力增强</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="stats-grid" style={{ marginBottom: 0 }}>
            <div className="stat-card">
              <div className="stat-value">{packs.length}</div>
              <div className="stat-label">可用插件包</div>
            </div>
            <div className="stat-card">
              <div className="stat-value" style={{ color: enabledCount > 0 ? 'oklch(0.45 0.15 150)' : undefined }}>
                {enabledCount}
              </div>
              <div className="stat-label">已启用</div>
            </div>
            <div className="stat-card">
              <div className="stat-value" style={{ fontSize: '0.9rem' }}>
                {enabledCount > 0 ? (
                  <span style={{ display: 'flex', alignItems: 'center', gap: 4, justifyContent: 'center' }}>
                    <CheckCircle2 className="w-5 h-5" style={{ color: 'oklch(0.45 0.15 150)' }} />
                    全局生效中
                  </span>
                ) : (
                  <span style={{ display: 'flex', alignItems: 'center', gap: 4, justifyContent: 'center', color: 'var(--muted-foreground)' }}>
                    <AlertTriangle className="w-5 h-5" />
                    未启用
                  </span>
                )}
              </div>
              <div className="stat-label">全局状态</div>
            </div>
            <div className="stat-card">
              <Button variant="ghost" size="sm" onClick={refresh}>
                <RefreshCw className="w-4 h-4 mr-1" />刷新
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* How it works */}
      <div style={{
        padding: '0.75rem 1rem', marginBottom: '1rem',
        background: 'oklch(0.5 0.15 265 / 0.05)',
        border: '1px solid oklch(0.5 0.15 265 / 0.15)',
        borderRadius: 'var(--radius-md)',
        fontSize: '0.85rem',
        lineHeight: 1.6,
      }}>
        <Info className="w-4 h-4 inline mr-1" style={{ color: 'oklch(0.5 0.15 265)' }} />
        <strong>全局生效机制：</strong>在下方勾选启用的插件包，会在每次 AI 分析调用（位次估算、院校推荐、志愿模拟）时自动注入为 Agent 插件，让 AI 获得对应专业技能和实时数据查询能力。
      </div>

      {/* Plugin Pack List */}
      {packs.length === 0 ? (
        <Card>
          <CardContent style={{ padding: '3rem', textAlign: 'center' }}>
            <div className="empty-state-icon">📦</div>
            <div style={{ fontSize: '0.9rem', color: 'var(--muted-foreground)', marginBottom: '0.5rem' }}>
              暂无可用插件包
            </div>
            <p style={{ fontSize: '0.8rem', color: 'var(--muted-foreground)' }}>
              在哈基米主平台中创建插件包后，会出现在这里
            </p>
            <Button variant="outline" size="sm" onClick={refresh} style={{ marginTop: '0.75rem' }}>
              <RefreshCw className="w-3 h-3 mr-1" /> 刷新检测
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {packs.map(pack => (
            <Card key={pack.id} style={{
              borderColor: pack.enabled
                ? 'oklch(0.45 0.15 150 / 0.3)'
                : undefined,
              transition: 'border-color 0.2s',
            }}>
              <CardContent style={{ padding: '1rem' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem' }}>
                  <div style={{
                    width: 40, height: 40, borderRadius: 'var(--radius-md)',
                    background: pack.enabled
                      ? 'oklch(0.45 0.15 150 / 0.1)'
                      : 'var(--muted)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    flexShrink: 0,
                  }}>
                    <Package className="w-5 h-5" style={{
                      color: pack.enabled ? 'oklch(0.45 0.15 150)' : 'var(--muted-foreground)'
                    }} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: 2 }}>
                      <h4 style={{ fontWeight: 600, fontSize: '0.95rem', margin: 0 }}>{pack.name}</h4>
                      {pack.enabled && (
                        <Badge style={{ background: 'oklch(0.45 0.15 150 / 0.12)', color: 'oklch(0.45 0.15 150)', fontSize: '0.65rem' }}>
                          已启用
                        </Badge>
                      )}
                      {pack.skillCount > 0 && (
                        <Badge variant="secondary" style={{ fontSize: '0.65rem' }}>
                          <Zap className="w-3 h-3 mr-1" />{pack.skillCount} 技能
                        </Badge>
                      )}
                    </div>
                    <p style={{ fontSize: '0.8rem', color: 'var(--muted-foreground)', margin: 0, lineHeight: 1.5 }}>
                      {pack.description || '无描述'}
                    </p>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                    <Switch
                      checked={pack.enabled}
                      onCheckedChange={() => togglePack(pack.id)}
                    />
                    <span style={{ fontSize: '0.65rem', color: pack.enabled ? 'oklch(0.45 0.15 150)' : 'var(--muted-foreground)' }}>
                      {pack.enabled ? 'ON' : 'OFF'}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {packs.length > 0 && (
        <>
          <Separator style={{ margin: '1rem 0' }} />
          <p style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)', textAlign: 'center' }}>
            插件包由哈基米主平台管理。勾选的插件包在当前应用所有 AI 调用中全局生效。
          </p>
        </>
      )}
    </div>
  )
}
