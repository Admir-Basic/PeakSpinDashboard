'use client';

import { ArrowDown, RefreshCw, Users } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { BarList, Kpi } from '@/components/charts';
import { PageHeader } from '@/components/page-header';
import { StatSkeleton, TableRowsSkeleton } from '@/components/skeletons';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { MapLegend, WorldMap } from '@/components/world-map';
import { statsCountries, syncAdmob, type CountryRow, type StatsCountries } from '@/lib/api';
import { CountryLabel } from '@/components/country-label';
import { countryName } from '@/lib/countries';
import { ago, money, num, pctOf, usd } from '@/lib/stats';

const PERIODS = [7, 30, 90];

type MetricKey = 'activePeriod' | 'activeToday' | 'activeWeek' | 'activeMonth' | 'players' | 'inactive' | 'newPlayers' | 'games' | 'iapUsd' | 'ads';
type Metric = { key: MetricKey; label: (days: number) => string; value: (r: CountryRow, d: StatsCountries) => number; format: (n: number, d: StatsCountries) => string };

const count = (n: number) => num(Math.round(n));
/** zarada od reklama: službeni AdMob izvještaj kad postoji, inače procjena iz aplikacije */
const adsOf = (r: CountryRow, d: StatsCountries) => (d.hasAdmob ? (r.admobEarnings ?? 0) : r.adEarnings);

const METRICS: Metric[] = [
  { key: 'activePeriod', label: (d) => `Aktivni (${d} d)`, value: (r) => r.activePeriod, format: count },
  { key: 'activeToday', label: () => 'Aktivni danas', value: (r) => r.activeToday, format: count },
  { key: 'activeWeek', label: () => 'Aktivni 7 d', value: (r) => r.activeWeek, format: count },
  { key: 'activeMonth', label: () => 'Aktivni 30 d', value: (r) => r.activeMonth, format: count },
  { key: 'players', label: () => 'Igrači ukupno', value: (r) => r.players, format: count },
  { key: 'inactive', label: () => 'Neaktivni (30+ d)', value: (r) => r.inactive, format: count },
  { key: 'newPlayers', label: (d) => `Novi (${d} d)`, value: (r) => r.newPlayers, format: count },
  { key: 'games', label: (d) => `Partije (${d} d)`, value: (r) => r.games, format: count },
  { key: 'iapUsd', label: (d) => `Kupovine (${d} d)`, value: (r) => r.iapUsd, format: (n) => usd(n) },
  { key: 'ads', label: (d) => `Reklame, zarada (${d} d)`, value: adsOf, format: (n, d) => money(n, d.adCurrency) },
];

type SortKey = MetricKey | 'country';

/**
 * Države (PLAN A14.4): mapa svijeta obojena po izabranoj mjeri, detalji države (prelaz mišem ili klik), top 10 i
 * tabela svih država. Država dolazi iz IP adrese (server čuva samo državu) ili regije telefona.
 */
