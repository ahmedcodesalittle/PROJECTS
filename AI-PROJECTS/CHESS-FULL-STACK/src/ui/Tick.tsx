type TickProps = { label: string; hint?: string; checked: boolean; onChange: (checked: boolean) => void };

export function Tick({ label, hint, checked, onChange }: TickProps) {
  return (
    <label className="setting">
      <input type="checkbox" className="tick" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span>
        {label}
        {hint && <span className="block text-muted">{hint}</span>}
      </span>
    </label>
  );
}
