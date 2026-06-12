# SDA Visualizer 🧬

Platformă web interactivă pentru predarea Structurilor de Date și Algoritmilor:
teorie + editor de cod C (Monaco) + vizualizare animată a memoriei, pas cu pas.

## Pornire

```bash
npm install
npm run dev
```

Apoi deschide http://localhost:5173

Pentru versiunea de producție: `npm run build` (rezultatul în `dist/`).

## Ce face

- **Sidebar** cu capitole: Pointeri & Memorie, Liste simplu/dublu înlănțuite, Stive & Cozi, Playground liber. Fiecare pagină are teorie + cod inițial.
- **Editor Monaco** cu syntax highlighting C; linia aflată în execuție este evidențiată.
- **Motor de execuție** (parser + interpretor pentru un subset didactic de C):
  - declarații de pointeri: `Nod *p;`, `Nod *p = NULL;`
  - alocări: `p = (Nod*)malloc(sizeof(Nod));`
  - câmpuri: `p->val = 5;`, `p->urm = q;`, `p->urm->val = 3;`
  - eliberare: `free(p);`
- **Vizualizare animată** (Framer Motion): noduri cu adresă fictivă + casetă de valoare + casete pointer, săgeți animate între noduri, chip-uri pentru variabile.
- **Detecție de erori didactice**, exact ca în viața reală:
  - 💥 NULL dereference, use-after-free, double free → execuția se oprește cu explicație
  - ⚠ memory leak → nodurile inaccesibile devin gri și „plutesc" în zona de memorie pierdută
  - ☠ dangling pointers → marcate cu roșu în stiva de variabile
- **Debugger vizual**: Rulează, Play/Pauză, pas înainte/înapoi, reset, slider de viteză (0.25x–3x).
- **Șabloane de cod** inserabile direct în editor.

## Limitări (intenționate, deocamdată)

Buclele (`for`/`while`), `if` și funcțiile nu sunt interpretate — instrucțiunile
rulează secvențial. Liniile nerecunoscute sunt raportate sub consolă, nu rupte.

## Stack

React 19 + TypeScript (Vite), Tailwind CSS 4, Framer Motion, @monaco-editor/react.

## Structura codului

```
src/
  engine/      parser.ts (C → instrucțiuni), interpreter.ts (instrucțiuni → pași animați)
  data/        chapters.ts (lecții, teorie, snippets)
  components/  Sidebar, CodeEditor (Monaco), Controls, Visualizer (Framer Motion)
  App.tsx      layout-ul pe 3 zone + starea execuției
```
