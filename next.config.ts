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

const nextConfig: NextConfig = {
  poweredByHeader: false,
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
