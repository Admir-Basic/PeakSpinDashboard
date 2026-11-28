'use client';

import { CheckCircle2, ShieldAlert, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { health, listMatches, resolveRules, type MatchSummary } from '@/lib/api';
import { GAME_NAME, MODE_NAME, type GameId } from '@/lib/rules';
import { PageHeader } from '@/components/page-header';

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

  const games = [...new Set(active.map((a) => a.game))];
  const modes = [...new Set(active.map((a) => a.mode))];

  return (
    <div className="grid gap-5">
      <PageHeader title="Pregled" description="Stanje game servera, pravila koja trenutno važe po igri i modu, i zadnji online mečevi." />

      <div className="grid gap-4 lg:grid-cols-[minmax(240px,1fr)_3fr]">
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
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">Pravila koja trenutno važe</CardTitle>
          </CardHeader>
          <CardContent>
            {/* igra × mod: koji RuleSet (i verzija) važi */}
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
                {games.map((g) => (
                  <TableRow key={g}>
                    <TableCell className="font-medium">{GAME_NAME[g]}</TableCell>
                    {modes.map((m) => {
                      const a = active.find((x) => x.game === g && x.mode === m);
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
