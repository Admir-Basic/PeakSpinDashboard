'use client';

import { PEAKS_VARIANTS, type PeaksVariant } from '@peakspin/rules-schema';
import { Plus } from 'lucide-react';
import { useCallback, useEffect, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { createTournament, getTournament, listTournaments, type TournamentDetailDto, type TournamentRow } from '@/lib/api';
import { GAME_NAME, VARIANT_NAME } from '@/lib/rules';
import { PageHeader } from '@/components/page-header';
import { TableSkeleton } from '@/components/skeletons';

const STATUS: Record<TournamentRow['status'], string> = { upcoming: 'uskoro', open: 'otvoren', ended: 'završen' };

/** datetime-local vrijednost (lokalno vrijeme) */
const local = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

/**
 * Turniri: svi igrači igraju iste rasporede (seed i nivo po pokušaju, snimljeni pri kreiranju),
 * pravila za mod "tournament" (RuleSet), nagrade po mjestu se dijele kad turnir završi.
 */
export default function TournamentsPage() {
  const [list, setList] = useState<TournamentRow[] | null>(null);
  const [open, setOpen] = useState<TournamentDetailDto | null>(null);
  const [busy, start] = useTransition();
  const now = new Date();
  const [form, setForm] = useState({
    id: '',
    bs: '',
    en: '',
    gameId: 'peaks' as 'peaks' | 'spinyamb' | 'freecell' | 'kockice' | 'spider' | 'blockfit' | 'hexa',
    variant: 'tripeaks' as PeaksVariant,
    attempts: 3,
    startsAt: local(now),
    endsAt: local(new Date(now.getTime() + 7 * 86_400_000)),
    prizes: '1000, 500, 250',
  });

  const reload = useCallback(
    () =>
      void listTournaments().then((r) => {
        if (!r.ok) return void toast.error(r.message ?? r.error);
        setList(r.data);
      }),
    [],
  );
  useEffect(reload, [reload]);

  const show = (id: string) =>
    void getTournament(id).then((r) => {
      if (!r.ok) return void toast.error(r.message ?? r.error);
      setOpen(r.data);
    });

  const create = () =>
    start(async () => {
      const prizes = form.prizes
        .split(/[,\s]+/)
        .filter(Boolean)
        .map(Number);
      if (prizes.some((p) => !Number.isInteger(p) || p < 0)) return void toast.error('Nagrade: cijeli brojevi odvojeni zarezom');
      const r = await createTournament({
        id: form.id.trim(),
        name: { bs: form.bs.trim(), en: (form.en || form.bs).trim() },
        gameId: form.gameId,
        ...(form.gameId === 'peaks' ? { variant: form.variant } : {}),
        attempts: form.attempts,
        startsAt: new Date(form.startsAt).toISOString(),
        endsAt: new Date(form.endsAt).toISOString(),
        prizes,
      });
      if (!r.ok) {
        const issues = Array.isArray(r.issues) ? (r.issues as { path: string[]; message: string }[]).map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') : '';
        return void toast.error(r.error === 'EXISTS' ? 'Turnir sa tim id-jem već postoji' : `${r.message ?? r.error} ${issues}`);
      }
      toast.success('Turnir napravljen');
      setOpen(r.data);
      reload();
    });

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <div className="grid gap-5">
      <PageHeader
        title="Turniri"
        description={
          <>
            Pri kreiranju server snimi seed (i nivo iz pool-a <code>quick</code> za Solitaire) za svaki pokušaj, pa svi igraju iste rasporede. Pravila su objavljeni RuleSet za mod{' '}
            <code>tournament</code> (ili ugrađena). Igraju samo registrovani; računa se najbolji pokušaj, a coinsi po mjestu se dijele kad turnir završi.
          </>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Novi turnir</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="grid gap-1">
            <Label>Id (a-z, 0-9, -)</Label>
            <Input value={form.id} onChange={(e) => set('id', e.target.value.toLowerCase())} placeholder="peaks-sedmica-48" />
          </div>
          <div className="grid gap-1">
            <Label>Naziv (bs)</Label>
            <Input value={form.bs} onChange={(e) => set('bs', e.target.value)} />
          </div>
          <div className="grid gap-1">
            <Label>Naziv (en)</Label>
            <Input value={form.en} onChange={(e) => set('en', e.target.value)} placeholder="isto kao bs" />
          </div>
          <div className="grid gap-1 lg:col-span-2">
            <Label>Igra</Label>
            <div className="flex flex-wrap gap-1.5">
              {(['peaks', 'spinyamb', 'freecell', 'kockice', 'spider', 'blockfit', 'hexa'] as const).map((g) => (
                <Button key={g} type="button" variant={form.gameId === g ? 'default' : 'outline'} size="sm" onClick={() => set('gameId', g)}>
                  {GAME_NAME[g]}
                </Button>
              ))}
            </div>
          </div>
          {form.gameId === 'peaks' && (
            <div className="grid gap-1 lg:col-span-2">
              <Label>Način (nivoi iz skupa brze igre)</Label>
              <div className="flex flex-wrap gap-1.5">
                {PEAKS_VARIANTS.map((v) => (
                  <Button key={v} type="button" variant={form.variant === v ? 'default' : 'outline'} size="sm" onClick={() => set('variant', v)}>
                    {VARIANT_NAME[v]}
                  </Button>
                ))}
              </div>
            </div>
          )}
          <div className="grid gap-1">
            <Label>Početak</Label>
            <Input type="datetime-local" value={form.startsAt} onChange={(e) => set('startsAt', e.target.value)} />
          </div>
          <div className="grid gap-1">
            <Label>Kraj</Label>
            <Input type="datetime-local" value={form.endsAt} onChange={(e) => set('endsAt', e.target.value)} />
          </div>
          <div className="grid gap-1">
            <Label>Pokušaja (1–10)</Label>
            <Input type="number" min={1} max={10} value={form.attempts} onChange={(e) => set('attempts', Number(e.target.value))} />
          </div>
          <div className="grid gap-1">
            <Label>Coinsi po mjestu (1., 2., …)</Label>
            <Input value={form.prizes} onChange={(e) => set('prizes', e.target.value)} />
          </div>
          <div className="sm:col-span-2 lg:col-span-4">
            <Button disabled={busy || !form.id || !form.bs} onClick={create}>
              <Plus /> Napravi turnir
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Turniri (aktivni i završeni u zadnjih 7 dana)</CardTitle>
          </CardHeader>
          <CardContent>
            {!list ? (
              <TableSkeleton rows={4} cols={4} tall />
            ) : list.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nema turnira.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Naziv</TableHead>
                    <TableHead>Igra</TableHead>
                    <TableHead>Period</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {list.map((t) => (
                    <TableRow key={t.id} className="cursor-pointer" onClick={() => show(t.id)} data-state={open?.id === t.id ? 'selected' : undefined}>
                      <TableCell>
                        <div className="font-medium">{t.name.bs}</div>
                        <div className="text-xs text-muted-foreground">{t.id}</div>
                      </TableCell>
                      <TableCell>{GAME_NAME[t.gameId]}</TableCell>
                      <TableCell className="text-xs">
                        {new Date(t.startsAt).toLocaleString('bs-BA')}
                        <br />
                        {new Date(t.endsAt).toLocaleString('bs-BA')}
                      </TableCell>
                      <TableCell>
                        <Badge variant={t.status === 'open' ? 'default' : 'outline'}>{STATUS[t.status]}</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">{open ? `Poredak: ${open.name.bs}` : 'Poredak'}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 text-sm">
            {!open ? (
              <p className="text-muted-foreground">Izaberi turnir.</p>
            ) : (
              <>
                <div className="text-muted-foreground">
                  {open.attempts} pokušaja · nagrade: {open.prizes.map((p, i) => `${i + 1}. ${p}`).join(', ') || 'nema'}
                </div>
                {open.rows.length === 0 ? (
                  <p className="text-muted-foreground">Još nema rezultata.</p>
                ) : (
                  <Table>
                    <TableBody>
                      {open.rows.map((r) => (
                        <TableRow key={r.playerId}>
                          <TableCell className="w-10 font-bold">{r.rank}.</TableCell>
                          <TableCell>{r.name}</TableCell>
                          <TableCell className="text-right font-mono">{r.score.toLocaleString('bs-BA')}</TableCell>
                          <TableCell className="text-right text-xs text-muted-foreground">{open.prizes[r.rank - 1] ? `+${open.prizes[r.rank - 1]} 🪙` : ''}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
