'use client';

import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/page-header';
import { TableRowsSkeleton } from '@/components/skeletons';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dropdown } from '@/components/ui/dropdown';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { statsCountries, statsPlayers, type StatsPlayerList } from '@/lib/api';
import { CountryTag } from '@/components/country-label';
import { countryName } from '@/lib/countries';
import { PLATFORM_NAME, ago, isOnline, num, usd } from '@/lib/stats';

const SORTS = [
  { value: 'lastSeen', label: 'Zadnji put online' },
  { value: 'active', label: 'Najčešće ulaze (30 d)' },
  { value: 'games', label: 'Najviše partija (30 d)' },
  { value: 'spent', label: 'Najviše potrošili' },
  { value: 'ads', label: 'Najviše reklama' },
  { value: 'new', label: 'Najnoviji' },
  { value: 'xp', label: 'Najviši nivo' },
];
const PLATFORMS = [
  { value: 'all', label: 'Sve platforme' },
  { value: 'android', label: 'Android' },
  { value: 'ios', label: 'iOS' },
  { value: 'unknown', label: 'Nepoznato' },
];

export default function PlayersPage() {
  return (
    <Suspense>
      <Players />
    </Suspense>
  );
}

/** Igrači: pretraga (guest123, nadimak, id), platforma, sortiranje; stanje je u adresi (link se može poslati). */
function Players() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const sort = params.get('sort') ?? 'lastSeen';
  const platform = params.get('platform') ?? 'all';
  const country = params.get('country') ?? 'all';
  const q = params.get('q') ?? '';
  const page = Number(params.get('page') ?? 0) || 0;
  const [text, setText] = useState(q);
  const [data, setData] = useState<StatsPlayerList | null>(null);
  const [loading, setLoading] = useState(true);
  // PLAN A14.4: države za filter (one iz kojih ima igrača)
  const [countryOptions, setCountryOptions] = useState<string[]>([]);
  useEffect(() => {
    void statsCountries(90).then((r) => r.ok && setCountryOptions(r.data.countries.filter((c) => c.country && c.players > 0).map((c) => c.country!).sort((a, b) => countryName(a).localeCompare(countryName(b), 'bs'))));
  }, []);

  const set = (patch: Record<string, string | number | undefined>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v === undefined || v === '' || (k === 'page' && v === 0) || (k === 'sort' && v === 'lastSeen') || (k === 'platform' && v === 'all') || (k === 'country' && v === 'all')) next.delete(k);
      else next.set(k, String(v));
    }
    router.replace(`${pathname}${next.size ? `?${next}` : ''}`, { scroll: false });
  };

  useEffect(() => {
    let live = true;
    void statsPlayers({ q, sort, page, platform: platform === 'all' ? undefined : platform, country: country === 'all' ? undefined : country }).then((r) => {
      if (!live) return;
      setLoading(false);
      if (!r.ok) return void toast.error(r.message ?? r.error);
      setData(r.data);
    });
    return () => {
      live = false;
      setLoading(true);
    };
  }, [q, sort, page, platform, country]);

  const from = data ? data.page * data.pageSize : 0;
  return (
    <div className="grid gap-5">
      <PageHeader
        title="Igrači"
        badge={data && <Badge variant="outline">{num(data.total)}</Badge>}
        description="Klik na igrača otvara njegovu statistiku: aktivnost, igre, kampanje, reklame i kupovine. Aktivnost i partije su za zadnjih 30 dana."
      />

      <div className="flex flex-wrap items-center gap-2">
        <form
          className="flex min-w-72 flex-1 gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            set({ q: text.trim(), page: 0 });
          }}
        >
          <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="guest123, nadimak ili id igrača" className="max-w-md" />
          <Button type="submit" variant="outline">
            <Search /> Traži
          </Button>
          {q && (
            <Button type="button" variant="ghost" onClick={() => (setText(''), set({ q: '', page: 0 }))}>
              Očisti
            </Button>
          )}
        </form>
        <Dropdown className="w-44" value={platform} onChange={(v) => set({ platform: v, page: 0 })} options={PLATFORMS} aria-label="Platforma" />
        <Dropdown
          className="w-52"
          value={country}
          onChange={(v) => set({ country: v, page: 0 })}
          options={[
            { value: 'all', label: 'Sve države' },
            ...[...new Set([...countryOptions, ...(country !== 'all' && country !== 'unknown' ? [country] : [])])].map((c) => ({ value: c, label: `${countryName(c)} (${c})` })),
            { value: 'unknown', label: 'Nepoznata država' },
          ]}
          aria-label="Država"
        />
        <Dropdown className="w-56" value={sort} onChange={(v) => set({ sort: v, page: 0 })} options={SORTS} aria-label="Poredaj" />
      </div>

      <Card>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Igrač</TableHead>
                <TableHead>Platforma</TableHead>
                <TableHead>Država</TableHead>
                <TableHead>Zadnji put</TableHead>
                <TableHead className="text-right">Dana / ulazaka</TableHead>
                <TableHead className="text-right">Partija</TableHead>
                <TableHead className="text-right">Nivo</TableHead>
                <TableHead className="text-right">🪙</TableHead>
                <TableHead className="text-right">Reklame</TableHead>
                <TableHead className="text-right">Potrošeno</TableHead>
                <TableHead>Nalog od</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className={loading && data ? 'opacity-60 transition-opacity' : ''}>
              {!data && <TableRowsSkeleton rows={12} cols={11} />}
              {data?.rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={11} className="py-10 text-center text-muted-foreground">
                    Nema igrača za ovu pretragu.
                  </TableCell>
                </TableRow>
              )}
              {data?.rows.map((p) => (
                <TableRow key={p.id} className="cursor-pointer" onClick={() => router.push(`/players/${p.id}`)}>
                  <TableCell>
                    <Link href={`/players/${p.id}`} className="font-medium hover:underline" onClick={(e) => e.stopPropagation()}>
                      {p.name}
                    </Link>
                    <span className="ml-1.5 inline-flex gap-1 align-middle">
                      {p.registered ? <Badge variant="secondary">nalog</Badge> : <span className="text-xs text-muted-foreground">gost</span>}
                      {p.noAds && <Badge variant="outline">bez reklama</Badge>}
                    </span>
                  </TableCell>
                  <TableCell className="text-sm">
                    {p.platform ? PLATFORM_NAME[p.platform] : <span className="text-muted-foreground">—</span>}
                    {p.appVersion && <span className="ml-1 text-xs text-muted-foreground">v{p.appVersion}</span>}
                  </TableCell>
                  <TableCell className="text-sm whitespace-nowrap" title={p.country ? countryName(p.country) : undefined}>
                    {p.country ? (
                      <CountryTag code={p.country} />
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell className="text-sm whitespace-nowrap">
                    {isOnline(p.lastSeenAt) ? (
                      <span className="inline-flex items-center gap-1.5 font-medium text-emerald-600 dark:text-emerald-400">
                        <span className="size-2 rounded-full bg-emerald-500" /> online
                      </span>
                    ) : (
                      <span title={new Date(p.lastSeenAt).toLocaleString('bs-BA')}>{ago(p.lastSeenAt)}</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {p.activeDays} <span className="text-muted-foreground">/ {num(p.opens)}</span>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{num(p.games)}</TableCell>
                  <TableCell className="text-right tabular-nums">{p.level}</TableCell>
                  <TableCell className="text-right tabular-nums">{num(p.coins)}</TableCell>
                  <TableCell className="text-right tabular-nums">{p.ads ? num(p.ads) : ''}</TableCell>
                  <TableCell className="text-right font-medium tabular-nums">{p.spentUsd > 0 ? usd(p.spentUsd) : ''}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{new Date(p.createdAt).toLocaleDateString('bs-BA')}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {data && data.total > data.pageSize && (
            <div className="mt-3 flex items-center justify-end gap-2 text-sm text-muted-foreground">
              {from + 1}–{Math.min(from + data.pageSize, data.total)} od {num(data.total)}
              <Button variant="outline" size="icon" disabled={page === 0} onClick={() => set({ page: page - 1 })} aria-label="Prethodna stranica">
                <ChevronLeft />
              </Button>
              <Button variant="outline" size="icon" disabled={from + data.pageSize >= data.total} onClick={() => set({ page: page + 1 })} aria-label="Sljedeća stranica">
                <ChevronRight />
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
