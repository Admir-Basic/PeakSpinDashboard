'use client';

import {
  CAMPAIGN_METRICS,
  CampaignSchema,
  bossText,
  campaignBoss,
  campaignWin,
  goalText,
  goalTwist,
  mergeRules,
  type Campaign,
  type CampaignChapter,
  type CampaignGoal,
  type CampaignLevel,
} from '@peakspin/rules-schema';
import { ArrowDown, ArrowUp, FlaskConical, Plus, Rocket, Save, Trash2 } from 'lucide-react';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { LayoutPreview } from '@/components/layout-preview';
import { StoryEditor } from '@/components/story-editor';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { currentRules, getCampaign, listLayouts, publishCampaign, saveCampaign, type StoredCampaignDto } from '@/lib/api';
import { fmt } from '@/lib/format';
import { CAMPAIGN_GAME_NAME, STATUS_NAME, campaignEngine, defaultRules, rulesSchema } from '@/lib/rules';
import { suggestLevelGoals, type LevelSuggestion } from '@/lib/simulate';
import { PageHeader } from '@/components/page-header';
import { Dropdown } from '@/components/ui/dropdown';
import { useThemeOptions } from '@/lib/themes';
import { CardSkeleton, FieldsCardSkeleton, PageSkeleton } from '@/components/skeletons';

type Sel = { ci: number; li: number } | null;
type LayoutRow = { id: string; name: { bs: string }; variant?: string; version: number; tiles: { x: number; y: number; z: number; id: string; kind: 'card' | 'key' | 'wild' }[] };

const slug = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
const newSeed = () => `admin-${Math.random().toString(36).slice(2, 10)}`;
/** Ono što mijenja partiju: promjena = nova verzija nivoa (stari replay više ne važi). */
const playKey = (l: CampaignLevel) => JSON.stringify([l.rules ?? null, l.seed ?? null, l.layoutId ?? null]);

/** Editor kampanje: poglavlja, nivoi (raspored ili seed, izmjena pravila, ciljevi), priča i simulacija. */

/** zadano boss pravilo po igri (isto kao gen-campaign, PLAN A11) */
const BOSS_DEFAULT: Record<Campaign['game'], Record<string, unknown>> = {
  peaks: { boss: { avalancheSec: 15 } },
  mahjong: { boss: { fog: true } },
  freecell: { boss: { lockedCellUntilHome: 8 } },
  spider: { boss: { autoDealMoves: 25 } },
  kockice: { scoring: { noTriples: true } },
  spinyamb: { boss: { requiredCombo: 'full_house' } },
  blocks: { boss: { riseSec: 25 } },
  blockfit: { boss: { stoneEvery: 4, stones: 2 } },
  ludo: { trail: { avalanche: { every: 5, zone: 6 } } },
  hexa: { boss: { stoneEvery: 4, stones: 1 } },
  five: { boss: { doubleEvery: 4 } },
  // Iks-oks: Spužva (svako drži 3 znaka); drugi boss je "Direktor igra prvi" (first: 1, srednji ili težak bot)
  tictac: { fade: 3 },
};

/** izmjena pravila bez boss dijela (boss.* i scoring.noTriples) */
function withoutBoss(rules: Record<string, unknown> | undefined): Record<string, unknown> | undefined {
  if (!rules) return rules;
  const rest: Record<string, unknown> = { ...rules };
  delete rest.boss;
  const scoring = rest.scoring as Record<string, unknown> | undefined;
  if (scoring && 'noTriples' in scoring) {
    const sc = { ...scoring };
    delete sc.noTriples;
    if (Object.keys(sc).length) rest.scoring = sc;
    else delete rest.scoring;
  }
  return rest;
}

