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
    <div className="grid max-w-6xl gap-6">
      <h1 className="text-2xl font-bold">Pravila (RuleSet)</h1>
      {error && <p className="text-destructive">{error}</p>}

      <Card>
        <CardHeader>
          <CardTitle>Novi RuleSet</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-end gap-3">
          <label className="grid gap-1 text-sm">
            Igra
            <select className="h-8 rounded-md border bg-background px-2" value={game} onChange={(e) => setGame(e.target.value as GameId)}>
              <option value="spinyamb">Spin Yamb</option>
              <option value="peaks">Peaks</option>
              <option value="freecell">FreeCell</option>
              <option value="kockice">Kockice</option>
              <option value="spider">Spider</option>
            </select>
          </label>
          <label className="grid gap-1 text-sm">
            Naziv
            <Input className="w-64" value={name} onChange={(e) => setName(e.target.value)} placeholder="npr. Vikend event, lakši ciljevi" />
          </label>
          <label className="grid gap-1 text-sm">
            Polazna pravila
            <select className="h-8 rounded-md border bg-background px-2" value={copyFrom} onChange={(e) => setCopyFrom(e.target.value)}>
              <option value="">Default iz rules-schema</option>
              {list
                ?.filter((r) => r.game === game)
                .map((r) => (
                  <option key={r.id} value={r.id}>
                    Kopija: {r.name} (v{r.version})
                  </option>
                ))}
            </select>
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
          {list === null && !error && <p className="p-4 text-sm text-muted-foreground">Učitavam…</p>}
        </CardContent>
      </Card>
    </div>
  );
}
