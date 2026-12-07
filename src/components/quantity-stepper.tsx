"use client";

import { Minus, Plus } from "lucide-react";

export function QuantityStepper({ value, min = 1, max, onChange, label }: {
  value: number;
  min?: number;
  max: number;
  onChange: (value: number) => void;
  label: string;
}) {
  const spokenLabel = label.charAt(0).toLowerCase() + label.slice(1);
  return (
    <div className="quantity-stepper" role="group" aria-label={label}>
      <button type="button" aria-label={`Decrease ${spokenLabel}`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}><Minus size={15} aria-hidden="true" /></button>
      <span aria-live="polite" aria-label={`Current ${spokenLabel} ${value}`}>{value}</span>
      <button type="button" aria-label={`Increase ${spokenLabel}`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}><Plus size={15} aria-hidden="true" /></button>
    </div>
  );
}
