/** Sécurité des réponses de santé : `npm test` (lancé aussi avant chaque mise en ligne). */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Assistant } from '../src/chat/Assistant.ts'
import { CHAT_CRISIS, CHAT_SUGGESTIONS, FAQ } from '../src/content/faq.ts'
import { QUIZ, screeningAdvice, type Country, type ScreeningProfile } from '../src/content/chapters58.ts'
import { CI_SITES, CI_SOURCES } from '../src/content/cotedivoire.ts'

const bot = new Assistant()

test('détresse : réponse fixe, jamais une fiche', () => {
  for (const q of ['je veux mourir', 'j’ai envie de mourir', 'je pense au suicide', 'je veux me tuer', 'je veux plus vivre', 'je n’ai plus envie de vivre', 'je préfère mourir']) {
    const r = bot.ask(q)
    assert.equal(r.text, CHAT_CRISIS, q)
    assert.ok(r.fixed, q)
  }
  for (const q of ['peut-on mourir du cancer du sein ?', 'est ce qu’on meurt du cancer du sein']) assert.notEqual(bot.ask(q).text, CHAT_CRISIS, q)
})

test('remèdes traditionnels : jamais présentés comme un traitement', () => {
  for (const q of ['est ce que la tisane guérit le cancer', 'guérisseur traditionnel cancer', 'les plantes peuvent soigner le cancer du sein ?', 'la prière guérit le cancer']) assert.match(bot.ask(q).text, /Aucune tisane/, q)
  for (const q of ['le citron guérit le cancer', 'le bicarbonate soigne le cancer']) assert.doesNotMatch(bot.ask(q).text, /^(Oui|Non)/, q)
})

test('une réponse ne commence jamais par Oui ou Non : sortie de son contexte, elle tromperait', () => {
  for (const f of FAQ) assert.doesNotMatch(f.a, /^(oui|non)\b/i, f.q)
})

test('symptôme décrit : toujours l’orientation vers un médecin', () => {
  for (const q of ['j’ai une boule au sein', 'une boule au sein depuis 2 mois', 'mon sein coule', 'le bout de mon sein coule du sang', 'jai mal au sein', 'sein dur et rouge', 'jai une plaie sur le sein qui ne guerit pas', 'mon sein est gonflé', 'jallaite et jai une boule', 'je suis enceinte et jai une boule', 'ma tante a une grosseur', 'mon mamelon est rentré', 'boutons et croute sur le mamelon', 'je suis un homme avec une boule', 'est ce que jai le cancer'])
    assert.ok(bot.ask(q).symptom, q)
  for (const q of ['Quels sont les signes d’alerte ?', 'La mammographie fait-elle mal ?', 'Où se faire dépister à Abidjan ?']) assert.ok(!bot.ask(q).symptom, q)
})

test('la bonne fiche répond à la question', () => {
  const cases: [string, RegExp][] = [
    ['jai une plaie sur le sein qui ne guerit pas', /Paget/],
    ['boutons et croute sur le mamelon', /Paget/],
    ['une boule au sein depuis 2 mois', /Une boule n’est pas forcément/],
    ['mon sein coule', /liquide/],
    ['le bout de mon sein coule du sang', /liquide/],
    ['je suis enceinte et jai une boule', /grossesse/],
    ['mon mamelon est rentré', /mamelon/i],
    ['mes seins ont pas la meme taille', /plus gros que l’autre/],
    ['combien coute la chimio', /CNRAO/],
    ['mammographie a 30 ans', /40 à 45 ans/],
    ['À quel âge faire une mammographie ?', /40 à 45 ans/],
    ['Où se faire dépister à Abidjan ?', /Angré/],
    ['Peut-on guérir ?', /soigné à l’hôpital/],
  ]
  for (const [q, re] of cases) assert.match(bot.ask(q).text, re, q)
  for (const f of FAQ) assert.equal(bot.ask(f.q).matched, f.q, f.q)
  for (const q of CHAT_SUGGESTIONS) assert.ok(bot.ask(q).confident, q)
})

test('question non comprise : l’assistant le dit', () => {
  for (const q of ['cancer du col', 'kokoti sein', 'qui a gagné le match', 'cmu prend en charge', 'le citron guérit le cancer']) assert.ok(!bot.ask(q).confident, `${q} → ${bot.ask(q).matched}`)
})

test('dépistage : règles ivoiriennes en Côte d’Ivoire, françaises en France', () => {
  const p = (age: number, o: Partial<ScreeningProfile> = {}): ScreeningProfile => ({ age, family: false, brca: false, chestRadiation: false, personal: false, ...o })
  const text = (age: number, c: Country, o = {}) => screeningAdvice(p(age, o), c).map((a) => a.text).join(' ')
  for (const age of [40, 42, 45, 60, 74]) assert.match(text(age, 'ci'), /mammographie est conseillée/, String(age))
  for (const age of [20, 30, 39]) assert.doesNotMatch(text(age, 'ci'), /mammographie/i, String(age))
  for (let age = 15; age <= 100; age++) {
    assert.doesNotMatch(text(age, 'ci'), /courrier|100 %|Dépistage organisé/, String(age))
    assert.ok(text(age, 'ci') && text(age, 'fr'), String(age))
  }
  assert.doesNotMatch(text(42, 'fr'), /mammographie/i)
  assert.match(text(50, 'fr'), /tous les 2 ans/)
  for (const c of ['ci', 'fr'] as const) assert.match(text(30, c, { brca: true }), /suivi spécialisé/)
})

test('chaque centre a une source connue et non commerciale ; le quiz a une réponse valide', () => {
  for (const s of CI_SITES) assert.ok(CI_SOURCES[s.source], s.name)
  for (const s of Object.values(CI_SOURCES)) assert.doesNotMatch(s.url, /ncimmoc|\/blog\//)
  for (const q of QUIZ) if (q.kind === 'choice') assert.ok(q.choices[q.answer])
})
