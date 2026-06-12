interface Props {
  hasSteps: boolean
  playing: boolean
  stepIndex: number
  totalSteps: number
  speed: number
  onRun: () => void
  onReset: () => void
  onPlayPause: () => void
  onStepBack: () => void
  onStepForward: () => void
  onSpeedChange: (s: number) => void
}

const btn =
  'px-2.5 py-1.5 rounded-md text-sm font-semibold transition-colors disabled:opacity-30 disabled:cursor-not-allowed'

export function Controls(props: Props) {
  const {
    hasSteps, playing, stepIndex, totalSteps, speed,
    onRun, onReset, onPlayPause, onStepBack, onStepForward, onSpeedChange,
  } = props

  return (
    <div className="flex items-center gap-2 px-3 py-2 bg-slate-900 border-t border-slate-800 flex-wrap">
      <button
        onClick={onRun}
        className={`${btn} bg-emerald-700 hover:bg-emerald-600 text-white`}
        title="Compilează și pornește vizualizarea"
      >
        ▶ Rulează
      </button>

      <div className="w-px h-6 bg-slate-700 mx-1" />

      <button onClick={onStepBack} disabled={!hasSteps || stepIndex <= 0}
        className={`${btn} bg-slate-800 hover:bg-slate-700 text-slate-200`}
        title="Pas înapoi">
        |◀
      </button>
      <button onClick={onPlayPause} disabled={!hasSteps}
        className={`${btn} bg-blue-700 hover:bg-blue-600 text-white min-w-[44px]`}
        title={playing ? 'Pauză' : 'Redare automată'}>
        {playing ? '⏸' : '▶'}
      </button>
      <button onClick={onStepForward} disabled={!hasSteps || stepIndex >= totalSteps - 1}
        className={`${btn} bg-slate-800 hover:bg-slate-700 text-slate-200`}
        title="Pas înainte">
        ▶|
      </button>
      <button onClick={onReset} disabled={!hasSteps}
        className={`${btn} bg-slate-800 hover:bg-slate-700 text-slate-200`}
        title="Înapoi la început">
        ⟲
      </button>

      <span className="text-xs text-slate-400 font-mono min-w-[70px] text-center">
        {hasSteps ? `Pas ${stepIndex + 1}/${totalSteps}` : '— / —'}
      </span>

      <div className="flex items-center gap-2 ml-auto">
        <span className="text-xs text-slate-500">Viteză</span>
        <input
          type="range" min={0.25} max={3} step={0.25} value={speed}
          onChange={(e) => onSpeedChange(parseFloat(e.target.value))}
          className="w-24 accent-blue-500"
        />
        <span className="text-xs text-blue-400 font-mono w-10">{speed.toFixed(2)}x</span>
      </div>
    </div>
  )
}
