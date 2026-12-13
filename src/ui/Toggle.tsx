type Props = { title: string; text: string; checked?: boolean; defaultChecked?: boolean; onChange?: (checked: boolean) => void };

export function Toggle({ title, text, checked, defaultChecked, onChange }: Props) {
  return (
    <label className="switch">
      <span><b>{title}</b><small>{text}</small></span>
      <input type="checkbox" role="switch" checked={checked} defaultChecked={defaultChecked} onChange={(e) => onChange?.(e.target.checked)} />
    </label>
  );
}
