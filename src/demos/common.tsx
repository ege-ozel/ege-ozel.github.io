import { useState, type ReactNode } from 'react';
import type { Locale } from '../types';

export type Props = { locale: Locale };
export function words(locale: Locale) {
  return (en: string, tr: string) => locale === 'tr' ? tr : en;
}

export function Tabs({ labels, active, choose }: {
  labels: string[]; active: number; choose: (index: number) => void;
}) {
  return <div className="demo-nav">
    {labels.map((label, index) => <button key={label} aria-pressed={index === active}
      onClick={() => choose(index)}>{label}</button>)}
  </div>;
}

export function Field({ label, value, change, min, max, disabled, options }: {
  label: string; value: number; change: (value: number) => void; min: number; max: number;
  disabled?: boolean; options?: number[];
}) {
  const [draft, setDraft] = useState<string>();
  return <label>{label}
    {options ? <select value={value} disabled={disabled} onChange={e => change(+e.target.value)}>
      {options.map(n => <option key={n}>{n}</option>)}
    </select> : <input type="number" min={min} max={max} disabled={disabled} value={draft ?? value}
      onBlur={() => setDraft(undefined)}
      onChange={e => {
        setDraft(e.target.value);
        if (e.target.value && e.target.validity.valid) change(+e.target.value);
      }} />}
  </label>;
}

export function Row({ children }: { children: ReactNode }) {
  return <div className="trial-row">{children}</div>;
}
