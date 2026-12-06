'use client';

import { PEAKS_VARIANTS, compileLayout, standardTiles, type PeaksLayout, type PeaksVariant } from '@peakspin/rules-schema';
import { KeyRound, Link2, Save, Sparkles, SquareStack, Trash2 } from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { CARD_RATIO, Z_COLORS, type TileLike } from '@/components/layout-preview';
import { PeaksSimView } from '@/components/simulation';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { currentRules, deleteLayout, getLayout, saveLayout } from '@/lib/api';
import { VARIANT_NAME } from '@/lib/rules';
import { simulatePeaks, type PeaksSimResult } from '@/lib/simulate';
import { PageHeader } from '@/components/page-header';
import { Dropdown } from '@/components/ui/dropdown';
import { CardSkeleton, FieldsCardSkeleton, PageSkeleton } from '@/components/skeletons';
import { Skeleton } from '@/components/ui/skeleton';

type Draft = Omit<PeaksLayout, 'tiles'> & { tiles: TileLike[] };

const W = 44; // širina karte u px
const H = W / CARD_RATIO;
const COLS = 20; // koordinate idu do 20 (šema)
const ROWS = 12;

/** Ukloni izračunato (coveredBy) prije slanja; server ponovo poziva compileLayout. */
const toDraft = (d: Draft) => ({ ...d, tiles: d.tiles.map(({ coveredBy: _c, ...t }) => t) });

/** Prepreka na karti (najviše jedna) i bonus (najviše jedan), PLAN A1.11. */
type Obstacle = 'none' | 'chain' | 'ice' | 'bomb' | 'suitLock';
const NO_OBSTACLE = { lockedByKey: undefined, ice: undefined, bomb: undefined, suitLock: undefined };
const obstacleOf = (t: TileLike): Obstacle => (t.lockedByKey ? 'chain' : t.ice ? 'ice' : t.bomb ? 'bomb' : t.suitLock ? 'suitLock' : 'none');
const OBSTACLE_NAME: Record<Obstacle, string> = { none: 'bez prepreke', chain: 'lanac (ključ)', ice: 'led', bomb: 'bomba', suitLock: 'lokot boje' };

/** Oznaka prepreke i bonusa na pločici u editoru. */
function tileMarks(t: TileLike): string {
  const m: string[] = [];
  if (t.lockedByKey) m.push('⛓');
  if (t.ice) m.push(`❄${t.ice}`);
  if (t.bomb) m.push(`💣${t.bomb}`);
  if (t.suitLock) m.push(`${t.suitLock.color === 'red' ? '♥' : '♠'}${t.suitLock.count}`);
  if (t.gold) m.push('★');
  if (t.clock) m.push('⏱');
  return m.join(' ');
}

