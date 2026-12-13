/* Nom lisible d'un appareil à partir de l'identification envoyée par le navigateur. */
export function deviceName(userAgent: string): string {
  const browser = /Edg\//.test(userAgent) ? 'Edge' : /OPR\//.test(userAgent) ? 'Opera' : /Firefox\//.test(userAgent) ? 'Firefox' : /Chrome\//.test(userAgent) ? 'Chrome' : /Safari\//.test(userAgent) ? 'Safari' : '';
  const system = /iPhone|iPad/.test(userAgent) ? 'iOS' : /Android/.test(userAgent) ? 'Android' : /Windows/.test(userAgent) ? 'Windows' : /Mac OS/.test(userAgent) ? 'macOS' : /Linux/.test(userAgent) ? 'Linux' : '';
  if (!browser && !system) return 'Appareil inconnu';
  return [browser || 'Navigateur', system].filter(Boolean).join(' sur ');
}

export const isMobile = (userAgent: string) => /iPhone|Android|Mobile/.test(userAgent);
