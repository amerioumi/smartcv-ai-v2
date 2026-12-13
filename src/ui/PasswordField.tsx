'use client';

import { useState, type InputHTMLAttributes } from 'react';

export function PasswordField({ label, ...props }: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  const [shown, setShown] = useState(false);
  return (
    <label className="field pass">
      {label}
      <input {...props} type={shown ? 'text' : 'password'} autoComplete={props.autoComplete ?? 'off'} />
      <button type="button" onClick={() => setShown(!shown)}>{shown ? 'Masquer' : 'Afficher'}</button>
    </label>
  );
}
