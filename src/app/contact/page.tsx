'use client';

import { Check, Mail, RotateCcw, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { deleteContact, listContact, setContactStatus, type ContactMessageDto } from '@/lib/api';
import { PageHeader } from '@/components/page-header';
import { MessageSkeleton } from '@/components/skeletons';

const TOPIC: Record<ContactMessageDto['topic'], string> = { support: '🙋 Pomoć', bug: '🐞 Greška', idea: '💡 Prijedlog', account: '👤 Nalog i podaci', other: '✉️ Ostalo' };
type Filter = 'new' | 'done' | 'all';
const FILTERS: [Filter, string][] = [
  ['new', 'Nove'],
  ['done', 'Riješene'],
  ['all', 'Sve'],
];

/** Poruke sa kontakt forme web stranice. Odgovor ide emailom (dugme otvara mail klijent). */
export default function ContactPage() {
  const [filter, setFilter] = useState<Filter>('new');
  const [list, setList] = useState<ContactMessageDto[] | null>(null);
  const [busy, start] = useTransition();

  const reload = useCallback(
    () =>
      void listContact(filter === 'all' ? undefined : filter).then((r) => {
        if (!r.ok) return void toast.error(r.message ?? r.error);
        setList(r.data);
      }),
    [filter],
  );
  useEffect(reload, [reload]);

  const mark = (m: ContactMessageDto, status: 'new' | 'done') =>
    start(async () => {
      const r = await setContactStatus(m.id, status);
      if (!r.ok) return void toast.error(r.message ?? r.error);
      toast.success(status === 'done' ? 'Označeno kao riješeno' : 'Vraćeno u nove');
      reload();
    });

  const remove = (m: ContactMessageDto) =>
    start(async () => {
      if (!confirm(`Obrisati poruku od ${m.name}? Ovo se ne može vratiti.`)) return;
      const r = await deleteContact(m.id);
      if (!r.ok) return void toast.error(r.message ?? r.error);
      toast.success('Poruka obrisana');
      reload();
    });

  const reply = (m: ContactMessageDto) =>
    `mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent(`Re: PeakSpin (${TOPIC[m.topic].slice(3)})`)}&body=${encodeURIComponent(`\n\n> ${m.message.split('\n').join('\n> ')}`)}`;

  return (
    <div className="grid gap-5">
      <PageHeader
        title="Kontakt"
        description={
          <>
            Poruke sa kontakt forme web stranice (/bs/contact/). Email o novoj poruci stiže na <code>CONTACT_EMAIL</code> backenda kad je podešen SMTP.
          </>
        }
        actions={
          <div className="flex gap-1 rounded-lg border bg-card p-1">
            {FILTERS.map(([f, label]) => (
              <button key={f} onClick={() => setFilter(f)} className={`rounded-md px-3 py-1 text-sm ${filter === f ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`}>
                {label}
              </button>
            ))}
          </div>
        }
      />

      {list === null ? (
        [0, 1, 2].map((i) => <MessageSkeleton key={i} />)
      ) : list.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">
            <Mail className="mx-auto mb-2 size-8 opacity-50" />
            {filter === 'new' ? 'Nema novih poruka.' : 'Nema poruka.'}
          </CardContent>
        </Card>
      ) : (
        list.map((m) => (
          <Card key={m.id} className={m.status === 'done' ? 'opacity-70' : ''}>
            <CardHeader className="flex flex-row flex-wrap items-center gap-2 space-y-0">
              <CardTitle className="text-base">{m.name}</CardTitle>
              <a href={`mailto:${m.email}`} className="text-sm text-muted-foreground hover:underline">
                {m.email}
              </a>
              <Badge variant="secondary">{TOPIC[m.topic] ?? m.topic}</Badge>
              <Badge variant="outline">{m.lang.toUpperCase()}</Badge>
              {m.status === 'new' && <Badge>nova</Badge>}
              <span className="ml-auto text-xs text-muted-foreground">{new Date(m.createdAt).toLocaleString('bs-BA')}</span>
            </CardHeader>
            <CardContent className="grid gap-3">
              <p className="text-sm whitespace-pre-wrap">{m.message}</p>
              <div className="flex flex-wrap gap-2">
                <a href={reply(m)} className={buttonVariants({ size: 'sm' })}>
                  <Mail className="size-4" /> Odgovori
                </a>
                {m.status === 'new' ? (
                  <Button size="sm" variant="outline" disabled={busy} onClick={() => mark(m, 'done')}>
                    <Check className="size-4" /> Riješeno
                  </Button>
                ) : (
                  <Button size="sm" variant="outline" disabled={busy} onClick={() => mark(m, 'new')}>
                    <RotateCcw className="size-4" /> Vrati u nove
                  </Button>
                )}
                <Button size="sm" variant="ghost" disabled={busy} onClick={() => remove(m)} className="ml-auto text-destructive">
                  <Trash2 className="size-4" /> Obriši
                </Button>
              </div>
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
}