export default function CountriesPage() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<StatsCountries | null>(null);
  const [loading, setLoading] = useState(true);
  const [metric, setMetric] = useState<MetricKey>('activePeriod');
  const [selected, setSelected] = useState<string | null>(null);
  const [sort, setSort] = useState<SortKey>('activePeriod');
  const [syncing, setSyncing] = useState(false);

  const load = useCallback(
    (d: number) =>
      statsCountries(d).then((r) => {
        setLoading(false);
        if (!r.ok) return void toast.error(r.message ?? r.error);
        setData(r.data);
      }),
    [],
  );
  useEffect(() => void load(days), [days, load]);

  const m = METRICS.find((x) => x.key === metric)!;
  const known = useMemo(() => (data?.countries ?? []).filter((r) => r.country), [data]);
  const unknown = data?.countries.find((r) => !r.country) ?? null;
  const values = useMemo(() => new Map(data ? known.map((r) => [r.country!, m.value(r, data)] as const) : []), [known, m, data]);
  const max = Math.max(0, ...values.values());
  const byCode = useMemo(() => new Map(known.map((r) => [r.country!, r])), [known]);
  const sel = selected ? byCode.get(selected) : undefined;

  const rows = useMemo(() => {
    if (!data) return [];
    const all = [...known, ...(unknown ? [unknown] : [])];
    const val = (r: CountryRow) => (sort === 'country' ? 0 : METRICS.find((x) => x.key === sort)!.value(r, data));
    return all.sort((a, b) => (sort === 'country' ? countryName(a.country).localeCompare(countryName(b.country), 'bs') : val(b) - val(a) || b.players - a.players));
  }, [data, known, unknown, sort]);

  const totals = useMemo(() => {
    const all = data?.countries ?? [];
    const sum = (f: (r: CountryRow) => number) => all.reduce((n, r) => n + f(r), 0);
    return { players: sum((r) => r.players), active: sum((r) => r.activePeriod), iap: sum((r) => r.iapUsd), ads: data ? sum((r) => adsOf(r, data)) : 0 };
  }, [data]);

  const tip = (code: string | null, name: string) => {
    const r = code ? byCode.get(code) : undefined;
    return (
      <div className="grid gap-2">
        <div className="text-sm font-semibold">{code ? <CountryLabel code={code} /> : name}</div>
        {!r || !data ? (
          <div className="text-muted-foreground">Još nema igrača iz ove države.</div>
        ) : (
          <CountryNumbers r={r} d={data} compact />
        )}
      </div>
    );
  };

  const sync = async () => {
    setSyncing(true);
    const r = await syncAdmob();
    setSyncing(false);
    if (!r.ok) return void toast.error(r.message ?? r.error);
    if (!r.data.ok) return void toast.error(`AdMob: ${r.data.error}`);
    toast.success(`AdMob izvještaj: ${num(r.data.rows ?? 0)} redova`);
    setLoading(true);
    void load(days);
  };

  return (
    <div className="grid gap-5">
      <PageHeader
        title="Države"
        badge={data && <Badge variant="outline">{num(known.filter((r) => r.players > 0 || r.activePeriod > 0).length)} država</Badge>}
        description="Odakle su igrači i koliko se zarađuje po državi. Država se određuje iz IP adrese (čuva se samo država) ili, kad to ne ide, iz regije telefona."
        actions={
          <>
            <div className="flex gap-1 rounded-lg border bg-card p-1">
              {PERIODS.map((d) => (
                <button key={d} onClick={() => (setLoading(true), setDays(d))} className={`rounded-md px-3 py-1 text-sm ${d === days ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`}>
                  {d} dana
                </button>
              ))}
            </div>
            <Button variant="outline" size="icon" onClick={() => (setLoading(true), void load(days))} disabled={loading} aria-label="Osvježi">
              <RefreshCw className={loading ? 'animate-spin' : ''} />
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {!data ? (
          [0, 1, 2, 3, 4].map((i) => <StatSkeleton key={i} />)
        ) : (
          <>
            <Kpi accent label={`Aktivni (${days} d)`} value={num(totals.active)} sub={`iz ${num(known.filter((r) => r.activePeriod > 0).length)} država`} />
            <Kpi label="Najviše aktivnih" value={known[0] && known[0].activePeriod > 0 ? <span className="text-xl">{countryName(known[0].country)}</span> : '—'} sub={known[0] && known[0].activePeriod > 0 ? `${num(known[0].activePeriod)} igrača · ${pctOf(known[0].activePeriod, totals.active)}` : 'još nema aktivnih'} />
            <Kpi label="Igrači ukupno" value={num(totals.players)} sub={`nepoznata država: ${num(unknown?.players ?? 0)} (${pctOf(unknown?.players ?? 0, totals.players)})`} />
            <Kpi label={`Kupovine (${days} d)`} value={usd(totals.iap)} sub="po državi kupca" />
            <Kpi label={`Reklame, zarada (${days} d)`} value={money(totals.ads, data.adCurrency)} sub={data.hasAdmob ? 'AdMob izvještaj' : 'procjena iz aplikacije'} />
          </>
        )}
      </div>

      <div className="grid gap-4 xl:grid-cols-[3fr_1fr]">
        <Card>
          <CardHeader className="gap-3">
            <CardTitle>Mapa</CardTitle>
            <div className="flex flex-wrap gap-1">
              {METRICS.map((x) => (
                <button
                  key={x.key}
                  onClick={() => (setMetric(x.key), setSort(x.key))}
                  className={`rounded-md border px-2.5 py-1 text-xs ${x.key === metric ? 'border-primary bg-primary text-primary-foreground' : 'bg-card hover:bg-muted'}`}
                >
                  {x.label(days)}
                </button>
              ))}
            </div>
          </CardHeader>
          <CardContent className="grid gap-3">
            {!data ? (
              <Skeleton className="aspect-[960/470] w-full" />
            ) : (
              <WorldMap values={values} max={max} renderTip={tip} selected={selected} onSelect={setSelected} label={`Mapa svijeta: ${m.label(days)} po državi`} />
            )}
            {data && <MapLegend max={max} format={(n) => m.format(n, data)} title={m.label(days)} />}
            <p className="text-xs text-muted-foreground">
              Ctrl + točkić miša ili + / − uvećava, prevlačenje pomjera, klik bira državu. Granice: Natural Earth. Država iz IP adrese:{' '}
              <a href="https://db-ip.com" target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">
                IP Geolocation by DB-IP
              </a>
              .
            </p>
          </CardContent>
        </Card>

        <div className="grid content-start gap-4">
          {sel && data ? (
            <Card className="border-primary/40">
              <CardHeader>
                <CardTitle>
                  <CountryLabel code={sel.country} />
                </CardTitle>
                <CardDescription>Brojke za zadnjih {days} dana (igrači i neaktivni: ukupno).</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4">
                <CountryNumbers r={sel} d={data} />
                <div className="flex flex-wrap gap-2">
                  <Link href={`/players?country=${sel.country}`} className={buttonVariants({ variant: 'outline', size: 'sm' })}>
                    <Users /> Igrači iz države
                  </Link>
                  <Button variant="ghost" size="sm" onClick={() => setSelected(null)}>
                    Zatvori
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>Top 10</CardTitle>
                <CardDescription>{m.label(days)}. Klik na državu (ovdje ili na mapi) pokaže sve brojke.</CardDescription>
              </CardHeader>
              <CardContent>
                {!data ? (
                  <Skeleton className="h-72 w-full" />
                ) : (
                  <BarList
                      rows={[...known]
                        .map((r) => ({ r, v: m.value(r, data) }))
                        .filter((x) => x.v > 0)
                        .sort((a, b) => b.v - a.v)
                        .slice(0, 10)
                        .map(({ r, v }) => ({ label: (
                          <button className="hover:underline" onClick={() => setSelected(r.country)}>
                            <CountryLabel code={r.country} />
                          </button>
                        ), value: v }))}
                      format={(n) => m.format(n, data)}
                      empty="Još nema podataka za ovu mjeru."
                    />
                )}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>AdMob izvještaj</CardTitle>
              <CardDescription>Službena zarada iz AdMoba po državi (čita se svakih 6 sati). Bez njega se prikazuje procjena koju javlja aplikacija.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 text-sm">
              {!data ? (
                <Skeleton className="h-16 w-full" />
              ) : data.admob.connected ? (
                <>
                  <div>
                    {data.admob.last ? (
                      data.admob.last.ok ? (
                        <Badge variant="outline">Zadnje čitanje {ago(data.admob.last.at)} · {num(data.admob.last.rows ?? 0)} redova</Badge>
                      ) : (
                        <span className="text-destructive">Greška {ago(data.admob.last.at)}: {data.admob.last.error}</span>
                      )
                    ) : (
                      <span className="text-muted-foreground">Još nije čitano od pokretanja servera.</span>
                    )}
                  </div>
                  <Button variant="outline" size="sm" className="w-fit" onClick={sync} disabled={syncing}>
                    <RefreshCw className={syncing ? 'animate-spin' : ''} /> Pročitaj sada
                  </Button>
                </>
              ) : (
                <p className="text-muted-foreground">
                  Nije povezano. Treba pravi AdMob nalog i ključevi u <code className="text-xs">.env</code> servera: <code className="text-xs">ADMOB_PUBLISHER_ID</code>, <code className="text-xs">ADMOB_CLIENT_ID</code>, <code className="text-xs">ADMOB_CLIENT_SECRET</code> i <code className="text-xs">ADMOB_REFRESH_TOKEN</code> (token daje <code className="text-xs">pnpm admob:auth</code> u backendu).
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Sve države</CardTitle>
          <CardDescription>Klik na naslov kolone sortira, klik na državu je pokaže na mapi. „Nepoznato“ = stara verzija aplikacije ili lokalna mreža.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <SortHead k="country" sort={sort} setSort={setSort}>
                  Država
                </SortHead>
                <SortHead k="players" sort={sort} setSort={setSort} right>
                  Igrači
                </SortHead>
                <SortHead k="activeToday" sort={sort} setSort={setSort} right>
                  Danas
                </SortHead>
                <SortHead k="activeWeek" sort={sort} setSort={setSort} right>
                  7 d
                </SortHead>
                <SortHead k="activeMonth" sort={sort} setSort={setSort} right>
                  30 d
                </SortHead>
                <SortHead k="inactive" sort={sort} setSort={setSort} right>
                  Neaktivni
                </SortHead>
                <SortHead k="newPlayers" sort={sort} setSort={setSort} right>
                  Novi
                </SortHead>
                <SortHead k="games" sort={sort} setSort={setSort} right>
                  Partije
                </SortHead>
                <SortHead k="iapUsd" sort={sort} setSort={setSort} right>
                  Kupovine
                </SortHead>
                <SortHead k="ads" sort={sort} setSort={setSort} right>
                  Reklame
                </SortHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!data ? (
                <TableRowsSkeleton rows={8} cols={10} />
              ) : rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={10} className="py-8 text-center text-muted-foreground">
                    Još nema igrača.
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((r) => (
                  <TableRow key={r.country ?? 'unknown'} data-state={r.country && r.country === selected ? 'selected' : undefined} className={r.country ? 'cursor-pointer' : ''} onClick={() => r.country && (setSelected(r.country), window.scrollTo({ top: 0, behavior: 'smooth' }))}>
                    <TableCell className="font-medium">
                      <CountryLabel code={r.country} />
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {num(r.players)}
                      {r.registered > 0 && <span className="ml-1 text-xs text-muted-foreground">({num(r.registered)} reg.)</span>}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{num(r.activeToday)}</TableCell>
                    <TableCell className="text-right tabular-nums">{num(r.activeWeek)}</TableCell>
                    <TableCell className="text-right tabular-nums">{num(r.activeMonth)}</TableCell>
                    <TableCell className="text-right tabular-nums">{num(r.inactive)}</TableCell>
                    <TableCell className="text-right tabular-nums">{num(r.newPlayers)}</TableCell>
                    <TableCell className="text-right tabular-nums">{num(r.games)}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.iapUsd ? usd(r.iapUsd) : '—'}</TableCell>
                    <TableCell className="text-right tabular-nums">{adsOf(r, data) ? money(adsOf(r, data), data.adCurrency) : '—'}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

function SortHead({ k, sort, setSort, right, children }: { k: SortKey; sort: SortKey; setSort: (k: SortKey) => void; right?: boolean; children: React.ReactNode }) {
  return (
    <TableHead className={right ? 'text-right' : ''}>
      <button onClick={() => setSort(k)} className={`inline-flex items-center gap-1 hover:text-foreground ${sort === k ? 'text-foreground' : ''}`}>
        {children}
        {sort === k && <ArrowDown className="size-3" />}
      </button>
    </TableHead>
  );
}

/** Sve brojke jedne države (tooltip na mapi i kartica izabrane države). */
function CountryNumbers({ r, d, compact }: { r: CountryRow; d: StatsCountries; compact?: boolean }) {
  const ads = d.hasAdmob ? r.admobEarnings : r.adEarnings;
  const impressions = d.hasAdmob ? r.admobImpressions : r.adImpressions;
  const rows: [string, React.ReactNode][] = [
    ['Igrači', `${num(r.players)}${r.registered ? ` (${num(r.registered)} reg.)` : ''}`],
    ['Aktivni danas / 7 d / 30 d', `${num(r.activeToday)} / ${num(r.activeWeek)} / ${num(r.activeMonth)}`],
    [`Aktivni (${d.days} d)`, num(r.activePeriod)],
    ['Neaktivni (30+ d)', num(r.inactive)],
    [`Novi (${d.days} d)`, num(r.newPlayers)],
    [`Partije (${d.days} d)`, num(r.games)],
    [`Kupovine (${d.days} d)`, r.purchases ? `${usd(r.iapUsd)} · ${num(r.purchases)} (${num(r.payers)} igr.)` : '—'],
    [`Reklame (${d.days} d)`, ads ? `${money(ads, d.adCurrency)} · ${num(impressions ?? 0)} prikaza` : impressions ? `${num(impressions)} prikaza` : '—'],
  ];
  if (d.hasAdmob && r.adEarnings) rows.push(['Procjena iz aplikacije', money(r.adEarnings, d.adCurrency)]);
  return (
    <dl className={`grid grid-cols-[auto_1fr] gap-x-3 ${compact ? 'gap-y-1' : 'gap-y-1.5 text-sm'}`}>
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-muted-foreground">{k}</dt>
          <dd className="text-right font-medium tabular-nums">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

