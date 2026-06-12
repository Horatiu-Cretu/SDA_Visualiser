import { useState } from 'react'
import { CHAPTERS } from '../data/chapters'

interface Props {
  activePageId: string
  onSelect: (pageId: string) => void
}

const KIND_BADGE: Record<string, string> = {
  teorie: 'bg-blue-950 text-blue-300',
  ghidat: 'bg-purple-950 text-purple-300',
  playground: 'bg-emerald-950 text-emerald-300',
}

export function Sidebar({ activePageId, onSelect }: Props) {
  const [collapsed, setCollapsed] = useState(false)
  const [openChapters, setOpenChapters] = useState<Set<string>>(
    () => new Set(CHAPTERS.map((c) => c.id)),
  )

  const toggleChapter = (id: string) => {
    setOpenChapters((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  if (collapsed) {
    return (
      <div className="w-12 shrink-0 border-r border-slate-800 bg-slate-950 flex flex-col items-center py-3">
        <button
          onClick={() => setCollapsed(false)}
          className="text-slate-400 hover:text-white text-lg"
          title="Deschide meniul"
        >
          ☰
        </button>
      </div>
    )
  }

  return (
    <div className="w-64 shrink-0 border-r border-slate-800 bg-slate-950 overflow-y-auto">
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
        <div>
          <div className="font-bold text-blue-400 text-sm">SDA Visualizer</div>
          <div className="text-[11px] text-slate-500">Structuri de Date — interactiv</div>
        </div>
        <button
          onClick={() => setCollapsed(true)}
          className="text-slate-500 hover:text-white"
          title="Restrânge meniul"
        >
          ⟨
        </button>
      </div>

      {CHAPTERS.map((ch) => (
        <div key={ch.id} className="border-b border-slate-900">
          <button
            onClick={() => toggleChapter(ch.id)}
            className="w-full flex items-center gap-2 px-4 py-2.5 text-left text-[13px] font-semibold text-slate-300 hover:bg-slate-900"
          >
            <span>{ch.icon}</span>
            <span className="flex-1">{ch.title}</span>
            <span className="text-slate-600 text-xs">
              {openChapters.has(ch.id) ? '▾' : '▸'}
            </span>
          </button>
          {openChapters.has(ch.id) &&
            ch.pages.map((p) => (
              <button
                key={p.id}
                onClick={() => onSelect(p.id)}
                className={`w-full flex items-center gap-2 pl-9 pr-3 py-2 text-left text-xs transition-colors border-l-2 ${
                  p.id === activePageId
                    ? 'border-blue-500 bg-blue-950/40 text-blue-300 font-semibold'
                    : 'border-transparent text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                }`}
              >
                <span className="flex-1">{p.title}</span>
                <span className={`text-[9px] px-1.5 py-0.5 rounded uppercase ${KIND_BADGE[p.kind]}`}>
                  {p.kind}
                </span>
              </button>
            ))}
        </div>
      ))}
    </div>
  )
}
