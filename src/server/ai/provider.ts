/* Le fournisseur de modèle, derrière une interface : changer de modèle ou de fournisseur ne touche que
   ce dossier. */
import { logError } from '@/server/log';
import 'server-only';
import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod';
import type { AiTask } from '@/features/ai/types';
import { getEnv } from '@/server/env';
import { AiError } from './errors';
import type { Usage } from './pricing';
import { modelFor } from './routing';

export type Request = { system: string; content: string; schema: z.ZodType; maxTokens: number; effort: 'low' | 'medium'; simulate: () => unknown };
/* `attempts` : nombre d'envois, reprise comprise. */
export type Reply = { raw: unknown; usage: Usage; model: string; attempts: number };
export type Provider = { id: 'mock' | 'claude'; model: string; call: (request: Request) => Promise<Reply> };

const simulator: Provider = {
  id: 'mock',
  model: 'simulateur',
  call: async ({ system, content, simulate }) => {
    const raw = simulate();
    /* Des tokens estimés, pour que la comptabilité se voie sans rien coûter. */
    return { raw, model: 'simulateur', attempts: 1, usage: { input: Math.ceil((system.length + content.length) / 3), output: Math.ceil(JSON.stringify(raw).length / 3), cacheRead: 0, cacheWrite: 0 } };
  },
};

/* Majorant de l'entrée d'une demande : deux caractères par token (le français en compte plutôt trois),
   consigne et forme exigée comprises, plus une marge pour l'enveloppe ajoutée par le service. */
export const inputBound = (request: Pick<Request, 'system' | 'content' | 'schema'>) =>
  Math.ceil((request.system.length + request.content.length + JSON.stringify(z.toJSONSchema(request.schema)).length) / 2) + 1000;

function claude(apiKey: string, model: string, baseURL: string): Provider {
  /* Clé et adresse explicites : aucun identifiant ne vient de l'environnement de la machine. */
  const client = new Anthropic({ apiKey, authToken: null, baseURL, maxRetries: 0, timeout: 90_000 });
  return {
    id: 'claude',
    model,
    async call({ system, content, schema, maxTokens, effort }) {
      let attempts = 0;
      /* Pas de paramètre `fallbacks` : un refus reste un refus, aucun autre modèle n'est appelé. */
      const send = () => {
        attempts++;
        return client.messages.create({ model, max_tokens: maxTokens, system, messages: [{ role: 'user', content }], output_config: { effort, format: zodOutputFormat(schema) } });
      };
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
        if (error instanceof Anthropic.APIConnectionTimeoutError) throw new AiError('TIMEOUT', undefined, attempts);
        if (error instanceof Anthropic.APIConnectionError) throw new AiError('UNAVAILABLE', undefined, attempts);
        if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError || error instanceof Anthropic.NotFoundError || error instanceof Anthropic.BadRequestError) {
          logError('IA', `demande refusée par le service (${error.status})`);
          throw new AiError('CONFIG', undefined, attempts);
        }
        if (error instanceof Anthropic.RateLimitError) throw new AiError('BUSY', undefined, attempts);
        if (error instanceof Anthropic.APIError) throw new AiError('UNAVAILABLE', undefined, attempts);
        throw error;
      }
      const usage = { input: response.usage.input_tokens, output: response.usage.output_tokens, cacheRead: response.usage.cache_read_input_tokens ?? 0, cacheWrite: response.usage.cache_creation_input_tokens ?? 0 };
      const spent = { ...usage, model: response.model };
      if (response.stop_reason === 'refusal') throw new AiError('REFUSED', spent, attempts);
      if (response.stop_reason === 'max_tokens') throw new AiError('INVALID_OUTPUT', spent, attempts);
      try {
        return { raw: JSON.parse(response.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('')), usage, model: response.model, attempts };
      } catch {
        throw new AiError('INVALID_OUTPUT', spent, attempts);
      }
    },
  };
}

/* Le fournisseur payant n'est retenu que si tout est réuni, autorisation de dépense comprise. */
export function paidAccess() {
  const env = getEnv();
  return env.AI_PROVIDER === 'claude' && env.ANTHROPIC_API_KEY && env.AI_ALLOW_PAID_CALLS === 'true'
    ? { apiKey: env.ANTHROPIC_API_KEY, baseURL: env.AI_BASE_URL ?? 'https://api.anthropic.com' }
    : null;
}

export const isSimulated = () => !paidAccess();

/* `model` : imposé par le protocole comparatif ; sinon celui attribué à la fonction. */
export function getProvider(task: AiTask, model?: string): Provider {
  const access = paidAccess();
  return access ? claude(access.apiKey, model ?? modelFor(task, getEnv().AI_TASK_MODELS), access.baseURL) : simulator;
}
