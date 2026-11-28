'use client';

import { PEAKS_VARIANTS, standardTiles, type PeaksVariant } from '@peakspin/rules-schema';
import { Plus } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { LayoutPreview } from '@/components/layout-preview';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { listLayouts, saveLayout } from '@/lib/api';
import { fmt, pct } from '@/lib/format';
import { VARIANT_NAME } from '@/lib/rules';
import { PageHeader } from '@/components/page-header';
import { Dropdown } from '@/components/ui/dropdown';
import { CardGridSkeleton } from '@/components/skeletons';

export default function LayoutsPage() {
  const router = useRouter();
  const [list, setList] = useState<any[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [newId, setNewId] = useState('');
  const [newVariant, setNewVariant] = useState<PeaksVariant>('tripeaks');

  useEffect(() => {
    void listLayouts().then((r) => (r.ok ? setList(r.data) : setError(r.message ?? r.error)));
  }, []);

  const create = async () => {
    const id = newId.trim().toLowerCase();
    if (!/^[a-z0-9-]+$/.test(id)) return toast.error('Id: mala slova, brojevi i crtice');
    if (list?.some((l) => l.id === id)) return toast.error('Taj id već postoji');
    // TriPeaks: najmanji ispravan nivo (dvije karte i jedna preko njih); Golf/Piramida: standardni raspored
    const r = await saveLayout({
      id,
      name: { bs: id, en: id },
      variant: newVariant,
      version: 1,
      pools: ['quick'],
      tags: [],
      tiles:
        newVariant === 'tripeaks'
          ? [
              { id: 't1', kind: 'card', x: 0, y: 1, z: 0 },
              { id: 't2', kind: 'card', x: 1, y: 1, z: 0 },
              { id: 't3', kind: 'card', x: 0.5, y: 1.5, z: 1 },
            ]
          : standardTiles(newVariant),
    } as never);
    if (!r.ok) return toast.error(r.message ?? r.error);
    router.push(`/layouts/${id}`);
  };

  return (
    <div className="grid gap-5">
      <PageHeader title="Nivoi (Peaks)" description="Rasporedi za TriPeaks, Golf, Piramidu i Mahjong: brza igra, utrka i kampanja. Klik na nivo otvara editor." />
      {error && <p className="text-destructive">{error}</p>}
      <Card>
        <CardHeader>
          <CardTitle>Novi nivo</CardTitle>
        </CardHeader>
        <CardContent className="flex items-end gap-3">
          <label className="grid gap-1 text-sm">
            Id
            <Input className="w-56" value={newId} onChange={(e) => setNewId(e.target.value)} placeholder="npr. kampanja-04" />
          </label>
          <label className="grid gap-1 text-sm">
            Način
            <Dropdown value={newVariant} onChange={(v) => setNewVariant(v)} options={PEAKS_VARIANTS.map((v) => ({ value: v, label: VARIANT_NAME[v] }))} />
          </label>
          <Button disabled={!newId.trim()} onClick={create}>
            <Plus /> Napravi
          </Button>
        </CardContent>
      </Card>

      {list === null && !error && <CardGridSkeleton count={10} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 min-[1900px]:grid-cols-5" />}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 min-[1900px]:grid-cols-5">
        {list?.map((l) => (
          <Link key={l.id} href={`/layouts/${l.id}`}>
            <Card className="transition hover:ring-2 hover:ring-primary/30">
              <CardHeader>
                <CardTitle className="flex items-center justify-between text-base">
                  {l.name.bs}
                  <span className="flex gap-1">
                    <Badge>{VARIANT_NAME[l.variant ?? 'tripeaks']}</Badge>
                    {l.pools.map((p: string) => (
                      <Badge key={p} variant="outline">
                        {p === 'campaign' ? `kampanja ${l.campaignOrder ?? ''}` : 'brza/utrka'}
                      </Badge>
                    ))}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="grid gap-2">
                <LayoutPreview layout={l} height={120} />
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>
                    {l.tiles.filter((t: any) => t.kind === 'card').length} karata · {l.tiles.filter((t: any) => t.kind === 'key').length} ključeva · v{l.version}
                  </span>
                  {l.simStats && (
                    <span>
                      bot {pct(l.simStats.winRate)} · p50 {fmt(l.simStats.p50Score)}
                    </span>
                  )}
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
