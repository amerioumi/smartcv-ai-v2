/* Vérifie la clé et les identifiants de modèles en demandant la liste des modèles : aucune génération,
   donc aucun token facturé. */
import Anthropic from '@anthropic-ai/sdk';
import { it } from 'vitest';
import { PRICES } from '../src/server/ai/pricing';

it('clé et modèles', async () => {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY est vide dans .env.');
  const client = new Anthropic({ apiKey, authToken: null, baseURL: 'https://api.anthropic.com', maxRetries: 0, timeout: 30_000 });
  const ids: string[] = [];
  try {
    for await (const model of client.models.list()) ids.push(model.id);
  } catch (error) {
    /* Jamais le détail de la requête : elle porte la clé. */
    throw new Error(`Le service a refusé la demande (${error instanceof Anthropic.APIError ? error.status : 'connexion'}).`);
  }
  for (const id of Object.keys(PRICES)) console.log(`${id} : ${ids.includes(id) ? 'disponible' : 'ABSENT de ce compte'}`);
});
