'use client';

import { CheckCircle2, ShieldAlert, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { health, listMatches, resolveRules, type MatchSummary } from '@/lib/api';
import { GAME_NAME, MODE_NAME, type GameId } from '@/lib/rules';

type Active = { game: GameId; mode: string; id: string; version: number; name: string };

export default function Dashboard() {
  const [up, setUp] = useState<boolean | null>(null);
  const [downMsg, setDownMsg] = useState<string>('');
  const [active, setActive] = useState<Active[]>([]);
  const [matches, setMatches] = useState<MatchSummary[]>([]);

  useEffect(() => {
    void (async () => {
      const h = await health();
      setUp(h.ok);
      if (!h.ok) return setDownMsg(h.message ?? h.error);
      const pairs = (['peaks', 'spinyamb', 'freecell', 'kockice', 'spider'] as const).flatMap((g) => ['quick', 'race'].map((m) => [g, m] as const));
      const res = await Promise.all(pairs.map(([g, m]) => resolveRules(g, m)));
      setActive(res.flatMap((r, i) => (r.ok ? [{ game: pairs[i]![0], mode: pairs[i]![1], ...r.data }] : [])));
      const m = await listMatches();
      if (m.ok) setMatches(m.data);
    })();
  }, []);

  return (
    <div className="grid max-w-6xl gap-6">
      <h1 className="text-2xl font-bold">Pregled</h1>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">Game server</CardTitle>
          </CardHeader>
          <CardContent className="flex items-center gap-2">
            {up === null ? '…' : up ? <CheckCircle2 className="text-emerald-500" /> : <XCircle className="text-destructive" />}
            <span className="font-semibold">{up === null ? 'Provjeravam' : up ? 'Radi' : 'Nije dostupan'}</span>
            {!up && downMsg && <p className="text-xs text-muted-foreground">{downMsg}. Pokreni `pnpm server`.</p>}
          </CardContent>
        </Card>
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">Pravila koja trenutno važe</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-1 text-sm">
            {active.map((a) => (
              <div key={`${a.game}-${a.mode}`} className="flex justify-between gap-4">
                <span>
                  {GAME_NAME[a.game]} · {MODE_NAME[a.mode]}
                </span>
                <span className="text-muted-foreground">
                  {a.name} <Badge variant="outline">v{a.version}</Badge>
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Zadnji mečevi</CardTitle>
        </CardHeader>
        <CardContent>
          {matches.length === 0 ? (
            <p className="text-sm text-muted-foreground">Još nema završenih mečeva.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Kraj</TableHead>
                  <TableHead>Igra</TableHead>
                  <TableHead>Veza</TableHead>
                  <TableHead>Poredak</TableHead>
                  <TableHead>Provjera</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {matches.map((m) => (
                  <TableRow key={m.matchId}>
                    <TableCell className="text-xs">{new Date(m.endedAt).toLocaleString('bs-BA')}</TableCell>
                    <TableCell>{GAME_NAME[m.gameId as GameId] ?? m.gameId}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{m.transport}</Badge>
                    </TableCell>
                    <TableCell className="text-xs">
                      {m.ranking.map((r) => `${r.place}. ${r.name} (${r.score.toLocaleString('bs-BA')})`).join(' · ')}
                    </TableCell>
                    <TableCell className="flex gap-1">
                      {m.verified ? <Badge>verifikovano</Badge> : m.transport === 'lan' ? <Badge variant="secondary">LAN</Badge> : <Badge variant="destructive">nije prošlo</Badge>}
                      {m.suspicious && (
                        <Badge variant="destructive">
                          <ShieldAlert /> sumnjivo
                        </Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
