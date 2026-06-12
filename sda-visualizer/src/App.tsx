import { useEffect, useMemo, useRef, useState } from 'react'
import type { editor as MonacoEditor } from 'monaco-editor'
import { Sidebar } from './components/Sidebar'
import { CodeEditor } from './components/CodeEditor'
import { Controls } from './components/Controls'
import { Visualizer } from './components/Visualizer'
import { CHAPTERS, SNIPPETS } from './data/chapters'
import type { Page } from './data/chapters'
import { parse } from './engine/parser'
import { run } from './engine/interpreter'
import type { Step } from './engine/types'

const ALL_PAGES: Page[] = CHAPTERS.flatMap((c) => c.pages)

export default function App() {
  const [activePageId, setActivePageId] = useState(ALL_PAGES[0].id)
  const activePage = useMemo(
    () => ALL_PAGES.find((p) => p.id === activePageId)!,
    [activePageId],
  )

  // codul editat per pagină (persistă la navigare)
  const [codeMap, setCodeMap] = useState<Record<string, string>>({})
  const code = codeMap[activePageId] ?? activePage.code

  const [steps, setSteps] = useState<Step[] | null>(null)
  const [stepIndex, setStepIndex] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [ignored, setIgnored] = useState<{ line: number; text: string }[]>([])
  const [theoryOpen, setTheoryOpen] = useState(true)

  const editorRef = useRef<MonacoEditor.IStandaloneCodeEditor | null>(null)

  const currentStep = steps?.[stepIndex] ?? null

  const invalidate = () => {
    setSteps(null)
    setPlaying(false)
    setStepIndex(0)
    setIgnored([])
  }

  const handleCodeChange = (v: string) => {
    setCodeMap((m) => ({ ...m, [activePageId]: v }))
    invalidate()
  }

  const handleSelectPage = (id: string) => {
    setActivePageId(id)
    invalidate()
  }

  const handleRun = () => {
    const result = parse(code)
    setIgnored(result.ignored)
    const newSteps = run(result.instrs)
    setSteps(newSteps.length > 0 ? newSteps : null)
    setStepIndex(0)
    setPlaying(newSteps.length > 1)
  }

  // redare automată
  useEffect(() => {
    if (!playing || !steps) return
    if (stepIndex >= steps.length - 1) {
      setPlaying(false)
      return
    }
    const t = setTimeout(() => setStepIndex((i) => i + 1), 1300 / speed)
    return () => clearTimeout(t)
  }, [playing, stepIndex, steps, speed])

  const insertSnippet = (snippet: string) => {
    const editor = editorRef.current
    if (!editor) return
    const sel = editor.getSelection()
    if (sel) {
      editor.executeEdits('snippet', [{ range: sel, text: snippet }])
      editor.focus()
    }
  }

  return (
    <div className="h-full flex flex-col">
      {/* antet */}
      <header className="flex items-center gap-3 px-4 py-2 bg-gradient-to-r from-slate-950 to-blue-950 border-b border-slate-800 shrink-0">
        <span className="text-lg">🧬</span>
        <h1 className="text-sm font-bold text-blue-300">
          SDA Visualizer
          <span className="font-normal text-slate-500 ml-2">
            — vezi pointerii cu ochii tăi
          </span>
        </h1>
        <span className="ml-auto text-[11px] text-slate-500">{activePage.title}</span>
      </header>

      <div className="flex flex-1 min-h-0">
        <Sidebar activePageId={activePageId} onSelect={handleSelectPage} />

        {/* coloana stângă: teorie + editor */}
        <div className="flex flex-col min-w-0 border-r border-slate-800" style={{ width: '42%' }}>
          {/* teorie */}
          <div className={`shrink-0 border-b border-slate-800 bg-slate-950/60 ${theoryOpen ? 'max-h-[42%]' : ''} flex flex-col`}>
            <button
              onClick={() => setTheoryOpen((o) => !o)}
              className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-900 text-left"
            >
              <span>📖</span> Teorie & indicații
              <span className="ml-auto text-slate-600">{theoryOpen ? '▾' : '▸'}</span>
            </button>
            {theoryOpen && (
              <div
                className="theory-content overflow-y-auto px-4 pb-3"
                dangerouslySetInnerHTML={{ __html: activePage.theoryHtml }}
              />
            )}
          </div>

          {/* editor */}
          <div className="flex-1 min-h-0">
            <CodeEditor
              code={code}
              onChange={handleCodeChange}
              currentLine={currentStep?.line ?? null}
              onEditorReady={(e) => (editorRef.current = e)}
            />
          </div>

          {/* șabloane de cod */}
          <div className="flex items-center gap-1.5 px-2 py-1.5 bg-slate-950 border-t border-slate-800 overflow-x-auto shrink-0">
            <span className="text-[10px] uppercase tracking-wide text-slate-600 shrink-0 mr-1">
              Șabloane
            </span>
            {SNIPPETS.map((s) => (
              <button
                key={s.label}
                onClick={() => insertSnippet(s.code)}
                className="shrink-0 px-2 py-1 rounded bg-slate-900 border border-slate-700 text-[11px] text-slate-300 hover:border-blue-600 hover:text-blue-300 transition-colors"
                title={s.code}
              >
                {s.label}
              </button>
            ))}
          </div>

          <Controls
            hasSteps={steps !== null}
            playing={playing}
            stepIndex={stepIndex}
            totalSteps={steps?.length ?? 0}
            speed={speed}
            onRun={handleRun}
            onReset={() => {
              setStepIndex(0)
              setPlaying(false)
            }}
            onPlayPause={() => {
              if (steps && stepIndex >= steps.length - 1) setStepIndex(0)
              setPlaying((p) => !p)
            }}
            onStepBack={() => {
              setPlaying(false)
              setStepIndex((i) => Math.max(0, i - 1))
            }}
            onStepForward={() => {
              setPlaying(false)
              setStepIndex((i) => Math.min((steps?.length ?? 1) - 1, i + 1))
            }}
            onSpeedChange={setSpeed}
          />
        </div>

        {/* coloana dreaptă: vizualizare + consolă */}
        <div className="flex-1 flex flex-col min-w-0">
          <div className="flex-1 min-h-0">
            <Visualizer step={currentStep} flashKey={stepIndex} />
          </div>
          <ConsolePanel steps={steps} stepIndex={stepIndex} ignored={ignored} />
        </div>
      </div>
    </div>
  )
}

