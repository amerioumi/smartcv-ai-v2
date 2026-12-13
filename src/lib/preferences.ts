/* Préférences d'affichage : un cookie, pour que le serveur rende directement le bon thème. */
export const THEME_COOKIE = 'smartcv-theme';
export const OPAQUE_COOKIE = 'smartcv-opaque';
export type Theme = 'dark' | 'light';
export const toTheme = (value: string | null | undefined): Theme => (value === 'light' ? 'light' : 'dark');
