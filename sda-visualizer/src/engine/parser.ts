import type { Instr, ParseResult, PtrExpr, RValue } from './types'

/**
 * Parser simplificat pentru un subset didactic de C:
 *  - declarații de pointeri la structuri:  Nod *p;   Nod *p = malloc(...);
 *  - alocări:                              p = (Nod*)malloc(sizeof(Nod));
 *  - atribuiri de câmpuri:                 p->val = 5;   p->urm = q;   p->urm->val = 3;
 *  - atribuiri de pointeri:                p = q;   p = q->urm;   p = NULL;
 *  - eliberare:                            free(p);   free(p->urm);
 * Restul (struct, #include, main, printf, bucle) este ignorat, cu raportare.
 */
export function parse(source: string): ParseResult {
  const instrs: Instr[] = []
  const ignored: { line: number; text: string }[] = []

  // Eliminăm comentariile bloc păstrând numărul de linii
  const noBlockComments = source.replace(/\/\*[\s\S]*?\*\//g, (m) =>
    m.replace(/[^\n]/g, ' '),
  )
  const lines = noBlockComments.split('\n')

  let structDepth = 0 // suntem în interiorul unei definiții struct?

  for (let i = 0; i < lines.length; i++) {
    const lineNo = i + 1
    let text = lines[i].replace(/\/\/.*$/, '').trim()
    if (!text) continue

    // Definiții de structuri — le sărim (pot fi pe mai multe linii)
    if (structDepth > 0) {
      structDepth += count(text, '{') - count(text, '}')
      continue
    }
    if (/^(typedef\s+)?struct\b/.test(text) && !/->/.test(text)) {
      structDepth = count(text, '{') - count(text, '}')
      if (structDepth < 0) structDepth = 0
      // "struct Nod *p = ..." e declarație, nu definiție
      if (text.includes('{') || /struct\s+\w+\s*;?\s*$/.test(text)) continue
    }

    // Zgomot sintactic acceptat în tăcere
    if (/^#/.test(text)) continue
    if (/^(int|void)\s+main\b/.test(text)) continue
    if (/^[{}]+;?$/.test(text)) continue
    if (/^return\b/.test(text)) continue

    text = text.replace(/;+$/, '').trim()
    if (!text) continue

    const instr = parseStatement(text, lineNo)
    if (instr) {
      instrs.push(instr)
    } else {
      ignored.push({ line: lineNo, text })
    }
  }

  return { instrs, ignored }
}

function count(s: string, ch: string): number {
  let n = 0
  for (const c of s) if (c === ch) n++
  return n
}

function parseStatement(text: string, line: number): Instr | null {
  // free(expr)
  const freeMatch = text.match(/^free\s*\(\s*(.+?)\s*\)$/)
  if (freeMatch) {
    const target = parsePtrExpr(freeMatch[1])
    return target ? { kind: 'free', line, target } : null
  }

  // Declarație:  [struct] Tip *nume [= init]
  const declMatch = text.match(
    /^(?:struct\s+)?[A-Za-z_]\w*\s*\*+\s*([A-Za-z_]\w*)\s*(?:=\s*(.+))?$/,
  )
  if (declMatch && !text.includes('->')) {
    const name = declMatch[1]
    const init = declMatch[2] ? parseRValue(declMatch[2]) : null
    if (declMatch[2] && !init) return null
    return { kind: 'decl', line, name, init }
  }

  // Atribuire:  lvalue = rvalue
  const eq = splitAssign(text)
  if (eq) {
    const target = parsePtrExpr(eq[0])
    const value = parseRValue(eq[1])
    if (target && value) return { kind: 'assign', line, target, value }
  }

  return null
}

/** Desparte la primul "=" care nu face parte din "==", "!=", "<=", ">=". */
function splitAssign(text: string): [string, string] | null {
  for (let i = 0; i < text.length; i++) {
    if (text[i] !== '=') continue
    if (text[i + 1] === '=') { i++; continue }
    if (i > 0 && '!<>='.includes(text[i - 1])) continue
    return [text.slice(0, i).trim(), text.slice(i + 1).trim()]
  }
  return null
}

function parsePtrExpr(text: string): PtrExpr | null {
  const m = text.trim().match(/^([A-Za-z_]\w*)((?:\s*->\s*[A-Za-z_]\w*)*)$/)
  if (!m) return null
  const path = m[2]
    ? m[2].split('->').map((s) => s.trim()).filter(Boolean)
    : []
  return { base: m[1], path }
}

function parseRValue(text: string): RValue | null {
  const t = text.trim()
  if (/\bmalloc\s*\(/.test(t) || /\bcalloc\s*\(/.test(t)) return { type: 'malloc' }
  if (/^(NULL|nullptr)$/i.test(t)) return { type: 'null' }
  const num = t.match(/^-?\d+$/)
  if (num) return { type: 'num', value: parseInt(t, 10) }
  const expr = parsePtrExpr(t)
  if (expr) return { type: 'expr', expr }
  return null
}
