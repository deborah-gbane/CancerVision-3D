/**
 * Barre de contrôle (bas) + navigation par sections (droite) + en-tête.
 * Les trois interrupteurs de mode sont des boutons aria-pressed combinables.
 */
import { SECTIONS } from '../content/sections'
import { DISCLAIMER } from '../content/layers'
import type { AppState, ModeName } from '../core/Store'
import { $, html } from './dom'

export interface ControlHandlers {
  toggle: (m: ModeName) => void
  explode: (v: number) => void
  pause: () => void
  reset: () => void
  replay: () => void
  reducedMotion: () => void
  skipIntro: () => void
  section: (index: number) => void
  gestures: () => void
  voice: () => void
  tour: () => void
  textSize: () => void
  sound: () => void
  listen: () => void
  classroom: () => void
}

const MODES: { id: ModeName; label: string; key: string }[] = [
  { id: 'cinematic', label: 'Cinématique', key: 'C' },
  { id: 'anatomic', label: 'Anatomique', key: 'A' },
  { id: 'exploded', label: 'Éclatée', key: 'E' },
]

export class Controls {
  readonly bar: HTMLElement
  readonly nav: HTMLElement
  readonly header: HTMLElement
  readonly skip: HTMLElement
  private readonly explode: HTMLInputElement
  private readonly explodeOut: HTMLElement

