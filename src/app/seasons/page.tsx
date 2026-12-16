'use client';

import { DEFAULT_SEASON_RULES, SeasonRulesSchema, seasonOf } from '@peakspin/rules-schema';
import { Save } from 'lucide-react';
import { useEffect, useMemo, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { z } from 'zod';
import { SchemaForm, type Issues, type JsonSchema } from '@/components/schema-form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { getSeasonBoard, getSeasons, saveSeasons, type SeasonBoard } from '@/lib/api';
import { PageHeader } from '@/components/page-header';
import { PageSkeleton, SchemaFormSkeleton, TableSkeleton } from '@/components/skeletons';
import { Skeleton } from '@/components/ui/skeleton';

const schema = z.toJSONSchema(SeasonRulesSchema, { unrepresentable: 'any', io: 'input' }) as JsonSchema;
/** sezona ide po rang listi (BoardId): svaki način Peaksa i svaka igra posebno */
const GAMES: { id: string; name: string }[] = [
  { id: 'peaks', name: 'TriPeaks' },
  { id: 'peaks-golf', name: 'Golf' },
  { id: 'peaks-pyramid', name: 'Piramida' },
  { id: 'peaks-mahjong', name: 'Mahjong' },
  { id: 'freecell-easy', name: 'FreeCell lako' },
  { id: 'freecell', name: 'FreeCell srednje' },
  { id: 'freecell-hard', name: 'FreeCell teško' },
  { id: 'kockice', name: 'Kockice' },
  { id: 'spider-easy', name: 'Spider lako' },
  { id: 'spider', name: 'Spider srednje' },
  { id: 'spider-hard', name: 'Spider teško' },
  { id: 'spinyamb', name: 'Pickup sprint' },
  { id: 'spinyamb-classic', name: 'Pickup klasik' },
  { id: 'blocks', name: 'Blokovi' },
  { id: 'blockfit', name: 'Slagalica' },
  { id: 'ludo', name: 'Ne ljuti se' },
  { id: 'hexa', name: 'Saće' },
  { id: 'five', name: 'Pet u nizu' },
  { id: 'tictac', name: 'Iks-oks' },
];

/** Sezone (kalendarski mjesec): pravila (nova verzija pri svakoj izmjeni) i poredak tekuće / prošle sezone. */
export default function SeasonsPage() {
  const [rules, setRules] = useState<unknown>(null);
  const [version, setVersion] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [busy, start] = useTransition();
  const [seasonId, setSeasonId] = useState(() => seasonOf().id);
  const [boards, setBoards] = useState<Partial<Record<string, SeasonBoard>>>({});

  useEffect(() => {
    void getSeasons().then((r) => {
      if (!r.ok) return void toast.error(r.message ?? r.error);
      setRules(r.data.rules);
      setVersion(r.data.version);
    });
  }, []);

  useEffect(() => {
    for (const g of GAMES)
      void getSeasonBoard(g.id, seasonId).then((r) => {
        if (r.ok) setBoards((b) => ({ ...b, [g.id]: r.data }));
      });
  }, [seasonId, version]);

  const check = useMemo(() => {
    const r = SeasonRulesSchema.safeParse(rules);
    const issues: Issues = new Map();
    if (!r.success) for (const i of r.error.issues) issues.set(i.path.join('.'), [...(issues.get(i.path.join('.')) ?? []), i.message]);
    return { ok: r.success, issues };
  }, [rules]);

  const save = () =>
    start(async () => {
      const r = await saveSeasons(rules);
      if (!r.ok) return void toast.error(r.message ?? r.error);
      setVersion(r.data.version);
      setDirty(false);
      toast.success(`Sačuvano (v${r.data.version}). Važi odmah, i za obračun tekuće sezone.`);
    });

  if (!rules)
    return (
      <PageSkeleton title="Sezone" description>
        <div className="grid gap-5 xl:grid-cols-2">
          <SchemaFormSkeleton sections={3} grid="" />
          <div className="grid content-start gap-4">
            <div className="flex gap-2">
              <Skeleton className="h-7 w-32" />
              <Skeleton className="h-7 w-32" />
            </div>
            {GAMES.slice(0, 3).map((g) => (
              <Card key={g.id}>
                <CardHeader>
                  <CardTitle className="text-sm">{g.name}</CardTitle>
                </CardHeader>
                <CardContent>
                  <TableSkeleton rows={3} cols={4} />
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </PageSkeleton>
    );
  const current = seasonOf();
  const previous = seasonOf(new Date(), -1);

  return (
    <div className="grid gap-5">
      <PageHeader
        title="Sezone"
        badge={
          <>
            <Badge variant="outline">v{version}</Badge>
            {dirty && <Badge variant="destructive" data-update-busy>nesačuvano</Badge>}
          </>
        }
        description={<>Sezona je kalendarski mjesec (UTC). Bodovi su zbir najboljih rezultata u mjesecu (partije sa serverskim seedom, kao rang lista). Nagrade po mjestu server dijeli jednom, prvim zahtjevom poslije kraja mjeseca.</>}
        actions={
          <>
            <Button variant="ghost" onClick={() => (setRules(structuredClone(DEFAULT_SEASON_RULES)), setDirty(true))}>
              Default
            </Button>
            <Button disabled={busy || !dirty || !check.ok} onClick={save}>
              <Save /> Sačuvaj
            </Button>
          </>
        }
      />
      <div className="grid gap-5 xl:grid-cols-2">
        <SchemaForm schema={schema} value={rules} onChange={(v) => (setRules(v), setDirty(true))} issues={check.issues} />
        <div className="grid content-start gap-4">
          <div className="flex gap-2">
            {[current, previous].map((s) => (
              <Button key={s.id} size="sm" variant={seasonId === s.id ? 'default' : 'outline'} onClick={() => setSeasonId(s.id)}>
                {s.id === current.id ? 'Tekuća' : 'Prošla'} · {s.id}
              </Button>
            ))}
          </div>
          {GAMES.map((g) => {
            const b = boards[g.id];
            return (
              <Card key={g.id}>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-sm">
                    {g.name}
                    {b && <span className="font-normal text-muted-foreground">zbir {b.countBest} najboljih · nagrada od {b.minGames} partija</span>}
                    {b?.season.ended && <Badge variant="secondary">završena</Badge>}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {!b || b.season.id !== seasonId ? (
                    <TableSkeleton rows={3} cols={4} />
                  ) : b.rows.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Još nema rezultata.</p>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-12">#</TableHead>
                          <TableHead>Igrač</TableHead>
                          <TableHead className="text-right">Bodovi</TableHead>
                          <TableHead className="text-right">Partije</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {b.rows.slice(0, 20).map((r) => (
                          <TableRow key={r.playerId}>
                            <TableCell>{r.rank}</TableCell>
                            <TableCell>{r.name}</TableCell>
                            <TableCell className="text-right tabular-nums">{r.points.toLocaleString('bs')}</TableCell>
                            <TableCell className="text-right tabular-nums">{r.games}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}
