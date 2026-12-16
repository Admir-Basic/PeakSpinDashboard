'use client';

import {
  GOAL_PRESET_KEYS,
  SPINYAMB_GOAL_PRESETS,
  applyGoalPreset,
  detectGoalPreset,
  roundGoal,
  type SpinYambRules,
} from '@peakspin/rules-schema';
import { Rocket, Save } from 'lucide-react';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { SchemaForm } from '@/components/schema-form';
import { SimulationPanel } from '@/components/simulation';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { getRuleSet, publishRuleSet, updateRuleSet, type RuleSetDto, type Target } from '@/lib/api';
import { fmt } from '@/lib/format';
import { useLang } from '@/lib/lang';
import { GAME_NAME, MODES, MODE_NAME, STATUS_NAME, jsonSchema, validateRules } from '@/lib/rules';
import { PageHeader } from '@/components/page-header';
import { Dropdown } from '@/components/ui/dropdown';
import { CardSkeleton, FieldsCardSkeleton, PageSkeleton, SchemaFormSkeleton } from '@/components/skeletons';
import { Skeleton } from '@/components/ui/skeleton';

export default function RuleSetEditor() {
  const { id } = useParams<{ id: string }>();
  const [rs, setRs] = useState<RuleSetDto | null>(null);
  const [versions, setVersions] = useState<Omit<RuleSetDto, 'rules'>[]>([]);
  const [name, setName] = useState('');
  const [target, setTarget] = useState<Target>({ type: 'global' });
  const [rules, setRules] = useState<unknown>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, startBusy] = useTransition();
  const [serverIssues, setServerIssues] = useState<string[]>([]);

  const load = useCallback(async () => {
    const r = await getRuleSet(id);
    if (!r.ok) return toast.error(r.message ?? r.error);
    setRs(r.data.current);
    setVersions(r.data.versions);
    setName(r.data.current.name);
    setTarget(r.data.current.target);
    setRules(r.data.current.rules);
    setDirty(false);
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const game = rs?.game ?? 'spinyamb';
  const schema = useMemo(() => jsonSchema(game), [game]);
  const check = useMemo(() => (rules ? validateRules(game, rules) : null), [game, rules]);
  const change = (v: unknown) => {
    setRules(v);
    setDirty(true);
  };

  const save = () =>
    startBusy(async () => {
      const r = await updateRuleSet(id, { name, target, rules });
      if (!r.ok) {
        setServerIssues(Array.isArray(r.issues) ? r.issues.map((i: { path?: unknown[]; message: string }) => `${(i.path ?? []).join('.')}: ${i.message}`) : [r.message ?? r.error]);
        toast.error(r.message ?? r.error);
        return;
      }
      setServerIssues([]);
      toast.success(rs?.status === 'published' ? `Sačuvano kao nacrt v${r.data.version}` : 'Nacrt sačuvan');
      await load();
    });

  const publish = () =>
    startBusy(async () => {
      const r = await publishRuleSet(id);
      if (!r.ok) {
        toast.error(r.message ?? r.error);
        return;
      }
      toast.success(`Objavljeno: v${r.data.version}. Novi mečevi koriste ova pravila.`);
      await load();
    });

  if (!rs || !rules || !check)
    return (
      <PageSkeleton back={{ href: '/rulesets', label: 'Pravila' }} badges={2}>
        <div className="grid items-start gap-5 lg:grid-cols-[1fr_380px]">
          <div className="grid min-w-0 gap-5">
            <FieldsCardSkeleton fields={2} cols="sm:grid-cols-2" />
            <Skeleton className="h-8 w-56" />
            <SchemaFormSkeleton sections={6} grid="xl:grid-cols-2" />
          </div>
          <div className="grid gap-5">
            <CardSkeleton lines={5} />
            <CardSkeleton lines={3} />
          </div>
        </div>
      </PageSkeleton>
    );

  return (
    <div className="grid gap-5">
      <PageHeader
        back={{ href: '/rulesets', label: 'Pravila' }}
        title={<Input className="h-9 w-80 text-lg font-semibold" value={name} onChange={(e) => (setName(e.target.value), setDirty(true))} aria-label="Naziv" />}
        badge={
          <>
            <Badge variant="outline">{GAME_NAME[game]}</Badge>
            <Badge variant={rs.status === 'published' ? 'default' : 'secondary'}>
              {STATUS_NAME[rs.status]} v{rs.version}
            </Badge>
            {dirty && <Badge variant="destructive" data-update-busy>nesačuvano</Badge>}
          </>
        }
        description={rs.status === 'published' ? `Objavljena verzija se ne mijenja. Čuvanje izmjena pravi nacrt v${rs.version + 1}, a v${rs.version} važi dok se nacrt ne objavi.` : undefined}
        actions={
          <>
            <Button variant="outline" disabled={busy || !check.ok || !dirty} onClick={save}>
              <Save /> {rs.status === 'published' ? 'Sačuvaj kao novu verziju' : 'Sačuvaj nacrt'}
            </Button>
            <Button disabled={busy || dirty || rs.status !== 'draft' || !check.ok} onClick={publish} title={rs.status !== 'draft' ? 'Objavljuje se nacrt' : dirty ? 'Prvo sačuvaj' : ''}>
              <Rocket /> Objavi
            </Button>
          </>
        }
      />

      {(!check.ok || serverIssues.length > 0) && (
        <Card className="border-destructive/60">
          <CardContent className="text-sm text-destructive">
            <p className="mb-1 font-semibold">Pravila nisu ispravna:</p>
            <ul className="list-disc pl-5">
              {check.list.map((i, k) => (
                <li key={k}>
                  <code>{i.path}</code>: {i.message}
                </li>
              ))}
              {serverIssues.map((m, k) => (
                <li key={`s${k}`}>{m}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[1fr_380px]">
        <div className="grid min-w-0 gap-5">
          <TargetCard target={target} onChange={(t) => (setTarget(t), setDirty(true))} />
          {game === 'spinyamb' && <GoalPresets rules={rules as SpinYambRules} onChange={change} />}
          <Tabs defaultValue="form">
            <TabsList>
              <TabsTrigger value="form">Forma</TabsTrigger>
              <TabsTrigger value="json">JSON</TabsTrigger>
            </TabsList>
            <TabsContent value="form" className="pt-3">
              <SchemaForm schema={schema} value={rules} onChange={change} issues={check.issues} />
            </TabsContent>
            <TabsContent value="json" className="pt-3">
              <JsonEditor value={rules} onChange={change} />
            </TabsContent>
          </Tabs>
        </div>

        <div className="grid content-start gap-5 lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto">
          <SimulationPanel game={game} rules={rules} valid={check.ok} />
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Verzije</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-1 text-sm">
              {versions.map((v) => (
                <div key={v.version} className="flex justify-between">
                  <span>v{v.version}</span>
                  <span className="text-muted-foreground">
                    {STATUS_NAME[v.status]} · {new Date(v.publishedAt ?? v.updatedAt).toLocaleDateString('bs-BA')}
                  </span>
                </div>
              ))}
              <p className="mt-2 font-mono text-[10px] break-all text-muted-foreground">hash {rs.rulesHash}</p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function TargetCard({ target, onChange }: { target: Target; onChange: (t: Target) => void }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">Na šta se pravila odnose</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center gap-3 text-sm">
        <Dropdown
          value={target.type}
          onChange={(t) => onChange(t === 'global' ? { type: t } : t === 'modes' ? { type: t, modes: ['race'] } : t === 'event' ? { type: t, eventId: '' } : { type: t, presetKey: '' })}
          options={[
            { value: 'global' as Target['type'], label: 'Globalno (svi modovi)' },
            { value: 'modes' as Target['type'], label: 'Određeni modovi' },
            { value: 'event' as Target['type'], label: 'Event' },
            { value: 'groupPreset' as Target['type'], label: 'Preset za grupe' },
          ]}
        />
        {target.type === 'modes' &&
          MODES.map((m) => (
            <label key={m} className="flex items-center gap-1">
              <input
                type="checkbox"
                checked={target.modes.includes(m)}
                onChange={(e) => onChange({ type: 'modes', modes: e.target.checked ? [...target.modes, m] : target.modes.filter((x) => x !== m) })}
              />
              {MODE_NAME[m]}
            </label>
          ))}
        {target.type === 'event' && <Input className="h-8 w-48" placeholder="id eventa" value={target.eventId} onChange={(e) => onChange({ type: 'event', eventId: e.target.value })} />}
        {target.type === 'groupPreset' && (
          <Input className="h-8 w-48" placeholder="ključ preseta" value={target.presetKey} onChange={(e) => onChange({ type: 'groupPreset', presetKey: e.target.value })} />
        )}
        <p className="w-full text-xs text-muted-foreground">Kad više objavljenih pravila važi, pobjeđuje najspecifičnije: event, pa preset za grupe, pa modovi, pa globalno.</p>
      </CardContent>
    </Card>
  );
}

/** Spin Yamb: izbor varijante ciljeva rundi (applyGoalPreset / detectGoalPreset). */
function GoalPresets({ rules, onChange }: { rules: SpinYambRules; onChange: (r: unknown) => void }) {
  const { lang } = useLang();
  let current: string = 'custom';
  try {
    current = detectGoalPreset(rules);
  } catch {}
  const goals = Array.from({ length: rules.rounds?.count ?? 0 }, (_, i) => {
    try {
      return roundGoal(rules, i + 1);
    } catch {
      return 0;
    }
  });
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">
          Varijanta ciljeva rundi <Badge variant={current === 'custom' ? 'outline' : 'default'}>{current === 'custom' ? 'ručno podešeno' : SPINYAMB_GOAL_PRESETS[current as 'hard'].name[lang]}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3">
        <div className="grid gap-2 md:grid-cols-3">
          {GOAL_PRESET_KEYS.map((k) => {
            const p = SPINYAMB_GOAL_PRESETS[k];
            return (
              <button
                key={k}
                onClick={() => onChange(applyGoalPreset(rules, k))}
                className={`rounded-lg border p-3 text-left text-sm transition hover:bg-muted ${current === k ? 'border-primary ring-2 ring-primary/30' : ''}`}
              >
                <div className="font-semibold">{p.name[lang]}</div>
                <div className="text-xs text-muted-foreground">
                  {p.roundSec} s · +{p.goalIncreasePercent.join(' / ')} %
                </div>
                <div className="mt-1 text-xs">{p.description[lang]}</div>
              </button>
            );
          })}
        </div>
        <div className="text-xs text-muted-foreground">
          Ciljevi po rundama: {goals.map((g) => fmt(g)).join(' → ')} · tajmer {rules.timer?.roundSec} s
        </div>
      </CardContent>
    </Card>
  );
}

function JsonEditor({ value, onChange }: { value: unknown; onChange: (v: unknown) => void }) {
  const [text, setText] = useState(() => JSON.stringify(value, null, 2));
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => setText(JSON.stringify(value, null, 2)), [value]);
  return (
    <div className="grid gap-2">
      <Textarea
        className="min-h-[520px] font-mono text-xs"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          try {
            onChange(JSON.parse(text));
            setErr(null);
          } catch (e) {
            setErr((e as Error).message);
          }
        }}
      />
      {err ? <p className="text-xs text-destructive">JSON greška: {err}</p> : <p className="text-xs text-muted-foreground">Izmjene se primijene kad napustiš polje.</p>}
    </div>
  );
}

