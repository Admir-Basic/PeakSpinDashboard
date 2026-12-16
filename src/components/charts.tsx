import Link from 'next/link';
import { cn } from 'cn';

/**
 * Mali grafikoni za statistiku, bez biblioteke: stupci po danu (jedna serija, boja teme), lista sa trakama,
 * složena traka sa legendom (platforme) i brojčana kartica. Prelaz mišem pokaže tačnu vrijednost.
 */

export function Kpi({ label, value, sub, accent, className }: { label: string; value: React.ReactNode; sub?: React.ReactNode; accent?: boolean; className?: string }) {
  return (
    <div className={cn('rounded-2xl border bg-card backdrop-blur-xl p-4', accent && 'border-primary/40 bg-primary/[0.04]', className)}>
      <div className="text-xs font-medium text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-bold tracking-tight tabular-nums">{value}</div>
      {sub && <div className="mt-0.5 text-xs text-muted-foreground">{sub}</div>}
    </div>
  );
}

/** Stupci (npr. po danu). `labels`: koje oznake ispod (prva, srednja, zadnja). */
export function ColumnChart({
  data,
  format = (n) => n.toLocaleString('bs-BA'),
  height = 140,
  barClass = 'bg-primary',
  empty = 'Nema podataka u ovom periodu.',
}: {
  data: { label: string; value: number; tip?: string }[];
  format?: (n: number) => string;
  height?: number;
  barClass?: string;
  empty?: string;
}) {
  const max = Math.max(0, ...data.map((d) => d.value));
  if (max === 0) return <div className="grid place-items-center rounded-lg border border-dashed text-sm text-muted-foreground" style={{ height: height + 22 }}>{empty}</div>;
  const ticks = data.length > 1 ? [0, Math.floor((data.length - 1) / 2), data.length - 1] : [0];
  const tipAlign = (i: number, n: number) => (n === 1 ? 'left-1/2 -translate-x-1/2' : i < n / 3 ? 'left-0' : i >= (n * 2) / 3 ? 'right-0' : 'left-1/2 -translate-x-1/2');
  return (
    <div>
      <div className="relative" style={{ height }}>
        {/* recesivna mreža: vrh i polovina */}
        <div className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-border" />
        <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-border/60" />
        <span className="pointer-events-none absolute -top-2 right-0 bg-card pl-1 text-[10px] text-muted-foreground tabular-nums">{format(max)}</span>
        <div className="absolute inset-0 flex items-end gap-[2px] pr-8">
          {data.map((d, i) => (
            <div key={i} className="group relative flex h-full flex-1 items-end">
              <div className={cn('w-full rounded-t-[4px] transition-opacity group-hover:opacity-80', barClass)} style={{ height: d.value > 0 ? `max(2px, ${(d.value / max) * 100}%)` : 0 }} />
              {/* oblačić se na rubovima poravna uz stub, da ga kartica ne odsiječe */}
              <div className={cn('pointer-events-none absolute bottom-full z-10 mb-1 hidden rounded-md border bg-popover px-2 py-1 text-xs whitespace-nowrap text-popover-foreground shadow-md group-hover:block', tipAlign(i, data.length))}>
                <div className="text-muted-foreground">{d.label}</div>
                <div className="font-semibold tabular-nums">{d.tip ?? format(d.value)}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-1.5 flex h-4 gap-[2px] pr-8 text-[10px] text-muted-foreground">
        {data.map((d, i) => (
          <div key={i} className="relative flex-1">
            {ticks.includes(i) && <span className={cn('absolute whitespace-nowrap', i === 0 ? 'left-0' : i === data.length - 1 ? 'right-0' : 'left-1/2 -translate-x-1/2')}>{d.label}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Lista sa trakom proporcionalnom vrijednosti (igre, stranice, izvori, dugmad). */
export function BarList({ rows, format = (n) => n.toLocaleString('bs-BA'), empty = 'Ništa u ovom periodu.' }: { rows: { label: React.ReactNode; value: number; sub?: React.ReactNode; href?: string }[]; format?: (n: number) => string; empty?: string }) {
  if (rows.length === 0) return <p className="py-6 text-center text-sm text-muted-foreground">{empty}</p>;
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="grid gap-2.5">
      {rows.map((r, i) => {
        const label = <span className="truncate">{r.label}</span>;
        return (
          <li key={i} className="grid gap-1">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              {r.href ? (
                <Link href={r.href} className="min-w-0 truncate font-medium hover:underline">
                  {label}
                </Link>
              ) : (
                <span className="min-w-0 truncate font-medium">{label}</span>
              )}
              <span className="shrink-0 tabular-nums">
                {format(r.value)}
                {r.sub && <span className="ml-1.5 text-xs text-muted-foreground">{r.sub}</span>}
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary/80" style={{ width: `${(r.value / max) * 100}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Složena traka sa legendom: dijelovi cjeline (npr. Android / iOS / nepoznato). */
export function StackBar({ parts }: { parts: { label: string; value: number; color: string }[] }) {
  const total = parts.reduce((n, p) => n + p.value, 0);
  return (
    <div className="grid gap-3">
      <div className="flex h-3 gap-[2px] overflow-hidden rounded-full bg-muted">
        {total > 0 &&
          parts
            .filter((p) => p.value > 0)
            .map((p) => <div key={p.label} title={`${p.label}: ${p.value}`} style={{ flexGrow: p.value, background: p.color }} className="first:rounded-l-full last:rounded-r-full" />)}
      </div>
      <ul className="grid gap-1.5 text-sm">
        {parts.map((p) => (
          <li key={p.label} className="flex items-center gap-2">
            <span className="size-2.5 rounded-full" style={{ background: p.color }} />
            <span className="flex-1">{p.label}</span>
            <span className="font-semibold tabular-nums">{p.value.toLocaleString('bs-BA')}</span>
            <span className="w-12 text-right text-xs text-muted-foreground tabular-nums">{total ? `${Math.round((p.value / total) * 100)} %` : '—'}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** boje platformi (validirana kategorička paleta: plava, aqua; nepoznato je neutralno) */
export const PLATFORM_COLOR = { ios: 'var(--chart-ios)', android: 'var(--chart-android)', unknown: 'var(--chart-unknown)' } as const;
