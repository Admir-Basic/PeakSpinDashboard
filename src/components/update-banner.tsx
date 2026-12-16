'use client';

import { RefreshCw, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLang } from '@/lib/lang';
import { reloadNow, useUpdateWatch } from '@/lib/update-watch';

const TEXT = {
  bs: { title: 'Stigla je nova verzija dashboarda', hint: 'Sačuvaj šta radiš pa osvježi.', reload: 'Osvježi', close: 'Zatvori' },
  en: { title: 'A new dashboard version is here', hint: 'Save your work, then reload.', reload: 'Reload', close: 'Close' },
};

/**
 * Nova verzija dok se nešto radi (polje u fokusu ili promijenjeno, otvoren prozor, "nesačuvano" = `data-update-busy`):
 * plutajuća traka dole sa Osvježi. Kad se ništa ne radi, stranica se osvježi sama (src/lib/update-watch.ts).
 */
export function UpdateBanner() {
  const { busy, dismiss } = useUpdateWatch();
  const { lang } = useLang();
  if (!busy) return null;
  const t = TEXT[lang];
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-4">
      <div className="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-xl border bg-popover px-4 py-3 text-sm text-popover-foreground shadow-lg ring-1 ring-primary/20 animate-in fade-in slide-in-from-bottom-4">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
          <RefreshCw className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-medium">{t.title}</p>
          <p className="text-muted-foreground">{t.hint}</p>
        </div>
        <Button size="sm" onClick={reloadNow}>
          {t.reload}
        </Button>
        <Button size="icon-sm" variant="ghost" aria-label={t.close} onClick={dismiss}>
          <X />
        </Button>
      </div>
    </div>
  );
}