  constructor(parent: HTMLElement, h: ControlHandlers) {
    this.header = html(`
      <header class="top">
        <div class="brand"><span class="brand-mark" aria-hidden="true"></span>
          <div><strong>CancerVision 3D</strong><span>Imagerie éducative · cancer du sein</span></div>
        </div>
        <button type="button" class="tour-btn" data-act="tour" aria-pressed="false" title="Visite guidée (T)">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z"/></svg><span>Visite guidée</span></button>
        <button type="button" class="tour-btn ghost" data-act="classroom" aria-pressed="false" title="Mode classe : projection, grand texte (P)">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18v11H3zM8 20h8M12 16v4"/></svg><span>Mode classe</span></button>
      </header>`)

    this.bar = html(`
      <div class="glass control-bar" role="toolbar" aria-label="Contrôles de la visualisation">
        <div class="modes" role="group" aria-label="Modes combinables">
          ${MODES.map(
            (m) => `<button type="button" class="mode" data-mode="${m.id}" aria-pressed="false" title="${m.label} (${m.key})">
              <i aria-hidden="true"></i>${m.label}<kbd>${m.key}</kbd></button>`,
          ).join('')}
        </div>
        <label class="explode">
          <span class="mono">Écartement</span>
          <input class="range" type="range" min="0" max="100" value="0" aria-label="Écartement de la vue éclatée" />
          <output class="mono">0%</output>
        </label>
        <div class="tools">
          <button type="button" class="icon" data-act="pause" aria-pressed="false" title="Pause / reprise (Espace)" aria-label="Pause">
            <svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg></button>
          <button type="button" class="icon" data-act="reset" title="Recentrer la vue (R)" aria-label="Recentrer la vue">
            <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/></svg></button>
          <button type="button" class="icon" data-act="replay" title="Rejouer l'intro" aria-label="Rejouer l'intro">
            <svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4"/></svg></button>
          <button type="button" class="icon" data-act="voice" aria-pressed="false" title="Voix off (V)" aria-label="Voix off">
            <svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/></svg></button>
          <button type="button" class="icon" data-act="listen" aria-pressed="false" title="Commandes vocales (L)" aria-label="Commandes vocales">
            <svg viewBox="0 0 24 24"><path d="M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3"/></svg></button>
          <button type="button" class="icon" data-act="sound" aria-pressed="false" title="Ambiance sonore (M)" aria-label="Ambiance sonore">
            <svg viewBox="0 0 24 24"><path d="M9 18V6l10-2v12M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z"/></svg></button>
          <button type="button" class="icon" data-act="text" title="Taille du texte" aria-label="Taille du texte : normale">
            <svg viewBox="0 0 24 24"><path d="M4 18l5-12 5 12M5.8 14h6.4M15 18l3-7 3 7M15.9 16h4.2"/></svg></button>
          <button type="button" class="icon" data-act="motion" aria-pressed="false" title="Réduire les animations" aria-label="Réduire les animations">
            <svg viewBox="0 0 24 24"><path d="M3 12h4l3-7 4 14 3-7h4"/></svg></button>
          <button type="button" class="icon" data-act="gestures" aria-pressed="false" title="Contrôle gestuel par webcam (G)" aria-label="Contrôle gestuel par webcam">
            <svg viewBox="0 0 24 24"><path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12m0-7a1.5 1.5 0 0 1 3 0v7m0-5.5a1.5 1.5 0 0 1 3 0V14a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-2.7L3.6 14a1.5 1.5 0 0 1 2.5-1.7L8 15"/></svg></button>
        </div>
      </div>`)

    this.nav = html(`
      <nav class="section-nav" aria-label="Parcours éducatif">
        <ol>${SECTIONS.map(
          (s) => `<li><button type="button" data-section="${s.index}" aria-label="${s.index}. ${s.title}${s.ready ? '' : ' (bientôt)'}" ${s.ready ? '' : 'data-soon'}>
            <span class="dot"></span><span class="nav-label">${String(s.index).padStart(2, '0')} · ${s.title}${s.ready ? '' : ' · bientôt'}</span></button></li>`,
        ).join('')}</ol>
      </nav>`)

    this.skip = html(`<button type="button" class="skip mono">Passer l'intro <kbd>Échap</kbd></button>`)
    const disclaimer = html(`<p class="disclaimer">${DISCLAIMER}</p>`)

    this.explode = $<HTMLInputElement>(this.bar, '.explode input')
    this.explodeOut = $(this.bar, '.explode output')

    this.bar.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) => b.addEventListener('click', () => h.toggle(b.dataset.mode as ModeName)))
    this.explode.addEventListener('input', () => h.explode(Number(this.explode.value) / 100))
    $(this.bar, '[data-act="pause"]').addEventListener('click', h.pause)
    $(this.bar, '[data-act="reset"]').addEventListener('click', h.reset)
    $(this.bar, '[data-act="replay"]').addEventListener('click', h.replay)
    $(this.bar, '[data-act="motion"]').addEventListener('click', h.reducedMotion)
    $(this.bar, '[data-act="voice"]').addEventListener('click', h.voice)
    $(this.bar, '[data-act="text"]').addEventListener('click', h.textSize)
    $(this.bar, '[data-act="sound"]').addEventListener('click', h.sound)
    $(this.bar, '[data-act="listen"]').addEventListener('click', h.listen)
    $(this.header, '[data-act="classroom"]').addEventListener('click', h.classroom)
    $(this.header, '[data-act="tour"]').addEventListener('click', h.tour)
    const gest = $<HTMLButtonElement>(this.bar, '[data-act="gestures"]')
    if (window.matchMedia('(pointer: coarse)').matches) {
      // mobile / tablette : le tactile remplace les gestes webcam
      gest.disabled = true
      gest.title = 'Gestes webcam désactivés sur écran tactile'
    } else gest.addEventListener('click', h.gestures)
    this.skip.addEventListener('click', h.skipIntro)
    this.nav.querySelectorAll<HTMLButtonElement>('[data-section]').forEach((b) => b.addEventListener('click', () => h.section(Number(b.dataset.section))))

    parent.append(this.header, this.nav, this.bar, this.skip, disclaimer)
  }

  sync(s: Readonly<AppState>, explodeCurrent: number) {
    this.bar.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(s.modes[b.dataset.mode as ModeName])))
    $(this.bar, '[data-act="pause"]').setAttribute('aria-pressed', String(s.paused))
    $(this.bar, '[data-act="motion"]').setAttribute('aria-pressed', String(s.reducedMotion))
    this.nav.querySelectorAll<HTMLButtonElement>('[data-section]').forEach((b) => {
      if (Number(b.dataset.section) === s.section) b.setAttribute('aria-current', 'step')
      else b.removeAttribute('aria-current')
    })
    this.skip.classList.toggle('on', s.intro === 'playing')
    this.setExplodeDisplay(explodeCurrent)
  }

  setVoice(on: boolean, supported: boolean) {
    const b = $<HTMLButtonElement>(this.bar, '[data-act="voice"]')
    b.setAttribute('aria-pressed', String(on))
    b.disabled = !supported
    if (!supported) b.title = 'Synthèse vocale non disponible dans ce navigateur'
  }

  setListen(on: boolean, supported: boolean) {
    const b = $<HTMLButtonElement>(this.bar, '[data-act="listen"]')
    b.setAttribute('aria-pressed', String(on))
    b.disabled = !supported
    if (!supported) b.title = 'Reconnaissance vocale non disponible dans ce navigateur (essayez Chrome ou Edge)'
  }

  setClassroom(on: boolean) {
    $(this.header, '[data-act="classroom"]').setAttribute('aria-pressed', String(on))
  }

  setSound(on: boolean) {
    $(this.bar, '[data-act="sound"]').setAttribute('aria-pressed', String(on))
  }

  setTextSize(label: string) {
    $(this.bar, '[data-act="text"]').setAttribute('aria-label', `Taille du texte : ${label}`)
  }

  setTour(on: boolean) {
    const b = $(this.header, '[data-act="tour"]')
    b.setAttribute('aria-pressed', String(on))
    b.querySelector('span')!.textContent = on ? 'Arrêter la visite' : 'Visite guidée'
  }

  setGestures(on: boolean) {
    $(this.bar, '[data-act="gestures"]').setAttribute('aria-pressed', String(on))
  }

  /** Affiche la valeur animée sans casser l'interaction en cours sur le curseur. */
  setExplodeDisplay(v: number) {
    const p = Math.round(v * 100)
    if (document.activeElement !== this.explode) this.explode.value = String(p)
    this.explodeOut.textContent = `${p}%`
  }
}