export default function LayoutEditor() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  // grupa (Shift/Ctrl + klik): više karata pod jednim ključem, grupni lanac (PLAN A13.4)
  const [group, setGroup] = useState<string[]>([]);
  const [groupKey, setGroupKey] = useState<string>('');
  const [tool, setTool] = useState<'card' | 'key' | 'wild'>('card');
  const [layer, setLayer] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [busy, start] = useTransition();
  const [sim, setSim] = useState<PeaksSimResult | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    void getLayout(id).then((r) => {
      if (!r.ok) return toast.error(r.message ?? r.error);
      setDraft(r.data);
    });
  }, [id]);

  const update = useCallback((fn: (d: Draft) => Draft) => {
    setDraft((d) => (d ? fn(d) : d));
    setDirty(true);
  }, []);

  // compileLayout uživo: ko koga pokriva + greške strukture (iste provjere kao na serveru)
  const compiled = useMemo(() => {
    if (!draft) return null;
    try {
      return { layout: compileLayout(toDraft(draft) as never), errors: [] as string[] };
    } catch (e) {
      const issues = (e as { issues?: { message: string; path: unknown[] }[] }).issues;
      return { layout: null, errors: issues ? issues.map((i) => `${i.path.join('.')} ${i.message}`.trim()) : [String(e)] };
    }
  }, [draft]);
  const coveredBy = useMemo(() => new Map(compiled?.layout?.tiles.map((t) => [t.id, t.coveredBy]) ?? []), [compiled]);

  const selected = draft?.tiles.find((t) => t.id === sel) ?? null;
  const keys = draft?.tiles.filter((t) => t.kind === 'key') ?? [];
  const groupCards = draft?.tiles.filter((t) => group.includes(t.id) && t.kind === 'card') ?? [];
  const lockGroup = (keyId: string | undefined) => {
    const ids = new Set(groupCards.map((t) => t.id));
    update((d) => ({ ...d, tiles: d.tiles.map((t) => (ids.has(t.id) ? { ...t, ...NO_OBSTACLE, ...(keyId ? { lockedByKey: keyId } : {}) } : t)) }));
  };

  const nextId = (d: Draft) => {
    let n = d.tiles.length + 1;
    while (d.tiles.some((t) => t.id === `t${n}`)) n++;
    return `t${n}`;
  };

  const onGridClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!draft || !svgRef.current) return;
    const r = svgRef.current.getBoundingClientRect();
    const scale = r.width / (COLS * W); // ako je SVG ipak skaliran
    // gornji lijevi ugao karte na pola karte (korak 0.5), centrirano oko klika
    const x = Math.max(0, Math.min(COLS - 1, Math.round(((e.clientX - r.left) / scale / W - 0.5) * 2) / 2));
    const y = Math.max(0, Math.min(ROWS - 1, Math.round(((e.clientY - r.top) / scale / H - 0.5) * 2) / 2));
    const tid = nextId(draft);
    update((d) => ({ ...d, tiles: [...d.tiles, { id: tid, kind: tool, x, y, z: layer }] }));
    setSel(tid);
  };

  const patchSel = (patch: Partial<TileLike>) => update((d) => ({ ...d, tiles: d.tiles.map((t) => (t.id === sel ? { ...t, ...patch } : t)) }));
  const removeSel = () => {
    update((d) => ({
      ...d,
      // ključ nestaje i sa karata koje je držao
      tiles: d.tiles.filter((t) => t.id !== sel).map((t) => (t.lockedByKey === sel ? { ...t, lockedByKey: undefined } : t)),
    }));
    setSel(null);
  };

  // strelice pomjeraju izabranu pločicu za pola karte, Delete briše
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!selected || (e.target as HTMLElement).tagName === 'INPUT') return;
      const d = { ArrowLeft: [-0.5, 0], ArrowRight: [0.5, 0], ArrowUp: [0, -0.5], ArrowDown: [0, 0.5] }[e.key];
      if (d) {
        e.preventDefault();
        patchSel({ x: Math.max(0, Math.min(COLS - 1, selected.x + d[0]!)), y: Math.max(0, Math.min(ROWS - 1, selected.y + d[1]!)) });
      } else if (e.key === 'Delete' || e.key === 'Backspace') removeSel();
      else if (e.key === 'PageUp') patchSel({ z: Math.min(20, selected.z + 1) });
      else if (e.key === 'PageDown') patchSel({ z: Math.max(0, selected.z - 1) });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const save = () =>
    start(async () => {
      if (!draft) return;
      const r = await saveLayout(toDraft(draft));
      if (!r.ok) return void toast.error(r.message ?? r.error);
      setDraft(r.data.layout);
      setDirty(false);
      toast.success(`Sačuvano (v${r.data.layout.version})`);
      for (const w of r.data.warnings) toast.warning(w);
    });

  const simulate = () =>
    start(async () => {
      if (!compiled?.layout) return;
      const rules = await currentRules('peaks', 'quick');
      if (!rules.ok) return void toast.error(rules.message ?? rules.error);
      const res = await simulatePeaks(rules.data.rules, compiled.layout, 200);
      setSim(res);
      update((d) => ({ ...d, simStats: { runs: res.runs, winRate: res.winRate, avgScore: res.avgScore, p50Score: res.p50Score, p90Score: res.p90Score } }));
    });

  /** Golf, Piramida i Mahjong imaju standardan raspored (zamjenjuje sve pločice na stolu). */
  const fillStandard = (v: Exclude<PeaksVariant, 'tripeaks'>) => {
    if (draft && draft.tiles.length > 3 && !confirm(`Zamijeniti sve pločice standardnim rasporedom (${VARIANT_NAME[v]})?`)) return;
    update((d) => ({ ...d, variant: v, tiles: standardTiles(v) }));
    setSel(null);
  };

  const remove = () =>
    start(async () => {
      if (!confirm(`Obrisati nivo ${id}? Ovo se ne može vratiti.`)) return;
      const r = await deleteLayout(id);
      if (!r.ok) return void toast.error(r.message ?? r.error);
      router.push('/layouts');
    });

  if (!draft)
    return (
      <PageSkeleton back={{ href: '/layouts', label: 'Nivoi' }} badges={2} actions={3}>
        <div className="grid items-start gap-5 xl:grid-cols-[1fr_340px]">
          <Card>
            <CardContent className="grid gap-3">
              <div className="flex gap-2">
                {[0, 1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-8 w-20" />
                ))}
              </div>
              <Skeleton className="h-[520px] w-full rounded-lg" />
            </CardContent>
          </Card>
          <div className="grid gap-5">
            <FieldsCardSkeleton fields={4} cols="grid-cols-2" />
            <CardSkeleton lines={4} />
            <CardSkeleton lines={3} />
          </div>
        </div>
      </PageSkeleton>
    );
  const sorted = [...draft.tiles].sort((a, b) => a.z - b.z);
  const cards = draft.tiles.filter((t) => t.kind === 'card').length;
  const free = draft.tiles.filter((t) => (coveredBy.get(t.id)?.length ?? 1) === 0).length;

  return (
    <div className="grid gap-5">
      <PageHeader
        back={{ href: '/layouts', label: 'Nivoi' }}
        title={draft.name.bs}
        badge={
          <>
            <Badge variant="outline">
              {id} · v{draft.version}
            </Badge>
            <Badge>{VARIANT_NAME[draft.variant ?? 'tripeaks']}</Badge>
            {dirty && <Badge variant="destructive">nesačuvano</Badge>}
          </>
        }
        actions={
          <>
            <Button variant="ghost" onClick={remove} disabled={busy}>
              <Trash2 /> Obriši
            </Button>
            <Button variant="outline" onClick={simulate} disabled={busy || !compiled?.layout}>
              {busy ? 'Radim…' : 'Simuliraj'}
            </Button>
            <Button onClick={save} disabled={busy || !dirty || !compiled?.layout}>
              <Save /> Sačuvaj
            </Button>
          </>
        }
      />

      <div className="grid items-start gap-5 xl:grid-cols-[1fr_340px]">
        <Card className="min-w-0">
          <CardHeader className="flex flex-row flex-wrap items-center gap-2">
            <CardTitle className="mr-2 text-sm">Sto</CardTitle>
            <Button size="sm" variant={tool === 'card' ? 'default' : 'outline'} onClick={() => setTool('card')}>
              <SquareStack /> Karta
            </Button>
            <Button size="sm" variant={tool === 'key' ? 'default' : 'outline'} onClick={() => setTool('key')}>
              <KeyRound /> Ključ
            </Button>
            <Button size="sm" variant={tool === 'wild' ? 'default' : 'outline'} onClick={() => setTool('wild')}>
              <Sparkles /> Džoker
            </Button>
            <span className="ml-3 text-xs text-muted-foreground">Sloj za nove:</span>
            {[0, 1, 2, 3, 4, 5].map((z) => (
              <button
                key={z}
                onClick={() => setLayer(z)}
                className={`size-7 rounded text-xs font-bold text-white ${layer === z ? 'ring-2 ring-offset-1' : 'opacity-60'}`}
                style={{ background: Z_COLORS[z % Z_COLORS.length] }}
              >
                {z}
              </button>
            ))}
            <span className="ml-auto text-xs text-muted-foreground">
              {cards} karata · {keys.length} ključeva · slobodnih na startu {free}
            </span>
          </CardHeader>
          <CardContent className="overflow-auto">
            <svg ref={svgRef} width={COLS * W} height={ROWS * H} className="max-w-none rounded-lg bg-emerald-900" onClick={onGridClick}>
              {Array.from({ length: COLS * 2 }, (_, i) => (
                <line key={`v${i}`} x1={(i * W) / 2} y1={0} x2={(i * W) / 2} y2={ROWS * H} stroke="#ffffff" strokeOpacity={i % 2 ? 0.04 : 0.09} />
              ))}
              {Array.from({ length: ROWS * 2 }, (_, i) => (
                <line key={`h${i}`} x1={0} y1={(i * H) / 2} x2={COLS * W} y2={(i * H) / 2} stroke="#ffffff" strokeOpacity={i % 2 ? 0.04 : 0.09} />
              ))}
              {sorted.map((t) => {
                const isFree = (coveredBy.get(t.id)?.length ?? 1) === 0;
                const color = Z_COLORS[t.z % Z_COLORS.length];
                const isSel = t.id === sel;
                const lockedBySelKey = selected?.kind === 'key' && t.lockedByKey === selected.id;
                const inGroup = group.includes(t.id);
                return (
                  <g
                    key={t.id}
                    transform={`translate(${t.x * W}, ${t.y * H})`}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (e.shiftKey || e.ctrlKey || e.metaKey) return setGroup((g) => (g.includes(t.id) ? g.filter((x) => x !== t.id) : [...g, t.id]));
                      setSel(t.id);
                    }}
                    className="cursor-pointer"
                  >
                    <rect
                      width={W - 2}
                      height={H - 2}
                      rx={4}
                      fill={t.kind === 'key' ? '#facc15' : t.kind === 'wild' ? '#a855f7' : isFree ? '#ffffff' : color}
                      stroke={isSel ? '#f43f5e' : inGroup ? '#22d3ee' : lockedBySelKey ? '#facc15' : '#00000066'}
                      strokeWidth={isSel || inGroup || lockedBySelKey ? 3 : 1}
                      strokeDasharray={inGroup && !isSel ? '5 3' : undefined}
                    />
                    <text x={4} y={13} fontSize={10} fill={isFree || t.kind === 'key' ? '#111' : '#fff'} fontWeight={700}>
                      {t.kind === 'key' ? '🔑' : t.kind === 'wild' ? '★' : t.z}
                    </text>
                    {tileMarks(t) && (
                      <text x={(W - 2) / 2} y={H / 2 + 5} fontSize={11} textAnchor="middle" fontWeight={700} fill={isFree ? '#111' : '#fff'}>
                        {tileMarks(t)}
                      </text>
                    )}
                    <text x={W - 6} y={H - 7} fontSize={8} textAnchor="end" fill={isFree ? '#666' : '#ffffffaa'}>
                      {t.id}
                    </text>
                  </g>
                );
              })}
            </svg>
            <p className="mt-2 text-xs text-muted-foreground">
              Klik na prazno mjesto dodaje pločicu (korak pola karte). Bijele su slobodne na startu. Strelice pomjeraju izabranu, PageUp/PageDown mijenja sloj, Delete briše. Shift ili Ctrl + klik dodaje kartu u grupu (jedan ključ za više karata).
            </p>
          </CardContent>
        </Card>

        <div className="grid content-start gap-5 lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto">
          {compiled && compiled.errors.length > 0 && (
            <Card className="border-destructive/60">
              <CardContent className="text-sm text-destructive">
                <p className="font-semibold">Raspored nije ispravan:</p>
                <ul className="list-disc pl-5">
                  {compiled.errors.map((e, i) => (
                    <li key={i}>{e}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {group.length > 0 && (
            <Card className="border-cyan-400/60">
              <CardHeader>
                <CardTitle className="text-sm">Grupa: {groupCards.length} karata</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-2 text-sm">
                <p className="text-xs text-muted-foreground">
                  Jedan ključ otključa sve karte grupe odjednom. Od 3 karte naviše aplikacija crta jedan veliki lanac oko grupe sa jednim lokotom. Ključ ne smije biti ispod karte iz grupe (ni posredno).
                </p>
                <label className="grid gap-1 text-xs">
                  Ključ
                  <Dropdown
                    value={keys.some((k) => k.id === groupKey) ? groupKey : (keys[0]?.id ?? '')}
                    onChange={(v) => setGroupKey(v)}
                    options={keys.length ? keys.map((k) => ({ value: k.id, label: k.id })) : [{ value: '', label: 'nema ključa: dodaj alatom Ključ' }]}
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" disabled={!keys.length || groupCards.length === 0} onClick={() => lockGroup(keys.some((k) => k.id === groupKey) ? groupKey : keys[0]?.id)}>
                    <Link2 /> Zaključaj grupu ključem
                  </Button>
                  <Button size="sm" variant="outline" disabled={groupCards.length === 0} onClick={() => lockGroup(undefined)}>
                    Skini prepreke
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setGroup([])}>
                    Poništi izbor
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">{selected ? `Pločica ${selected.id}` : 'Izaberi pločicu'}</CardTitle>
            </CardHeader>
            {selected && (
              <CardContent className="grid gap-2 text-sm">
                <div className="flex gap-2">
                  <Button size="sm" variant={selected.kind === 'card' ? 'default' : 'outline'} onClick={() => patchSel({ kind: 'card' })}>
                    Karta
                  </Button>
                  <Button size="sm" variant={selected.kind === 'key' ? 'default' : 'outline'} onClick={() => patchSel({ kind: 'key', ...NO_OBSTACLE, gold: undefined, clock: undefined })}>
                    Ključ
                  </Button>
                  <Button size="sm" variant={selected.kind === 'wild' ? 'default' : 'outline'} onClick={() => patchSel({ kind: 'wild', ...NO_OBSTACLE, gold: undefined, clock: undefined })}>
                    Džoker
                  </Button>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['x', 'y', 'z'] as const).map((k) => (
                    <label key={k} className="grid gap-1 text-xs">
                      {k}
                      <Input type="number" step={k === 'z' ? 1 : 0.5} className="h-8" value={selected[k]} onChange={(e) => patchSel({ [k]: Number(e.target.value) })} />
                    </label>
                  ))}
                </div>
                {selected.kind === 'card' && (
                  <>
                    <label className="grid gap-1 text-xs">
                      Prepreka
                      <Dropdown
                        value={obstacleOf(selected)}
                        options={(Object.keys(OBSTACLE_NAME) as Obstacle[]).map((o) => ({ value: o, label: OBSTACLE_NAME[o], disabled: o === 'chain' && keys.length === 0 }))}
                        onChange={(o) => {
                          patchSel({
                            ...NO_OBSTACLE,
                            ...(o === 'chain' ? { lockedByKey: keys[0]?.id } : {}),
                            ...(o === 'ice' ? { ice: 1 } : {}),
                            ...(o === 'bomb' ? { bomb: 10 } : {}),
                            ...(o === 'suitLock' ? { suitLock: { color: 'red' as const, count: 3 } } : {}),
                          });
                        }}
                      />
                    </label>
                    {selected.lockedByKey !== undefined && (
                      <label className="grid gap-1 text-xs">
                        Ključ koji otključava
                        <Dropdown value={selected.lockedByKey} onChange={(v) => patchSel({ lockedByKey: v })} options={keys.map((k) => ({ value: k.id, label: k.id }))} />
                      </label>
                    )}
                    {selected.ice !== undefined && (
                      <label className="grid gap-1 text-xs">
                        Slojevi leda (1–3): karta sa stola skine sloj
                        <Input type="number" min={1} max={3} className="h-8" value={selected.ice} onChange={(e) => patchSel({ ice: Math.max(1, Math.min(3, Number(e.target.value) || 1)) })} />
                      </label>
                    )}
                    {selected.bomb !== undefined && (
                      <label className="grid gap-1 text-xs">
                        Bomba: poteza dok je slobodna (3–30)
                        <Input type="number" min={3} max={30} className="h-8" value={selected.bomb} onChange={(e) => patchSel({ bomb: Math.max(3, Math.min(30, Number(e.target.value) || 3)) })} />
                      </label>
                    )}
                    {selected.suitLock && (
                      <div className="grid grid-cols-2 gap-2">
                        <label className="grid gap-1 text-xs">
                          Boja
                          <Dropdown
                            value={selected.suitLock.color}
                            onChange={(v) => patchSel({ suitLock: { ...selected.suitLock!, color: v } })}
                            options={[
                              { value: 'red' as const, label: 'crvena ♥♦' },
                              { value: 'black' as const, label: 'crna ♠♣' },
                            ]}
                          />
                        </label>
                        <label className="grid gap-1 text-xs">
                          Karata (1–8)
                          <Input
                            type="number"
                            min={1}
                            max={8}
                            className="h-8"
                            value={selected.suitLock.count}
                            onChange={(e) => patchSel({ suitLock: { ...selected.suitLock!, count: Math.max(1, Math.min(8, Number(e.target.value) || 1)) } })}
                          />
                        </label>
                      </div>
                    )}
                    <label className="grid gap-1 text-xs">
                      Bonus
                      <Dropdown
                        value={selected.gold ? 'gold' : selected.clock ? 'clock' : 'none'}
                        onChange={(v) => patchSel({ gold: v === 'gold' || undefined, clock: v === 'clock' || undefined })}
                        options={[
                          { value: 'none', label: 'bez bonusa' },
                          { value: 'gold', label: 'zlatna karta (bodovi)' },
                          { value: 'clock', label: 'sat (+ vrijeme)' },
                        ]}
                      />
                    </label>
                  </>
                )}
                {selected.kind === 'key' && (
                  <p className="text-xs text-muted-foreground">
                    Otključava: {draft.tiles.filter((t) => t.lockedByKey === selected.id).length} karata
                    {draft.tiles.filter((t) => t.lockedByKey === selected.id).length >= 3 ? ' (grupni lanac)' : ''}
                  </p>
                )}
                <p className="text-xs text-muted-foreground">Pokrivaju je: {(coveredBy.get(selected.id) ?? []).join(', ') || 'ništa (slobodna)'}</p>
                <Button size="sm" variant="ghost" onClick={removeSel}>
                  <Trash2 /> Ukloni
                </Button>
              </CardContent>
            )}
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Nivo</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2 text-sm">
              <label className="grid gap-1 text-xs">
                Način igre
                <Dropdown value={draft.variant ?? 'tripeaks'} onChange={(v) => update((d) => ({ ...d, variant: v }))} options={PEAKS_VARIANTS.map((v) => ({ value: v, label: VARIANT_NAME[v] }))} />
              </label>
              {draft.variant && draft.variant !== 'tripeaks' && (
                <Button size="sm" variant="outline" onClick={() => fillStandard(draft.variant as Exclude<PeaksVariant, 'tripeaks'>)}>
                  Standardni raspored ({VARIANT_NAME[draft.variant]})
                </Button>
              )}
              <p className="text-xs text-muted-foreground">
                {draft.variant === 'mahjong'
                  ? 'Mahjong: parovi istih pločica; slobodna = ništa preko nje i slobodna lijeva ili desna strana. Paran broj pločica (najviše 144), bez ključeva, bez preklapanja u istom sloju. U aplikaciji je posebna igra.'
                  : draft.variant === 'pyramid'
                  ? 'Piramida: parovi sa zbirom 13, K sam; sve karte licem gore.'
                  : draft.variant === 'golf'
                    ? 'Golf: ±1 na odlagalište, bez A–K; sve karte licem gore.'
                    : 'TriPeaks: ±1 na odlagalište; pokrivene karte su licem dolje.'}{' '}
                Svaki način ima svoju rang listu.
              </p>
              <label className="grid gap-1 text-xs">
                Naziv (bs / en)
                <div className="flex gap-1">
                  <Input className="h-8" value={draft.name.bs} onChange={(e) => update((d) => ({ ...d, name: { ...d.name, bs: e.target.value } }))} />
                  <Input className="h-8" value={draft.name.en} onChange={(e) => update((d) => ({ ...d, name: { ...d.name, en: e.target.value } }))} />
                </div>
              </label>
              <div className="flex gap-3 text-xs">
                {(['quick', 'campaign'] as const).map((p) => (
                  <label key={p} className="flex items-center gap-1">
                    <input
                      type="checkbox"
                      checked={draft.pools.includes(p)}
                      onChange={(e) => update((d) => ({ ...d, pools: e.target.checked ? [...d.pools, p] : d.pools.filter((x) => x !== p) }))}
                    />
                    {p === 'quick' ? 'Brza igra / utrka' : 'Kampanja'}
                  </label>
                ))}
              </div>
              {draft.pools.includes('campaign') && (
                <label className="grid gap-1 text-xs">
                  Redoslijed u kampanji
                  <Input type="number" className="h-8 w-24" value={draft.campaignOrder ?? ''} onChange={(e) => update((d) => ({ ...d, campaignOrder: e.target.value ? Number(e.target.value) : undefined }))} />
                </label>
              )}
              <label className="grid gap-1 text-xs">
                Pragovi zvjezdica (1★ / 2★ / 3★)
                <div className="flex gap-1">
                  {[0, 1, 2].map((i) => (
                    <Input
                      key={i}
                      type="number"
                      className="h-8"
                      value={draft.stars?.[i] ?? ''}
                      onChange={(e) =>
                        update((d) => {
                          const s = [...(d.stars ?? [0, 0, 0])] as [number, number, number];
                          s[i] = Number(e.target.value);
                          return { ...d, stars: s };
                        })
                      }
                    />
                  ))}
                </div>
              </label>
            </CardContent>
          </Card>

          {sim && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Simulacija (trenutna pravila za brzu igru)</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3">
                <PeaksSimView r={sim} />
                <div className="flex items-center justify-between rounded-md bg-muted p-2 text-xs">
                  <span>Prijedlog zvjezdica: {sim.suggestedStars.map((s) => s.toLocaleString('bs-BA')).join(' / ')}</span>
                  <Button size="xs" variant="outline" onClick={() => update((d) => ({ ...d, stars: sim.suggestedStars }))}>
                    Primijeni
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
