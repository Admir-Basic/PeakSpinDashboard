import { PageHeader } from '@/components/page-header';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Skeleton, SkeletonInline } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

/**
 * Skeleton oblici za učitavanje: iste veličine kao pravi sadržaj (prave Table/Card komponente sa sivim
 * trakama unutra), pa se kutije ne povećaju naglo kad stignu podaci.
 */

/** širine traka po koloni, da tabela ne izgleda kao mreža istih pravougaonika */
const W = ['w-3/4', 'w-1/2', 'w-full', 'w-1/3', 'w-2/3', 'w-2/5', 'w-4/5'];

/** Samo redovi (za `<TableBody>` tabele čije zaglavlje već stoji). */
export function TableRowsSkeleton({ rows = 5, cols = 4, tall = false }: { rows?: number; cols?: number; tall?: boolean }) {
  return Array.from({ length: rows }, (_, r) => (
    <TableRow key={r} className="hover:bg-transparent" aria-busy>
      {Array.from({ length: cols }, (_, c) => (
        <TableCell key={c} className={tall ? 'py-2.5' : undefined}>
          <Skeleton className={`h-4 ${W[(c + r) % W.length]}`} />
          {tall && c === 0 && <Skeleton className="mt-1.5 h-3 w-16" />}
        </TableCell>
      ))}
    </TableRow>
  ));
}

export function TableSkeleton({ rows = 5, cols = 4, header = true, tall = false }: { rows?: number; cols?: number; header?: boolean; tall?: boolean }) {
  return (
    <Table aria-busy>
      {header && (
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            {Array.from({ length: cols }, (_, c) => (
              <TableHead key={c}>
                <Skeleton className="h-3 w-16" />
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
      )}
      <TableBody>
        <TableRowsSkeleton rows={rows} cols={cols} tall={tall} />
      </TableBody>
    </Table>
  );
}

/** Kartica sa naslovom i nekoliko redova teksta. */
export function CardSkeleton({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <Card className={className} aria-busy>
      <CardHeader>
        <Skeleton className="h-4 w-32" />
      </CardHeader>
      <CardContent className="grid gap-2.5">
        {Array.from({ length: lines }, (_, i) => (
          <Skeleton key={i} className={`h-4 ${i === lines - 1 ? 'w-2/3' : 'w-full'}`} />
        ))}
      </CardContent>
    </Card>
  );
}

/** Kartica sa poljima (oznaka + polje za unos), kao forme u editorima. */
export function FieldsCardSkeleton({ fields = 4, cols = 'sm:grid-cols-4', className }: { fields?: number; cols?: string; className?: string }) {
  return (
    <Card className={className} aria-busy>
      <CardHeader>
        <Skeleton className="h-4 w-28" />
      </CardHeader>
      <CardContent className={`grid gap-3 ${cols}`}>
        {Array.from({ length: fields }, (_, i) => (
          <div key={i} className="grid gap-1.5">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-8 w-full" />
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

/** Forma iz šeme (`SchemaForm`): iste sekcije i mreža, redovi "naziv + broj". */
export function SchemaFormSkeleton({ sections = 6, grid = 'xl:grid-cols-2 min-[1900px]:grid-cols-3' }: { sections?: number; grid?: string }) {
  return (
    <div className={`grid gap-4 ${grid}`} aria-busy>
      {Array.from({ length: sections }, (_, s) => (
        <section key={s} className="rounded-2xl border bg-card backdrop-blur-xl p-4">
          <Skeleton className="mb-4 h-3.5 w-36" />
          <div className="grid gap-3.5">
            {Array.from({ length: 3 + (s % 3) }, (_, r) => (
              <div key={r} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1.5">
                <Skeleton className={`h-4 ${W[(s + r) % W.length]}`} />
                <Skeleton className="h-8 w-28" />
                <Skeleton className="h-3 w-3/4" />
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

/** Mreža kartica sa slikom (npr. lista nivoa sa prikazom rasporeda). */
export function CardGridSkeleton({ count = 8, media = 120, className }: { count?: number; media?: number; className?: string }) {
  return (
    <div className={className} aria-busy>
      {Array.from({ length: count }, (_, i) => (
        <Card key={i}>
          <CardHeader className="flex flex-row items-center justify-between">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-5 w-16 rounded-full" />
          </CardHeader>
          <CardContent className="grid gap-2">
            <Skeleton className="w-full rounded-lg" style={{ height: media }} />
            <div className="flex justify-between">
              <Skeleton className="h-3 w-32" />
              <Skeleton className="h-3 w-20" />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

/** Mali brojčani okvir (statistika). */
export function StatSkeleton() {
  return (
    <div className="rounded-lg border p-3" aria-busy>
      <Skeleton className="h-3 w-24" />
      <Skeleton className="mt-2 h-7 w-16" />
      <Skeleton className="mt-1.5 h-3 w-28" />
    </div>
  );
}

/**
 * Cijela stranica dok se učitava: pravo zaglavlje (poznat naslov ili traka), oznake i dugmad kao trake,
 * a ispod `children` (skeleton tijela stranice).
 */
export function PageSkeleton({ title, back, badges = 1, actions = 2, description = false, children }: { title?: string; back?: { href: string; label: string }; badges?: number; actions?: number; description?: boolean; children?: React.ReactNode }) {
  return (
    <div className="grid gap-5">
      <PageHeader
        back={back}
        title={title ?? <SkeletonInline className="h-7 w-56" />}
        badge={badges > 0 && Array.from({ length: badges }, (_, i) => <Skeleton key={i} className="h-5 w-14 rounded-full" />)}
        description={description ? <SkeletonInline className="mt-1 h-4 w-96 max-w-full" /> : undefined}
        actions={actions > 0 && Array.from({ length: actions }, (_, i) => <Skeleton key={i} className={`h-8 ${i === actions - 1 ? 'w-28' : 'w-20'}`} />)}
      />
      {children}
    </div>
  );
}

/** Poruka sa kontakt forme: zaglavlje (ime, email, oznake, datum), tekst i dugmad. */
export function MessageSkeleton() {
  return (
    <Card aria-busy>
      <CardHeader className="flex flex-row flex-wrap items-center gap-2">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-4 w-44" />
        <Skeleton className="h-5 w-16 rounded-full" />
        <Skeleton className="ml-auto h-3 w-28" />
      </CardHeader>
      <CardContent className="grid gap-3">
        <div className="grid gap-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-1/2" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-7 w-24" />
          <Skeleton className="h-7 w-24" />
        </div>
      </CardContent>
    </Card>
  );
}
