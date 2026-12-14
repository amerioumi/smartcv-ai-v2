/* Le fournisseur de modèle, derrière une interface : changer de modèle ou de fournisseur ne touche que
   ce dossier. */
import 'server-only';
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { getEnv } from '@/server/env';
import { AiError } from './errors';
import type { Usage } from './pricing';

export type Request = { system: string; content: string; schema: import('zod').ZodType; maxTokens: number; effort: 'low' | 'medium'; simulate: () => unknown };
export type Reply = { raw: unknown; usage: Usage; model: string };
export type Provider = { id: 'mock' | 'claude'; model: string; call: (request: Request) => Promise<Reply> };

const simulator: Provider = {
  id: 'mock',
  model: 'simulateur',
  call: async ({ system, content, simulate }) => {
    const raw = simulate();
    /* Des tokens estimés, pour que la comptabilité se voie sans rien coûter. */
    return { raw, model: 'simulateur', usage: { input: Math.ceil((system.length + content.length) / 3), output: Math.ceil(JSON.stringify(raw).length / 3), cacheRead: 0, cacheWrite: 0 } };
  },
};

function claude(apiKey: string, model: string, baseURL: string): Provider {
  /* Clé et adresse explicites : aucun identifiant ne vient de l'environnement de la machine. */
  const client = new Anthropic({ apiKey, authToken: null, baseURL, maxRetries: 0, timeout: 90_000 });
  return {
    id: 'claude',
    model,
    async call({ system, content, schema, maxTokens, effort }) {
      const send = () => client.beta.messages.create({
          model,
          max_tokens: maxTokens,
          system,
          messages: [{ role: 'user', content }],
          output_config: { effort, format: betaZodOutputFormat(schema) },
          /* Si le modèle refuse, le service réessaie avec un modèle de repli, facturé à son propre tarif. */
          ...(model === 'claude-haiku-5-5' ? {} : { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const }),
        });
      let response;
      try {
        /* Aucune reprise automatique après un délai dépassé ou une coupure : la demande a pu être traitée,
           et serait facturée deux fois. Seul un refus d'entrée (trop de demandes, surcharge) est retenté. */
        response = await send().catch(async (error: unknown) => {
          if (!(error instanceof Anthropic.APIError && (error.status === 429 || error.status === 529))) throw error;
          await new Promise((done) => setTimeout(done, 1500));
          return send();
        });
      } catch (error) {
        if (error instanceof Anthropic.APIConnectionTimeoutError) throw new AiError('TIMEOUT');
        if (error instanceof Anthropic.APIConnectionError) throw new AiError('UNAVAILABLE');
        if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError || error instanceof Anthropic.NotFoundError || error instanceof Anthropic.BadRequestError) {
          console.error('IA : demande refusée par le service', error.status);
          throw new AiError('CONFIG');
        }
        if (error instanceof Anthropic.RateLimitError) throw new AiError('BUSY');
        if (error instanceof Anthropic.APIError) throw new AiError('UNAVAILABLE');
        throw error;
      }
      const usage = { input: response.usage.input_tokens, output: response.usage.output_tokens, cacheRead: response.usage.cache_read_input_tokens ?? 0, cacheWrite: response.usage.cache_creation_input_tokens ?? 0 };
      const spent = { ...usage, model: response.model };
      if (response.stop_reason === 'refusal') throw new AiError('REFUSED', spent);
      if (response.stop_reason === 'max_tokens') throw new AiError('INVALID_OUTPUT', spent);
      try {
        return { raw: JSON.parse(response.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('')), usage, model: response.model };
      } catch {
        throw new AiError('INVALID_OUTPUT', spent);
      }
    },
  };
}

/* Le fournisseur payant n'est retenu que si tout est réuni, autorisation de dépense comprise. */
export function getProvider(): Provider {
  const env = getEnv();
  if (env.AI_PROVIDER === 'claude' && env.ANTHROPIC_API_KEY && env.AI_ALLOW_PAID_CALLS === 'true')
    return claude(env.ANTHROPIC_API_KEY, env.AI_MODEL, env.AI_BASE_URL ?? 'https://api.anthropic.com');
  return simulator;
}
