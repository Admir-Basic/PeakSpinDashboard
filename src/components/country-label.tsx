import { countryName } from '@/lib/countries';

/**
 * Država u tabeli ili listi: mala oznaka sa kodom (BA, DE, ...) i naziv. Oznaka umjesto zastavice, jer Windows
 * zastavice-emoji pokazuje samo kao dva slova.
 */
export function CountryTag({ code }: { code: string | null }) {
  return <span className="inline-grid h-4 min-w-6 place-items-center rounded border px-1 text-[10px] leading-none font-semibold text-muted-foreground tabular-nums">{code ?? '?'}</span>;
}

export function CountryLabel({ code, className }: { code: string | null; className?: string }) {
  return (
    <span className={`inline-flex min-w-0 items-center gap-1.5 ${className ?? ''}`}>
      <CountryTag code={code} />
      <span className="truncate">{countryName(code)}</span>
    </span>
  );
}
