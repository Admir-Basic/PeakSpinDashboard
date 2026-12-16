'use client';

import { Plus } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { createRuleSet, listRuleSets, type RuleSetDto } from '@/lib/api';
import { targetText } from '@/lib/format';
import { defaultRules, GAME_NAME, STATUS_NAME, type GameId } from '@/lib/rules';
import { PageHeader } from '@/components/page-header';
import { Dropdown } from '@/components/ui/dropdown';
import { TableRowsSkeleton } from '@/components/skeletons';

export default function RuleSetsPage() {
  const router = useRouter();
  const [list, setList] = useState<RuleSetDto[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [game, setGame] = useState<GameId>('spinyamb');
  const [name, setName] = useState('');
  const [copyFrom, setCopyFrom] = useState<string>('');

  useEffect(() => {
    void listRuleSets().then((r) => (r.ok ? setList(r.data) : setError(r.message ?? r.error)));
  }, []);

  const create = async () => {
    const source = list?.find((r) => r.id === copyFrom && r.game === game);
    const r = await createRuleSet({ game, name: name.trim(), target: { type: 'modes', modes: ['race'] }, rules: source?.rules ?? defaultRules(game) });
    if (!r.ok) return toast.error(r.message ?? r.error);
    toast.success('Nacrt napravljen');
    router.push(`/rulesets/${r.data.id}`);
  };

  return (
    <div className="grid gap-5">
      <PageHeader title="Pravila (RuleSet)" description="Pravila za svaku igru i mod. Objavljena verzija se ne mijenja: izmjena pravi nacrt, a igrači dobiju novu verziju tek kad se objavi." />
      {error && <p className="text-destructive">{error}</p>}

      <Card>
        <CardHeader>
          <CardTitle>Novi RuleSet</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-end gap-3">
          <label className="grid gap-1 text-sm">
            Igra
            <Dropdown
              className="w-40"
              value={game}
              onChange={(v) => setGame(v)}
              options={[
                { value: 'spinyamb' as GameId, label: 'Pickup' },
                { value: 'peaks' as GameId, label: 'Solitaire' },
                { value: 'freecell' as GameId, label: 'FreeCell' },
                { value: 'kockice' as GameId, label: 'Kockice' },
                { value: 'spider' as GameId, label: 'Spider' },
                { value: 'blocks' as GameId, label: 'Blokovi' },
                { value: 'blockfit' as GameId, label: 'Slagalica' },
                { value: 'hexa' as GameId, label: 'Saće' },
                { value: 'ludo' as GameId, label: 'Ne ljuti se' },
                { value: 'five' as GameId, label: 'Pet u nizu' },
                { value: 'tictac' as GameId, label: 'Iks-oks' },
              ]}
            />
          </label>
          <label className="grid gap-1 text-sm">
            Naziv
            <Input className="w-64" value={name} onChange={(e) => setName(e.target.value)} placeholder="npr. Vikend event, lakši ciljevi" />
          </label>
          <label className="grid gap-1 text-sm">
            Polazna pravila
            <Dropdown
              className="min-w-64"
              value={copyFrom || 'default'}
              onChange={(v) => setCopyFrom(v === 'default' ? '' : v)}
              options={[{ value: 'default', label: 'Default iz rules-schema' }, ...(list ?? []).filter((r) => r.game === game).map((r) => ({ value: r.id, label: `Kopija: ${r.name} (v${r.version})` }))]}
            />
          </label>
          <Button disabled={!name.trim()} onClick={create}>
            <Plus /> Napravi nacrt
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Naziv</TableHead>
                <TableHead>Igra</TableHead>
                <TableHead>Važi za</TableHead>
                <TableHead>Verzija</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Izmijenjeno</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list === null && !error && <TableRowsSkeleton rows={6} cols={6} />}
              {list?.map((r) => (
                <TableRow key={r.id} className="cursor-pointer" onClick={() => router.push(`/rulesets/${r.id}`)}>
                  <TableCell className="font-medium">
                    <Link href={`/rulesets/${r.id}`}>{r.name}</Link>
                  </TableCell>
                  <TableCell>{GAME_NAME[r.game]}</TableCell>
                  <TableCell className="text-sm">{targetText(r.target)}</TableCell>
                  <TableCell>v{r.version}</TableCell>
                  <TableCell>
                    <Badge variant={r.status === 'published' ? 'default' : r.status === 'draft' ? 'secondary' : 'outline'}>{STATUS_NAME[r.status]}</Badge>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">{new Date(r.updatedAt).toLocaleString('bs-BA')}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
