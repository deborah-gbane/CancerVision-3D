/**
 * Voix enregistrée de la narration
 * ------------------------------------------------------------------
 *   node scripts/voice.ts script      → docs/SCRIPT_VOIX.md : texte à enregistrer + nom de fichier attendu
 *   node scripts/voice.ts manifest    → public/audio/narration/manifest.json d'après les fichiers présents
 *   node scripts/voice.ts elevenlabs  → génère les fichiers manquants avec ElevenLabs
 *        (variables : ELEVENLABS_API_KEY, ELEVENLABS_VOICE_ID ; facultatif : ELEVENLABS_MODEL)
 *
 * Enregistrement humain : enregistrer chaque texte de SCRIPT_VOIX.md sous le nom indiqué
 * (mp3 ou m4a) dans public/audio/narration/, puis lancer `manifest`.
 * Si un texte change, son empreinte change : l'ancien fichier n'est plus utilisé.
 */
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { NARRATION } from '../src/content/narration.ts'
import { textKey } from '../src/utils/hash.ts'

const DIR = new URL('../public/audio/narration/', import.meta.url)
const entries: { path: string; text: string; key: string }[] = []
const walk = (o: unknown, path: string) => {
  if (typeof o === 'string') {
    if (o) entries.push({ path, text: o, key: textKey(o) })
  } else if (Array.isArray(o)) o.forEach((v, i) => walk(v, `${path}[${i}]`))
  else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) walk(v, path ? `${path}.${k}` : k)
}
walk(NARRATION, '')

const mode = process.argv[2] ?? 'script'
mkdirSync(DIR, { recursive: true })

function writeManifest() {
  const files = existsSync(DIR) ? readdirSync(DIR) : []
  const manifest: Record<string, string> = {}
  for (const e of entries) {
    const f = files.find((x) => x.startsWith(e.key + '.'))
    if (f) manifest[e.key] = f
  }
  writeFileSync(new URL('manifest.json', DIR), JSON.stringify(manifest, null, 2) + '\n')
  console.log(`manifest : ${Object.keys(manifest).length} / ${entries.length} narrations enregistrées`)
}

if (mode === 'script') {
  const lines = [
    '# Script de la voix off — CancerVision 3D',
    '',
    'Ton : documentaire scientifique, voix douce et posée, débit lent, sourire léger dans la voix.',
    'Laisser une respiration après chaque phrase. Enregistrer chaque bloc dans un fichier séparé,',
    'nommé exactement comme indiqué, dans `public/audio/narration/`, puis lancer `node scripts/voice.ts manifest`.',
    '',
    ...entries.flatMap((e) => [`### \`${e.key}.mp3\` — ${e.path}`, '', e.text, '']),
  ]
  writeFileSync(new URL('../docs/SCRIPT_VOIX.md', import.meta.url), lines.join('\n'))
  console.log(`docs/SCRIPT_VOIX.md : ${entries.length} textes à enregistrer`)
} else if (mode === 'manifest') {
  writeManifest()
} else if (mode === 'elevenlabs') {
  const key = process.env.ELEVENLABS_API_KEY
  const voice = process.env.ELEVENLABS_VOICE_ID
  if (!key || !voice) {
    console.error('Définir ELEVENLABS_API_KEY et ELEVENLABS_VOICE_ID (voix française douce de votre bibliothèque ElevenLabs).')
    process.exit(1)
  }
  const model = process.env.ELEVENLABS_MODEL ?? 'eleven_multilingual_v2'
  for (const e of entries) {
    const out = new URL(`${e.key}.mp3`, DIR)
    if (existsSync(out)) continue
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=mp3_44100_128`, {
      method: 'POST',
      headers: { 'xi-api-key': key, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
      body: JSON.stringify({ text: e.text, model_id: model, voice_settings: { stability: 0.6, similarity_boost: 0.8, style: 0.15, use_speaker_boost: true } }),
    })
    if (!res.ok) {
      console.error(`échec ${e.path} : ${res.status} ${await res.text()}`)
      continue
    }
    writeFileSync(out, Buffer.from(await res.arrayBuffer()))
    console.log(`ok ${e.path}`)
  }
  writeManifest()
} else console.error('mode inconnu : script | manifest | elevenlabs')
