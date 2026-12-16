'use client';

import { RefreshCw, ShieldAlert } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { BarList, ColumnChart, Kpi, PLATFORM_COLOR, StackBar } from '@/components/charts';
import { PageHeader } from '@/components/page-header';
import { StatSkeleton, TableRowsSkeleton, TableSkeleton } from '@/components/skeletons';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { health, listMatches, resolveRules, statsOverview, type MatchSummary, type Money, type StatsOverview } from '@/lib/api';
import { GAME_NAME, MODE_NAME, type GameId } from '@/lib/rules';
import { CountryLabel } from '@/components/country-label';
import { AD_FORMAT_NAME, AD_KIND_NAME, COIN_ITEM_NAME, PLATFORM_NAME, PLAY_GAME_NAME, PLAY_MODE_NAME, STORE_PRODUCT_NAME, ago, dayLabel, localHours, money, num, pctOf, shopFromName, shopItemName, usd } from '@/lib/stats';

type Active = { game: GameId; mode: string; id: string; version: number; name: string };
const PERIODS = [7, 30, 90];

/**
 * Pregled: igrači (aktivni sada / danas / sedmica / mjesec, novi, platforme), partije po igri i danu, kad se igra,
 * novac (kupovine u storu, prodavnica za coinse, reklame), prodavnica (otkud se otvara, koja se dugmad pritiskaju),
 * najaktivniji igrači, web stranica; dole stanje servera, pravila koja važe i zadnji mečevi.
 */
