'use client';

import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { BarList, ColumnChart, Kpi } from '@/components/charts';
import { PageHeader } from '@/components/page-header';
import { CardSkeleton, PageSkeleton, StatSkeleton, TableSkeleton } from '@/components/skeletons';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { statsPlayer, type StatsPlayer } from '@/lib/api';
import { CAMPAIGN_GAME_NAME } from '@/lib/rules';
import { AD_KIND_NAME, COIN_ITEM_NAME, LEAGUE_NAME, PLATFORM_NAME, PLAY_GAME_NAME, PLAY_MODE_NAME, STORE_PRODUCT_NAME, ago, dayLabel, isOnline, localHours, money, num, pctOf, shopFromName, shopItemName, usd } from '@/lib/stats';
import { CountryLabel } from '@/components/country-label';

/**
 * Jedan igrač: kad je bio online i koliko često ulazi (zadnjih 90 dana), koje igre igra i kako, dokle je sa
 * kampanjama, reklame, prodavnica (šta je pritiskao) i kupovine, profil i zadnje partije.
 */
export default function PlayerPage() {
  const { id } = useParams<{ id: string }>();
  const [p, setP] = useState<StatsPlayer | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void statsPlayer(id).then((r) => (r.ok ? setP(r.data) : setError(r.status === 404 ? 'Igrač ne postoji (ili je obrisao nalog).' : (r.message ?? r.error))));
  }, [id]);

  if (error)
    return (
      <div className="grid gap-5">
        <PageHeader back={{ href: '/players', label: 'Igrači' }} title="Igrač" />
        <p className="text-destructive">{error}</p>
      </div>
    );
  if (!p)
    return (
      <PageSkeleton back={{ href: '/players', label: 'Igrači' }} badges={3} actions={0}>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <StatSkeleton key={i} />
          ))}
        </div>
        <div className="grid gap-4 xl:grid-cols-[2fr_1fr]">
          <CardSkeleton lines={5} />
          <CardSkeleton lines={8} />
        </div>
        <Card>
          <CardContent>
            <TableSkeleton rows={5} cols={5} />
          </CardContent>
        </Card>
      </PageSkeleton>
    );

  const a = p.activity;
  const totalPlays = p.games.reduce((n, g) => n + g.plays, 0);
  const totalWins = p.games.reduce((n, g) => n + g.wins, 0);
  const stars = p.campaigns.reduce((n, c) => n + c.stars, 0);
  const maxStars = p.campaigns.reduce((n, c) => n + c.maxStars, 0);
  const m = p.money.allTime;
  const online = isOnline(p.lastSeenAt);

  // igre: zbir po igri (načini u istom redu)
  const byGame = [...new Set(p.games.map((g) => g.game))]
    .map((game) => {
      const rows = p.games.filter((g) => g.game === game);
      return { game, plays: rows.reduce((n, r) => n + r.plays, 0), wins: rows.reduce((n, r) => n + r.wins, 0), best: Math.max(...rows.map((r) => r.best)), last: rows.map((r) => r.last).sort().at(-1)!, rows };
    })
    .sort((x, y) => y.plays - x.plays);

  // 90 dana: kvadratić po danu, tamniji = više ulazaka
  const today = new Date();
  const days = Array.from({ length: 90 }, (_, i) => {
    const d = new Date(today.getTime() - (89 - i) * 86_400_000).toISOString().slice(0, 10);
    return { day: d, row: a.days.find((x) => x.day === d) };
  });
  const maxOpens = Math.max(1, ...a.days.map((d) => d.opens));

  return (
    <div className="grid gap-5">
      <PageHeader
        back={{ href: '/players', label: 'Igrači' }}
        title={p.name}
        badge={
          <>
            {online ? (
              <Badge className="gap-1.5 bg-emerald-600 text-white">
                <span className="size-2 rounded-full bg-white" /> online
              </Badge>
            ) : (
              <Badge variant="outline">{ago(p.lastSeenAt)}</Badge>
            )}
            {p.platform && (
              <Badge variant="outline">
                {PLATFORM_NAME[p.platform]}
                {p.appVersion ? ` · v${p.appVersion}` : ''}
              </Badge>
            )}
            {p.country && (
              <Badge variant="outline">
                <CountryLabel code={p.country} />
              </Badge>
            )}
            <Badge variant={p.identities.length ? 'secondary' : 'outline'}>{p.identities.length ? 'registrovan' : `gost ${p.guestNumber}`}</Badge>
            {p.wallet.noAds && <Badge>bez reklama</Badge>}
            <Badge variant="outline">liga: {LEAGUE_NAME[p.leagueTier] ?? p.leagueTier}</Badge>
          </>
        }
        description={`Nalog od ${new Date(p.createdAt).toLocaleDateString('bs-BA')} · zadnji put ${new Date(p.lastSeenAt).toLocaleString('bs-BA')} · id ${p.id}`}
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Kpi accent={online} label="Zadnji put online" value={online ? 'sada' : ago(p.lastSeenAt)} sub={new Date(p.lastSeenAt).toLocaleString('bs-BA')} />
        <Kpi label="Aktivnih dana (30 d)" value={`${a.activeDays30} / 30`} sub={`${num(a.opens30)} ulazaka${a.avgGapDays !== null ? ` · svakih ${a.avgGapDays} d` : ''}`} />
        <Kpi label="Partija ukupno" value={num(totalPlays)} sub={`pobjede ${pctOf(totalWins, totalPlays)} · online ${num(p.online.matches)} (${num(p.online.wins)} 🏆)`} />
        <Kpi label="Kampanje" value={`${num(stars)} ★`} sub={`od ${num(maxStars)} · ${p.campaigns.reduce((n, c) => n + c.cleared, 0)} nivoa pređeno`} />
        <Kpi label="Potrošio (store)" value={usd(m.iap.usd)} sub={`${num(m.iap.purchases)} kupovina${m.iap.refunds ? ` · ${m.iap.refunds} povrata` : ''}${m.iap.test ? ` · ${m.iap.test} test` : ''}`} />
        <Kpi
          label="Reklame"
          value={num(m.ads.rewardedTotal + m.ads.interstitials)}
          sub={`${num(m.ads.rewardedTotal)} za nagradu · ${num(m.ads.interstitials)} između${m.ads.revenue.impressions ? ` · zarada ${money(m.ads.revenue.earnings, m.ads.revenue.currency ?? 'USD')}` : ''}`}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[2fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Kad ulazi</CardTitle>
            <CardDescription>
              Zadnjih 90 dana: {a.activeDays90} aktivnih dana. Tamnije = više ulazaka tog dana.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-5">
            <div className="grid grid-flow-col grid-rows-7 justify-start gap-[3px]">
              {days.map(({ day, row }) => (
                <div
                  key={day}
                  title={row ? `${dayLabel(day)}: ${row.opens} ulazaka, ${new Date(row.firstAt).toLocaleTimeString('bs-BA', { hour: '2-digit', minute: '2-digit' })}–${new Date(row.lastAt).toLocaleTimeString('bs-BA', { hour: '2-digit', minute: '2-digit' })}` : `${dayLabel(day)}: nije ulazio`}
                  className="size-3.5 rounded-[3px] bg-muted"
                  style={row ? { background: `color-mix(in oklch, var(--primary) ${25 + (row.opens / maxOpens) * 75}%, transparent)` } : undefined}
                />
              ))}
            </div>
            <div>
              <div className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Sati igranja (tvoje vrijeme)</div>
              <ColumnChart height={80} data={localHours(a.hoursUtc).map((n, h) => ({ label: `${String(h).padStart(2, '0')}:00`, value: n }))} empty="Još nema partija." />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Profil</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              <dt className="text-muted-foreground">Nadimak</dt>
              <dd>{p.nickname ?? '—'}</dd>
              <dt className="text-muted-foreground">Gost broj</dt>
              <dd>guest{p.guestNumber}</dd>
              <dt className="text-muted-foreground">Prijava</dt>
              <dd className="break-all">{p.identities.length ? p.identities.map((i) => `${i.provider}${i.email ? `: ${i.email}` : ''}`).join(', ') : 'samo gost'}</dd>
              <dt className="text-muted-foreground">Uređaji</dt>
              <dd>{p.devices.length ? p.devices.join(', ') : '—'}</dd>
              <dt className="text-muted-foreground">Nivo</dt>
              <dd>
                {p.wallet.level} <span className="text-muted-foreground">({num(p.wallet.xp)} XP)</span>
              </dd>
              <dt className="text-muted-foreground">Novčanik</dt>
              <dd>
                {num(p.wallet.coins)} 🪙 · {p.wallet.hints} 💡 · {p.wallet.energyUnlimitedMs !== null ? '∞' : p.wallet.energy} ⚡
              </dd>
              <dt className="text-muted-foreground">Društvo</dt>
              <dd>
                {p.social.friends} prijatelja · {p.social.groups} grupa
              </dd>
              <dt className="text-muted-foreground">Rang liste</dt>
              <dd>{p.best.length ? p.best.map((b) => `${PLAY_GAME_NAME[b.board] ?? b.board} ${num(b.score)}`).join(' · ') : '—'}</dd>
            </dl>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Igre</CardTitle>
          <CardDescription>Sve partije koje je server provjerio, po igri i načinu.</CardDescription>
        </CardHeader>
        <CardContent>
          {byGame.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Još nema partija.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Igra</TableHead>
                  <TableHead className="w-[30%]">Partija</TableHead>
                  <TableHead className="text-right">Pobjede</TableHead>
                  <TableHead className="text-right">Najbolje</TableHead>
                  <TableHead>Načini</TableHead>
                  <TableHead>Zadnja</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {byGame.map((g) => (
                  <TableRow key={g.game}>
                    <TableCell className="font-medium">{PLAY_GAME_NAME[g.game] ?? g.game}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 flex-1 rounded-full bg-muted">
                          <div className="h-full rounded-full bg-primary/80" style={{ width: `${(g.plays / byGame[0]!.plays) * 100}%` }} />
                        </div>
                        <span className="w-10 text-right tabular-nums">{num(g.plays)}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{g.game === 'spinyamb' && !g.wins ? '—' : pctOf(g.wins, g.plays)}</TableCell>
                    <TableCell className="text-right tabular-nums">{num(g.best)}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {g.rows
                        .sort((x, y) => y.plays - x.plays)
                        .map((r) => `${PLAY_MODE_NAME[r.mode] ?? r.mode} ${r.plays}`)
                        .join(' · ')}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{ago(g.last)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <div>
        <h2 className="mb-3 text-sm font-semibold tracking-wide text-muted-foreground uppercase">Kampanje</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 min-[1900px]:grid-cols-6">
          {p.campaigns.map((c) => (
            <Card key={c.game} size="sm">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>{CAMPAIGN_GAME_NAME[c.game] ?? c.game}</CardTitle>
                {c.done ? <Badge>završena</Badge> : c.cleared === 0 ? <Badge variant="outline">nije počeo</Badge> : null}
              </CardHeader>
              <CardContent className="grid gap-2 text-sm">
                <div className="flex items-baseline justify-between">
                  <span>
                    <b className="tabular-nums">{c.cleared}</b> / {c.levels} nivoa
                  </span>
                  <span className="text-muted-foreground tabular-nums">
                    {c.stars} / {c.maxStars} ★
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-muted">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${c.levels ? (c.cleared / c.levels) * 100 : 0}%` }} />
                </div>
                <div className="text-xs text-muted-foreground">
                  {c.chapter ? `Poglavlje ${c.chapter.index}/${c.chapters}: ${c.chapter.name.bs}` : '—'}
                  {c.attempts > 0 && ` · ${num(c.attempts)} pokušaja`}
                  {c.lastAt && ` · ${ago(c.lastAt)}`}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Kupovine u storu</CardTitle>
            <CardDescription>
              Ukupno {usd(m.iap.usd)} (bruto, bez vraćenih) · zadnjih 30 dana {usd(p.money.last30.iap.usd)}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {p.money.purchases.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Nije ništa kupio.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Kada</TableHead>
                    <TableHead>Proizvod</TableHead>
                    <TableHead>Store</TableHead>
                    <TableHead className="text-right">Cijena</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {p.money.purchases.map((u) => (
                    <TableRow key={u.transactionId}>
                      <TableCell className="text-xs whitespace-nowrap">{new Date(u.at).toLocaleString('bs-BA')}</TableCell>
                      <TableCell className="font-medium">{STORE_PRODUCT_NAME(u.product)}</TableCell>
                      <TableCell className="text-xs">{u.store === 'PLAY_STORE' ? 'Google Play' : u.store === 'APP_STORE' ? 'App Store' : u.store}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {u.priceUsd !== null ? usd(u.priceUsd) : '—'}
                        {u.price !== null && u.currency && u.currency !== 'USD' && <div className="text-xs text-muted-foreground">{u.price.toLocaleString('bs-BA', { style: 'currency', currency: u.currency })}</div>}
                      </TableCell>
                      <TableCell>{u.refundedAt ? <Badge variant="destructive">vraćeno</Badge> : u.sandbox || u.store === 'test' ? <Badge variant="outline">test</Badge> : <Badge variant="secondary">plaćeno</Badge>}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Reklame i coinsi</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-5">
            <BarList
              rows={[
                ...Object.entries(AD_KIND_NAME).map(([k, label]) => ({ label: `▶ za nagradu: ${label}`, value: m.ads.rewarded[k] ?? 0 })),
                { label: 'Između partija', value: m.ads.interstitials },
              ]}
            />
            <div className="grid gap-2">
              <div className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Kupio za coinse</div>
              <BarList rows={m.shop.items.map((i) => ({ label: COIN_ITEM_NAME(i.item), value: i.n, sub: `${num(i.coins)} 🪙` }))} empty="Ništa." />
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Šta je pritiskao u prodavnici</CardTitle>
            <CardDescription>{p.money.shop.opens.length ? `Otvarao: ${p.money.shop.opens.map((o) => `${shopFromName(o.from)} ${o.n}×`).join(' · ')}` : 'Nije otvarao prodavnicu (ili stara verzija aplikacije).'}</CardDescription>
          </CardHeader>
          <CardContent>
            <BarList rows={p.money.shop.taps.map((t) => ({ label: shopItemName(t.key), value: t.n, sub: t.done !== null ? `kupljeno ${t.done}` : undefined }))} empty="Nema pritisaka." />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Zadnje partije</CardTitle>
          </CardHeader>
          <CardContent>
            {p.recent.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Još nema partija.</p>
            ) : (
              <Table>
                <TableBody>
                  {p.recent.map((r, i) => (
                    <TableRow key={i}>
                      <TableCell className="text-xs whitespace-nowrap text-muted-foreground">{new Date(r.at).toLocaleString('bs-BA')}</TableCell>
                      <TableCell className="font-medium">{PLAY_GAME_NAME[r.game] ?? r.game}</TableCell>
                      <TableCell className="text-xs">{PLAY_MODE_NAME[r.mode] ?? r.mode}</TableCell>
                      <TableCell className="text-right tabular-nums">{num(r.score)}</TableCell>
                      <TableCell className="w-8 text-center">{r.won === true ? '✓' : r.won === false ? <span className="text-muted-foreground">✕</span> : ''}</TableCell>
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
