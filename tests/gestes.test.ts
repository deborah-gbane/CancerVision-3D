/** Pointer puis plier l'index = clic sur ce qui était visé (et jamais « pause »). */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { GestureController } from '../src/gestures/GestureController.ts'

/** Main de 21 points, index visant (x, y) ; c : 0 = index tendu, 1 = plié vers le pouce. */
function hand(x: number, y: number, c: number) {
  const o = [[0, .36], [-.05, .31], [-.075, .26], [-.07, .2], [-.05 + .04 * c, .16], [-.01, .17], [-.005, .11], [0, .05], [-.01 * c, .13 * c], [.02, .17], [.03, .12], [.03, .17], [.025, .21], [.045, .18], [.055, .14], [.05, .19], [.045, .22], [.07, .2], [.08, .16], [.075, .2], [.07, .23]]
  return o.map(([dx, dy]) => ({ x: x + dx, y: y + dy, z: 0 }))
}

/** Pastilles de 0,04 de large tous les 0,06, à la hauteur 0,5. */
function play(aim: { x: number; y: number } | null) {
  const log: string[] = []
  let key: string | null = null
  const nop = () => {}
  const g = new GestureController({
    rotate: nop, zoom: () => log.push('zoom'), explode: nop, canExplode: () => false, togglePause: () => log.push('pause'), swipe: nop, snap: () => log.push('snap'), close: nop, palpate: nop,
    point: (p) => {
      if (!p) return void (key = null)
      const x = (p.x + 1) / 2, y = (1 - p.y) / 2, i = Math.round((x - 0.2) / 0.06)
      key = Math.abs(y - 0.5) < 0.03 && Math.abs(x - 0.2 - i * 0.06) < 0.02 && i >= 0 && i < 5 ? `p${i}` : null
    },
    getHovered: () => key,
    select: () => log.push(`clic ${key}`),
  })
  g.mapPoint = (x, y) => ({ x, y })
  let t = 10, n = 0
  const frame = (c: number) => {
    const a = aim ?? { x: 0.7, y: 0.2 }
    g.update({ time: (t += 1 / 30), hands: [{ landmarks: hand(a.x + Math.sin(++n * 1.7) * 0.006, a.y + Math.sin(n * 0.9) * 0.006, c), side: 'Right' }] })
  }
  for (let i = 0; i < 20; i++) frame(0)
  for (let c = 0; c <= 1; c += 0.2) frame(c)
  for (let i = 0; i < 25; i++) frame(1) // l'index reste plié un moment
  return log
}

test('chaque pastille visée reçoit un seul clic, sans pause ni zoom', () => {
  for (let i = 0; i < 5; i++) assert.deepEqual(play({ x: 0.2 + i * 0.06, y: 0.5 }), [`clic p${i}`])
})
test('main fermée sans rien viser : pause, comme avant', () => assert.deepEqual(play(null), ['pause']))