export default function Dashboard() {
  const [days, setDays] = useState(30);
  const [stats, setStats] = useState<StatsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [up, setUp] = useState<boolean | null>(null);
  const [downMsg, setDownMsg] = useState<string>('');
  const [active, setActive] = useState<Active[] | null>(null);
  const [matches, setMatches] = useState<MatchSummary[] | null>(null);

  // setState samo u callbacku obećanja (ne direktno u efektu); "učitavam" pale dugmad
  const load = useCallback(
    (d: number) =>
      statsOverview(d).then((r) => {
        setLoading(false);
        if (!r.ok) return void toast.error(r.message ?? r.error);
        setStats(r.data);
      }),
    [],
  );
  useEffect(() => void load(days), [days, load]);

  useEffect(() => {
    void (async () => {
      const h = await health();
      setUp(h.ok);
      if (!h.ok) return (setDownMsg(h.message ?? h.error), setActive([]), setMatches([]));
      const pairs = (['peaks', 'spinyamb', 'freecell', 'kockice', 'spider', 'blocks', 'blockfit', 'hexa'] as const).flatMap((g) => ['quick', 'race'].map((m) => [g, m] as const));
      const res = await Promise.all(pairs.map(([g, m]) => resolveRules(g, m)));
      setActive(res.flatMap((r, i) => (r.ok ? [{ game: pairs[i]![0], mode: pairs[i]![1], ...r.data }] : [])));
      const m = await listMatches();
      setMatches(m.ok ? m.data : []);
    })();
  }, []);

  const s = stats;
  const games = [...new Set((active ?? []).map((a) => a.game))];
  const modes = active ? [...new Set(active.map((a) => a.mode))] : ['quick', 'race'];
  const series = s?.series ?? [];
  // zarada od reklama: službeni AdMob izvještaj, inače procjena iz aplikacije; null = još nema zarade
  const adEarnings = s ? (s.money.ads.admob?.earnings ?? (s.money.ads.revenue.impressions ? s.money.ads.revenue.earnings : null)) : null;
  const totalGames = series.reduce((n, d) => n + d.games, 0);
  const hours = s ? localHours(s.hoursUtc) : [];

  return (
    <div className="grid gap-5">
      <PageHeader
        title="Pregled"
        badge={
          up === null ? (
            <Skeleton className="h-5 w-24 rounded-full" />
          ) : up ? (
            <Badge variant="outline" className="gap-1.5">
              <span className="size-2 rounded-full bg-emerald-500" /> server radi
            </Badge>
          ) : (
            <Badge variant="destructive" title={downMsg}>
              server nije dostupan
            </Badge>
          )
        }
        description="Igrači, partije, novac i prodavnica za izabrani period. Dani su po UTC-u, sati igranja po tvom vremenu."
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

      {/* glavne brojke */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {!s ? (
          [0, 1, 2, 3, 4, 5].map((i) => <StatSkeleton key={i} />)
        ) : (
          <>
            <Kpi accent label="Aktivni sada" value={num(s.active.now)} sub={`${num(s.active.inRooms)} u online sobama (${s.active.rooms})`} />
            <Kpi label="Aktivni danas" value={num(s.active.today)} sub={`sedmica ${num(s.active.week)} · mjesec ${num(s.active.month)}`} />
            <Kpi label="Igrača ukupno" value={num(s.players.total)} sub={`${num(s.players.registered)} registrovanih · +${num(s.players.newInPeriod)} novih`} />
            <Kpi label={`Partija (${days} d)`} value={num(totalGames)} sub={`${pctOf(s.active.period, s.players.total)} igrača aktivno`} />
            <Kpi label={`Prihod (${days} d)`} value={usd(s.money.iap.usd)} sub={`${num(s.money.iap.purchases)} kupovina · ${num(s.money.iap.payers)} platilaca`} />
            <Kpi
              label={`Reklame (${days} d)`}
              value={adEarnings !== null ? money(adEarnings, s.adCurrency) : num(s.money.ads.rewardedTotal + s.money.ads.interstitials)}
              sub={
                adEarnings !== null
                  ? `${num(s.money.ads.admob?.impressions ?? s.money.ads.revenue.impressions)} prikaza · ${s.money.ads.admob ? 'AdMob' : 'procjena'}`
                  : `${num(s.money.ads.rewardedTotal)} za nagradu · ${num(s.money.ads.interstitials)} između partija`
              }
            />
          </>
        )}
      </div>

      {/* aktivnost i platforme */}
      <div className="grid gap-4 xl:grid-cols-[2fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Aktivni igrači po danu</CardTitle>
            <CardDescription>Igrači koji su taj dan otvorili aplikaciju ili odigrali partiju.</CardDescription>
          </CardHeader>
          <CardContent>{!s ? <Skeleton className="h-[162px] w-full" /> : <ColumnChart data={series.map((d) => ({ label: dayLabel(d.day), value: d.players, tip: `${num(d.players)} igrača · ${num(d.opens)} ulazaka · +${num(d.newPlayers)} novih` }))} />}</CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Platforme</CardTitle>
            <CardDescription>Aktivni u periodu (svi igrači ispod). „Nepoznato“ = stara verzija aplikacije.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-5">
            {!s ? (
              <Skeleton className="h-28 w-full" />
            ) : (
              <>
                <StackBar parts={(['android', 'ios', 'unknown'] as const).map((p) => ({ label: PLATFORM_NAME[p]!, value: s.platforms.active[p], color: PLATFORM_COLOR[p] }))} />
                <div className="text-xs text-muted-foreground">
                  Svi igrači: Android {num(s.platforms.all.android)} · iOS {num(s.platforms.all.ios)} · nepoznato {num(s.platforms.all.unknown)}
                </div>
                {/* PLAN A14.4: države (cijela mapa na stranici Države) */}
                <div className="grid gap-2 border-t pt-4">
                  <div className="flex items-baseline justify-between text-sm">
                    <span className="font-medium">Države (aktivni)</span>
                    <Link href="/countries" className="text-xs text-muted-foreground hover:text-foreground hover:underline">
                      Mapa i sve države ({num(s.countries.count)}) →
                    </Link>
                  </div>
                  <BarList rows={s.countries.top.map((c) => ({ label: <CountryLabel code={c.country} />, value: c.active }))} empty="Još nema igrača sa poznatom državom." />
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* igre */}
      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Koliko se koja igra igra</CardTitle>
            <CardDescription>Partije koje je server provjerio (solo, kampanja, izazov dana, utrka, turnir).</CardDescription>
          </CardHeader>
          <CardContent>
            {!s ? (
              <TableSkeleton rows={6} cols={5} />
            ) : s.games.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Još nema partija u ovom periodu.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Igra</TableHead>
                    <TableHead className="w-[38%]">Partija</TableHead>
                    <TableHead className="text-right">Igrača</TableHead>
                    <TableHead className="text-right">Pobjede</TableHead>
                    <TableHead>Načini</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {s.games.map((g) => (
                    <TableRow key={g.game}>
                      <TableCell className="font-medium">{PLAY_GAME_NAME[g.game] ?? g.game}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 flex-1 rounded-full bg-muted">
                            <div className="h-full rounded-full bg-primary/80" style={{ width: `${(g.plays / Math.max(1, s.games[0]!.plays)) * 100}%` }} />
                          </div>
                          <span className="w-12 text-right tabular-nums">{num(g.plays)}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{num(g.players)}</TableCell>
                      <TableCell className="text-right tabular-nums">{g.game === 'spinyamb' && !g.wins ? '—' : pctOf(g.wins, g.plays)}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {Object.entries(g.modes)
                          .sort((a, b) => b[1] - a[1])
                          .map(([m, n]) => `${PLAY_MODE_NAME[m] ?? m} ${num(n)}`)
                          .join(' · ')}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
        <div className="grid gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Partije po danu</CardTitle>
            </CardHeader>
            <CardContent>{!s ? <Skeleton className="h-[122px] w-full" /> : <ColumnChart height={100} data={series.map((d) => ({ label: dayLabel(d.day), value: d.games }))} />}</CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Kad se igra</CardTitle>
              <CardDescription>Partije po satu u danu (tvoje vrijeme).</CardDescription>
            </CardHeader>
            <CardContent>{!s ? <Skeleton className="h-[122px] w-full" /> : <ColumnChart height={100} data={hours.map((n, h) => ({ label: `${String(h).padStart(2, '0')}:00`, value: n }))} />}</CardContent>
          </Card>
        </div>
      </div>

      {/* novac */}
      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Prihod po danu (store)</CardTitle>
            <CardDescription>USD bruto kako ga javi RevenueCat (prije provizije Google Play / App Storea, ~15–30 %), bez vraćenih i test kupovina. Zarada od reklama je u kartici Reklame.</CardDescription>
          </CardHeader>
          <CardContent>
            {!s ? (
              <Skeleton className="h-[162px] w-full" />
            ) : (
              <ColumnChart data={series.map((d) => ({ label: dayLabel(d.day), value: d.revenueUsd, tip: `${usd(d.revenueUsd)} · ${num(d.purchases)} kupovina` }))} format={usd} empty="Još nema pravih kupovina u ovom periodu." />
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Reklame</CardTitle>
            <CardDescription>Odgledane za nagradu (potvrdio AdMob) i prikazane između partija, i zarada po vrsti (eCPM = zarada na 1.000 prikaza).</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-5">
            {!s ? (
              <Skeleton className="h-40 w-full" />
            ) : (
              <>
                <BarList
                  rows={[
                    ...Object.entries(AD_KIND_NAME).map(([k, label]) => ({ label: `Za nagradu: ${label}`, value: s.money.ads.rewarded[k] ?? 0 })),
                    { label: 'Između partija', value: s.money.ads.interstitials, sub: `${num(s.money.ads.interstitialPlayers)} igrača` },
                  ]}
                />
                <AdEarnings money={s.money} />
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Kupovine u storu</CardTitle>
            <CardDescription>
              {s ? (
                <>
                  Ukupno {usd(s.money.iap.usd)} · povrati {num(s.money.iap.refunds)} ({usd(s.money.iap.refundedUsd)}) · test kupovina {num(s.money.iap.test)}
                </>
              ) : (
                'Po proizvodu.'
              )}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!s ? (
              <TableSkeleton rows={4} cols={4} />
            ) : s.money.iap.products.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Nema kupovina u ovom periodu.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Proizvod</TableHead>
                    <TableHead className="text-right">Kupljeno</TableHead>
                    <TableHead className="text-right">USD</TableHead>
                    <TableHead className="text-right">Povrati</TableHead>
                    <TableHead className="text-right">Test</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {s.money.iap.products.map((p) => (
                    <TableRow key={p.product}>
                      <TableCell className="font-medium">{STORE_PRODUCT_NAME(p.product)}</TableCell>
                      <TableCell className="text-right tabular-nums">{num(p.n)}</TableCell>
                      <TableCell className="text-right tabular-nums">{usd(p.usd)}</TableCell>
                      <TableCell className="text-right tabular-nums">{p.refunds || ''}</TableCell>
                      <TableCell className="text-right text-muted-foreground tabular-nums">{p.test || ''}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Prodavnica za coinse</CardTitle>
            <CardDescription>{s ? `${num(s.money.shop.purchases)} kupovina · ${num(s.money.shop.coins)} 🪙 potrošeno` : 'Po stavci.'}</CardDescription>
          </CardHeader>
          <CardContent>{!s ? <Skeleton className="h-32 w-full" /> : <BarList rows={s.money.shop.items.map((i) => ({ label: COIN_ITEM_NAME(i.item), value: i.n, sub: `${num(i.coins)} 🪙` }))} />}</CardContent>
        </Card>
      </div>

      {/* prodavnica: šta ljude zanima */}
      <div className="grid gap-4 xl:grid-cols-[1fr_2fr]">
        <Card>
          <CardHeader>
            <CardTitle>Otkud otvaraju prodavnicu</CardTitle>
          </CardHeader>
          <CardContent>{!s ? <Skeleton className="h-32 w-full" /> : <BarList rows={s.shop.opens.map((o) => ({ label: shopFromName(o.from), value: o.n, sub: `${num(o.players)} igrača` }))} />}</CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Šta pritiskaju u prodavnici</CardTitle>
            <CardDescription>Pritisci dugmadi (i kad nema dovoljno coinsa ili je kupovina otkazana) i koliko ih je završilo kupovinom.</CardDescription>
          </CardHeader>
          <CardContent>
            {!s ? (
              <TableSkeleton rows={5} cols={5} />
            ) : s.shop.taps.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Još nema pritisaka u ovom periodu.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Dugme</TableHead>
                    <TableHead className="w-[34%]">Pritisaka</TableHead>
                    <TableHead className="text-right">Igrača</TableHead>
                    <TableHead className="text-right">Kupljeno</TableHead>
                    <TableHead className="text-right">Konverzija</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {s.shop.taps.map((t) => (
                    <TableRow key={t.key}>
                      <TableCell className="font-medium">{shopItemName(t.key)}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 flex-1 rounded-full bg-muted">
                            <div className="h-full rounded-full bg-primary/80" style={{ width: `${(t.n / Math.max(1, s.shop.taps[0]!.n)) * 100}%` }} />
                          </div>
                          <span className="w-10 text-right tabular-nums">{num(t.n)}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{num(t.players)}</TableCell>
                      <TableCell className="text-right tabular-nums">{t.done === null ? '—' : num(t.done)}</TableCell>
                      <TableCell className="text-right tabular-nums">{t.done === null ? '—' : pctOf(Math.min(t.done, t.n), t.n)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      {/* igrači i web */}
      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-2">
            <div className="grid gap-1">
              <CardTitle>Najčešće ulaze</CardTitle>
              <CardDescription>Najviše aktivnih dana u periodu, pa najviše ulazaka.</CardDescription>
            </div>
            <Link href="/players?sort=active" className="text-sm text-primary hover:underline">
              Svi igrači →
            </Link>
          </CardHeader>
          <CardContent>
            {!s ? (
              <TableSkeleton rows={6} cols={5} />
            ) : s.topPlayers.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Nema aktivnih igrača u ovom periodu.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Igrač</TableHead>
                    <TableHead className="text-right">Dana</TableHead>
                    <TableHead className="text-right">Ulazaka</TableHead>
                    <TableHead className="text-right">Partija</TableHead>
                    <TableHead>Zadnji put</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {s.topPlayers.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell>
                        <Link href={`/players/${p.id}`} className="font-medium hover:underline">
                          {p.name}
                        </Link>
                        {p.platform && <span className="ml-1.5 text-xs text-muted-foreground">{PLATFORM_NAME[p.platform]}</span>}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{p.days}</TableCell>
                      <TableCell className="text-right tabular-nums">{num(p.opens)}</TableCell>
                      <TableCell className="text-right tabular-nums">{num(p.games)}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{ago(p.lastSeenAt)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Web stranica</CardTitle>
            <CardDescription>{s ? `${num(s.web.visitors)} posjetilaca · ${num(s.web.views)} pregleda (bez kolačića, posjetilac = po danu)` : 'Posjete po danu.'}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-5">
            {!s ? (
              <Skeleton className="h-[122px] w-full" />
            ) : (
              <ColumnChart height={90} data={series.map((d) => ({ label: dayLabel(d.day), value: d.webVisitors, tip: `${num(d.webVisitors)} posjetilaca · ${num(d.webViews)} pregleda` }))} empty="Još nema posjeta u ovom periodu." />
            )}
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="grid content-start gap-2">
                <div className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Stranice</div>
                {!s ? <Skeleton className="h-24 w-full" /> : <BarList rows={s.web.pages.map((p) => ({ label: p.path, value: p.views, sub: `${num(p.visitors)} pos.` }))} />}
              </div>
              <div className="grid content-start gap-2">
                <div className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Odakle dolaze</div>
                {!s ? <Skeleton className="h-24 w-full" /> : <BarList rows={s.web.referrers.map((r) => ({ label: r.host === 'direct' ? 'direktno / aplikacija' : r.host, value: r.views }))} />}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* tehničko: pravila i mečevi */}
      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Pravila koja trenutno važe</CardTitle>
            {!up && downMsg && <CardDescription className="text-destructive">{downMsg}. Pokreni server (`pnpm start` u backend).</CardDescription>}
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Igra</TableHead>
                  {modes.map((m) => (
                    <TableHead key={m}>{MODE_NAME[m] ?? m}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {!active && <TableRowsSkeleton rows={5} cols={3} />}
                {games.map((g) => (
                  <TableRow key={g}>
                    <TableCell className="font-medium">{GAME_NAME[g]}</TableCell>
                    {modes.map((m) => {
                      const a = active?.find((x) => x.game === g && x.mode === m);
                      return (
                        <TableCell key={m} className="text-muted-foreground">
                          {a ? (
                            <span className="inline-flex items-center gap-1.5">
                              {a.name}
                              <Badge variant="outline">v{a.version}</Badge>
                            </span>
                          ) : (
                            '—'
                          )}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Zadnji online mečevi</CardTitle>
          </CardHeader>
          <CardContent>
            {!matches ? (
              <TableSkeleton rows={4} cols={4} />
            ) : matches.length === 0 ? (
              <p className="text-sm text-muted-foreground">Još nema završenih mečeva.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Kraj</TableHead>
                    <TableHead>Igra</TableHead>
                    <TableHead>Poredak</TableHead>
                    <TableHead>Provjera</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {matches.slice(0, 10).map((m) => (
                    <TableRow key={m.matchId}>
                      <TableCell className="text-xs whitespace-nowrap">{new Date(m.endedAt).toLocaleString('bs-BA')}</TableCell>
                      <TableCell>
                        {GAME_NAME[m.gameId as GameId] ?? m.gameId}
                        <Badge variant="outline" className="ml-1.5">
                          {m.transport}
                        </Badge>
                      </TableCell>
                      <TableCell className="max-w-64 truncate text-xs" title={m.ranking.map((r) => `${r.place}. ${r.name} (${r.score})`).join(' · ')}>
                        {m.ranking.map((r) => `${r.place}. ${r.name} (${r.score.toLocaleString('bs-BA')})`).join(' · ')}
                      </TableCell>
                      <TableCell>
                        <span className="flex gap-1">
                          {m.verified ? <Badge>verifikovano</Badge> : m.transport === 'lan' ? <Badge variant="secondary">LAN</Badge> : <Badge variant="destructive">nije prošlo</Badge>}
                          {m.suspicious && (
                            <Badge variant="destructive">
                              <ShieldAlert /> sumnjivo
                            </Badge>
                          )}
                        </span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

/**
 * PLAN A14.2: zarada od reklama po vrsti. Službeni AdMob izvještaj (kad je povezan) i procjena koju javlja aplikacija
 * (AdMob "paid" događaj po prikazu). Test reklame javljaju 0.
 */
function AdEarnings({ money: m }: { money: Money }) {
  const a = m.ads.admob;
  const r = m.ads.revenue;
  const rows = a ? a.byFormat : r.byFormat;
  const cur = a?.currency ?? r.currency ?? 'USD';
  return (
    <div className="grid gap-2 border-t pt-4">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="font-medium">Zarada</span>
        <span className="text-xs text-muted-foreground">{a ? 'AdMob izvještaj' : 'procjena iz aplikacije'}</span>
      </div>
      {rows.length === 0 ? (
        <p className="text-xs text-muted-foreground">Još nema zarade (test reklame javljaju 0; prave stižu sa pravim AdMob ID-jevima).</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Vrsta</TableHead>
              <TableHead className="text-right">Prikazi</TableHead>
              <TableHead className="text-right">Zarada</TableHead>
              <TableHead className="text-right">eCPM</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((f) => (
              <TableRow key={f.format}>
                <TableCell>{AD_FORMAT_NAME(f.format)}</TableCell>
                <TableCell className="text-right tabular-nums">{num(f.impressions)}</TableCell>
                <TableCell className="text-right tabular-nums">{money(f.earnings, cur)}</TableCell>
                <TableCell className="text-right tabular-nums">{f.ecpm !== null ? money(f.ecpm, cur) : '—'}</TableCell>
              </TableRow>
            ))}
            <TableRow className="font-semibold">
              <TableCell>Ukupno</TableCell>
              <TableCell className="text-right tabular-nums">{num(a ? a.impressions : r.impressions)}</TableCell>
              <TableCell className="text-right tabular-nums">{money(a ? a.earnings : r.earnings, cur)}</TableCell>
              <TableCell className="text-right tabular-nums">{(a ? a.ecpm : r.ecpm) !== null ? money((a ? a.ecpm : r.ecpm)!, cur) : '—'}</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      )}
      {a && (
        <div className="text-xs text-muted-foreground">
          Zahtjevi {num(a.requests)} · popunjenost {a.matchRate !== null ? `${a.matchRate} %` : '—'} · klikovi {num(a.clicks)}
          {r.impressions > 0 && ` · procjena iz aplikacije ${money(r.earnings, r.currency ?? cur)}`}
        </div>
      )}
    </div>
  );
}
