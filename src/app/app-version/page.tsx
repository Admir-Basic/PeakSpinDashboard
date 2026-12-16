'use client';

import { Save } from 'lucide-react';
import { useEffect, useMemo, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/page-header';
import { CardSkeleton, PageSkeleton } from '@/components/skeletons';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { getAppVersion, saveAppVersion, type AppPlatformVersion, type AppVersionSettings, type AppVersionUsage } from '@/lib/api';

type Platform = 'android' | 'ios';
const PLATFORMS: { id: Platform; name: string; hint: string }[] = [
  { id: 'android', name: 'Android', hint: 'versionName u android/app/build.gradle' },
  { id: 'ios', name: 'iOS', hint: 'MARKETING_VERSION u Xcode projektu' },
];
const VERSION = /^(\d{1,4})(\.\d{1,4}){0,3}$/;

/** isto kao backend: 1.2 = 1.2.0 < 1.10 */
function compareVersions(a: string, b: string) {
  const x = a.split('.').map(Number);
  const y = b.split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d) return d < 0 ? -1 : 1;
  }
  return 0;
}

type Status = 'ok' | 'update' | 'required' | 'unknown';
function statusOf(p: AppPlatformVersion, v: string): Status {
  if (!VERSION.test(v)) return 'unknown';
  if (p.minimum && VERSION.test(p.minimum) && compareVersions(v, p.minimum) < 0) return 'required';
  if (p.latest && VERSION.test(p.latest) && compareVersions(v, p.latest) < 0) return 'update';
  return 'ok';
}
const STATUS: Record<Status, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  ok: { label: 'Aktuelna', variant: 'secondary' },
  update: { label: 'Nudi se ažuriranje', variant: 'outline' },
  required: { label: 'Blokirana', variant: 'destructive' },
  unknown: { label: 'Nepoznata', variant: 'outline' },
};

function problems(s: AppVersionSettings) {
  const out: Partial<Record<string, string>> = {};
  for (const p of ['android', 'ios'] as const) {
    const { latest, minimum, storeUrl } = s[p];
    if (latest && !VERSION.test(latest)) out[`${p}.latest`] = 'Oblik 1.2 ili 1.2.3';
    if (minimum && !VERSION.test(minimum)) out[`${p}.minimum`] = 'Oblik 1.2 ili 1.2.3';
    if (latest && minimum && VERSION.test(latest) && VERSION.test(minimum) && compareVersions(minimum, latest) > 0) out[`${p}.minimum`] = 'Ne može biti veća od najnovije';
    if (storeUrl && !/^https?:\/\/\S+$/.test(storeUrl)) out[`${p}.storeUrl`] = 'Puna adresa (https://…)';
  }
  return out;
}

