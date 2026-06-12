export type PageKind = 'teorie' | 'ghidat' | 'playground'

export interface Page {
  id: string
  title: string
  kind: PageKind
  theoryHtml: string
  code: string
}

export interface Chapter {
  id: string
  title: string
  icon: string
  pages: Page[]
}

export interface Snippet {
  label: string
  code: string
}

export const SNIPPETS: Snippet[] = [
  {
    label: 'Definiție struct Nod',
    code: `typedef struct Nod {
    int val;
    struct Nod *urm;
} Nod;

`,
  },
  {
    label: 'Alocare nod nou',
    code: `Nod *p = (Nod*)malloc(sizeof(Nod));
p->val = 10;
p->urm = NULL;
`,
  },
  {
    label: 'Legare două noduri',
    code: `p->urm = q;
`,
  },
  {
    label: 'Inserare la început',
    code: `Nod *nou = (Nod*)malloc(sizeof(Nod));
nou->val = 1;
nou->urm = cap;
cap = nou;
`,
  },
  {
    label: 'Ștergere primul nod',
    code: `Nod *temp = cap;
cap = cap->urm;
free(temp);
temp = NULL;
`,
  },
]

const CODE_DEMO_DOUA_NODURI = `// Exercițiu ghidat: două noduri legate
// Apasă "Rulează", apoi avansează pas cu pas (▶|)

typedef struct Nod {
    int val;
    struct Nod *urm;
} Nod;

Nod *p = (Nod*)malloc(sizeof(Nod));
p->val = 5;
p->urm = NULL;

Nod *q = (Nod*)malloc(sizeof(Nod));
q->val = 9;
q->urm = NULL;

// Legăm primul nod de al doilea:
p->urm = q;
`

