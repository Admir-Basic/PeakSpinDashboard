'use client';

import { Lock, Plus, Trash2 } from 'lucide-react';
import { useMemo } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { type Lang, useLang } from '@/lib/lang';
import { Dropdown } from '@/components/ui/dropdown';
import { useThemeOptions } from '@/lib/themes';

/**
 * Forma iz JSON Scheme (z.toJSONSchema iz rules-schema, iste opcije kao `pnpm gen:json`).
 * Labela, pomoć, jedinica i 🔒 (lockedInRanked) dolaze iz `.meta(m(...))` u Zod šemi,
 * pa novo polje u šemi automatski dobija polje u formi.
 */
export type JsonSchema = {
  type?: string;
  properties?: Record<string, JsonSchema>;
  required?: string[];
  items?: JsonSchema;
  oneOf?: JsonSchema[];
  anyOf?: JsonSchema[];
  enum?: (string | number)[];
  const?: string | number | boolean;
  propertyNames?: JsonSchema;
  additionalProperties?: JsonSchema | boolean;
  minimum?: number;
  maximum?: number;
  exclusiveMinimum?: number;
  minItems?: number;
  maxItems?: number;
  multipleOf?: number;
  pattern?: string;
  title?: string;
  label?: { bs: string; en: string };
  help?: { bs: string; en: string };
  unit?: string;
  lockedInRanked?: boolean;
  /** polje sa temom (ugrađena ili iz kataloga): padajući meni tema */
  themeKey?: boolean;
  default?: unknown;
};

/** boja #rrggbb ili #rrggbbaa: polje sa biračem boje */
const isColor = (s: JsonSchema) => !!s.pattern?.startsWith('^#[0-9a-fA-F]{6}');

/** prazna stavka iz šeme (prvi element niza objekata, npr. nova tema u katalogu) */
function blank(s: JsonSchema): unknown {
  if (s.default !== undefined) return structuredClone(s.default);
  const opts = constOptions(s);
  if (opts) return opts[0];
  if (s.type === 'object') return Object.fromEntries(Object.entries(s.properties ?? {}).map(([k, v]) => [k, blank(v)]));
  if (s.type === 'array') return [];
  if (s.type === 'boolean') return false;
  if (s.type === 'integer' || s.type === 'number') return s.minimum ?? 0;
  if (isColor(s)) return '#808080';
  return '';
}

export type Path = (string | number)[];
export type Issues = Map<string, string[]>;
export const pathKey = (p: Path) => p.join('.');

const UNIT: Record<string, string> = { s: 's', pts: 'bod.', '%': '%', x: '×', cards: 'karata', reels: 'rolni', players: 'igrača', count: 'kom' };

function labelOf(s: JsonSchema, key: string | number, lang: Lang) {
  return s.label?.[lang] ?? s.title ?? String(key);
}

function setIn(obj: unknown, path: Path, value: unknown): unknown {
  if (path.length === 0) return value;
  const [k, ...rest] = path;
  if (Array.isArray(obj)) {
    const copy = [...obj];
    copy[k as number] = setIn(copy[k as number], rest, value);
    return copy;
  }
  const o = (obj ?? {}) as Record<string, unknown>;
  return { ...o, [k as string]: setIn(o[k as string], rest, value) };
}

const isLocalized = (s: JsonSchema) => s.type === 'object' && !!s.properties && Object.keys(s.properties).sort().join() === 'bs,en';

/** Grane unije (oneOf) prepoznaju se po `const` polju `type` (npr. kombinacije u Spin Yambu). */
function pickBranch(s: JsonSchema, value: unknown): JsonSchema {
  const branches = s.oneOf ?? s.anyOf ?? [];
  const t = (value as { type?: unknown } | null)?.type;
  return branches.find((b) => b.properties?.type?.const === t) ?? branches[0] ?? {};
}