/** Verzija aplikacije: nova verzija u storu (prozor "Nova verzija") i najmanja dozvoljena (starije se ne mogu koristiti). */
export default function AppVersionPage() {
  const [settings, setSettings] = useState<AppVersionSettings | null>(null);
  const [usage, setUsage] = useState<AppVersionUsage[]>([]);
  const [version, setVersion] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [busy, start] = useTransition();

  useEffect(() => {
    void getAppVersion().then((r) => {
      if (!r.ok) return void toast.error(r.message ?? r.error);
      setSettings(r.data.settings);
      setUsage(r.data.usage);
      setVersion(r.data.version);
    });
  }, []);

  const errors = useMemo(() => (settings ? problems(settings) : {}), [settings]);
  const valid = Object.keys(errors).length === 0;

  if (!settings)
    return (
      <PageSkeleton title="Verzija aplikacije" description>
        <div className="grid gap-5 xl:grid-cols-2">
          <CardSkeleton />
          <CardSkeleton />
        </div>
      </PageSkeleton>
    );

  const setPlatform = (p: Platform, patch: Partial<AppPlatformVersion>) => {
    setSettings({ ...settings, [p]: { ...settings[p], ...patch } });
    setDirty(true);
  };
  const save = () =>
    start(async () => {
      const r = await saveAppVersion(settings);
      if (!r.ok) return void toast.error(r.message ?? r.error);
      setSettings(r.data.settings);
      setVersion(r.data.version);
      setDirty(false);
      toast.success(`Sačuvano (v${r.data.version}). Aplikacija provjerava pri ulasku i povratku u aplikaciju.`);
    });

  return (
    <div className="grid gap-5">
      <PageHeader
        title="Verzija aplikacije"
        badge={
          <>
            <Badge variant="outline">v{version}</Badge>
            {dirty && <Badge variant="destructive" data-update-busy>nesačuvano</Badge>}
          </>
        }
        description={
          <>
            Aplikacija pri ulasku pita server za svoju verziju. Ispod <b>minimalne</b> igrač vidi ekran &quot;Potrebno ažuriranje&quot; i ne može dalje; ispod <b>najnovije</b> dobije prozor &quot;Nova verzija&quot; sa Ažuriraj i Kasnije. Prazno polje = nema provjere. Provjeru poznaju tek verzije aplikacije
            koje je imaju (od 15. 12. 2026.); starije verzije se ovako ne mogu blokirati.
          </>
        }
        actions={
          <Button disabled={busy || !dirty || !valid} onClick={save}>
            <Save /> Sačuvaj
          </Button>
        }
      />

      <div className="grid gap-5 xl:grid-cols-2">
        {PLATFORMS.map(({ id, name, hint }) => {
          const p = settings[id];
          const rows = usage.filter((u) => u.platform === id);
          const total = rows.reduce((n, r) => n + r.players, 0);
          const blocked = rows.filter((r) => statusOf(p, r.appVersion) === 'required').reduce((n, r) => n + r.players, 0);
          const offered = rows.filter((r) => statusOf(p, r.appVersion) === 'update').reduce((n, r) => n + r.players, 0);
          return (
            <Card key={id}>
              <CardHeader>
                <CardTitle>{name}</CardTitle>
                <CardDescription>Verzija kao u storu ({hint}).</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Najnovija verzija" hint="Starije dobiju prozor Nova verzija" error={errors[`${id}.latest`]}>
                    <Input placeholder="npr. 1.3" value={p.latest} onChange={(e) => setPlatform(id, { latest: e.target.value.trim() })} />
                  </Field>
                  <Field label="Minimalna verzija" hint="Starije se ne mogu koristiti" error={errors[`${id}.minimum`]}>
                    <Input placeholder="prazno = sve rade" value={p.minimum} onChange={(e) => setPlatform(id, { minimum: e.target.value.trim() })} />
                  </Field>
                </div>
                <Field label="Link u storu" hint="Dugme Ažuriraj otvara ovu adresu" error={errors[`${id}.storeUrl`]}>
                  <Input placeholder={id === 'android' ? 'https://play.google.com/store/apps/details?id=com.peakspin' : 'https://apps.apple.com/app/id…'} value={p.storeUrl} onChange={(e) => setPlatform(id, { storeUrl: e.target.value.trim() })} />
                </Field>

                <div className="grid gap-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <Label>Verzije kod igrača (zadnjih 30 dana)</Label>
                    <span className="text-xs text-muted-foreground">
                      {total} igrača
                      {blocked > 0 && <span className="font-medium text-destructive"> · {blocked} blokirano</span>}
                      {offered > 0 && <> · {offered} dobija ponudu</>}
                    </span>
                  </div>
                  {rows.length === 0 ? (
                    <p className="rounded-md border border-dashed px-3 py-4 text-center text-sm text-muted-foreground">Još nema igrača sa ove platforme.</p>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Verzija</TableHead>
                          <TableHead className="text-right">Igrači</TableHead>
                          <TableHead className="text-right">Sa ovim postavkama</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {rows.map((r) => {
                          const s = STATUS[statusOf(p, r.appVersion)];
                          return (
                            <TableRow key={r.appVersion || '?'}>
                              <TableCell className="font-mono">{r.appVersion || '—'}</TableCell>
                              <TableCell className="text-right tabular-nums">{r.players}</TableCell>
                              <TableCell className="text-right">
                                <Badge variant={s.variant}>{s.label}</Badge>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Poruka u prozoru</CardTitle>
          <CardDescription>Ide ispod zadanog teksta (npr. šta je novo). Prazno = samo zadani tekst.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          {(['bs', 'en'] as const).map((l) => (
            <Field key={l} label={l === 'bs' ? 'Bosanski' : 'Engleski'} hint={`${settings.message[l].length} / 400`}>
              <Textarea
                rows={3}
                maxLength={400}
                placeholder={l === 'bs' ? 'npr. Nova igra Slagalica i brži meni.' : 'e.g. New game Block Fit and a faster menu.'}
                value={settings.message[l]}
                onChange={(e) => (setSettings({ ...settings, message: { ...settings.message, [l]: e.target.value } }), setDirty(true))}
              />
            </Field>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <Label>{label}</Label>
      {children}
      {error ? <p className="text-xs text-destructive">{error}</p> : hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}
