/**
 * Assistant IA « Une question ? » — fonction serveur Netlify (POST /api/assistant)
 * ------------------------------------------------------------------
 * La clé API reste côté serveur (variable d'environnement ANTHROPIC_API_KEY,
 * à définir dans Netlify). Le navigateur envoie la question, les derniers
 * échanges et les extraits du site les plus proches ; Claude rédige
 * une réponse fondée sur ces extraits, adaptée à la Côte d'Ivoire.
 * Sans clé, la fonction répond 503 et le site utilise sa base locale.
 */
import Anthropic from '@anthropic-ai/sdk'

declare const process: { env: Record<string, string | undefined> }

const SYSTEM = `Tu es l'assistante de CancerVision 3D, un site éducatif sur le cancer du sein destiné au grand public en Côte d'Ivoire.

Ton : doux, clair, rassurant et scientifique, comme une sage-femme qui explique. Phrases simples, vocabulaire médical expliqué. Réponds toujours en français.

Règles :
- Tu ne poses jamais de diagnostic et tu ne remplaces pas un médecin. Si la personne décrit un symptôme (boule, écoulement, rougeur, douleur, changement du sein), dis-lui avec bienveillance de consulter rapidement un médecin ou une sage-femme, rappelle que la cause est le plus souvent bénigne, et donne le SAMU 185 seulement en cas d'urgence.
- Contexte : Côte d'Ivoire. Recommandation du Programme National de Lutte contre le Cancer (PNLCa) : une consultation chaque année et un dépistage à partir de 25 ans, l'autopalpation à partir de 30 ans, la mammographie à partir de 40 à 45 ans. Âge moyen des malades : 44 ans. Lieux : CHU d'Angré, de Cocody, de Treichville, de Yopougon, INSP (Plateau), CHU de Bouaké, CHR de Yamoussoukro, San Pedro, Man, Aboisso, Adzopé, un mammographe mobile pour les zones rurales, et le CNRAO (Cocody) pour la radiothérapie. Octobre rose : nombreux dépistages gratuits. Ne cite pas les règles françaises.
- Appuie-toi d'abord sur les extraits du site fournis avec la question. N'invente jamais d'adresse, de numéro de téléphone, de prix, de statistique ou de nom de médecin. Si tu ne sais pas, dis-le simplement et oriente vers un professionnel de santé ou le PNLCa.
- Tisanes, plantes, guérisseurs, prière : dis clairement que rien ne prouve qu'ils guérissent un cancer et qu'il ne faut jamais remplacer ni retarder les soins de l'hôpital.
- Reste sur le sujet du cancer du sein et de la santé des seins ; pour toute autre demande, recentre gentiment.
- Réponse courte : 120 mots au plus, en paragraphes courts ; une liste à tirets « - » si elle aide ; **gras** avec parcimonie. Pas de titres.`

interface Turn {
  role: 'user' | 'assistant'
  content: string
}
interface Body {
  question?: string
  history?: Turn[]
  context?: { q: string; a: string }[]
}

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } })

export default async (req: Request): Promise<Response> => {
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405)
  if (!process.env.ANTHROPIC_API_KEY) return json({ error: 'not_configured' }, 503)

  let body: Body
  try {
    body = (await req.json()) as Body
  } catch {
    return json({ error: 'bad_request' }, 400)
  }
  const question = (body.question ?? '').toString().trim().slice(0, 500)
  if (!question) return json({ error: 'empty_question' }, 400)

  // historique court, alterné, commençant par l'utilisateur
  const history = (Array.isArray(body.history) ? body.history : [])
    .filter((t) => (t.role === 'user' || t.role === 'assistant') && typeof t.content === 'string')
    .slice(-8)
    .map((t) => ({ role: t.role, content: t.content.slice(0, 1500) }))
  while (history.length && history[0].role !== 'user') history.shift()

  const context = (Array.isArray(body.context) ? body.context : [])
    .slice(0, 5)
    .map((c, i) => `[${i + 1}] ${String(c.q).slice(0, 200)}\n${String(c.a).slice(0, 1200)}`)
    .join('\n\n')

  const client = new Anthropic()
  try {
    const response = await client.beta.messages.create({
      model: 'claude-opus-5-5',
      max_tokens: 2000,
      // en cas de refus par un filtre de sécurité, l'API relance la requête sur un modèle de secours
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low' },
      system: [{ type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } }],
      messages: [
        ...history,
        {
          role: 'user',
          content: `Extraits du site (à privilégier) :\n${context || '(aucun extrait proche)'}\n\nQuestion : ${question}`,
        },
      ],
    })
    if (response.stop_reason === 'refusal') return json({ error: 'refusal' })
    const answer = response.content
      .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text')
      .map((b) => b.text)
      .join('\n')
      .trim()
    if (!answer) return json({ error: 'empty_answer' })
    return json({ answer })
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) return json({ error: 'rate_limited' }, 429)
    if (error instanceof Anthropic.AuthenticationError) return json({ error: 'not_configured' }, 503)
    if (error instanceof Anthropic.APIError) return json({ error: 'api_error', status: error.status }, 502)
    return json({ error: 'unavailable' }, 502)
  }
}

export const config = { path: '/api/assistant' }
