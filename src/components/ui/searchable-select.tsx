"use client"

import * as React from "react"
import { Input } from "@/components/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { cn } from "@/lib/utils"
import { Check, ChevronDown, Search } from "lucide-react"

export interface SearchableSelectOption {
  value: string
  label: string
  keywords?: string  // 额外搜索关键词（如省份、科类）
}

interface SearchableSelectProps {
  options: SearchableSelectOption[]
  value: string
  onChange: (value: string) => void
  placeholder?: string
  disabled?: boolean
  emptyText?: string
}

export function SearchableSelect({
  options,
  value,
  onChange,
  placeholder = "请选择...",
  disabled = false,
  emptyText = "无匹配结果",
}: SearchableSelectProps) {
  const [open, setOpen] = React.useState(false)
  const [search, setSearch] = React.useState("")
  const inputRef = React.useRef<HTMLInputElement>(null)

  const selected = options.find(o => o.value === value)

  const filtered = React.useMemo(() => {
    if (!search.trim()) return options
    const q = search.trim().toLowerCase()
    return options.filter(o =>
      o.label.toLowerCase().includes(q) ||
      (o.keywords || "").toLowerCase().includes(q)
    )
  }, [options, search])

  // 打开/关闭时重置搜索
  React.useEffect(() => {
    if (open) {
      setSearch("")
      // 聚焦输入框
      setTimeout(() => inputRef.current?.focus(), 50)
    }
  }, [open])

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          disabled={disabled}
          className={cn(
            "flex w-fit min-w-[180px] items-center justify-between gap-1.5 rounded-lg border border-input bg-transparent py-2 pr-2 pl-2.5 text-sm whitespace-nowrap transition-colors outline-none select-none",
            "focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
            "disabled:cursor-not-allowed disabled:opacity-50",
            !selected && "text-muted-foreground",
            "h-8"
          )}
        >
          <span className="line-clamp-1">{selected ? selected.label : placeholder}</span>
          <ChevronDown className="pointer-events-none size-4 text-muted-foreground shrink-0" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="p-0 w-[260px]"
        onOpenAutoFocus={e => e.preventDefault()}
      >
        {/* 搜索框 */}
        <div className="flex items-center border-b border-border px-2.5 py-1.5 gap-2">
          <Search className="size-3.5 text-muted-foreground shrink-0" />
          <input
            ref={inputRef}
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="检索..."
            className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </div>
        {/* 选项列表 */}
        <div className="max-h-[220px] overflow-y-auto p-1">
          {filtered.length === 0 ? (
            <div className="py-4 text-center text-xs text-muted-foreground">{emptyText}</div>
          ) : (
            filtered.map(opt => (
              <div
                key={opt.value}
                onClick={() => { onChange(opt.value); setOpen(false) }}
                className={cn(
                  "flex items-center gap-1.5 rounded-md py-1.5 px-2 text-sm cursor-pointer outline-none select-none",
                  "hover:bg-accent hover:text-accent-foreground",
                  opt.value === value && "bg-accent/60 font-medium"
                )}
              >
                <span className="flex-1 truncate">{opt.label}</span>
                {opt.value === value && (
                  <Check className="size-3.5 text-primary shrink-0" />
                )}
              </div>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