export const CHAPTERS: Chapter[] = [
  {
    id: 'intro',
    title: 'Pointeri & Memorie',
    icon: '🧭',
    pages: [
      {
        id: 'intro-teorie',
        title: 'Teorie: malloc & free',
        kind: 'teorie',
        theoryHtml: `
<h3>Ce este un pointer?</h3>
<p>Un pointer este o variabilă care nu ține o valoare obișnuită, ci <b>adresa</b> unei zone de memorie. Gândește-te la el ca la un bilețel pe care scrie „comoara e la dulapul 0x1A4”.</p>
<h3>malloc — cererea de memorie</h3>
<p><code>malloc(sizeof(Nod))</code> cere sistemului de operare un bloc de memorie pe <b>heap</b> și returnează adresa lui. Blocul este <b>neinițializat</b>: conține „gunoi”, de aceea în vizualizare valoarea apare ca <code>?</code> până o setezi tu.</p>
<h3>free — returnarea memoriei</h3>
<p><code>free(p)</code> returnează blocul sistemului. Pointerul <code>p</code> însă <b>rămâne cu vechea adresă</b> scrisă în el — devine un „dangling pointer”. Folosirea lui după free este una dintre cele mai periculoase erori din C.</p>
<div class="hint">💡 Încearcă în editor: alocă un nod, dă-i o valoare, apoi eliberează-l. Urmărește animația din dreapta la fiecare pas.</div>
<div class="warn">⚠ Experiment: după <code>free(p)</code>, adaugă <code>p->val = 7;</code> și rulează. Vizualizatorul îți va arăta exact de ce programul „crapă”.</div>`,
        code: `// Primii pași: un singur nod
typedef struct Nod {
    int val;
    struct Nod *urm;
} Nod;

Nod *p = (Nod*)malloc(sizeof(Nod));
p->val = 42;
p->urm = NULL;

free(p);
p = NULL;
`,
      },
      {
        id: 'intro-leak',
        title: 'Exercițiu: Memory Leak',
        kind: 'ghidat',
        theoryHtml: `
<h3>Cum „pierzi” memorie</h3>
<p>Un <b>memory leak</b> apare când nicio variabilă nu mai cunoaște adresa unui bloc alocat. Blocul nu poate fi nici folosit, nici eliberat — ocupă memorie până la finalul programului.</p>
<p>În codul alăturat, <code>p</code> primește un al doilea <code>malloc</code> <b>fără să eliberăm primul bloc</b>. Prima adresă se pierde definitiv.</p>
<div class="hint">💡 Rulează pas cu pas: în momentul celui de-al doilea <code>malloc</code>, primul nod devine gri și „plutește” în zona de memorie pierdută.</div>
<p>Corectează apoi codul: adaugă <code>free(p);</code> înainte de a doua alocare și observă cum dispare avertismentul.</p>`,
        code: `// Atenție: acest cod conține un BUG intenționat!
typedef struct Nod {
    int val;
    struct Nod *urm;
} Nod;

Nod *p = (Nod*)malloc(sizeof(Nod));
p->val = 1;
p->urm = NULL;

// BUG: realocăm fără free → primul nod se pierde
p = (Nod*)malloc(sizeof(Nod));
p->val = 2;
p->urm = NULL;
`,
      },
    ],
  },
  {
    id: 'liste',
    title: 'Liste simplu înlănțuite',
    icon: '🔗',
    pages: [
      {
        id: 'liste-teorie',
        title: 'Teorie',
        kind: 'teorie',
        theoryHtml: `
<h3>Lista simplu înlănțuită</h3>
<p>O listă înlănțuită este o colecție de noduri împrăștiate prin memorie, în care fiecare nod ține <b>valoarea</b> sa și <b>adresa următorului nod</b> (câmpul <code>urm</code>). Ultimul nod are <code>urm = NULL</code> — semnul de „sfârșit de drum”.</p>
<ul>
<li><b>Avantaj:</b> inserarea/ștergerea la început este O(1) — doar mutăm niște săgeți.</li>
<li><b>Dezavantaj:</b> accesul la al k-lea element este O(n) — trebuie să mergem din săgeată în săgeată.</li>
</ul>
<h3>Capul listei</h3>
<p>Singura „intrare” în listă este pointerul <code>cap</code> (head). Dacă îl pierzi, pierzi <b>toată lista</b> — exact ca un lanț de care nu mai ții capătul.</p>
<div class="hint">💡 Codul din editor construiește o listă cu 3 noduri. Rulează-l pas cu pas și urmărește cum se formează lanțul de săgeți.</div>`,
        code: `typedef struct Nod {
    int val;
    struct Nod *urm;
} Nod;

Nod *cap = (Nod*)malloc(sizeof(Nod));
cap->val = 10;

Nod *al2lea = (Nod*)malloc(sizeof(Nod));
al2lea->val = 20;
al2lea->urm = NULL;
cap->urm = al2lea;

Nod *al3lea = (Nod*)malloc(sizeof(Nod));
al3lea->val = 30;
al3lea->urm = NULL;
al2lea->urm = al3lea;
`,
      },
      {
        id: 'liste-ghidat',
        title: 'Exercițiu ghidat: 2 noduri',
        kind: 'ghidat',
        theoryHtml: `
<h3>Pas cu pas: legăm două noduri</h3>
<p>Acesta este exercițiul fundamental. Urmărește în vizualizator:</p>
<ul>
<li><b>malloc</b> → apare un dreptunghi nou cu valoarea <code>?</code> și o adresă fictivă.</li>
<li><b>p->val = 5</b> → caseta de valoare pulsează și primește 5.</li>
<li><b>p->urm = q</b> → se desenează săgeata animată de la <code>p</code> spre <code>q</code>.</li>
</ul>
<div class="hint">💡 Folosește butonul <b>▶| Pas</b> ca să avansezi instrucțiune cu instrucțiune, și slider-ul de viteză dacă animațiile sunt prea rapide.</div>
<p><b>Provocare:</b> adaugă un al treilea nod <code>r</code> cu valoarea 13 și leagă-l după <code>q</code>.</p>`,
        code: CODE_DEMO_DOUA_NODURI,
      },
      {
        id: 'liste-stergere',
        title: 'Exercițiu: ștergerea unui nod',
        kind: 'ghidat',
        theoryHtml: `
<h3>Ștergerea primului nod</h3>
<p>Regula de aur: <b>întâi salvezi, apoi muți, apoi eliberezi</b>.</p>
<ul>
<li><code>temp = cap;</code> — salvăm adresa nodului de șters.</li>
<li><code>cap = cap->urm;</code> — capul „sare” peste nodul vechi.</li>
<li><code>free(temp);</code> — abia acum eliberăm memoria în siguranță.</li>
</ul>
<div class="warn">⚠ Experiment clasic: inversează ordinea (fă întâi <code>free(cap)</code>, apoi încearcă <code>cap = cap->urm</code>). Vizualizatorul îți va arăta eroarea de <b>use-after-free</b>.</div>`,
        code: `typedef struct Nod {
    int val;
    struct Nod *urm;
} Nod;

// Construim lista: 10 -> 20
Nod *cap = (Nod*)malloc(sizeof(Nod));
cap->val = 10;
Nod *b = (Nod*)malloc(sizeof(Nod));
b->val = 20;
b->urm = NULL;
cap->urm = b;

// Ștergem primul nod, corect:
Nod *temp = cap;
cap = cap->urm;
free(temp);
temp = NULL;
`,
      },
    ],
  },
  {
    id: 'duble',
    title: 'Liste dublu înlănțuite',
    icon: '⛓️',
    pages: [
      {
        id: 'duble-teorie',
        title: 'Teorie & demo',
        kind: 'teorie',
        theoryHtml: `
<h3>Lista dublu înlănțuită</h3>
<p>Fiecare nod ține <b>două</b> legături: <code>urm</code> (spre dreapta) și <code>ant</code> (spre stânga). Poți parcurge lista în ambele sensuri, iar ștergerea unui nod din mijloc nu mai cere parcurgerea de la cap.</p>
<p>Prețul plătit: fiecare operație de inserare/ștergere trebuie să întrețină <b>ambele</b> săgeți — de două ori mai multe ocazii de a greși.</p>
<div class="hint">💡 În vizualizator, săgețile <code>urm</code> sunt desenate pe deasupra, iar <code>ant</code> pe dedesubt, cu altă culoare.</div>`,
        code: `typedef struct Nod {
    int val;
    struct Nod *urm;
    struct Nod *ant;
} Nod;

Nod *a = (Nod*)malloc(sizeof(Nod));
a->val = 1;
a->ant = NULL;

Nod *b = (Nod*)malloc(sizeof(Nod));
b->val = 2;
b->urm = NULL;

// Legătura dublă:
a->urm = b;
b->ant = a;
`,
      },
    ],
  },
  {
    id: 'stive',
    title: 'Stive & Cozi',
    icon: '🥞',
    pages: [
      {
        id: 'stive-teorie',
        title: 'Stiva (LIFO)',
        kind: 'teorie',
        theoryHtml: `
<h3>Stiva — Last In, First Out</h3>
<p>O stivă implementată pe listă înlănțuită este pur și simplu o listă în care <b>toate operațiile au loc la cap</b>:</p>
<ul>
<li><b>push(x):</b> nodul nou devine noul vârf — exact „inserare la început”.</li>
<li><b>pop():</b> scoatem vârful — exact „ștergere de la început”.</li>
</ul>
<p>Codul alăturat face două push-uri și un pop. Observă că nodul cu 7 — ultimul intrat — este primul care iese.</p>`,
        code: `typedef struct Nod {
    int val;
    struct Nod *urm;
} Nod;

Nod *varf = NULL;

// push(3)
Nod *n1 = (Nod*)malloc(sizeof(Nod));
n1->val = 3;
n1->urm = varf;
varf = n1;

// push(7)
Nod *n2 = (Nod*)malloc(sizeof(Nod));
n2->val = 7;
n2->urm = varf;
varf = n2;

// pop()
Nod *temp = varf;
varf = varf->urm;
free(temp);
temp = NULL;
`,
      },
    ],
  },
  {
    id: 'playground',
    title: 'Playground liber',
    icon: '🧪',
    pages: [
      {
        id: 'playground-liber',
        title: 'Sandbox',
        kind: 'playground',
        theoryHtml: `
<h3>Mediu liber de experimentare</h3>
<p>Scrie orice cod cu pointeri și structuri — vizualizatorul îl execută pas cu pas. Folosește biblioteca de <b>șabloane</b> de sub editor ca punct de plecare.</p>
<p>Subsetul didactic suportat:</p>
<ul>
<li>declarații de pointeri: <code>Nod *p;</code>, <code>Nod *p = NULL;</code></li>
<li>alocări: <code>p = (Nod*)malloc(sizeof(Nod));</code></li>
<li>câmpuri: <code>p->val = 5;</code>, <code>p->urm = q;</code>, <code>p->urm->val = 3;</code></li>
<li>eliberare: <code>free(p);</code></li>
</ul>
<div class="warn">⚠ Buclele (<code>for</code>/<code>while</code>) și <code>if</code> nu sunt încă suportate — instrucțiunile se execută secvențial. Liniile nerecunoscute sunt listate sub consolă.</div>`,
        code: `// Sandbox — scrie aici orice experiment
typedef struct Nod {
    int val;
    struct Nod *urm;
} Nod;

Nod *p = (Nod*)malloc(sizeof(Nod));
p->val = 1;
p->urm = NULL;
`,
      },
    ],
  },
]