function ConsolePanel({
  steps,
  stepIndex,
  ignored,
}: {
  steps: Step[] | null
  stepIndex: number
  ignored: { line: number; text: string }[]
}) {
  const listRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
  }, [stepIndex, steps])

  const current = steps?.[stepIndex]

  return (
    <div className="h-44 shrink-0 border-t border-slate-800 bg-slate-950 flex flex-col">
      <div className="px-3 py-1.5 text-[10px] uppercase tracking-wider text-slate-600 border-b border-slate-900 flex items-center gap-2">
        <span>🖥 Consolă de execuție</span>
        {ignored.length > 0 && (
          <span className="text-amber-600 normal-case tracking-normal">
            ({ignored.length} {ignored.length === 1 ? 'linie ignorată' : 'linii ignorate'}:{' '}
            {ignored.map((i) => i.line).join(', ')} — în afara subsetului didactic)
          </span>
        )}
      </div>
      <div ref={listRef} className="flex-1 overflow-y-auto px-3 py-2 font-mono text-[11.5px] leading-relaxed">
        {!steps && (
          <div className="text-slate-600">
            » Apasă <span className="text-emerald-500">▶ Rulează</span> pentru a porni execuția pas cu pas...
          </div>
        )}
        {steps?.slice(0, stepIndex + 1).map((s, i) => (
          <div
            key={i}
            className={
              i === stepIndex
                ? s.error
                  ? 'text-red-400 font-bold'
                  : 'text-blue-300 font-bold'
                : 'text-slate-500'
            }
          >
            <span className="text-slate-700">[linia {s.line}]</span> {s.description}
          </div>
        ))}
        {current?.warning && !current.error && (
          <div className="mt-1 text-amber-400 bg-amber-950/40 border border-amber-900 rounded px-2 py-1">
            {current.warning}
          </div>
        )}
      </div>
    </div>
  )
}
