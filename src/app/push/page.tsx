'use client';

import { Bell, Search, Send } from 'lucide-react';
import { useEffect, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/page-header';
import { CardSkeleton, PageSkeleton } from '@/components/skeletons';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dropdown } from '@/components/ui/dropdown';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { getPushStats, searchPlayers, sendPush, type PlayerRow, type PushSend, type PushStats } from '@/lib/api';

type Target = PushSend['target'];
const TARGETS: { value: Target; label: string }[] = [
  { value: 'all', label: 'Svi igrači sa uključenim obavijestima' },
  { value: 'android', label: 'Samo Android' },
  { value: 'ios', label: 'Samo iOS' },
  { value: 'player', label: 'Jedan igrač (proba)' },
];

/** Push obavijesti: stanje (ključevi na serveru, uređaji) i slanje obavijesti igračima (backend src/push.ts). */
export default function PushPage() {
  const [stats, setStats] = useState<PushStats | null>(null);
  const [target, setTarget] = useState<Target>('player');
  const [player, setPlayer] = useState<PlayerRow | null>(null);
  const [q, setQ] = useState('');
  const [found, setFound] = useState<PlayerRow[]>([]);
  const [title, setTitle] = useState({ bs: '', en: '' });
  const [body, setBody] = useState({ bs: '', en: '' });
  const [busy, start] = useTransition();

  const load = () =>
    void getPushStats().then((r) => {
      if (!r.ok) return void toast.error(r.message ?? r.error);
      setStats(r.data);
    });
  useEffect(load, []);

  if (!stats)
    return (
      <PageSkeleton title="Push obavijesti" description actions={1}>
        <div className="grid gap-5 xl:grid-cols-[1fr_2fr]">
          <CardSkeleton />
          <CardSkeleton lines={6} />
        </div>
      </PageSkeleton>
    );

  const anyKeys = stats.configured.android || stats.configured.ios;
  const reach = target === 'all' ? stats.tokens.android + stats.tokens.ios : target === 'android' ? stats.tokens.android : target === 'ios' ? stats.tokens.ios : null;
  const ready = anyKeys && title.bs.trim() && body.bs.trim() && (target !== 'player' || player);

  const search = () =>
    start(async () => {
      const r = await searchPlayers(q.trim());
      if (!r.ok) return void toast.error(r.message ?? r.error);
      setFound(r.data.slice(0, 8));
    });

  const send = () => {
    if (target !== 'player' && !confirm(`Poslati obavijest na ${reach} uređaja? Ovo se ne može povući.`)) return;
    start(async () => {
      const r = await sendPush({ target, playerId: target === 'player' ? player?.id : undefined, title, body });
      if (!r.ok) return void toast.error(r.message ?? r.error);
      const { sent, failed, removed, tokens } = r.data;
      if (tokens === 0) toast.warning('Nema uređaja sa uključenim obavijestima za ovaj izbor.');
      else toast.success(`Poslano: ${sent} od ${tokens}${failed ? ` · neuspjelo ${failed}` : ''}${removed ? ` · obrisano starih tokena ${removed}` : ''}`);
      load();
    });
  };

  return (
    <div className="grid gap-5">
      <PageHeader
        title="Push obavijesti"
        badge={!anyKeys ? <Badge variant="destructive">ključevi nisu podešeni</Badge> : undefined}
        description={
          <>
            Aplikacija sama šalje obavijesti za zahtjev za prijateljstvo, prihvaćeno prijateljstvo, poziv u sobu i punu energiju. Ovdje šalješ svoju obavijest (nova igra, događaj, turnir). Igrač dobija tekst na svom jeziku; prazan engleski = bosanski.
          </>
        }
        actions={
          <Button disabled={busy || !ready} onClick={send}>
            <Send /> Pošalji
          </Button>
        }
      />

      <div className="grid gap-5 xl:grid-cols-[1fr_2fr]">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="size-4" /> Stanje
            </CardTitle>
            <CardDescription>Uređaji na kojima su obavijesti uključene.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm">
            {(
              [
                ['Android', stats.configured.android, stats.tokens.android, 'FCM_SERVICE_ACCOUNT'],
                ['iOS', stats.configured.ios, stats.tokens.ios, 'APNS_KEY, APNS_KEY_ID, APNS_TEAM_ID'],
              ] as const
            ).map(([name, ok, n, env]) => (
              <div key={name} className="flex items-center justify-between gap-3 rounded-md border px-3 py-2.5">
                <div>
                  <div className="font-medium">{name}</div>
                  <div className="text-xs text-muted-foreground">{ok ? 'ključ podešen' : `nema ključa (${env})`}</div>
                </div>
                <div className="text-right">
                  <div className="text-lg font-semibold tabular-nums">{n}</div>
                  <Badge variant={ok ? 'secondary' : 'outline'}>{ok ? 'šalje se' : 'ne šalje se'}</Badge>
                </div>
              </div>
            ))}
            <p className="text-muted-foreground">
              Igrača sa uključenim obavijestima: <b className="text-foreground">{stats.players}</b>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Nova obavijest</CardTitle>
            <CardDescription>Naslov do 80 znakova, tekst do 240. Na telefonu se vidi prvih ~40 znakova naslova i 2 reda teksta.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="grid gap-1.5">
              <Label>Kome</Label>
              <Dropdown value={target} onChange={setTarget} options={TARGETS} aria-label="Kome" />
              {reach !== null && <p className="text-xs text-muted-foreground">{reach} uređaja</p>}
            </div>
            {target === 'player' && (
              <div className="grid gap-2">
                <div className="flex gap-2">
                  <Input placeholder="guest123, nadimak ili id" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && q.trim() && search()} />
                  <Button variant="outline" disabled={busy || !q.trim()} onClick={search}>
                    <Search /> Traži
                  </Button>
                </div>
                {player && (
                  <p className="text-sm">
                    Izabran: <b>{player.name}</b>
                  </p>
                )}
                {found.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {found.map((p) => (
                      <Button key={p.id} size="sm" variant={player?.id === p.id ? 'default' : 'outline'} onClick={() => setPlayer(p)}>
                        {p.name}
                      </Button>
                    ))}
                  </div>
                )}
              </div>
            )}
            <div className="grid gap-4 md:grid-cols-2">
              {(['bs', 'en'] as const).map((l) => (
                <div key={l} className="grid gap-3">
                  <div className="grid gap-1.5">
                    <Label>Naslov ({l === 'bs' ? 'bosanski' : 'engleski'})</Label>
                    <Input maxLength={80} placeholder={l === 'bs' ? 'npr. Stigla je nova igra!' : 'e.g. A new game is here!'} value={title[l]} onChange={(e) => setTitle({ ...title, [l]: e.target.value })} />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Tekst ({l === 'bs' ? 'bosanski' : 'engleski'})</Label>
                    <Textarea rows={3} maxLength={240} placeholder={l === 'bs' ? 'npr. Slagalica je u aplikaciji. Probaj kampanju!' : 'e.g. Block Fit is in the app. Try the campaign!'} value={body[l]} onChange={(e) => setBody({ ...body, [l]: e.target.value })} />
                    <p className="text-xs text-muted-foreground">{body[l].length} / 240</p>
                  </div>
                </div>
              ))}
            </div>
            {/* pregled kako izgleda na telefonu */}
            <div className="grid gap-1.5">
              <Label>Pregled</Label>
              <div className="flex max-w-md items-start gap-3 rounded-2xl border bg-muted/40 p-3">
                <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#0a0f1e] text-[#ffcc33]">▲</div>
                <div className="min-w-0">
                  <div className="text-xs text-muted-foreground">PeakSpin · sada</div>
                  <div className="truncate font-semibold">{title.bs || 'Naslov obavijesti'}</div>
                  <div className="line-clamp-2 text-sm text-muted-foreground">{body.bs || 'Tekst obavijesti'}</div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