function constOptions(s: JsonSchema): (string | number)[] | null {
  if (s.enum) return s.enum;
  const alts = s.anyOf ?? s.oneOf;
  if (alts && alts.every((a) => a.const !== undefined && typeof a.const !== 'boolean')) return alts.map((a) => a.const as string | number);
  return null;
}

export function SchemaForm({ schema, value, onChange, issues }: { schema: JsonSchema; value: unknown; onChange: (v: unknown) => void; issues: Issues }) {
  const set = (path: Path, v: unknown) => onChange(setIn(value, path, v));
  const sections = Object.entries(schema.properties ?? {});
  return (
    <div className="grid gap-4 xl:grid-cols-2 min-[1900px]:grid-cols-3">
      {sections.map(([key, sub]) => (
        <Section key={key} name={key} schema={sub} value={(value as Record<string, unknown>)?.[key]} path={[key]} set={set} issues={issues} />
      ))}
    </div>
  );
}

const SECTION_LABEL: Record<string, { bs: string; en: string }> = {
  deck: { bs: 'Špil', en: 'Deck' },
  deal: { bs: 'Dijeljenje', en: 'Deal' },
  play: { bs: 'Igra', en: 'Play' },
  secondPile: { bs: 'Drugo odlagalište', en: 'Second pile' },
  scoring: { bs: 'Bodovanje', en: 'Scoring' },
  endBonus: { bs: 'Bonus na kraju', en: 'End bonus' },
  keys: { bs: 'Ključevi', en: 'Keys' },
  time: { bs: 'Vrijeme', en: 'Time' },
  boosters: { bs: 'Pomagala', en: 'Boosters' },
  race: { bs: 'Utrka', en: 'Race' },
  room: { bs: 'Soba', en: 'Room' },
  reels: { bs: 'Rolne', en: 'Reels' },
  rolls: { bs: 'Vrtnje', en: 'Rolls' },
  hold: { bs: 'Zadržavanje', en: 'Hold' },
  combinations: { bs: 'Kombinacije', en: 'Combinations' },
  rounds: { bs: 'Runde', en: 'Rounds' },
  timer: { bs: 'Tajmer', en: 'Timer' },
  sync: { bs: 'Sinhronizovane runde (multiplayer)', en: 'Synchronized rounds (multiplayer)' },
};

function Section(p: { name: string; schema: JsonSchema; value: unknown; path: Path; set: (p: Path, v: unknown) => void; issues: Issues }) {
  const { lang } = useLang();
  const wide = p.schema.type === 'array' && (p.schema.items?.type === 'object' || !!p.schema.items?.oneOf);
  const here = sectionIssues(p.issues, p.path);
  return (
    <section className={`rounded-2xl border bg-card backdrop-blur-xl p-4 ${wide ? 'xl:col-span-2' : ''} ${here ? 'border-destructive/60' : ''}`}>
      <h3 className="mb-3 text-sm font-semibold tracking-wide text-muted-foreground uppercase">{SECTION_LABEL[p.name]?.[lang] ?? labelOf(p.schema, p.name, lang)}</h3>
      <Field schema={p.schema} value={p.value} path={p.path} set={p.set} issues={p.issues} name={p.name} root />
    </section>
  );
}

const sectionIssues = (issues: Issues, path: Path) => [...issues.keys()].some((k) => k === pathKey(path) || k.startsWith(pathKey(path) + '.'));

