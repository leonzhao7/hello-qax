import { useEffect, useMemo, useState } from "react"
import { AlertCircle, CheckCircle2, Link2, Plus, Save, Server, Settings2, Trash2, Wifi } from "lucide-react"
import { PageHeader } from "@/components/shared/PageHeader"
import { Panel, PanelBody, PanelHeader } from "@/components/ui/panel"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useToast } from "@/components/ui/toast"

type HeaderRow = { id: number; key: string; value: string }
type ConfigResponse = { base_url: string; headers?: Record<string, string>; updated_at?: string }

const API_BASE = "/api"

function rowsFromHeaders(headers: Record<string, string> | undefined): HeaderRow[] {
  return Object.entries(headers ?? {}).map(([key, value], index) => ({ id: index + 1, key, value }))
}

function formatUpdatedAt(value?: string) {
  if (!value) return "尚未保存"
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? "已保存" : `最近保存 ${date.toLocaleString("zh-CN", { hour12: false })}`
}

export default function SettingsPage() {
  const toast = useToast()
  const [baseURL, setBaseURL] = useState("")
  const [headers, setHeaders] = useState<HeaderRow[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [error, setError] = useState("")
  const [connection, setConnection] = useState<"idle" | "ok" | "error">("idle")
  const [savedAt, setSavedAt] = useState<string | undefined>()
  const [nextID, setNextID] = useState(1)

  useEffect(() => {
    let active = true
    fetch(`${API_BASE}/config`)
      .then(async (response) => {
        if (!response.ok) throw new Error("无法读取服务器配置")
        return (await response.json()) as ConfigResponse
      })
      .then((config) => {
        if (!active) return
        const nextRows = rowsFromHeaders(config.headers)
        setBaseURL(config.base_url ?? "")
        setHeaders(nextRows)
        setNextID(nextRows.length + 1)
        setSavedAt(config.updated_at)
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "无法读取服务器配置")
      })
      .finally(() => active && setLoading(false))
    return () => { active = false }
  }, [])

  const headerMap = useMemo(() => {
    const result: Record<string, string> = {}
    headers.forEach((row) => {
      const key = row.key.trim()
      if (key) result[key] = row.value
    })
    return result
  }, [headers])

  const updateRow = (id: number, field: "key" | "value", value: string) => {
    setHeaders((current) => current.map((row) => row.id === id ? { ...row, [field]: value } : row))
    setConnection("idle")
  }

  const addHeader = () => {
    setHeaders((current) => [...current, { id: nextID, key: "", value: "" }])
    setNextID((current) => current + 1)
  }

  const removeHeader = (id: number) => setHeaders((current) => current.filter((row) => row.id !== id))

  const save = async () => {
    setError("")
    setConnection("idle")
    if (!/^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(baseURL.trim())) {
      setError("请输入有效的 HTTP 或 HTTPS 地址，例如 https://scanner.example.com")
      return
    }
    setSaving(true)
    try {
      const response = await fetch(`${API_BASE}/config`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ base_url: baseURL.trim(), headers: headerMap }),
      })
      const body = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(body.error ?? "保存失败")
      setBaseURL(body.base_url ?? baseURL.trim())
      setSavedAt(body.updated_at)
      toast("第三方服务器配置已保存")
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : "保存失败")
    } finally {
      setSaving(false)
    }
  }

  const testConnection = async () => {
    setError("")
    setConnection("idle")
    if (!/^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(baseURL.trim())) {
      setError("请先填写有效的 HTTP 或 HTTPS 地址")
      return
    }
    setTesting(true)
    try {
      const response = await fetch(`${API_BASE}/config/test`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ base_url: baseURL.trim(), headers: headerMap }),
      })
      const body = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(body.error ?? "连接失败")
      setConnection("ok")
      toast("第三方服务器连接成功", "info")
    } catch (reason: unknown) {
      setConnection("error")
      setError(reason instanceof Error ? reason.message : "连接失败")
    } finally {
      setTesting(false)
    }
  }

  return (
    <div>
      <PageHeader
        kicker="System Settings"
        title="第三方服务器"
        description="配置唯一的漏洞情报来源。地址和请求头会用于后续漏洞、组件与项目同步。"
        index="05"
        actions={<span className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-faint"><span className="h-1.5 w-1.5 rounded-full bg-accent" /> SINGLE PROVIDER</span>}
      />

      {error && (
        <div className="mb-4 flex items-start gap-2.5 rounded-md border border-critical/30 bg-critical/10 px-4 py-3 text-sm text-critical">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Panel>
          <PanelHeader title="连接参数 · Connection" icon={<Server className="h-3.5 w-3.5" />} />
          <PanelBody className="space-y-6">
            <div>
              <label htmlFor="provider-url" className="mb-2 block font-mono text-[10px] uppercase tracking-[0.16em] text-muted">服务器地址</label>
              <Input id="provider-url" value={baseURL} disabled={loading || saving} onChange={(event) => { setBaseURL(event.target.value); setConnection("idle") }} placeholder="https://scanner.example.com" inputMode="url" />
              <p className="mt-2 flex items-center gap-1.5 text-[11px] text-faint"><Link2 className="h-3 w-3" />支持 HTTP 与 HTTPS，末尾斜杠会自动清理</p>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between gap-4">
                <label className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">请求头 · Request Headers</label>
                <Button type="button" variant="outline" size="sm" onClick={addHeader} disabled={loading || saving}><Plus className="h-3.5 w-3.5" />添加请求头</Button>
              </div>
              <div className="space-y-2">
                {headers.length === 0 && <div className="rounded-md border border-dashed border-line-strong px-4 py-7 text-center font-mono text-xs text-faint">暂无自定义请求头</div>}
                {headers.map((row) => (
                  <div key={row.id} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_36px] gap-2">
                    <Input aria-label="请求头名称" value={row.key} disabled={loading || saving} onChange={(event) => updateRow(row.id, "key", event.target.value)} placeholder="X-Tenant" />
                    <Input aria-label="请求头值" value={row.value} disabled={loading || saving} onChange={(event) => updateRow(row.id, "value", event.target.value)} placeholder="tenant-id" />
                    <Button type="button" variant="ghost" size="icon" aria-label="删除请求头" onClick={() => removeHeader(row.id)} disabled={loading || saving}><Trash2 className="h-4 w-4 text-faint" /></Button>
                  </div>
                ))}
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-faint">请求头会随同步请求发送。空名称的行不会保存。</p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
              <span className="font-mono text-[10px] text-faint">{loading ? "正在读取配置..." : "配置仅保留一个第三方服务器"}</span>
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" onClick={testConnection} disabled={loading || saving || testing}><Wifi className="h-3.5 w-3.5" />{testing ? "测试中" : "测试连接"}</Button>
                <Button type="button" onClick={save} disabled={loading || saving || testing}><Save className="h-3.5 w-3.5" />{saving ? "保存中" : "保存配置"}</Button>
              </div>
            </div>
          </PanelBody>
        </Panel>

        <Panel className="h-fit">
          <PanelHeader title="服务状态 · Status" icon={<Settings2 className="h-3.5 w-3.5" />} />
          <PanelBody>
            <div className="flex items-center gap-3 border-b border-line pb-4">
              {connection === "ok" ? <CheckCircle2 className="h-5 w-5 text-safe" /> : connection === "error" ? <AlertCircle className="h-5 w-5 text-critical" /> : <span className="h-2.5 w-2.5 rounded-full bg-faint" />}
              <div>
                <p className="font-mono text-sm font-semibold text-foreground">{connection === "ok" ? "连接正常" : connection === "error" ? "连接失败" : "尚未测试"}</p>
                <p className="mt-1 text-[11px] text-muted">{connection === "ok" ? "第三方接口已返回有效 JSON" : "保存配置后可测试同步链路"}</p>
              </div>
            </div>
            <dl className="mt-4 space-y-3 font-mono text-[11px]">
              <div className="flex items-center justify-between gap-4"><dt className="text-faint">协议</dt><dd className="uppercase text-foreground">{baseURL.split(":")[0] || "--"}</dd></div>
              <div className="flex items-center justify-between gap-4"><dt className="text-faint">自定义请求头</dt><dd className="tnum text-foreground">{Object.keys(headerMap).length}</dd></div>
              <div className="flex items-center justify-between gap-4"><dt className="text-faint">配置状态</dt><dd className="text-foreground">{formatUpdatedAt(savedAt)}</dd></div>
            </dl>
          </PanelBody>
        </Panel>
      </div>
    </div>
  )
}
