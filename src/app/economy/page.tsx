'use client';

import { Gift, Search } from 'lucide-react';
import { useCallback, useEffect, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { economyStats, getPlayerEconomy, giftPlayer, searchPlayers, type EconomyStats, type PlayerEconomy, type PlayerRow } from '@/lib/api';
import { PageHeader } from '@/components/page-header';
import { StatSkeleton, TableSkeleton } from '@/components/skeletons';

/** Šta znači izvor u ledgeru (PLAN A9). */
const SOURCE: Record<string, string> = {
  'energy-spend': '⚡ kampanja (skinuto)',
  'energy-offline': '⚡ kampanja bez interneta',
  'energy-online': '⚡ javni online meč',
  'energy-refund': '⚡ vraćeno (pređen nivo, pobjeda)',
  shop: '🛒 prodavnica za coinse',
  ad: '▶ nagrađena reklama',
  'ad-double': '▶ udvostručeni coinsi',
  iap: '💳 kupovina u storu',
  'iap-refund': '↩ povrat novca',
  'admin-gift': '🎁 poklon (dashboard)',
  'energy-free': '🎁 besplatan pokušaj kampanje (A19.1)',
  'energy-levelup': '⚡ puna energija: novi nivo igrača',
  'energy-chapter': '⚡ puna energija: završeno poglavlje',
  'theme-stars': '🎨 tema za sve ★ poglavlja',
  'daily-gift': '🎁 dnevni poklon',
  pass: '🎟️ propusnica: preuzeta stepenica',
  'season-pass': '👑 plaćena propusnica (mjesec)',
};
const sign = (n: number) => (n > 0 ? `+${n}` : String(n));
const DAYS = [1, 7, 30, 90];

/**
 * Ekonomija (PLAN A9 faza 4): statistika energije, prodavnice, reklama i kupovina za izabrani period;
 * igrač po broju gosta, nadimku ili id-u: novčanik, istorija (zadnjih 150 stavki) i poklon podrške.
 */
export default function EconomyPage() {
  const [days, setDays] = useState(7);
  const [stats, setStats] = useState<EconomyStats | null>(null);
  useEffect(() => {
    void economyStats(days).then((r) => {
      if (!r.ok) return void toast.error(r.message ?? r.error);
      setStats(r.data);
    });
  }, [days]);

  const [q, setQ] = useState('');
  const [found, setFound] = useState<PlayerRow[] | null>(null);
  const [player, setPlayer] = useState<PlayerEconomy | null>(null);
  const [busy, start] = useTransition();
  const search = () =>
    start(async () => {
      const r = await searchPlayers(q);
      if (!r.ok) return void toast.error(r.message ?? r.error);
      setFound(r.data);
    });
  const open = useCallback(
    (id: string) =>
      start(async () => {
        const r = await getPlayerEconomy(id);
        if (!r.ok) return void toast.error(r.message ?? r.error);
        setPlayer(r.data);
      }),
    [],
  );

  const [gift, setGift] = useState({ coins: 0, hints: 0, energy: 0, reason: '' });
  const sendGift = () =>
    start(async () => {
      if (!player) return;
      if (!gift.reason.trim()) return void toast.error('Upiši razlog (vidi se u istoriji igrača).');
      const r = await giftPlayer(player.id, gift);
      if (!r.ok) return void toast.error(r.message ?? r.error);
      toast.success('Poklon je upisan.');
      setGift({ coins: 0, hints: 0, energy: 0, reason: '' });
      open(player.id);
    });

  const total = (pred: (r: EconomyStats['rows'][number]) => boolean, key: 'count' | 'coins' | 'hints' | 'energy') => (stats?.rows ?? []).filter(pred).reduce((n, r) => n + r[key], 0);

  return (
    <div className="grid gap-5">
      <PageHeader
        title="Ekonomija"
        description="Energija, prodavnica, reklame i kupovine (PLAN A9). Brojke i cijene se mijenjaju u Nagradama."
        actions={
          <div className="flex gap-1 rounded-lg border bg-card p-1">
            {DAYS.map((d) => (
              <button key={d} onClick={() => setDays(d)} className={`rounded-md px-3 py-1 text-sm ${d === days ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`}>
                {d === 1 ? 'Danas' : `${d} dana`}
              </button>
            ))}
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {!stats ? (
          [0, 1, 2, 3].map((i) => <StatSkeleton key={i} />)
        ) : (
          <>
        <Stat label="⚡ potrošeno" value={-total((r) => ['energy-spend', 'energy-offline', 'energy-online'].includes(r.source), 'energy')} sub={`vraćeno ${total((r) => r.source === 'energy-refund', 'energy')}`} />
        <Stat label="▶ nagrađene reklame" value={total((r) => r.source === 'ad' || r.source === 'ad-double', 'count')} sub={`dupli coinsi ${total((r) => r.source === 'ad-double', 'coins')} 🪙`} />
        <Stat label="🛒 kupovine za coinse" value={total((r) => r.source === 'shop', 'count')} sub={`${-total((r) => r.source === 'shop', 'coins')} 🪙 potrošeno`} />
        <Stat label="💳 kupovine u storu" value={total((r) => r.source === 'iap', 'count')} sub={`${stats?.payingPlayers ?? 0} igrača · povrati ${total((r) => r.source === 'iap-refund', 'count')}`} />
          </>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Po vrsti</CardTitle>
        </CardHeader>
        <CardContent>
          {!stats ? (
            <TableSkeleton rows={4} cols={6} />
          ) : stats.rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">Ništa u ovom periodu.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="text-left text-muted-foreground">
                <tr>
                  <th className="py-1">Izvor</th>
                  <th>Detalj</th>
                  <th className="text-right">Broj</th>
                  <th className="text-right">🪙</th>
                  <th className="text-right">💡</th>
                  <th className="text-right">⚡</th>
                </tr>
              </thead>
              <tbody>
                {stats.rows.map((r) => (
                  <tr key={`${r.source}|${r.reason}`} className="border-t">
                    <td className="py-1.5">{SOURCE[r.source] ?? r.source}</td>
                    <td className="font-mono text-xs text-muted-foreground">{r.reason}</td>
                    <td className="text-right">{r.count}</td>
                    <td className="text-right">{r.coins ? sign(r.coins) : ''}</td>
                    <td className="text-right">{r.hints ? sign(r.hints) : ''}</td>
                    <td className="text-right">{r.energy ? sign(r.energy) : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Igrač</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              search();
            }}
          >
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="guest123, nadimak ili id igrača" />
            <Button type="submit" disabled={busy}>
              <Search className="size-4" /> Traži
            </Button>
          </form>
          {found && (
            <div className="flex flex-wrap gap-2">
              {found.length === 0 && <span className="text-sm text-muted-foreground">Nema igrača.</span>}
              {found.map((p) => (
                <Button key={p.id} size="sm" variant={player?.id === p.id ? 'default' : 'outline'} onClick={() => open(p.id)}>
                  {p.name} · {p.wallet.coins} 🪙 · {p.wallet.energy} ⚡
                </Button>
              ))}
            </div>
          )}

          {player && (
            <div className="grid gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-lg font-semibold">{player.name}</span>
                <Badge variant="outline">guest{player.guestNumber}</Badge>
                {player.wallet.noAds && <Badge>Bez reklama</Badge>}
                {player.wallet.energyUnlimitedMs !== null && <Badge>∞ ⚡ još {Math.ceil(player.wallet.energyUnlimitedMs / 60000)} min</Badge>}
                <span className="text-sm text-muted-foreground">
                  zadnji put {new Date(player.lastSeenAt).toLocaleString('bs')} · nalog od {new Date(player.createdAt).toLocaleDateString('bs')}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
                <Stat label="🪙 coinsi" value={player.wallet.coins} />
                <Stat label="💡 pomoć" value={player.wallet.hints} />
                <Stat label="⚡ energija" value={player.wallet.energy} sub={player.wallet.energyNextInMs ? `sljedeća za ${Math.ceil(player.wallet.energyNextInMs / 60000)} min` : 'puna'} />
                <Stat label="Nivo" value={player.wallet.level} sub={`${player.wallet.xp} XP`} />
                <Stat label="▶ reklame danas" value={player.ads.remaining.energy + player.ads.remaining.hints + player.ads.remaining.coins2x} sub={`preostalo: ⚡ ${player.ads.remaining.energy} · 💡 ${player.ads.remaining.hints} · 2× ${player.ads.remaining.coins2x}`} />
              </div>

              <div className="grid gap-2 rounded-lg border p-3">
                <div className="flex items-center gap-2 font-medium">
                  <Gift className="size-4" /> Poklon (podrška)
                </div>
                <div className="grid grid-cols-3 gap-2 md:grid-cols-[repeat(3,8rem)_1fr_auto]">
                  {(['coins', 'hints', 'energy'] as const).map((k) => (
                    <label key={k} className="grid gap-1 text-xs text-muted-foreground">
                      {k === 'coins' ? '🪙 coinsi' : k === 'hints' ? '💡 pomoć' : '⚡ energija'}
                      <Input type="number" value={gift[k]} onChange={(e) => setGift({ ...gift, [k]: Math.trunc(Number(e.target.value) || 0) })} />
                    </label>
                  ))}
                  <label className="col-span-3 grid gap-1 text-xs text-muted-foreground md:col-span-1">
                    razlog (vidi se u istoriji)
                    <Input value={gift.reason} onChange={(e) => setGift({ ...gift, reason: e.target.value })} placeholder="npr. izgubljen napredak, prijavljena greška" />
                  </label>
                  <Button className="self-end" onClick={sendGift} disabled={busy}>
                    Pokloni
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">Negativna vrijednost oduzima (ne ispod 0). Coinsi se nikad ne mijenjaju za novac.</p>
              </div>

              <table className="w-full text-sm">
                <thead className="text-left text-muted-foreground">
                  <tr>
                    <th className="py-1">Kada</th>
                    <th>Izvor</th>
                    <th>Razlog</th>
                    <th className="text-right">🪙</th>
                    <th className="text-right">XP</th>
                    <th className="text-right">💡</th>
                    <th className="text-right">⚡</th>
                  </tr>
                </thead>
                <tbody>
                  {player.ledger.map((r, i) => (
                    <tr key={i} className="border-t">
                      <td className="py-1 whitespace-nowrap text-muted-foreground">{new Date(r.at).toLocaleString('bs')}</td>
                      <td>{SOURCE[r.source] ?? r.source}</td>
                      <td className="max-w-72 truncate font-mono text-xs text-muted-foreground" title={`${r.reason} · ${r.sourceId}`}>
                        {r.reason}
                      </td>
                      <td className="text-right">{r.coins ? sign(r.coins) : ''}</td>
                      <td className="text-right">{r.xp ? sign(r.xp) : ''}</td>
                      <td className="text-right">{r.hints ? sign(r.hints) : ''}</td>
                      <td className="text-right">{r.energy ? sign(r.energy) : ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: number; sub?: string }) {
  return (
    <div className="rounded-lg border p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-2xl font-bold">{value.toLocaleString('bs')}</div>
      {sub && <div className="text-xs text-muted-foreground">{sub}</div>}
    </div>
  );
}