export default function CampaignEditor() {
  const { id } = useParams<{ id: string }>();
  const [stored, setStored] = useState<StoredCampaignDto | null>(null);
  const [orig, setOrig] = useState<Campaign | null>(null);
  const [c, setC] = useState<Campaign | null>(null);
  const [sel, setSel] = useState<Sel>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, start] = useTransition();
  const [base, setBase] = useState<unknown>(null);
  const [layouts, setLayouts] = useState<LayoutRow[]>([]);
  const [serverIssues, setServerIssues] = useState<string[]>([]);

  // učitavanje: setState samo u callbacku obećanja (ne direktno u efektu)
  const apply = useCallback(async (r: Awaited<ReturnType<typeof getCampaign>>) => {
    if (!r.ok) return void toast.error(r.message ?? r.error);
    const camp = r.data.current.campaign as Campaign;
    setStored(r.data.current);
    setOrig(camp);
    setC(structuredClone(camp));
    setDirty(false);
    setServerIssues([]);
    const engine = campaignEngine(camp.game);
    const rr = await currentRules(engine, 'campaign');
    setBase(rr.ok ? rr.data.rules : defaultRules(engine));
    if (engine === 'peaks') {
      const l = await listLayouts();
      if (l.ok) setLayouts(l.data as LayoutRow[]);
    }
  }, []);
  const load = useCallback(() => getCampaign(id).then(apply), [id, apply]);
  useEffect(() => {
    void getCampaign(id).then(apply);
  }, [id, apply]);

  const update = (fn: (x: Campaign) => void) =>
    setC((prev) => {
      if (!prev) return prev;
      const next = structuredClone(prev);
      fn(next);
      setDirty(true);
      return next;
    });

  // provjera: šema kampanje + pravila svakog nivoa (spojena sa pravilima kampanje igre)
  const check = useMemo(() => {
    if (!c) return { ok: false, list: [] as string[] };
    const list: string[] = [];
    const p = CampaignSchema.safeParse(c);
    if (!p.success) for (const i of p.error.issues) list.push(`${i.path.join('.')}: ${i.message}`);
    const engine = campaignEngine(c.game);
    for (const l of c.chapters.flatMap((ch) => ch.levels)) {
      const r = rulesSchema(engine).safeParse(mergeRules(base ?? defaultRules(engine), l.rules));
      if (!r.success) list.push(`${l.id}: pravila nisu ispravna (${r.error.issues.map((i) => i.path.join('.')).join(', ')})`);
    }
    return { ok: list.length === 0, list };
  }, [c, base]);

  const save = () =>
    start(async () => {
      if (!c || !orig) return;
      // nivo kojem se promijenila partija (pravila, seed, raspored) dobije novu verziju
      const before = new Map(orig.chapters.flatMap((ch) => ch.levels).map((l) => [l.id, l]));
      let bumped = 0;
      const next = structuredClone(c);
      for (const l of next.chapters.flatMap((ch) => ch.levels)) {
        const o = before.get(l.id);
        if (o && playKey(o) !== playKey(l) && l.version <= o.version) {
          l.version = o.version + 1;
          bumped++;
        }
      }
      const r = await saveCampaign(next);
      if (!r.ok) {
        setServerIssues(Array.isArray(r.issues) ? r.issues.map((i) => (typeof i === 'string' ? i : JSON.stringify(i))) : [r.message ?? r.error]);
        return void toast.error(r.message ?? r.error);
      }
      toast.success(`Nacrt sačuvan (v${r.data.version})${bumped ? `, ${bumped} nivo(a) sa novom verzijom` : ''}. Igrači ga vide kad ga objaviš.`);
      await load();
    });

  const publish = () =>
    start(async () => {
      const r = await publishCampaign(id);
      if (!r.ok) return void toast.error(r.message ?? r.error);
      toast.success(`Objavljeno (v${r.data.version}). Aplikacija je dobija pri sljedećem preuzimanju sadržaja.`);
      await load();
    });

  if (!c || !stored)
    return (
      <PageSkeleton back={{ href: '/campaigns', label: 'Kampanje' }} badges={2} description>
        <FieldsCardSkeleton fields={4} />
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <CardSkeleton lines={10} />
          <div className="grid gap-5">
            <FieldsCardSkeleton fields={6} cols="sm:grid-cols-3" />
            <CardSkeleton lines={4} />
          </div>
        </div>
      </PageSkeleton>
    );
  const level = sel ? c.chapters[sel.ci]?.levels[sel.li] : undefined;
  const totalLevels = c.chapters.reduce((n, ch) => n + ch.levels.length, 0);

  return (
    <div className="grid gap-5">
      <PageHeader
        back={{ href: '/campaigns', label: 'Kampanje' }}
        title={c.name.bs}
        badge={
          <>
            <Badge variant="outline">{CAMPAIGN_GAME_NAME[c.game]}</Badge>
            <Badge variant={stored.status === 'published' ? 'default' : 'secondary'}>
              v{stored.version} · {STATUS_NAME[stored.status]}
            </Badge>
            {dirty && <Badge variant="destructive" data-update-busy>nesačuvano</Badge>}
          </>
        }
        description={`${c.chapters.length} poglavlja · ${totalLevels} nivoa · ★ ${totalLevels * 3}`}
        actions={
          <>
            <Button variant="outline" disabled={busy || !dirty || !check.ok} onClick={save}>
              <Save /> Sačuvaj nacrt
            </Button>
            <Button disabled={busy || dirty || stored.status !== 'draft'} onClick={publish}>
              <Rocket /> Objavi
            </Button>
          </>
        }
      />

      {(check.list.length > 0 || serverIssues.length > 0) && (
        <Card className="border-destructive">
          <CardContent className="grid gap-1 text-sm text-destructive">
            {[...check.list, ...serverIssues].slice(0, 12).map((x, i) => (
              <span key={i}>{x}</span>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Kampanja</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-4">
          <Field label="Naziv (bs)">
            <Input value={c.name.bs} onChange={(e) => update((x) => void (x.name.bs = e.target.value))} />
          </Field>
          <Field label="Naziv (en)">
            <Input value={c.name.en} onChange={(e) => update((x) => void (x.name.en = e.target.value))} />
          </Field>
          <Field label="Vodič (bs)">
            <Input value={c.guide.name.bs} onChange={(e) => update((x) => void (x.guide.name.bs = e.target.value))} />
          </Field>
          <Field label="Vodič (en)">
            <Input value={c.guide.name.en} onChange={(e) => update((x) => void (x.guide.name.en = e.target.value))} />
          </Field>
        </CardContent>
      </Card>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="grid gap-4">
          {c.chapters.map((ch, ci) => (
            <ChapterCard
              key={ci}
              ch={ch}
              ci={ci}
              count={c.chapters.length}
              campaign={c}
              sel={sel}
              onSelect={setSel}
              update={update}
              onNewLevel={() =>
                update((x) => {
                  const chap = x.chapters[ci]!;
                  const n = x.chapters.flatMap((k) => k.levels).length + 1;
                  const idBase = `${slug(chap.id)}-${chap.levels.length + 1}`;
                  const firstLayout = layouts.find((l) => (l.variant === 'mahjong') === (x.game === 'mahjong'));
                  chap.levels.push({
                    id: x.chapters.flatMap((k) => k.levels).some((l) => l.id === idBase) ? `${idBase}-${n}` : idBase,
                    version: 1,
                    name: { bs: `Nivo ${n}`, en: `Level ${n}` },
                    ...(x.game === 'peaks' || x.game === 'mahjong' ? { layoutId: firstLayout?.id } : {}),
                    ...(x.game === 'freecell' || x.game === 'spider' ? { seed: newSeed() } : {}),
                    goals: [{ metric: CAMPAIGN_METRICS[x.game][0], op: 'gte', value: 1 }],
                  });
                  setSel({ ci, li: chap.levels.length - 1 });
                })
              }
            />
          ))}
          <Button
            variant="outline"
            onClick={() =>
              update((x) =>
                x.chapters.push({
                  id: `poglavlje-${x.chapters.length + 1}`,
                  name: { bs: `Poglavlje ${x.chapters.length + 1}`, en: `Chapter ${x.chapters.length + 1}` },
                  starsToUnlock: Math.floor(x.chapters.reduce((n, k) => n + k.levels.length, 0) * 3 * 0.45),
                  levels: [],
                  reward: { coins: 200, xp: 100, hints: 3 },
                }),
              )
            }
          >
            <Plus /> Novo poglavlje
          </Button>
        </div>

        <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto">
          {level && sel ? (
            <LevelPanel
              key={`${sel.ci}-${sel.li}`}
              campaign={c}
              level={level}
              base={base}
              layouts={layouts}
              onChange={(fn) => update((x) => fn(x.chapters[sel.ci]!.levels[sel.li]!))}
            />
          ) : (
            <Card>
              <CardContent className="text-sm text-muted-foreground">Izaberi nivo lijevo (ime nivoa) da ga urediš: raspored ili seed, izmjena pravila, ciljevi za zvjezdice, replika prije nivoa i simulacija.</CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="grid gap-1 text-xs text-muted-foreground">
      {label}
      {children}
    </label>
  );
}

function ChapterCard({
  ch,
  ci,
  count,
  campaign,
  sel,
  onSelect,
  update,
  onNewLevel,
}: {
  ch: CampaignChapter;
  ci: number;
  count: number;
  campaign: Campaign;
  sel: Sel;
  onSelect: (s: Sel) => void;
  update: (fn: (x: Campaign) => void) => void;
  onNewLevel: () => void;
}) {
  // kupovne ugrađene teme i teme iz kataloga (bez nove verzije aplikacije)
  const themeOptions = useThemeOptions();
  const [story, setStory] = useState(false);
  const moveChapter = (d: -1 | 1) =>
    update((x) => {
      const j = ci + d;
      [x.chapters[ci], x.chapters[j]] = [x.chapters[j]!, x.chapters[ci]!];
    });
  const moveLevel = (li: number, d: -1 | 1) =>
    update((x) => {
      const lv = x.chapters[ci]!.levels;
      const j = li + d;
      if (j < 0 || j >= lv.length) return;
      [lv[li], lv[j]] = [lv[j]!, lv[li]!];
    });
  return (
    <Card>
      <CardHeader className="gap-2">
        <div className="flex items-center gap-2">
          <Badge variant="outline">Poglavlje {ci + 1}</Badge>
          <span className="font-semibold">{ch.name.bs}</span>
          <span className="text-xs text-muted-foreground">
            {ch.levels.length} nivoa · ulaz ★ {ch.starsToUnlock}
          </span>
          <div className="ml-auto flex">
            <Button size="icon-sm" variant="ghost" disabled={ci === 0} onClick={() => moveChapter(-1)}>
              <ArrowUp />
            </Button>
            <Button size="icon-sm" variant="ghost" disabled={ci === count - 1} onClick={() => moveChapter(1)}>
              <ArrowDown />
            </Button>
            <Button
              size="icon-sm"
              variant="ghost"
              disabled={count === 1}
              onClick={() => {
                if (!confirm(`Obrisati poglavlje „${ch.name.bs}“ sa ${ch.levels.length} nivoa?`)) return;
                onSelect(null);
                update((x) => void x.chapters.splice(ci, 1));
              }}
            >
              <Trash2 />
            </Button>
          </div>
        </div>
        <div className="grid gap-2 sm:grid-cols-3">
          <Input value={ch.id} onChange={(e) => update((x) => void (x.chapters[ci]!.id = slug(e.target.value) || 'poglavlje'))} title="id poglavlja" />
          <Input value={ch.name.bs} onChange={(e) => update((x) => void (x.chapters[ci]!.name.bs = e.target.value))} placeholder="naziv (bs)" />
          <Input value={ch.name.en} onChange={(e) => update((x) => void (x.chapters[ci]!.name.en = e.target.value))} placeholder="name (en)" />
        </div>
        <div className="grid grid-cols-4 gap-2">
          <Field label="★ za ulaz">
            <Input type="number" min={0} value={ch.starsToUnlock} onChange={(e) => update((x) => void (x.chapters[ci]!.starsToUnlock = Math.max(0, Number(e.target.value) || 0)))} />
          </Field>
          {/* tema poglavlja (PLAN A12.3): poglavlje se igra u kupovnoj temi, kao izlog prodavnice */}
          <Field label="Tema poglavlja">
            <Dropdown
              className="w-full"
              value={ch.theme ?? 'none'}
              onChange={(v) => update((x) => void (v === 'none' ? delete x.chapters[ci]!.theme : (x.chapters[ci]!.theme = v)))}
              options={[{ value: 'none', label: 'bez (izabrana tema igrača)' }, ...themeOptions]}
              aria-label="Tema poglavlja"
            />
          </Field>
          {/* PLAN A12: poglavlje može dati temu zauvijek (npr. finale kampanje) */}
          <Field label="Nagrada: tema">
            <Dropdown
              className="w-full"
              value={ch.reward.theme ?? 'none'}
              onChange={(v) => update((x) => void (v === 'none' ? delete x.chapters[ci]!.reward.theme : (x.chapters[ci]!.reward.theme = v)))}
              options={[{ value: 'none', label: 'bez teme' }, ...themeOptions]}
              aria-label="Nagrada: tema"
            />
          </Field>
          {(['coins', 'xp', 'hints'] as const).map((k) => (
            <Field key={k} label={k === 'coins' ? 'Nagrada: coinsi' : k === 'xp' ? 'Nagrada: XP' : 'Nagrada: pomoći'}>
              <Input type="number" min={0} value={ch.reward[k]} onChange={(e) => update((x) => void (x.chapters[ci]!.reward[k] = Math.max(0, Number(e.target.value) || 0)))} />
            </Field>
          ))}
        </div>
      </CardHeader>
      <CardContent className="grid gap-1">
        {ch.levels.map((l, li) => {
          const active = sel?.ci === ci && sel.li === li;
          return (
            <div key={`${l.id}-${li}`} className={`flex items-center gap-2 rounded-md px-2 py-1 text-sm ${active ? 'bg-primary/10 ring-1 ring-primary' : 'hover:bg-muted'}`}>
              <span className="w-6 text-right text-xs text-muted-foreground">{li + 1}</span>
              <button className="min-w-0 flex-1 truncate text-left font-medium" onClick={() => onSelect({ ci, li })}>
                {l.name.bs}
                <span className="ml-2 text-xs font-normal text-muted-foreground">
                  {l.id} · v{l.version}
                  {l.story ? ' · 💬' : ''}
                </span>
              </button>
              <span className="hidden truncate text-xs text-muted-foreground md:inline">🏁 {goalText(campaignWin(campaign.game, l)[0]!, 'bs', fmt, campaign.game)}</span>
              <Button size="icon-xs" variant="ghost" disabled={li === 0} onClick={() => moveLevel(li, -1)}>
                <ArrowUp />
              </Button>
              <Button size="icon-xs" variant="ghost" disabled={li === ch.levels.length - 1} onClick={() => moveLevel(li, 1)}>
                <ArrowDown />
              </Button>
              <Button
                size="icon-xs"
                variant="ghost"
                onClick={() => {
                  if (!confirm(`Obrisati nivo „${l.name.bs}“? Napredak igrača na njemu se više ne broji.`)) return;
                  onSelect(null);
                  update((x) => void x.chapters[ci]!.levels.splice(li, 1));
                }}
              >
                <Trash2 />
              </Button>
            </div>
          );
        })}
        <div className="mt-2 flex gap-2">
          <Button size="sm" variant="outline" onClick={onNewLevel}>
            <Plus /> Nivo
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setStory((v) => !v)}>
            💬 Priča poglavlja {ch.intro || ch.outro ? `(${(ch.intro?.length ?? 0) + (ch.outro?.length ?? 0)})` : ''}
          </Button>
        </div>
        {story && (
          <div className="mt-2 grid gap-2">
            <StoryEditor title="Uvod (pri prvom otvaranju poglavlja)" scene={ch.intro} guide={campaign.guide} onChange={(s) => update((x) => void (x.chapters[ci]!.intro = s))} />
            <StoryEditor title="Kraj (kad se pređu svi nivoi)" scene={ch.outro} guide={campaign.guide} onChange={(s) => update((x) => void (x.chapters[ci]!.outro = s))} />
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function LevelPanel({ campaign, level, base, layouts, onChange }: { campaign: Campaign; level: CampaignLevel; base: unknown; layouts: LayoutRow[]; onChange: (fn: (l: CampaignLevel) => void) => void }) {
  const game = campaign.game;
  const engine = campaignEngine(game);
  const peaksLike = game === 'peaks' || game === 'mahjong';
  const seeded = game === 'freecell' || game === 'spider';
  const [rulesText, setRulesText] = useState(() => (level.rules ? JSON.stringify(level.rules, null, 2) : ''));
  const [rulesError, setRulesError] = useState<string | null>(null);
  const [sim, setSim] = useState<LevelSuggestion | null>(null);
  const [simBusy, startSim] = useTransition();
  const pool = layouts.filter((l) => (l.variant === 'mahjong') === (game === 'mahjong'));
  const layout = layouts.find((l) => l.id === level.layoutId);
  const metrics = CAMPAIGN_METRICS[game] as readonly string[];

  const applyRules = () => {
    if (!rulesText.trim()) {
      setRulesError(null);
      return onChange((l) => void delete l.rules);
    }
    try {
      const parsed = JSON.parse(rulesText) as unknown;
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) throw new Error('mora biti objekat');
      const r = rulesSchema(engine).safeParse(mergeRules(base ?? defaultRules(engine), parsed as Record<string, unknown>));
      setRulesError(r.success ? null : r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '));
      onChange((l) => void (l.rules = parsed as Record<string, unknown>));
    } catch (e) {
      setRulesError(`JSON: ${(e as Error).message}`);
    }
  };

  const simulate = () =>
    startSim(async () => {
      const rules = mergeRules(base ?? defaultRules(engine), level.rules);
      try {
        setSim(await suggestLevelGoals(game, rules, { id: level.id, seed: level.seed }, layout));
      } catch (e) {
        toast.error(`Simulacija nije uspjela: ${(e as Error).message}`);
      }
    });

  const setGoal = (i: number, g: Partial<CampaignGoal>) =>
    onChange((l) => {
      l.goals[i] = { ...l.goals[i]!, ...g };
    });
  const setWin = (i: number, g: Partial<CampaignGoal>) =>
    onChange((l) => {
      const w = [...campaignWin(game, l)];
      w[i] = { ...w[i]!, ...g };
      l.win = w;
    });

  /** jedan red cilja (uslov pobjede ili zvjezdica); obrnut cilj je crven kao u aplikaciji */
  const goalRow = (g: CampaignGoal, i: number, badge: string, set: (g: Partial<CampaignGoal>) => void, remove: (() => void) | null) => (
    <div key={`${badge}-${i}`} className={`flex flex-wrap items-center gap-2 rounded-md p-2 text-sm ${goalTwist(g) ? 'bg-destructive/10 ring-1 ring-destructive/50' : 'bg-muted/40'}`}>
      <span className="w-10 text-amber-500">{badge}</span>
      <Dropdown value={g.metric} onChange={(v) => set({ metric: v })} options={metrics.map((m) => ({ value: m, label: m }))} aria-label="Metrika" />
      <Dropdown
        value={g.op}
        onChange={(v) => set({ op: v })}
        options={[
          { value: 'gte' as const, label: 'najmanje (≥)' },
          { value: 'lte' as const, label: 'najviše (≤)' },
          { value: 'eq' as const, label: 'tačno (=)' },
        ]}
        aria-label="Uslov"
      />
      <Input className="h-8 w-28" type="number" value={g.value} onChange={(e) => set({ value: Number(e.target.value) || 0 })} />
      <span className="flex-1 text-xs text-muted-foreground">
        {goalText(g, 'bs', fmt, game)}
        {goalTwist(g) ? ' · obrnuto (crveno u aplikaciji)' : ''}
      </span>
      {remove && (
        <Button size="icon-xs" variant="ghost" onClick={remove}>
          <Trash2 />
        </Button>
      )}
    </div>
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {level.name.bs} <Badge variant="outline">v{level.version}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="grid gap-2 sm:grid-cols-3">
          <Field label="Id (ne mijenjati poslije objave)">
            <Input value={level.id} onChange={(e) => onChange((l) => void (l.id = slug(e.target.value) || l.id))} />
          </Field>
          <Field label="Naziv (bs)">
            <Input value={level.name.bs} onChange={(e) => onChange((l) => void (l.name.bs = e.target.value))} />
          </Field>
          <Field label="Name (en)">
            <Input value={level.name.en} onChange={(e) => onChange((l) => void (l.name.en = e.target.value))} />
          </Field>
        </div>

        {peaksLike && (
          <div className="grid gap-2">
            <Field label="Raspored (iz editora nivoa)">
              <Dropdown
                className="w-full"
                value={level.layoutId ?? null}
                onChange={(v) => onChange((l) => void (l.layoutId = v))}
                placeholder="Izaberi raspored"
                options={pool.map((l) => ({ value: l.id, label: `${l.name.bs} (${l.id}, ${l.tiles.length} pločica)` }))}
              />
            </Field>
            {layout && (
              <div className="rounded-md border p-2">
                <LayoutPreview layout={layout} height={120} />
              </div>
            )}
          </div>
        )}
        {seeded && (
          <Field label="Seed (isto dijeljenje u svakom pokušaju)">
            <div className="flex gap-2">
              <Input value={level.seed ?? ''} onChange={(e) => onChange((l) => void (l.seed = e.target.value))} />
              <Button variant="outline" onClick={() => onChange((l) => void (l.seed = newSeed()))}>
                Novi seed
              </Button>
            </div>
          </Field>
        )}

        <Field label="Izmjena pravila (JSON; spaja se sa pravilima kampanje igre, prazno = bez izmjene)">
          <Textarea
            rows={4}
            className="font-mono text-xs"
            placeholder={game === 'freecell' ? '{ "deal": { "cells": 3 } }' : game === 'spider' ? '{ "deal": { "suits": 2 } }' : game === 'kockice' ? '{ "target": { "points": 5000 } }' : game === 'spinyamb' ? '{ "rounds": { "count": 4, "goalIncreasePercent": [0, 25, 80, 130] } }' : '{ "time": { "limitSec": 100 } }'}
            value={rulesText}
            onChange={(e) => setRulesText(e.target.value)}
            onBlur={applyRules}
          />
          {rulesError && <span className="text-destructive">{rulesError}</span>}
        </Field>

        {/* boss nivo (PLAN A11): oznaka za mapu i prozor + pravilo u izmjeni pravila */}
        <div className={`flex flex-wrap items-center gap-2 rounded-md border p-2 ${level.boss ? 'border-red-500/70 bg-red-500/10' : ''}`}>
          <Button
            size="sm"
            variant={level.boss ? 'default' : 'outline'}
            onClick={() => {
              const on = !level.boss;
              const rules = on ? (mergeRules(level.rules ?? {}, BOSS_DEFAULT[game]) as Record<string, unknown>) : withoutBoss(level.rules);
              onChange((l) => {
                if (on) l.boss = true;
                else delete l.boss;
                if (rules && Object.keys(rules).length) l.rules = rules;
                else delete l.rules;
              });
              setRulesText(rules && Object.keys(rules).length ? JSON.stringify(rules, null, 2) : '');
            }}
          >
            👑 Boss nivo
          </Button>
          {level.boss && (() => {
            const b = campaignBoss(game, level);
            if (!b) return <span className="text-xs text-destructive">Nema boss pravila u izmjeni pravila.</span>;
            const tx = bossText(b, 'bs');
            return (
              <span className="text-xs">
                <b>{tx.name}:</b> {tx.text}
              </span>
            );
          })()}
        </div>

        <div className="grid gap-2">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold">Uslov pobjede</span>
            <span className="text-xs text-muted-foreground">otvara sljedeći nivo; svi moraju biti ispunjeni{level.win ? '' : ' (zadano za igru)'}</span>
            <div className="ml-auto flex gap-1">
              {level.win && (
                <Button size="sm" variant="outline" onClick={() => onChange((l) => void delete l.win)}>
                  Zadano
                </Button>
              )}
              <Button size="sm" variant="outline" disabled={(level.win?.length ?? 1) >= 3} onClick={() => onChange((l) => void (l.win = [...campaignWin(game, l), { metric: metrics[0]!, op: 'gte', value: 1 }]))}>
                <Plus /> Uslov
              </Button>
            </div>
          </div>
          {campaignWin(game, level).map((g, i) => goalRow(g, i, '🏁', (x) => setWin(i, x), level.win && level.win.length > 1 ? () => onChange((l) => void l.win!.splice(i, 1)) : null))}

          <div className="mt-2 flex items-center gap-2">
            <span className="text-sm font-semibold">Ciljevi za zvjezdice</span>
            <span className="text-xs text-muted-foreground">svaki ispunjen = 1★, i bez pobjede (redom od lakšeg)</span>
            <div className="ml-auto flex gap-1">
              <Button size="sm" variant="outline" disabled={level.goals.length >= 3} onClick={() => onChange((l) => void l.goals.push({ metric: metrics[0]!, op: 'gte', value: 1 }))}>
                <Plus /> Cilj
              </Button>
              <Button size="sm" disabled={simBusy || (peaksLike && !layout)} onClick={simulate}>
                <FlaskConical /> {simBusy ? 'Bot igra…' : 'Simuliraj'}
              </Button>
            </div>
          </div>
          {level.goals.map((g, i) => goalRow(g, i, '★'.repeat(i + 1), (x) => setGoal(i, x), () => onChange((l) => void l.goals.splice(i, 1))))}
          {sim && (
            <div className="grid gap-1 rounded-md border border-primary/40 p-2 text-sm">
              {sim.summary.map((s) => (
                <span key={s} className="text-muted-foreground">
                  {s}
                </span>
              ))}
              <span>
                Prijedlog: {sim.win ? `🏁 ${sim.win.map((g) => goalText(g, 'bs', fmt, game)).join(' i ')} · ` : ''}
                {sim.goals.map((g) => goalText(g, 'bs', fmt, game)).join(' · ')}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  onClick={() =>
                    onChange((l) => {
                      l.goals = sim.goals;
                      if (sim.win) l.win = sim.win;
                      else delete l.win;
                    })
                  }
                >
                  Primijeni ciljeve
                </Button>
                <span className="text-xs text-muted-foreground">{(sim.ms / 1000).toFixed(1)} s</span>
              </div>
            </div>
          )}
        </div>

        <StoryEditor title="Replika prije nivoa (jednom)" scene={level.story} guide={campaign.guide} onChange={(s) => onChange((l) => void (s ? (l.story = s) : delete l.story))} />
      </CardContent>
    </Card>
  );
}