function Field(p: { schema: JsonSchema; value: unknown; path: Path; set: (p: Path, v: unknown) => void; issues: Issues; name: string | number; root?: boolean; compact?: boolean; optional?: boolean }) {
  const { lang } = useLang();
  const s = p.schema.oneOf || (p.schema.anyOf && !constOptions(p.schema)) ? pickBranch(p.schema, p.value) : p.schema;
  const errs = p.issues.get(pathKey(p.path));

  // objekat sa poljima
  if (s.type === 'object' && s.properties && !isLocalized(s)) {
    return (
      <div className={p.compact ? 'flex flex-wrap items-end gap-2' : 'grid gap-3'}>
        {Object.entries(s.properties).map(([k, sub]) => {
          if (sub.const !== undefined) return p.compact ? <Badge key={k} variant="secondary">{String(sub.const)}</Badge> : null;
          return (
            <Field key={k} schema={sub} value={(p.value as Record<string, unknown>)?.[k]} path={[...p.path, k]} set={p.set} issues={p.issues} name={k} compact={p.compact} optional={!s.required?.includes(k)} />
          );
        })}
        {errs && <Errors list={errs} />}
      </div>
    );
  }

  // record: { [enum]: broj } (npr. bodovi po karti, max pomagala)
  if (s.type === 'object' && s.propertyNames?.enum && typeof s.additionalProperties === 'object') {
    const val = (p.value ?? {}) as Record<string, number>;
    return (
      <Row s={p.schema} name={p.name} lang={lang} errs={errs} block>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(84px,1fr))] gap-2">
          {s.propertyNames.enum.map((k) => (
            <label key={k} className="grid gap-1 text-xs text-muted-foreground">
              {k}
              <NumberInput schema={s.additionalProperties as JsonSchema} value={val[k]} onChange={(v) => p.set([...p.path, String(k)], v)} invalid={!!p.issues.get(pathKey([...p.path, String(k)]))} />
            </label>
          ))}
        </div>
      </Row>
    );
  }

  // {bs, en}
  if (isLocalized(s)) {
    const v = (p.value ?? {}) as { bs?: string; en?: string };
    return (
      <Row s={p.schema} name={p.name} lang={lang} errs={errs} compact={p.compact}>
        <div className="flex gap-1">
          <Input className="h-8 w-32" value={v.bs ?? ''} placeholder="bs" onChange={(e) => p.set([...p.path, 'bs'], e.target.value)} />
          <Input className="h-8 w-32" value={v.en ?? ''} placeholder="en" onChange={(e) => p.set([...p.path, 'en'], e.target.value)} />
        </div>
      </Row>
    );
  }

  // niz
  if (s.type === 'array' && s.items) {
    const arr = (Array.isArray(p.value) ? p.value : []) as unknown[];
    const itemIsObject = s.items.type === 'object' || !!s.items.oneOf;
    const canAdd = s.maxItems === undefined || arr.length < s.maxItems;
    const canRemove = s.minItems === undefined || arr.length > s.minItems;
    // niz izbora (npr. teme u store paketu): svaka stavka je padajući meni, nova = prva opcija koje još nema
    const itemOptions = constOptions(s.items);
    if (!itemIsObject && itemOptions) {
      const free = itemOptions.filter((o) => !arr.includes(o));
      return (
        <Row s={p.schema} name={p.name} lang={lang} errs={errs} block={p.root}>
          <div className="flex flex-wrap items-center gap-1">
            {arr.length === 0 && <span className="text-xs text-muted-foreground">—</span>}
            {arr.map((item, i) => (
              <Dropdown key={i} className="min-w-28" value={String(item)} onChange={(raw) => p.set([...p.path, i], itemOptions.find((o) => String(o) === raw))} options={itemOptions.map((o) => ({ value: String(o), label: String(o) }))} />
            ))}
            {canRemove && arr.length > 0 && (
              <Button size="icon-sm" variant="ghost" onClick={() => p.set(p.path, arr.slice(0, -1))} title="Ukloni zadnji">
                <Trash2 />
              </Button>
            )}
            {canAdd && free.length > 0 && (
              <Button size="icon-sm" variant="ghost" onClick={() => p.set(p.path, [...arr, free[0]])} title="Dodaj">
                <Plus />
              </Button>
            )}
          </div>
        </Row>
      );
    }
    if (!itemIsObject) {
      return (
        <Row s={p.schema} name={p.name} lang={lang} errs={errs} block={p.root}>
          <div className="flex flex-wrap items-center gap-1">
            {arr.map((item, i) => (
              <NumberInput key={i} schema={s.items!} value={item as number} onChange={(v) => p.set([...p.path, i], v)} className="w-20" invalid={!!p.issues.get(pathKey([...p.path, i]))} />
            ))}
            {canRemove && arr.length > 0 && (
              <Button size="icon-sm" variant="ghost" onClick={() => p.set(p.path, arr.slice(0, -1))} title="Ukloni zadnji">
                <Trash2 />
              </Button>
            )}
            {canAdd && (
              <Button size="icon-sm" variant="ghost" onClick={() => p.set(p.path, [...arr, arr[arr.length - 1] ?? 0])} title="Dodaj">
                <Plus />
              </Button>
            )}
          </div>
        </Row>
      );
    }
    return (
      <div className="grid gap-2">
        {arr.map((item, i) => (
          <div key={i} className={`flex items-start gap-2 rounded-lg border p-2 ${sectionIssues(p.issues, [...p.path, i]) ? 'border-destructive/60' : ''}`}>
            <span className="w-6 pt-2 text-xs text-muted-foreground">{i + 1}.</span>
            <div className="flex-1">
              <Field schema={s.items!} value={item} path={[...p.path, i]} set={p.set} issues={p.issues} name={i} compact />
            </div>
            {canRemove && (
              <Button size="icon-sm" variant="ghost" onClick={() => p.set(p.path, arr.filter((_, j) => j !== i))} title="Ukloni">
                <Trash2 />
              </Button>
            )}
          </div>
        ))}
        {canAdd && arr.length > 0 && (
          <Button variant="outline" size="sm" className="justify-self-start" onClick={() => p.set(p.path, [...arr, structuredClone(arr[arr.length - 1])])}>
            <Plus /> Dodaj (kopija zadnjeg)
          </Button>
        )}
        {canAdd && arr.length === 0 && (
          <Button variant="outline" size="sm" className="justify-self-start" onClick={() => p.set(p.path, [blank(s.items!)])}>
            <Plus /> Dodaj
          </Button>
        )}
        {errs && <Errors list={errs} />}
      </div>
    );
  }

  // izbor (enum ili unija konstanti)
  const options = constOptions(s);
  if (options) {
    return (
      <Row s={p.schema} name={p.name} lang={lang} errs={errs} compact={p.compact}>
        {/* neobavezno polje: "—" = nije postavljeno (inače bi meni lažno pokazivao prvu opciju) */}
        <Dropdown
          className="min-w-32"
          value={p.value === undefined ? '__none' : String(p.value)}
          onChange={(raw) => p.set(p.path, raw === '__none' ? undefined : options.find((o) => String(o) === raw))}
          options={[...(p.optional || p.value === undefined ? [{ value: '__none', label: '—' }] : []), ...options.map((o) => ({ value: String(o), label: String(o) }))]}
        />
      </Row>
    );
  }

  if (s.type === 'boolean') {
    return (
      <Row s={p.schema} name={p.name} lang={lang} errs={errs} compact={p.compact}>
        <Switch checked={!!p.value} onCheckedChange={(v) => p.set(p.path, v)} />
      </Row>
    );
  }

  if (s.type === 'integer' || s.type === 'number') {
    return (
      <Row s={p.schema} name={p.name} lang={lang} errs={errs} compact={p.compact}>
        <NumberInput schema={s} value={p.value as number} onChange={(v) => p.set(p.path, v)} invalid={!!errs} />
      </Row>
    );
  }

  // tema (ugrađena ili iz kataloga)
  if (s.themeKey) return <ThemeField {...p} errs={errs} lang={lang} />;

  // boja: birač boje + tekst (#rrggbbaa zadrži providnost)
  if (isColor(s)) {
    const v = String(p.value ?? '');
    return (
      <Row s={p.schema} name={p.name} lang={lang} errs={errs} compact={p.compact}>
        <div className="flex items-center gap-1">
          <input type="color" className="h-8 w-8 cursor-pointer rounded border bg-transparent p-0.5" value={/^#[0-9a-fA-F]{6}/.test(v) ? v.slice(0, 7) : '#808080'} onChange={(e) => p.set(p.path, e.target.value + v.slice(7))} />
          <Input className="h-8 w-28 font-mono text-xs" value={v} onChange={(e) => p.set(p.path, e.target.value)} />
        </div>
      </Row>
    );
  }

  // string (id, asset, …)
  return (
    <Row s={p.schema} name={p.name} lang={lang} errs={errs} compact={p.compact}>
      <Input className="h-8 w-36" value={String(p.value ?? '')} onChange={(e) => p.set(p.path, e.target.value === '' && !p.schema.pattern ? undefined : e.target.value)} />
    </Row>
  );
}

