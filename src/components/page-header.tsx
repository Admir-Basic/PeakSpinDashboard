import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';

/**
 * Zaglavlje stranice: naslov, kratak opis i akcije (Sačuvaj, Objavi ...) desno. Lijepi se za vrh pri skrolanju,
 * pa su akcije uvijek pri ruci i na dugim formama. `back` = link nazad (npr. sa editora na listu).
 */
export function PageHeader({ title, description, actions, back, badge }: { title: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; back?: { href: string; label: string }; badge?: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-20 -mx-5 -mt-5 mb-1 flex flex-wrap items-center gap-x-4 gap-y-2 border-b bg-background/60 px-5 py-3.5 backdrop-blur-xl xl:-mx-8 xl:px-8">
      <div className="min-w-0 flex-1">
        {back && (
          <Link href={back.href} className="mb-0.5 inline-flex items-center gap-0.5 text-xs text-muted-foreground hover:text-foreground">
            <ChevronLeft className="size-3.5" />
            {back.label}
          </Link>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="truncate text-2xl font-black tracking-tight">{title}</h1>
          {badge}
        </div>
        {description && <p className="mt-0.5 max-w-4xl text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
