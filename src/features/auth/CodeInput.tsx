'use client';

/* Code à six chiffres : on avance à la saisie, on recule avec la touche Retour. */
export function CodeInput() {
  return (
    <div
      className="code"
      onInput={(e) => { const input = e.target as HTMLInputElement; if (input.value) (input.nextElementSibling as HTMLInputElement | null)?.focus(); }}
      onKeyDown={(e) => { const input = e.target as HTMLInputElement; if (e.key === 'Backspace' && !input.value) (input.previousElementSibling as HTMLInputElement | null)?.focus(); }}
    >
      {[1, 2, 3, 4, 5, 6].map((i) => (<input key={i} name="digit" inputMode="numeric" maxLength={1} aria-label={`Chiffre ${i}`} />))}
    </div>
  );
}

export const readCode = (form: HTMLFormElement) => new FormData(form).getAll('digit').join('');
