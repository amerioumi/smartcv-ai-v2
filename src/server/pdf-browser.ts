/* Choix du navigateur des exports PDF. En local et sur un serveur : le navigateur de la machine (Edge) ou le Chromium de
   Playwright. Sur Vercel (fonctions serverless, paquet limité à 250 Mo) : Chromium allégé, téléchargé une fois par instance. */
import 'server-only';
import type { LaunchOptions } from 'playwright-core';

/* Version de @sparticuz/chromium-min installée : l'archive correspondante est publiée sur GitHub (Chromium 158). */
export const CHROMIUM_PACK = 'https://github.com/Sparticuz/chromium/releases/download/v158.0.1/chromium-v158.0.1-pack.x64.tar';

export const isServerless = () => Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);

export async function launchOptions(channel: string, packUrl?: string): Promise<LaunchOptions> {
  if (!isServerless()) return { channel: channel || undefined };
  const { default: chromium } = await import('@sparticuz/chromium-min');
  return { executablePath: await chromium.executablePath(packUrl || CHROMIUM_PACK), args: chromium.args, headless: true };
}
