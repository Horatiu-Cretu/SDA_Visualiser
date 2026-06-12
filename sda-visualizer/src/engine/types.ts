/** Un nod alocat pe heap. */
export interface HeapNode {
  id: number
  address: string
  /** Valoarea câmpului de date (val/info). null = neinițializat, afișat ca "?" */
  value: number | null
  /** Câmpurile pointer (urm, next, prev, ant...) -> id-ul nodului țintă sau null (NULL). */
  pointers: Record<string, number | null>
  freed: boolean
}

export type HighlightKind = 'alloc' | 'value' | 'pointer' | 'free' | 'assign' | 'error'

export interface Highlight {
  kind: HighlightKind
  nodeId?: number
  field?: string
  varName?: string
}

/** Un pas de execuție: instantaneu complet al memoriei după o instrucțiune. */
export interface Step {
  line: number
  description: string
  nodes: HeapNode[]
  /** numele variabilei pointer -> id nod | null (NULL) */
  vars: Record<string, number | null>
  /** ordinea declarării variabilelor (pentru afișare stabilă) */
  varOrder: string[]
  highlight?: Highlight
  warning?: string
  error?: string
  /** noduri ne-eliberate dar inaccesibile = memory leak */
  leakedIds: number[]
  /** variabile care indică spre noduri eliberate = dangling pointers */
  danglingVars: string[]
}

/* ----- Instrucțiuni produse de parser ----- */

export interface PtrExpr {
  base: string
  path: string[]
}

export type RValue =
  | { type: 'malloc' }
  | { type: 'null' }
  | { type: 'num'; value: number }
  | { type: 'expr'; expr: PtrExpr }

export type Instr =
  | { kind: 'decl'; line: number; name: string; init: RValue | null }
  | { kind: 'assign'; line: number; target: PtrExpr; value: RValue }
  | { kind: 'free'; line: number; target: PtrExpr }

export interface ParseResult {
  instrs: Instr[]
  /** linii cu instrucțiuni nesuportate de subsetul didactic (ignorate) */
  ignored: { line: number; text: string }[]
}

/** Câmpuri considerate "de date" — orice altceva după -> e tratat ca pointer. */
export const VALUE_FIELDS = new Set(['val', 'info', 'data', 'key', 'valoare', 'x', 'nr', 'elem'])
