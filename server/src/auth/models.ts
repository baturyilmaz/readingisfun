import { getModels, type Api, type Model } from '@mariozechner/pi-ai'

const codexClientVersion = '0.146.1'
const catalogTtl = 5 * 60 * 1000

type CatalogEntry = {
  slug: string
  display_name?: string
  visibility: string
  priority?: number
  context_window?: number
  input_modalities?: string[]
  supported_in_api?: boolean
}

let catalog: { apiKey: string; expiresAt: number; models: Promise<Model<Api>[]> } | undefined

async function fetchCodexModels(apiKey: string): Promise<Model<Api>[]> {
  const template = getModels('openai-codex')[0]
  const tokenPayload = apiKey.split('.')[1]
  if (!tokenPayload) throw new Error('Invalid Codex credentials')
  const { 'https://api.openai.com/auth': auth } = JSON.parse(
    Buffer.from(tokenPayload, 'base64url').toString('utf-8'),
  ) as { 'https://api.openai.com/auth'?: { chatgpt_account_id?: string } }
  if (!auth?.chatgpt_account_id) throw new Error('Codex credentials have no account ID')

  const url = new URL('https://chatgpt.com/backend-api/codex/models')
  url.searchParams.set('client_version', codexClientVersion)
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'chatgpt-account-id': auth.chatgpt_account_id,
      Accept: 'application/json',
    },
    redirect: 'error',
    signal: AbortSignal.timeout(10_000),
  })
  if (!response.ok) throw new Error(`Could not load Codex models (HTTP ${response.status})`)

  const { models } = (await response.json()) as { models: CatalogEntry[] }
  return models
    .filter((model) => model.slug && model.visibility === 'list' && model.supported_in_api !== false)
    .sort((a, b) => (a.priority ?? Infinity) - (b.priority ?? Infinity))
    .map((model) => ({
      ...template,
      id: model.slug,
      name: model.display_name ?? model.slug,
      contextWindow: model.context_window ?? template.contextWindow,
      input: model.input_modalities?.includes('image') ? ['text', 'image'] : ['text'],
    }))
}

export function listModels(provider: string, apiKey?: string): Promise<Model<Api>[]> {
  if (provider !== 'openai-codex') {
    return Promise.resolve(getModels(provider as Parameters<typeof getModels>[0]))
  }
  if (!apiKey) return Promise.reject(new Error('Not authenticated'))
  if (catalog?.apiKey === apiKey && catalog.expiresAt > Date.now()) return catalog.models

  const models = fetchCodexModels(apiKey).catch((error: unknown) => {
    if (catalog?.models === models) catalog = undefined
    throw error
  })
  catalog = { apiKey, models, expiresAt: Date.now() + catalogTtl }
  return models
}

export async function resolveModel(
  provider: string,
  modelId: string,
  apiKey: string,
): Promise<Model<Api> | undefined> {
  return (await listModels(provider, apiKey)).find((model) => model.id === modelId)
}
