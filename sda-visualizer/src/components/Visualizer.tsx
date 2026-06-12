import { AnimatePresence, motion } from 'framer-motion'
import type { HeapNode, Step } from '../engine/types'

const RAIL_W = 150
const NODE_W = 150
const NODE_H = 88
const HEADER_H = 24
const NODE_START_X = RAIL_W + 50
const SPACING = 205
const NODE_Y = 150
const LEAK_Y = 330

const PREV_FIELDS = new Set(['ant', 'prev', 'anterior', 'st', 'stanga'])

interface Pos {
  x: number
  y: number
  leaked: boolean
}

interface Props {
  step: Step | null
  /** index-ul pasului — folosit pentru a redeclanșa animațiile de highlight */
  flashKey: number
}

export function Visualizer({ step, flashKey }: Props) {
  if (!step) {
    return (
      <div className="h-full flex items-center justify-center text-slate-600 select-none">
        <div className="text-center">
          <div className="text-5xl mb-3">🧠</div>
          <div className="text-sm">
            Scrie cod în editor și apasă <span className="text-emerald-400 font-semibold">▶ Rulează</span>
            <br />
            pentru a vedea memoria prinzând viață.
          </div>
        </div>
      </div>
    )
  }

  const alive = step.nodes.filter((n) => !n.freed)
  const aliveById = new Map(alive.map((n) => [n.id, n]))
  const leaked = new Set(step.leakedIds)
  const freedIds = new Set(step.nodes.filter((n) => n.freed).map((n) => n.id))

  // --- așezarea nodurilor: urmărim lanțurile pornind de la variabile ---
  const order: number[] = []
  const seen = new Set<number>()
  const visit = (id: number | null) => {
    if (id === null || seen.has(id) || !aliveById.has(id) || leaked.has(id)) return
    seen.add(id)
    order.push(id)
    for (const t of Object.values(aliveById.get(id)!.pointers)) visit(t)
  }
  for (const v of step.varOrder) visit(step.vars[v] ?? null)
  for (const n of alive) if (!seen.has(n.id) && !leaked.has(n.id)) order.push(n.id)

  const positions = new Map<number, Pos>()
  order.forEach((id, i) => {
    positions.set(id, { x: NODE_START_X + i * SPACING, y: NODE_Y, leaked: false })
  })
  ;[...leaked].sort((a, b) => a - b).forEach((id, i) => {
    if (aliveById.has(id)) {
      positions.set(id, { x: NODE_START_X + i * SPACING, y: LEAK_Y, leaked: true })
    }
  })

  // --- variabile: chip deasupra nodului țintă sau în coloana din stânga ---
  const chipsByNode = new Map<number, string[]>()
  const railVars: { name: string; dangling: boolean; freedAddr?: string }[] = []
  for (const name of step.varOrder) {
    const target = step.vars[name]
    if (target === null || target === undefined) {
      railVars.push({ name, dangling: false })
    } else if (!aliveById.has(target)) {
      const freedNode = step.nodes.find((n) => n.id === target)
      railVars.push({ name, dangling: true, freedAddr: freedNode?.address })
    } else {
      if (!chipsByNode.has(target)) chipsByNode.set(target, [])
      chipsByNode.get(target)!.push(name)
    }
  }

  const canvasW = Math.max(950, NODE_START_X + Math.max(order.length, leaked.size) * SPACING + 120)
  const canvasH = 470

  // --- săgețile dintre noduri ---
  const arrows: {
    key: string
    d: string
    color: string
    dangling?: boolean
  }[] = []

  for (const node of alive) {
    const pos = positions.get(node.id)
    if (!pos) continue
    const fields = Object.keys(node.pointers)
    fields.forEach((field, fi) => {
      const target = node.pointers[field]
      const cy = pos.y + HEADER_H + ((fi + 0.5) * (NODE_H - HEADER_H)) / fields.length
      const sx = pos.x + NODE_W - 2
      if (target === null) return
      const isPrev = PREV_FIELDS.has(field)
      const color = isPrev ? '#f472b6' : '#60a5fa'

      const tpos = positions.get(target)
      if (!tpos) {
        // țintă eliberată -> săgeată ruptă, roșie
        arrows.push({
          key: `n${node.id}-${field}-freed`,
          d: `M ${sx} ${cy} C ${sx + 30} ${cy - 20}, ${sx + 45} ${cy - 35}, ${sx + 55} ${cy - 45}`,
          color: '#ef4444',
          dangling: true,
        })
        return
      }
      let ex = tpos.x - 7
      let ey = tpos.y + NODE_H / 2
      let d: string
      if (isPrev || tpos.x < pos.x) {
        // săgeată înapoi sau "ant": arc pe dedesubt
        const dropY = Math.max(pos.y, tpos.y) + NODE_H + 45 + (isPrev ? 14 : 0)
        ex = tpos.x + NODE_W / 2
        ey = tpos.y + NODE_H + 6
        d = `M ${sx} ${cy} C ${sx + 55} ${dropY}, ${ex - 55} ${dropY}, ${ex} ${ey}`
      } else {
        d = `M ${sx} ${cy} C ${sx + 55} ${cy}, ${ex - 55} ${ey}, ${ex} ${ey}`
      }
      arrows.push({ key: `n${node.id}-${field}-${target}`, d, color })
    })
  }

  // săgețile variabilelor (chip -> nod)
  const varArrows: { key: string; d: string }[] = []
  for (const [nodeId, names] of chipsByNode) {
    const pos = positions.get(nodeId)!
    names.forEach((name, i) => {
      const chipX = pos.x + 6 + i * 14
      const chipY = pos.y - 46 - i * 34
      varArrows.push({
        key: `v-${name}-${nodeId}`,
        d: `M ${chipX + 30} ${chipY + 26} C ${chipX + 30} ${chipY + 45}, ${pos.x + 34} ${pos.y - 22}, ${pos.x + 34} ${pos.y - 4}`,
      })
    })
  }

  return (
    <div className="h-full overflow-auto relative bg-[#0d1320]">
      {/* fundal cu puncte, ca o placă de memorie */}
      <div
        className="relative"
        style={{
          width: canvasW,
          height: canvasH,
          backgroundImage: 'radial-gradient(circle, #1e293b 1px, transparent 1px)',
          backgroundSize: '26px 26px',
        }}
      >
        {/* coloana variabilelor NULL / dangling */}
        <div
          className="absolute top-0 left-0 h-full border-r border-dashed border-slate-800 px-2 pt-3"
          style={{ width: RAIL_W }}
        >
          <div className="text-[10px] uppercase tracking-wider text-slate-600 mb-2">
            Variabile (stack)
          </div>
          <AnimatePresence>
            {railVars.map((v) => (
              <motion.div
                key={v.name}
                layout
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                className={`mb-2 px-2 py-1.5 rounded-md text-xs font-mono border ${
                  v.dangling
                    ? 'bg-red-950/60 border-red-700 text-red-300'
                    : 'bg-slate-900 border-slate-700 text-slate-300'
                }`}
              >
                {v.dangling ? (
                  <>
                    <span className="font-bold">{v.name}</span> ⟶ {v.freedAddr}
                    <div className="text-[10px] text-red-400">☠ dangling (eliberat!)</div>
                  </>
                ) : (
                  <>
                    <span className="font-bold">{v.name}</span> ⟶ <span className="text-slate-500">⦸ NULL</span>
                  </>
                )}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        {/* zona de memorie pierdută */}
        <AnimatePresence>
          {step.leakedIds.length > 0 && (
            <motion.div
              key="leak-zone"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute rounded-xl border-2 border-dashed border-slate-700 bg-slate-800/20"
              style={{
                left: NODE_START_X - 25,
                top: LEAK_Y - 38,
                width: Math.max(leaked.size, 1) * SPACING + 20,
                height: NODE_H + 76,
              }}
            >
              <div className="text-[11px] text-slate-500 px-3 py-1.5">
                🕳 Memorie pierdută — inaccesibilă, dar încă ocupată (memory leak)
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* stratul de săgeți */}
        <svg className="absolute inset-0 pointer-events-none" width={canvasW} height={canvasH}>
          <defs>
            <marker id="arr-blue" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#60a5fa" />
            </marker>
            <marker id="arr-pink" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#f472b6" />
            </marker>
            <marker id="arr-gray" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#94a3b8" />
            </marker>
          </defs>
          <AnimatePresence>
            {arrows.map((a) => (
              <motion.path
                key={a.key}
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 1, d: a.d }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.55, ease: 'easeInOut' }}
                d={a.d}
                fill="none"
                stroke={a.color}
                strokeWidth={a.dangling ? 2 : 2.5}
                strokeDasharray={a.dangling ? '5 4' : undefined}
                markerEnd={
                  a.dangling ? undefined : a.color === '#f472b6' ? 'url(#arr-pink)' : 'url(#arr-blue)'
                }
              />
            ))}
            {varArrows.map((a) => (
              <motion.path
                key={a.key}
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 1, d: a.d }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.4 }}
                d={a.d}
                fill="none"
                stroke="#94a3b8"
                strokeWidth={1.6}
                markerEnd="url(#arr-gray)"
              />
            ))}
          </AnimatePresence>
          {/* ✕ la capătul săgeților rupte */}
          {arrows
            .filter((a) => a.dangling)
            .map((a) => {
              const m = a.d.match(/([\d.]+) ([\d.]+)$/)
              if (!m) return null
              return (
                <text key={a.key + '-x'} x={parseFloat(m[1]) + 4} y={parseFloat(m[2])} fill="#ef4444" fontSize="15" fontWeight="bold">
                  ✕
                </text>
              )
            })}
        </svg>

        {/* chip-urile variabilelor care indică spre noduri */}
        <AnimatePresence>
          {[...chipsByNode.entries()].flatMap(([nodeId, names]) =>
            names.map((name, i) => {
              const pos = positions.get(nodeId)!
              return (
                <motion.div
                  key={`chip-${name}`}
                  initial={{ opacity: 0, scale: 0.6 }}
                  animate={{
                    opacity: 1,
                    scale: 1,
                    x: pos.x + 6 + i * 14,
                    y: pos.y - 46 - i * 34,
                  }}
                  exit={{ opacity: 0, scale: 0.6 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 26 }}
                  className="absolute top-0 left-0 px-2.5 py-1 rounded-full bg-slate-800 border border-slate-600 text-xs font-mono font-bold text-amber-300 shadow-lg z-10"
                >
                  {name}
                </motion.div>
              )
            }),
          )}
        </AnimatePresence>

        {/* nodurile */}
        <AnimatePresence>
          {alive.map((node) => {
            const pos = positions.get(node.id)
            if (!pos) return null
            return (
              <NodeBox
                key={node.id}
                node={node}
                pos={pos}
                flashKey={flashKey}
                highlight={step.highlight?.nodeId === node.id ? step.highlight.kind : null}
                freedIds={freedIds}
              />
            )
          })}
        </AnimatePresence>

        {/* banner de eroare */}
        <AnimatePresence>
          {step.error && (
            <motion.div
              key="err"
              initial={{ opacity: 0, y: -16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="absolute top-3 left-1/2 -translate-x-1/2 max-w-[80%] bg-red-950/90 border border-red-600 text-red-200 text-xs px-4 py-2.5 rounded-lg shadow-xl z-20"
            >
              {step.error}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

function NodeBox({
  node,
  pos,
  flashKey,
  highlight,
  freedIds,
}: {
  node: HeapNode
  pos: Pos
  flashKey: number
  highlight: string | null
  freedIds: Set<number>
}) {
  const fields = Object.keys(node.pointers)
  const valueFlash = highlight === 'value'

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.4, y: pos.y - 40, x: pos.x }}
      animate={{
        opacity: 1,
        scale: 1,
        x: pos.x,
        y: pos.y,
        filter: pos.leaked ? 'grayscale(0.9) brightness(0.7)' : 'grayscale(0)',
      }}
      exit={{ opacity: 0, scale: 0.3, rotate: 10, filter: 'blur(6px)' }}
      transition={{ type: 'spring', stiffness: 260, damping: 24 }}
      className={`absolute top-0 left-0 rounded-lg overflow-hidden border-2 shadow-xl ${
        pos.leaked
          ? 'border-slate-600 border-dashed'
          : highlight
            ? 'border-blue-400'
            : 'border-slate-600'
      }`}
      style={{ width: NODE_W, height: NODE_H, background: '#16202f' }}
    >
      {/* antet: adresa */}
      <div
        className="flex items-center justify-between px-2 text-[10px] font-mono bg-slate-800 text-slate-400"
        style={{ height: HEADER_H }}
      >
        <span>Nod</span>
        <span className="text-cyan-400">{node.address}</span>
      </div>

      <div className="flex" style={{ height: NODE_H - HEADER_H - 4 }}>
        {/* caseta de valoare */}
        <motion.div
          key={valueFlash ? `flash-${flashKey}` : 'static'}
          initial={valueFlash ? { backgroundColor: '#2563eb' } : false}
          animate={{ backgroundColor: 'rgba(30,41,59,0)' }}
          transition={{ duration: 0.9 }}
          className="flex-1 flex flex-col items-center justify-center border-r border-slate-700"
        >
          <span className="text-[9px] uppercase tracking-wide text-slate-500">val</span>
          <motion.span
            key={`v-${node.value}`}
            initial={{ scale: 1.6, color: '#93c5fd' }}
            animate={{ scale: 1, color: node.value === null ? '#64748b' : '#f1f5f9' }}
            className="text-xl font-bold font-mono"
          >
            {node.value === null ? '?' : node.value}
          </motion.span>
        </motion.div>

        {/* casetele pointer */}
        <div className="w-14 flex flex-col">
          {fields.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center">
              <span className="text-[9px] text-slate-600">ptr</span>
              <span className="text-slate-600 font-mono text-sm">?</span>
            </div>
          ) : (
            fields.map((f) => {
              const t = node.pointers[f]
              const broken = t !== null && freedIds.has(t)
              return (
                <div
                  key={f}
                  className={`flex-1 flex flex-col items-center justify-center border-b border-slate-700 last:border-b-0 ${
                    broken ? 'bg-red-950/60' : ''
                  }`}
                >
                  <span className={`text-[9px] ${PREV_FIELDS.has(f) ? 'text-pink-400' : 'text-blue-400'}`}>
                    {f}
                  </span>
                  <span className={`text-[10px] font-mono ${broken ? 'text-red-400' : 'text-slate-400'}`}>
                    {t === null ? '⦸' : broken ? '✕' : '•'}
                  </span>
                </div>
              )
            })
          )}
        </div>
      </div>
    </motion.div>
  )
}
