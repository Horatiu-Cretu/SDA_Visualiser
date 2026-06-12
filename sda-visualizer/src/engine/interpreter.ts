import type { HeapNode, Highlight, Instr, PtrExpr, RValue, Step } from './types'
import { VALUE_FIELDS } from './types'

interface Machine {
  nodes: Map<number, HeapNode>
  vars: Map<string, number | null>
  varOrder: string[]
  nextId: number
}

class ExecError extends Error {}

function addressOf(id: number): string {
  return '0x' + (0x1a4 + id * 0x1c).toString(16).toUpperCase()
}

function exprToStr(e: PtrExpr): string {
  return [e.base, ...e.path].join('->')
}

/**
 * Execută lista de instrucțiuni și produce câte un pas (instantaneu de memorie)
 * pentru fiecare. Execuția se oprește la prima eroare de memorie (segfault,
 * use-after-free, double free), exact ca un program real.
 */
export function run(instrs: Instr[]): Step[] {
  const m: Machine = { nodes: new Map(), vars: new Map(), varOrder: [], nextId: 0 }
  const steps: Step[] = []

  for (const instr of instrs) {
    try {
      const { description, highlight } = execute(m, instr)
      steps.push(snapshot(m, instr.line, description, highlight))
    } catch (err) {
      if (err instanceof ExecError) {
        const s = snapshot(m, instr.line, err.message, { kind: 'error' })
        s.error = err.message
        steps.push(s)
        break
      }
      throw err
    }
  }
  return steps
}

function execute(m: Machine, instr: Instr): { description: string; highlight: Highlight } {
  switch (instr.kind) {
    case 'decl': {
      if (!m.varOrder.includes(instr.name)) m.varOrder.push(instr.name)
      if (!instr.init) {
        m.vars.set(instr.name, null)
        return {
          description: `Se declară pointerul «${instr.name}» (inițializat cu NULL pentru siguranță).`,
          highlight: { kind: 'assign', varName: instr.name },
        }
      }
      return assignTo(m, { base: instr.name, path: [] }, instr.init, true)
    }
    case 'assign':
      return assignTo(m, instr.target, instr.value, false)
    case 'free': {
      const id = resolvePointer(m, instr.target)
      if (id === null) {
        return {
          description: `free(${exprToStr(instr.target)}): pointerul este NULL — free(NULL) nu are niciun efect.`,
          highlight: { kind: 'free' },
        }
      }
      const node = m.nodes.get(id)!
      if (node.freed) {
        throw new ExecError(
          `💥 DOUBLE FREE: memoria de la ${node.address} a fost deja eliberată! Programul se oprește (comportament nedefinit).`,
        )
      }
      node.freed = true
      return {
        description: `free(${exprToStr(instr.target)}): memoria de la ${node.address} este returnată sistemului. Atenție la pointerii care încă indică spre ea!`,
        highlight: { kind: 'free', nodeId: id },
      }
    }
  }
}

