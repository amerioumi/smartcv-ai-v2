import type { NextConfig } from 'next';
import { fileURLToPath } from 'node:url';

/* La politique de sécurité de contenu (avec nonce) arrive avec les premières pages, en phase 1. */
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
  { key: 'X-Permitted-Cross-Domain-Policies', value: 'none' },
];

/* Les actions serveur n'acceptent que l'origine de l'application (en production, derrière le serveur frontal). */
const appHost = process.env.APP_URL && URL.canParse(process.env.APP_URL) ? new URL(process.env.APP_URL).host : undefined;

/* Hébergement serverless (Vercel) : la lecture des CV importés lance scripts/extract.mjs dans un processus à part, que le traçage
   automatique ne voit pas. On lui joint explicitement ce script et les paquets dont il dépend (sharp, unpdf, tesseract.js, données
   françaises). Tout le noyau de reconnaissance est joint : le processeur de l'hébergeur en choisit la variante (constaté : « relaxedsimd »). */
const extractor = [
  './scripts/extract.mjs',
  ...['@img', 'sharp', 'detect-libc', 'semver', 'unpdf', 'tesseract.js', '@tesseract.js-data/fra', 'bmp-js', 'idb-keyval', 'is-url', 'node-fetch', 'opencollective-postinstall', 'regenerator-runtime', 'tr46', 'wasm-feature-detect', 'webidl-conversions', 'whatwg-url', 'zlibjs'].map((p) => `./node_modules/${p}/**/*`),
  './node_modules/tesseract.js-core/**/*',
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  /* Chargés tels quels par Node, jamais regroupés : le navigateur des exports PDF et le moteur de lecture des images. */
  serverExternalPackages: ['playwright-core', '@sparticuz/chromium-min', 'sharp'],
  /* playwright-core lit browsers.json et d'autres fichiers que le traçage ne voit pas (erreur constatée sur Vercel) : on joint tout le paquet aux routes PDF. */
  outputFileTracingIncludes: { '/api/import': extractor, '/api/analyses': [...extractor, './node_modules/playwright-core/**/*'], '/api/cv/*/pdf': ['./node_modules/playwright-core/**/*'], '/api/letters/*/pdf': ['./node_modules/playwright-core/**/*'] },
  reactStrictMode: true,
  experimental: { cpus: 2, ...(appHost ? { serverActions: { allowedOrigins: [appHost] } } : {}) },
  turbopack: { root: fileURLToPath(new URL('.', import.meta.url)) },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      /* Les réponses des API contiennent des données personnelles : jamais de copie en cache. */
      { source: '/api/:path*', headers: [{ key: 'Cache-Control', value: 'private, no-store' }] },
    ];
  },
};

export default nextConfig;
