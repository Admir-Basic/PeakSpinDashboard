'use client';

import { FlaskConical } from 'lucide-react';
import { useEffect, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { listLayouts } from '@/lib/api';
import { fmt, pct } from '@/lib/format';
import type { GameId } from '@/lib/rules';
import { simulateFreeCell, simulateKockice, simulatePeaks, simulateSpider, simulateSpinYamb, type FreeCellSimResult, type KockiceSimResult, type PeaksSimResult, type SpiderSimResult, type SpinSimResult } from '@/lib/simulate';

/** Dugme "Simuliraj": bot (packages/bots) odigra N partija sa pravilima iz forme, na serveru admina. */
export function SimulationPanel({ game, rules, valid }: { game: GameId; rules: unknown; valid: boolean }) {
  const [runs, setRuns] = useState(300);
  const [busy, start] = useTransition();
  const [spin, setSpin] = useState<SpinSimResult | null>(null);
  const [peaks, setPeaks] = useState<PeaksSimResult | null>(null);
  const [fc, setFc] = useState<FreeCellSimResult | null>(null);
  const [kk, setKk] = useState<KockiceSimResult | null>(null);
  const [sp, setSp] = useState<SpiderSimResult | null>(null);
  const [layouts, setLayouts] = useState<{ id: string; name: { bs: string } }[]>([]);
  const [layoutId, setLayoutId] = useState('');

  useEffect(() => {
    if (game !== 'peaks') return;
    void listLayouts().then((r) => {
      if (!r.ok) return;
      setLayouts(r.data);
      setLayoutId((cur) => cur || r.data[0]?.id || '');
    });
  }, [game]);

  const run = () =>
    start(async () => {
      try {
        if (game === 'spinyamb') setSpin(await simulateSpinYamb(rules, runs));
        else if (game === 'freecell') setFc(await simulateFreeCell(rules, Math.min(runs, 500)));
        else if (game === 'kockice') setKk(await simulateKockice(rules, runs));
        else if (game === 'spider') setSp(await simulateSpider(rules, Math.min(runs, 300)));
        else {
          const r = await listLayouts();
          const layout = r.ok ? r.data.find((l) => l.id === layoutId) : null;
          if (!layout) return void toast.error('Izaberi nivo');
          setPeaks(await simulatePeaks(rules, layout, Math.min(runs, 500)));
        }
      } catch (e) {
        toast.error(`Simulacija nije uspjela: ${(e as Error).message}`);
      }
    });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-sm">
          <FlaskConical className="size-4" /> Simulacija (bot)
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          {game === 'peaks' && (
            <select className="h-8 rounded-md border bg-background px-2" value={layoutId} onChange={(e) => setLayoutId(e.target.value)}>
              {layouts.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name.bs}
                </option>
              ))}
            </select>
          )}
          <select className="h-8 rounded-md border bg-background px-2" value={runs} onChange={(e) => setRuns(Number(e.target.value))}>
            {[100, 300, 1000].map((n) => (
              <option key={n} value={n}>
                {n} partija
              </option>
            ))}
          </select>
          <Button size="sm" disabled={busy || !valid} onClick={run}>
            {busy ? 'Simuliram…' : 'Simuliraj'}
          </Button>
        </div>

        {game === 'spinyamb' && spin && (
          <div className="grid gap-2">
            <table className="w-full text-xs">
              <thead className="text-muted-foreground">
                <tr>
                  <th className="text-left">Runda</th>
                  <th className="text-right">Cilj</th>
                  <th className="text-right">Dostignut</th>
                  <th className="text-right">Prosj.</th>
                </tr>
              </thead>
              <tbody>
                {spin.perRound.map((r) => (
                  <tr key={r.round}>
                    <td>{r.round}</td>
                    <td className="text-right tabular-nums">{fmt(r.goal)}</td>
                    <td className="text-right tabular-nums">
                      <RateBar rate={r.goalRate} />
                    </td>
                    <td className="text-right tabular-nums">{fmt(r.avgScore)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-xs text-muted-foreground">
              Ukupno: prosjek {fmt(spin.avgTotal)}, p50 {fmt(spin.p50Total)}, p90 {fmt(spin.p90Total)} · svi ciljevi {pct(spin.allGoalsRate)} · {spin.runs} partija za {(spin.ms / 1000).toFixed(1)} s
            </p>
          </div>
        )}

        {game === 'peaks' && peaks && <PeaksSimView r={peaks} />}
        {game === 'freecell' && fc && (
          <div className="grid grid-cols-2 gap-1 text-xs">
            <span className="text-muted-foreground">Riješeno (bot)</span>
            <RateBar rate={fc.solveRate} />
            <span className="text-muted-foreground">Prosj. karata u kućama</span>
            <span className="tabular-nums">{fc.avgHomeCards.toFixed(1)} / 52</span>
            <span className="text-muted-foreground">Bodovi prosj. / p50 / p90</span>
            <span className="tabular-nums">
              {fmt(fc.avgScore)} / {fmt(fc.p50Score)} / {fmt(fc.p90Score)}
            </span>
            <span className="col-span-2 text-muted-foreground">
              {fc.runs} partija za {fc.ms} ms. Bot prvo traži rješenje (pretraga), pa igra pohlepno.
            </span>
          </div>
        )}
        {game === 'kockice' && kk && (
          <div className="grid grid-cols-2 gap-1 text-xs">
            <span className="text-muted-foreground">Dostigao cilj (bot)</span>
            <RateBar rate={kk.targetRate} />
            <span className="text-muted-foreground">Prosj. padova po partiji</span>
            <span className="tabular-nums">{kk.avgBusts.toFixed(1)}</span>
            <span className="text-muted-foreground">Bodovi prosj. / p50 / p90</span>
            <span className="tabular-nums">
              {fmt(kk.avgScore)} / {fmt(kk.p50Score)} / {fmt(kk.p90Score)}
            </span>
            <span className="col-span-2 text-muted-foreground">
              {kk.runs} partija za {kk.ms} ms. Bot upisuje na 350+ bodova poteza.
            </span>
          </div>
        )}
        {game === 'spider' && sp && (
          <div className="grid grid-cols-2 gap-1 text-xs">
            <span className="text-muted-foreground">Riješeno (bot)</span>
            <RateBar rate={sp.solveRate} />
            <span className="text-muted-foreground">Prosj. završenih nizova</span>
            <span className="tabular-nums">{sp.avgRuns.toFixed(1)} / 8</span>
            <span className="text-muted-foreground">Bodovi prosj. / p50 / p90</span>
            <span className="tabular-nums">
              {fmt(sp.avgScore)} / {fmt(sp.p50Score)} / {fmt(sp.p90Score)}
            </span>
            <span className="col-span-2 text-muted-foreground">
              {sp.runs} partija za {sp.ms} ms. Bot je pohlepan: ljudi rješavaju više.
            </span>
          </div>
        )}
        <p className="text-xs text-muted-foreground">Bot nije čovjek: dobar je za poređenje varijanti, ne za tačne procente igrača.</p>
      </CardContent>
    </Card>
  );
}

export function PeaksSimView({ r }: { r: PeaksSimResult }) {
  return (
    <div className="grid gap-1 text-xs">
      <div className="flex justify-between">
        <span>Očišćen sto</span>
        <RateBar rate={r.winRate} />
      </div>
      <div className="flex justify-between">
        <span>Bodovi prosjek / p50 / p90</span>
        <span className="tabular-nums">
          {fmt(r.avgScore)} / {fmt(r.p50Score)} / {fmt(r.p90Score)}
        </span>
      </div>
      <div className="flex justify-between">
        <span>Najduži niz (prosj.)</span>
        <span>{r.avgMaxStreak.toFixed(1)}</span>
      </div>
      <div className="flex justify-between">
        <span>Kraj</span>
        <span>
          {Object.entries(r.endReasons)
            .map(([k, v]) => `${k} ${v}`)
            .join(' · ')}
        </span>
      </div>
      <p className="text-muted-foreground">
        {r.runs} partija za {(r.ms / 1000).toFixed(1)} s
      </p>
    </div>
  );
}

function RateBar({ rate }: { rate: number }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="inline-block h-1.5 w-16 overflow-hidden rounded bg-muted">
        <span className="block h-full bg-primary" style={{ width: `${Math.round(rate * 100)}%` }} />
      </span>
      {pct(rate)}
    </span>
  );
}