function assignTo(
  m: Machine,
  target: PtrExpr,
  value: RValue,
  isDecl: boolean,
): { description: string; highlight: Highlight } {
  // ----- ținta este o variabilă simplă: p = ... -----
  if (target.path.length === 0) {
    const name = target.base
    if (!m.varOrder.includes(name)) m.varOrder.push(name)

    if (value.type === 'malloc') {
      const node = allocate(m)
      m.vars.set(name, node.id)
      return {
        description: `malloc: se alocă un bloc nou de memorie la adresa ${node.address}, iar «${name}» primește această adresă.`,
        highlight: { kind: 'alloc', nodeId: node.id, varName: name },
      }
    }
    if (value.type === 'null') {
      m.vars.set(name, null)
      return {
        description: isDecl
          ? `Se declară pointerul «${name}» și se inițializează cu NULL.`
          : `«${name}» devine NULL (nu mai indică spre niciun nod).`,
        highlight: { kind: 'assign', varName: name },
      }
    }
    if (value.type === 'num') {
      throw new ExecError(
        `💥 EROARE DE TIP: «${name}» este un pointer — nu i se poate atribui direct numărul ${value.value}.`,
      )
    }
    // value.type === 'expr'
    const resolved = resolveRValue(m, value.expr)
    if (resolved.kind === 'int') {
      throw new ExecError(
        `💥 EROARE DE TIP: «${name}» este un pointer, dar ${exprToStr(value.expr)} este o valoare întreagă.`,
      )
    }
    m.vars.set(name, resolved.id)
    const where =
      resolved.id === null ? 'NULL' : `adresa ${m.nodes.get(resolved.id)!.address}`
    return {
      description: `«${name}» ← ${exprToStr(value.expr)}: acum «${name}» indică spre ${where}.`,
      highlight: { kind: 'assign', varName: name, nodeId: resolved.id ?? undefined },
    }
  }

  // ----- ținta este un câmp: p->urm = ..., p->val = ... -----
  const field = target.path[target.path.length - 1]
  const ownerExpr: PtrExpr = { base: target.base, path: target.path.slice(0, -1) }
  const ownerId = resolvePointer(m, ownerExpr)
  if (ownerId === null) {
    throw new ExecError(
      `💥 SEGMENTATION FAULT: ${exprToStr(ownerExpr)} este NULL — nu există niciun nod la care să accesăm câmpul «${field}».`,
    )
  }
  const owner = m.nodes.get(ownerId)!
  guardNotFreed(owner, ownerExpr)

  if (value.type === 'num') {
    owner.value = value.value
    return {
      description: `${exprToStr(target)} ← ${value.value}: câmpul de date al nodului ${owner.address} primește valoarea ${value.value}.`,
      highlight: { kind: 'value', nodeId: ownerId, field },
    }
  }
  if (value.type === 'null') {
    owner.pointers[field] = null
    return {
      description: `${exprToStr(target)} ← NULL: legătura «${field}» a nodului ${owner.address} este tăiată.`,
      highlight: { kind: 'pointer', nodeId: ownerId, field },
    }
  }
  if (value.type === 'malloc') {
    const node = allocate(m)
    owner.pointers[field] = node.id
    return {
      description: `malloc: se alocă un nod nou la ${node.address}, legat direct prin ${exprToStr(target)}.`,
      highlight: { kind: 'alloc', nodeId: node.id },
    }
  }
  // expr
  const resolved = resolveRValue(m, value.expr)
  if (resolved.kind === 'int') {
    owner.value = resolved.value
    return {
      description: `${exprToStr(target)} ← ${exprToStr(value.expr)} (= ${resolved.value}).`,
      highlight: { kind: 'value', nodeId: ownerId, field },
    }
  }
  owner.pointers[field] = resolved.id
  const where =
    resolved.id === null ? 'NULL' : `nodul ${m.nodes.get(resolved.id)!.address}`
  return {
    description: `${exprToStr(target)} ← ${exprToStr(value.expr)}: se creează legătura de la ${owner.address} spre ${where}.`,
    highlight: { kind: 'pointer', nodeId: ownerId, field },
  }
}

function allocate(m: Machine): HeapNode {
  const id = m.nextId++
  const node: HeapNode = {
    id,
    address: addressOf(id),
    value: null,
    pointers: {},
    freed: false,
  }
  m.nodes.set(id, node)
  return node
}

/** Rezolvă o expresie care trebuie să fie un pointer (id de nod sau null). */
function resolvePointer(m: Machine, expr: PtrExpr): number | null {
  const r = resolveRValue(m, expr)
  if (r.kind === 'int') {
    throw new ExecError(
      `💥 EROARE DE TIP: ${exprToStr(expr)} este o valoare întreagă, nu un pointer.`,
    )
  }
  return r.id
}

