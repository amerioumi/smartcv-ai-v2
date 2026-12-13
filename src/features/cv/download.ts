/* Télécharge un export et rend le message d'erreur du serveur s'il échoue. */
export async function downloadExport(id: string, format: 'pdf' | 'word'): Promise<string | null> {
  try {
    const response = await fetch(`/api/cv/${id}/${format}`);
    if (!response.ok) return (await response.text()) || 'L’export a échoué.';
    const encoded = /filename\*=UTF-8''([^;]+)/.exec(response.headers.get('content-disposition') ?? '')?.[1];
    const link = document.createElement('a');
    link.href = URL.createObjectURL(await response.blob());
    link.download = encoded ? decodeURIComponent(encoded) : `CV.${format === 'pdf' ? 'pdf' : 'docx'}`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
    return null;
  } catch {
    return 'Connexion impossible : vérifiez votre réseau.';
  }
}
