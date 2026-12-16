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
import { PageHeader } from '@/components/page-header';
import { CardSkeleton, PageSkeleton, SchemaFormSkeleton } from '@/components/skeletons';

const schema = z.toJSONSchema(MissionRulesSchema, { unrepresentable: 'any', io: 'input' }) as JsonSchema;

const METRIC_HELP: Record<(typeof METRICS)[number], string> = {
  gamesPlayed: 'odigrane partije (solo, kampanja, utrka, turnir)',
  peaksCleared: 'očišćen sto u Peaksu',
  peaksStreak: 'partije sa nizom od bar `param` karata',
  spinGoals: 'dostignuti ciljevi rundi u igri Pickup',
  spinYamb: 'upisan Jamb (sve rolne isti simbol)',
  spinYambFirstRoll: 'Jamb u prvoj vrtnji runde',
  raceWins: 'pobjede u online/LAN utrci',
  score: 'partije sa bodovima ≥ `param` (opciono samo `gameId`)',
  campaignStars: 'nove zvjezdice u kampanji (opciono samo `gameId`)',
  campaignChapters: 'završena poglavlja kampanje (svako jednom)',
  campaignPerfect: 'nivoi kampanje sa prve 3★ (svaki jednom)',
  solved: 'riješene partije FreeCella ili Spidera (opciono samo `gameId`)',
  kockiceTarget: 'dostignut cilj u Kockicama',
  blocksLines: 'obrisani redovi u Blokovima (zbir svih partija)',
  blockfitLines: 'očišćene linije u Slagalici (zbir svih partija)',
  blockfitCombo: 'partije Slagalice sa nizom (combo) od bar `param`',
  blockfitPerfect: 'prazne table u Slagalici (zbir svih partija)',
  ludoWins: 'pobjede u igri Ne ljuti se (solo protiv botova i online)',
  ludoCaptures: 'pojedene tuđe figure u igri Ne ljuti se (zbir svih partija)',
  hexaLines: 'očišćeni redovi u Saću (zbir svih partija)',
  hexaCombo: 'partije Saća sa nizom (combo) od bar `param`',
  hexaPerfect: 'prazna saća (zbir svih partija)',
  fiveWins: 'pobjede u igri Pet u nizu (solo protiv botova i online)',
  tictacWins: 'pobjede u Iks-oksu (solo protiv bota i online)',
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

  if (!rules)
    return (
      <PageSkeleton title="Misije i dostignuća" description>
        <CardSkeleton lines={4} />
        <SchemaFormSkeleton sections={4} />
      </PageSkeleton>
    );

  return (
    <div className="grid gap-5">
      <PageHeader
        title="Misije i dostignuća"
        badge={
          <>
            <Badge variant="outline">v{version}</Badge>
            {dirty && <Badge variant="destructive" data-update-busy>nesačuvano</Badge>}
          </>
        }
        description={<>Napredak broji server iz provjerenih replaya. Nagrada se daje jednom kad brojač pređe cilj. Ne mijenjaj <code>id</code> misije u toku perioda: novi id počinje od nule.</>}
        actions={
          <>
            <Button variant="ghost" onClick={() => (setRules(structuredClone(DEFAULT_MISSION_RULES)), setDirty(true))}>
              Default
            </Button>
            <Button disabled={busy || !dirty || !check.ok} onClick={save}>
              <Save /> Sačuvaj
            </Button>
          </>
        }
      />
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