function resolveRValue(
  m: Machine,
  expr: PtrExpr,
): { kind: 'ptr'; id: number | null } | { kind: 'int'; value: number } {
  if (!m.vars.has(expr.base)) {
    throw new ExecError(
      `💥 EROARE: variabila «${expr.base}» nu a fost declarată înainte de utilizare.`,
    )
  }
  let currentId: number | null = m.vars.get(expr.base) ?? null

  for (let i = 0; i < expr.path.length; i++) {
    const field = expr.path[i]
    const sofar: PtrExpr = { base: expr.base, path: expr.path.slice(0, i) }
    if (currentId === null) {
      throw new ExecError(
        `💥 SEGMENTATION FAULT: ${exprToStr(sofar)} este NULL — nu putem citi câmpul «${field}» dintr-un pointer NULL.`,
      )
    }
    const node = m.nodes.get(currentId)!
    guardNotFreed(node, sofar)

    const isLast = i === expr.path.length - 1
    if (isLast && VALUE_FIELDS.has(field)) {
      if (node.value === null) {
        throw new ExecError(
          `💥 EROARE: câmpul de date al nodului ${node.address} este citit înainte de a fi inițializat.`,
        )
      }
      return { kind: 'int', value: node.value }
    }
    if (!(field in node.pointers)) {
      throw new ExecError(
        `💥 EROARE: câmpul «${field}» al nodului ${node.address} este citit înainte de a fi inițializat (pointer cu valoare necunoscută = pericol!).`,
      )
    }
    currentId = node.pointers[field]
  }
  return { kind: 'ptr', id: currentId }
}

function guardNotFreed(node: HeapNode, expr: PtrExpr): void {
  if (node.freed) {
    throw new ExecError(
      `💥 USE-AFTER-FREE: ${exprToStr(expr)} indică spre memoria de la ${node.address}, care a fost deja eliberată cu free()!`,
    )
  }
}

/* ----- instantanee + analiză (leak / dangling) ----- */

function snapshot(m: Machine, line: number, description: string, highlight?: Highlight): Step {
  const vars: Record<string, number | null> = {}
  for (const [k, v] of m.vars) vars[k] = v

  const reachable = new Set<number>()
  const queue: number[] = []
  for (const v of m.vars.values()) {
    if (v !== null && m.nodes.get(v) && !m.nodes.get(v)!.freed) queue.push(v)
  }
  while (queue.length) {
    const id = queue.pop()!
    if (reachable.has(id)) continue
    reachable.add(id)
    const node = m.nodes.get(id)!
    for (const t of Object.values(node.pointers)) {
      if (t !== null && m.nodes.has(t) && !m.nodes.get(t)!.freed) queue.push(t)
    }
  }

  const leakedIds: number[] = []
  for (const node of m.nodes.values()) {
    if (!node.freed && !reachable.has(node.id)) leakedIds.push(node.id)
  }

  const danglingVars: string[] = []
  for (const [name, target] of m.vars) {
    if (target !== null && m.nodes.get(target)?.freed) danglingVars.push(name)
  }

  let warning: string | undefined
  if (leakedIds.length > 0) {
    const addrs = leakedIds.map((id) => m.nodes.get(id)!.address).join(', ')
    warning = `⚠ MEMORY LEAK: ${leakedIds.length === 1 ? 'nodul' : 'nodurile'} ${addrs} nu mai ${leakedIds.length === 1 ? 'poate' : 'pot'} fi accesat${leakedIds.length === 1 ? '' : 'e'} de nicio variabilă, dar ocupă memorie în continuare!`
  } else if (danglingVars.length > 0) {
    warning = `⚠ DANGLING POINTER: ${danglingVars.map((v) => `«${v}»`).join(', ')} ${danglingVars.length === 1 ? 'indică' : 'indică'} spre memorie deja eliberată. Setează-${danglingVars.length === 1 ? 'l' : 'i'} pe NULL!`
  }

  return {
    line,
    description,
    nodes: [...m.nodes.values()].map((n) => ({ ...n, pointers: { ...n.pointers } })),
    vars,
    varOrder: [...m.varOrder],
    highlight,
    warning,
    leakedIds,
    danglingVars,
  }
}
