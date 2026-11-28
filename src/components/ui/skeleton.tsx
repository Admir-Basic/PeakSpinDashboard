import { cn } from 'cn';

const BASE = 'animate-pulse rounded-md bg-foreground/[0.07]';

/** Siva pulsirajuća površina na mjestu sadržaja koji se učitava (zauzme isti prostor, pa se ništa ne pomjeri). */
export function Skeleton({ className, ...props }: React.ComponentProps<'div'>) {
  return <div data-slot="skeleton" aria-hidden className={cn(BASE, className)} {...props} />;
}

/** Isto, ali `span` (za naslov, `<p>` i drugi tekst gdje `div` ne smije stajati). */
export function SkeletonInline({ className, ...props }: React.ComponentProps<'span'>) {
  return <span data-slot="skeleton" aria-hidden className={cn(BASE, 'inline-block align-middle', className)} {...props} />;
}
