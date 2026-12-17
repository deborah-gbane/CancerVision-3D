/**
 * Exporte tous les textes éducatifs du site dans docs/CONTENU_A_RELIRE.md,
 * sous forme de liste à cocher, pour une relecture par un professionnel de santé.
 * Usage : npm run export:contenu
 */
import { CELLS } from '../src/content/cells.ts'
import { writeFileSync } from 'node:fs'
import { LAYERS, SOURCES, DISCLAIMER } from '../src/content/layers.ts'
import { FORMATION_STEPS } from '../src/content/formation.ts'
import { CANCER_TYPES, RECEPTOR_PROFILES } from '../src/content/types.ts'
import { STAGES, STAGE_DISCLAIMER } from '../src/content/stages.ts'
import { COMPARE_ROWS, SIGNS, SIGNS_NOTE, PALPATION_STEPS, PALPATION_NOTE, RISK_FACTORS, SCREENING, SCREENING_NOTE, QUIZ } from '../src/content/chapters58.ts'
import { GLOSSARY } from '../src/content/glossary.ts'
import { NARRATION } from '../src/content/narration.ts'
import { FAQ, CHAT_CRISIS, CHAT_FALLBACK, CHAT_SYMPTOM_NOTE } from '../src/content/faq.ts'
import { CI_SITES, CI_KEY_FACTS, CI_EMERGENCY } from '../src/content/cotedivoire.ts'
import { CARE_STEPS } from '../src/content/care.ts'

const out: string[] = []
const h = (t: string) => out.push('', `## ${t}`, '')
const item = (label: string, text: string) => out.push(`- [ ] **${label}** — ${text}`)

out.push(
  '# CancerVision 3D — contenus à relire',
  '',
  `Document généré le ${new Date().toLocaleDateString('fr-FR')} à partir du code source (\`npm run export:contenu\`).`,
  'Pour chaque ligne : cocher si exact, sinon annoter la correction. Les textes se modifient dans `src/content/`.',
  '',
  `Mention affichée en permanence : « ${DISCLAIMER} »`,
  '',
  'Sources citées dans le site : ' + SOURCES.map((s) => `${s.name} (${s.url})`).join(', ') + '.',
)

h('Chapitre 1 — Anatomie (src/content/layers.ts)')
for (const l of LAYERS) {
  item(`${l.index}. ${l.name} — rôle`, l.role)
  item(`${l.index}. ${l.name} — à retenir`, l.fact)
}
h('Chapitre 2 — Formation du cancer (src/content/formation.ts)')
for (const s of FORMATION_STEPS) {
  item(`Étape ${s.index}. ${s.title}`, s.text)
  if (s.note) item(`Étape ${s.index} — ${s.note.label}`, s.note.text)
}
h('Chapitre 3 — Types de cancer (src/content/types.ts)')
for (const t of CANCER_TYPES) {
  item(`${t.name} — origine / fréquence`, `${t.origin} · ${t.frequency}`)
  item(`${t.name} — description`, t.text)
  item(`${t.name} — ${t.key.label}`, t.key.text)
}
for (const p of RECEPTOR_PROFILES) item(`Profil ${p.label}`, p.text)
h('Chapitre 4 — Stades (src/content/stages.ts)')
for (const s of STAGES) {
  item(`Stade ${s.roman} (${s.tnm}) — ${s.title}`, s.text)
  if (s.note) item(`Stade ${s.roman} — ${s.note.label}`, s.note.text)
}
item('Avertissement', STAGE_DISCLAIMER)
out.push('', '> Correspondance taille ↔ stade utilisée par l’animation : 0 → 0,4 cm · I → 1,6 cm · II → 3,6 cm · III → 6 cm · IV → 6,5 cm (src/scenes/StageTumor.ts).')
h('Chapitre 5 — Comparaison (src/content/chapters58.ts)')
for (const [k, a, b] of COMPARE_ROWS) item(k, `sain : ${a} · atteint : ${b}`)
h('Chapitre 6 — Signes d’alerte')
for (const s of SIGNS) item(s.title, s.text)
item('Message', SIGNS_NOTE)
h('Chapitre 7 — Prévention et dépistage')
PALPATION_STEPS.forEach((s, i) => item(`Autopalpation ${i + 1}`, s))
item('Autopalpation — note', PALPATION_NOTE)
for (const r of RISK_FACTORS) item(`Facteur : ${r.title}`, r.text)
for (const c of ['ci', 'fr'] as const) for (const s of SCREENING[c]) item(`Dépistage ${c === 'ci' ? 'Côte d’Ivoire' : 'France'} : ${s.title} (${s.from}-${s.to} ans)`, s.text)
item('Dépistage — note', SCREENING_NOTE)
h('Chapitre 8 — Quiz')
QUIZ.forEach((q, i) => {
  const answer = q.kind === 'choice' ? `réponse attendue : « ${q.choices[q.answer]} »` : `structure à désigner : ${q.answer}`
  item(`Q${i + 1}. ${q.prompt}`, `${answer}. Explication : ${q.explain}`)
})
h('Glossaire (src/content/glossary.ts)')
for (const [re, def] of GLOSSARY) item(re.source.replace(/\\/g, '').replace(/\(\?:/g, '(').replace(/\?/g, ''), def)

h('Chapitre 9 — Parcours de soins (src/content/care.ts)')
for (const c of CARE_STEPS) {
  item(c.title, c.text)
  if (c.note) item(`${c.title} — ${c.note.label}`, c.note.text)
}
h('Assistant « Une question ? » (src/content/faq.ts)')
for (const f of FAQ) item(f.q, f.a)
item('Réponse si incertain', CHAT_FALLBACK)
item('Réponse si symptôme décrit', CHAT_SYMPTOM_NOTE)
item('Réponse si détresse', CHAT_CRISIS)
h('Côte d’Ivoire — centres et repères (src/content/cotedivoire.ts) — À VÉRIFIER AVEC LE PNLCa')
for (const f of CI_KEY_FACTS) item('Repère', f)
for (const s of CI_SITES) item(`${s.name} (${s.city})`, s.offer)
item('Urgences', CI_EMERGENCY.map((e) => `${e.label} ${e.number}`).join(' · '))

h('Microscope à cellule — chapitres 2 et 3 (src/content/cells.ts)')
for (const c of Object.values(CELLS)) {
  item(`${c.name} — ${c.tag}`, c.text)
  for (const f of c.features) item(`${c.name} · ${f.label}`, f.text)
}

h('Voix off — script documentaire (src/content/narration.ts)')
const walk = (o: unknown, path: string) => {
  if (typeof o === 'string') {
    if (o) item(path, o)
  } else if (Array.isArray(o)) o.forEach((v, i) => walk(v, `${path}[${i}]`))
  else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) walk(v, path ? `${path}.${k}` : k)
}
walk(NARRATION, '')

writeFileSync(new URL('../docs/CONTENU_A_RELIRE.md', import.meta.url), out.join('\n') + '\n')
console.log(`docs/CONTENU_A_RELIRE.md : ${out.filter((l) => l.startsWith('- [ ]')).length} éléments à relire`)
