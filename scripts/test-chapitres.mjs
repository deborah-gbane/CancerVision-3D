/**
 * Parcours de tous les chapitres dans un vrai Chrome : aucun ne doit rester bloqué,
 * même si on met en pause, recentre ou clique pendant une transition.
 * Usage : npm run dev -- --port 4198, puis node scripts/test-chapitres.mjs [largeur hauteur]
 */
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const [w = 1366, h = 768] = process.argv.slice(2).map(Number)
const b = await chromium.launch({ channel: 'chrome', args: ['--mute-audio', '--use-angle=metal'] })
const p = await (await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 600, hasTouch: w < 600, serviceWorkers: 'block' })).newPage()
const errors = []
p.on('pageerror', (e) => errors.push(e.message))
await p.goto('http://localhost:4198/')
await p.waitForFunction(() => window.__app?.store?.get('intro') === 'playing', null, { timeout: 60000 })
const state = () => p.evaluate(() => ({ sec: __app.store.get('section'), busy: __app.transitioning || __app.formation.busy || __app.types.busy, paused: __app.store.get('paused') }))
const arrive = async (n) => {
  const t = Date.now()
  for (;;) {
    const s = await state()
    if (s.sec === n && !s.busy) return Date.now() - t
    assert.ok(Date.now() - t < 20000, `chapitre ${n} bloqué : ${JSON.stringify(s)}`)
    await p.waitForTimeout(100)
  }
}
const open = (n) => p.locator(`[data-section="${n}"]:not(.ui)`).first().click()
for (const trouble of ['rien', 'pause avant', 'pause pendant', 'recentrer pendant', 'autre clic pendant'])
  for (const n of [2, 3, 4, 5, 6, 7, 8, 9, 1]) {
    if (trouble === 'pause avant') await p.evaluate(() => __app.store.set({ paused: true }))
    await open(n)
    await p.waitForTimeout(400)
    if (trouble === 'pause pendant') {
      await p.evaluate(() => __app.store.set({ paused: true }))
      await p.waitForTimeout(300)
      await open(n)
    }
    if (trouble === 'recentrer pendant') await p.locator('[data-act="reset"]').click()
    if (trouble === 'autre clic pendant') {
      await open(n === 2 ? 4 : 2)
      await arrive(n === 2 ? 4 : 2)
    } else await arrive(n)
  }
assert.deepEqual(errors, [])
console.log(`${w}×${h} : 9 chapitres × 5 situations, aucun blocage`)
await b.close()