function ThemeField(p: { schema: JsonSchema; value: unknown; path: Path; set: (p: Path, v: unknown) => void; name: string | number; compact?: boolean; errs?: string[]; lang: Lang }) {
  const options = useThemeOptions();
  const v = p.value === undefined ? '__none' : String(p.value);
  return (
    <Row s={p.schema} name={p.name} lang={p.lang} errs={p.errs} compact={p.compact}>
      <Dropdown
        className="min-w-36"
        value={v}
        onChange={(raw) => p.set(p.path, raw === '__none' ? undefined : raw)}
        options={[{ value: '__none', label: '—' }, ...options, ...(v !== '__none' && !options.some((o) => o.value === v) ? [{ value: v, label: `${v} (nepoznata)` }] : [])]}
      />
    </Row>
  );
}

function Row({ s, name, lang, errs, children, compact, block }: { s: JsonSchema; name: string | number; lang: Lang; errs?: string[]; children: React.ReactNode; compact?: boolean; block?: boolean }) {
  const label = labelOf(s, name, lang);
  if (compact) {
    return (
      <label className="grid gap-1 text-xs text-muted-foreground" title={s.help?.[lang]}>
        <span>
          {label}
          {s.unit && ` (${UNIT[s.unit] ?? s.unit})`}
        </span>
        {children}
        {errs && <Errors list={errs} />}
      </label>
    );
  }
  return (
    <div className={block ? 'grid gap-2' : 'grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1'}>
      <div>
        <div className="flex items-center gap-1.5 text-sm font-medium">
          {label}
          {s.lockedInRanked && (
            <span title={lang === 'bs' ? 'Zaključano u rangiranim i turnirskim pravilima' : 'Locked in ranked rules'}>
              <Lock className="size-3 text-amber-500" />
            </span>
          )}
        </div>
        {s.help && <p className="text-xs text-muted-foreground">{s.help[lang]}</p>}
      </div>
      <div className="flex items-center gap-1.5 justify-self-end">
        {children}
        {s.unit && !block && <span className="w-10 text-xs text-muted-foreground">{UNIT[s.unit] ?? s.unit}</span>}
      </div>
      {errs && (
        <div className="col-span-2">
          <Errors list={errs} />
        </div>
      )}
    </div>
  );
}

function NumberInput({ schema, value, onChange, className, invalid }: { schema: JsonSchema; value: number | undefined; onChange: (v: number | undefined) => void; className?: string; invalid?: boolean }) {
  const step = useMemo(() => schema.multipleOf ?? (schema.type === 'integer' ? 1 : 'any'), [schema]);
  return (
    <Input
      type="number"
      className={`h-8 w-28 text-right tabular-nums ${className ?? ''}`}
      aria-invalid={invalid || undefined}
      value={value ?? ''}
      min={schema.minimum}
      max={schema.maximum}
      step={step}
      onChange={(e) => onChange(e.target.value === '' ? undefined : Number(e.target.value))}
    />
  );
}

function Errors({ list }: { list: string[] }) {
  return (
    <ul className="text-xs text-destructive">
      {list.map((e, i) => (
        <li key={i}>{e}</li>
      ))}
    </ul>
  );
}
