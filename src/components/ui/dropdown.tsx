'use client';

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export type DropdownOption<T extends string | number> = { value: T; label: React.ReactNode; disabled?: boolean };

/**
 * Padajući meni u stilu dashboarda (base-ui Select: lista prati temu, tastatura, kvačica na izabranom) umjesto
 * običnog `<select>`, čiju listu crta browser. Vrijednost može biti string ili broj; `onChange` vraća isti tip.
 */
export function Dropdown<T extends string | number>({
  value,
  onChange,
  options,
  className,
  size = 'default',
  placeholder,
  'aria-label': ariaLabel,
  disabled,
}: {
  value: T | undefined | null;
  onChange: (v: T) => void;
  options: DropdownOption<T>[];
  className?: string;
  size?: 'sm' | 'default';
  placeholder?: string;
  'aria-label'?: string;
  disabled?: boolean;
}) {
  const items = options.map((o) => ({ value: String(o.value), label: o.label }));
  return (
    <Select
      items={items}
      value={value === undefined || value === null ? null : String(value)}
      disabled={disabled}
      onValueChange={(v) => {
        const o = options.find((x) => String(x.value) === v);
        if (o) onChange(o.value);
      }}
    >
      <SelectTrigger size={size} className={className} aria-label={ariaLabel}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false}>
        {options.map((o) => (
          <SelectItem key={String(o.value)} value={String(o.value)} disabled={o.disabled}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
