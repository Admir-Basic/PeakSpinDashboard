'use client';

import { DEFAULT_REWARD_RULES, RewardRulesSchema, type RewardRules } from '@peakspin/rules-schema';
import { Save } from 'lucide-react';
import { useEffect, useMemo, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { z } from 'zod';
import { SchemaForm, type Issues, type JsonSchema } from '@/components/schema-form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getRewards, saveRewards } from '@/lib/api';
import { resetThemeOptions } from '@/lib/themes';
import { PageHeader } from '@/components/page-header';
import { CardSkeleton, PageSkeleton, SchemaFormSkeleton } from '@/components/skeletons';

const schema = z.toJSONSchema(RewardRulesSchema, { unrepresentable: 'any', io: 'input' }) as JsonSchema;

/** Pravila nagrada (coinsi, XP, limiti). Forma iz Zod šeme, kao kod RuleSeta; svaka izmjena je nova verzija. */
export default function RewardsPage() {
  const [rules, setRules] = useState<unknown>(null);
  const [version, setVersion] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [busy, start] = useTransition();

  useEffect(() => {
    void getRewards().then((r) => {
      if (!r.ok) return void toast.error(r.message ?? r.error);
      setRules(r.data.rules);
      setVersion(r.data.version);
    });
  }, []);

  const check = useMemo(() => {
    const r = RewardRulesSchema.safeParse(rules);
    const issues: Issues = new Map();
    if (!r.success) for (const i of r.error.issues) issues.set(i.path.join('.'), [...(issues.get(i.path.join('.')) ?? []), i.message]);
    return { ok: r.success, issues };
  }, [rules]);

  const save = () =>
    start(async () => {
      const r = await saveRewards(rules);
      if (!r.ok) return void toast.error(r.message ?? r.error);
      setVersion(r.data.version);
      setDirty(false);
      // katalog tema se možda promijenio: izbor tema u kampanji i sezonama ga učita ponovo
      resetThemeOptions();
      toast.success(`Sačuvano (v${r.data.version}). Važi odmah za nove partije.`);
    });

  if (!rules)
    return (
      <PageSkeleton title="Nagrade" description>
        <CardSkeleton lines={1} />
        <SchemaFormSkeleton sections={9} />
      </PageSkeleton>
    );
  const levels = [0, 1, 2, 3, 4, 5];
  const xpFor = (lvl: number) => {
    let total = 0;
    let need = (rules as RewardRules).xpPerLevel;
    for (let i = 1; i < lvl; i++) {
      total += need;
      need = Math.round(need * 1.5);
    }
    return total;
  };

  return (
    <div className="grid gap-5">
      <PageHeader
        title="Nagrade"
        badge={
          <>
            <Badge variant="outline">v{version}</Badge>
            {dirty && <Badge variant="destructive" data-update-busy>nesačuvano</Badge>}
          </>
        }
        description={<>Coinsi su virtualna valuta i nikad se ne mijenjaju za novac. Nagrade dijeli samo server, poslije provjere replaya.</>}
        actions={
          <>
            <Button variant="ghost" onClick={() => (setRules(structuredClone(DEFAULT_REWARD_RULES)), setDirty(true))}>
              Default
            </Button>
            <Button disabled={busy || !dirty || !check.ok} onClick={save}>
              <Save /> Sačuvaj
            </Button>
          </>
        }
      />
      {check.ok && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">XP potreban za nivo</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3 text-sm">
            {levels.map((i) => (
              <span key={i}>
                Nv {i + 2}: <b>{xpFor(i + 2).toLocaleString('bs-BA')}</b> XP
              </span>
            ))}
          </CardContent>
        </Card>
      )}
      <SchemaForm schema={schema} value={rules} onChange={(v) => (setRules(v), setDirty(true))} issues={check.issues} />
    </div>
  );
}
