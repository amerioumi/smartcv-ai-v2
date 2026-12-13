/* Réponse de téléchargement : nom de fichier sûr, avec ses accents, et jamais mis en cache. */
export function attachment(data: Buffer, name: string, extension: string, type: string): Response {
  const base = name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100) || 'CV';
  const ascii = base.normalize('NFD').replace(/[^\x20-\x7e]/g, '') || 'CV';
  return new Response(new Uint8Array(data), {
    headers: {
      'content-type': type,
      'content-disposition': `attachment; filename="${ascii}.${extension}"; filename*=UTF-8''${encodeURIComponent(base)}.${extension}`,
      'cache-control': 'no-store',
    },
  });
}
