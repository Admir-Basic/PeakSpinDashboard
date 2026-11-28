'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { listCampaigns, type CampaignRowDto } from '@/lib/api';
import { CAMPAIGN_GAME_NAME, STATUS_NAME } from '@/lib/rules';
import { PageHeader } from '@/components/page-header';
import { TableSkeleton } from '@/components/skeletons';

/** Kampanje (PLAN A8): po jedna objavljena za svaku igru; poglavlja, nivoi, ciljevi i priča. */
export default function CampaignsPage() {
  const [list, setList] = useState<CampaignRowDto[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void listCampaigns().then((r) => (r.ok ? setList(r.data) : setError(r.message ?? r.error)));
  }, []);

  return (
    <div className="grid gap-5">
      <PageHeader
        title="Kampanje"
        description="Svaka igra ima svoju kampanju i priču. Izmjena se snima kao nacrt (nova verzija), a igrači je vide tek kad se objavi. Nivo kojem se promijene pravila, seed ili raspored dobije novu verziju, pa stari rezultati na njemu više ne važe (zvjezdice ostaju)."
      />
      {error && <p className="text-sm text-destructive">{error}</p>}
      {!list && !error && (
        <Card>
          <CardContent>
            <TableSkeleton rows={5} cols={6} tall />
          </CardContent>
        </Card>
      )}
      {list && (
        <Card>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Igra</TableHead>
                  <TableHead>Kampanja</TableHead>
                  <TableHead>Verzija</TableHead>
                  <TableHead className="text-right">Poglavlja</TableHead>
                  <TableHead className="text-right">Nivoa</TableHead>
                  <TableHead>Izmijenjeno</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-semibold">{CAMPAIGN_GAME_NAME[c.game] ?? c.game}</TableCell>
                    <TableCell>
                      <Link href={`/campaigns/${c.id}`} className="font-medium underline-offset-2 hover:underline">
                        {c.name.bs}
                      </Link>
                      <div className="text-xs text-muted-foreground">{c.id}</div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={c.status === 'published' ? 'default' : c.status === 'draft' ? 'secondary' : 'outline'}>
                        v{c.version} · {STATUS_NAME[c.status]}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">{c.chapters}</TableCell>
                    <TableCell className="text-right">{c.levels}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{new Date(c.updatedAt).toLocaleString('bs-BA')}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
