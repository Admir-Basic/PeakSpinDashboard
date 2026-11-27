'use client';

import { DEFAULT_MISSION_RULES, METRICS, MissionRulesSchema } from '@peakspin/rules-schema';
import { Save } from 'lucide-react';
import { useEffect, useMemo, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { z } from 'zod';
import { SchemaForm, type Issues, type JsonSchema } from '@/components/schema-form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getMissions, saveMissions } from '@/lib/api';

const schema = z.toJSONSchema(MissionRulesSchema, { unrepresentable: 'any', io: 'input' }) as JsonSchema;

const METRIC_HELP: Record<(typeof METRICS)[number], string> = {
  gamesPlayed: 'odigrane partije (solo, kampanja, utrka, turnir)',
  peaksCleared: 'očišćen sto u Peaksu',
  peaksStreak: 'partije sa nizom od bar `param` karata',
  spinGoals: 'dostignuti ciljevi rundi u Spin Yambu',
  spinYamb: 'upisan Jamb (sve rolne isti simbol)',
  spinYambFirstRoll: 'Jamb u prvoj vrtnji runde',
  raceWins: 'pobjede u online/LAN utrci',
  score: 'partije sa bodovima ≥ `param` (opciono samo `gameId`)',
  campaignStars: 'nove zvjezdice u kampanji (opciono samo `gameId`)',
  campaignChapters: 'završena poglavlja kampanje (svako jednom)',
  campaignPerfect: 'nivoi kampanje sa prve 3★ (svaki jednom)',
};

/** Misije (dnevne/sedmične), dostignuća i sedmični grupni izazov. Svaka izmjena je nova verzija. */
export default function MissionsPage() {
  const [rules, setRules] = useState<unknown>(null);
  const [version, setVersion] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [busy, start] = useTransition();

  useEffect(() => {
    void getMissions().then((r) => {
      if (!r.ok) return void toast.error(r.message ?? r.error);
      setRules(r.data.rules);
      setVersion(r.data.version);
    });
  }, []);

  const check = useMemo(() => {
    const r = MissionRulesSchema.safeParse(rules);
    const issues: Issues = new Map();
    if (!r.success) for (const i of r.error.issues) issues.set(i.path.join('.'), [...(issues.get(i.path.join('.')) ?? []), i.message]);
    // id-jevi moraju biti jedinstveni (server isto provjerava)
    if (r.success) {
      const ids = [...r.data.missions, ...r.data.achievements].map((g) => g.id);
      const dup = ids.find((id, i) => ids.indexOf(id) !== i);
      if (dup) return { ok: false, issues, dup };
    }
    return { ok: r.success, issues, dup: undefined as string | undefined };
  }, [rules]);

  const save = () =>
    start(async () => {
      const r = await saveMissions(rules);
      if (!r.ok) return void toast.error(r.message ?? r.error);
      setVersion(r.data.version);
      setDirty(false);
      toast.success(`Sačuvano (v${r.data.version}). Važi odmah.`);
    });

  if (!rules) return <p className="text-muted-foreground">Učitavam…</p>;

  return (
    <div className="grid max-w-6xl gap-5">
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-bold">Misije i dostignuća</h1>
        <Badge variant="outline">v{version}</Badge>
        {dirty && <Badge variant="destructive">nesačuvano</Badge>}
        <div className="ml-auto flex gap-2">
          <Button variant="ghost" onClick={() => (setRules(structuredClone(DEFAULT_MISSION_RULES)), setDirty(true))}>
            Default
          </Button>
          <Button disabled={busy || !dirty || !check.ok} onClick={save}>
            <Save /> Sačuvaj
          </Button>
        </div>
      </div>
      <p className="text-sm text-muted-foreground">
        Napredak broji server iz provjerenih replaya. Nagrada se daje jednom kad brojač pređe cilj. Ne mijenjaj <code>id</code> misije u toku perioda: novi id počinje od nule.
      </p>
      {check.dup && <p className="text-sm text-destructive">Id „{check.dup}“ se ponavlja.</p>}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Metrike</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-1 text-sm sm:grid-cols-2">
          {METRICS.map((k) => (
            <span key={k}>
              <code className="font-semibold">{k}</code>: {METRIC_HELP[k]}
            </span>
          ))}
        </CardContent>
      </Card>
      <SchemaForm schema={schema} value={rules} onChange={(v) => (setRules(v), setDirty(true))} issues={check.issues} />
    </div>
  );
}
