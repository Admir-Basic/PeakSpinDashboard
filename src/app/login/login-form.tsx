'use client';

import { useActionState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { login } from './actions';

const MESSAGES: Record<string, string> = {
  wrong: 'Pogrešna lozinka.',
  locked: 'Dashboard je zaključan: na serveru nije postavljen DASHBOARD_PASSWORD.',
};

export function LoginForm({ next, mode }: { next: string; mode: 'open' | 'password' | 'locked' }) {
  const [error, action, pending] = useActionState(login, mode === 'locked' ? 'locked' : null);
  return (
    <Card className="w-full max-w-sm">
      <CardHeader className="items-center text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.svg" alt="" width={56} height={56} className="mx-auto size-14 rounded-xl" />
        <CardTitle className="mt-2">PeakSpin Admin</CardTitle>
      </CardHeader>
      <CardContent>
        <form action={action} className="grid gap-3">
          <input type="hidden" name="next" value={next} />
          {mode !== 'open' && (
            <div className="grid gap-1.5">
              <Label htmlFor="password">Lozinka</Label>
              <Input id="password" name="password" type="password" autoComplete="current-password" autoFocus required disabled={mode === 'locked'} />
            </div>
          )}
          {mode === 'open' && <p className="text-sm text-muted-foreground">Razvoj: DASHBOARD_PASSWORD nije postavljen, ulaz je slobodan.</p>}
          {error && <p className="text-sm text-destructive">{MESSAGES[error] ?? error}</p>}
          <Button type="submit" disabled={pending || mode === 'locked'}>
            {pending ? 'Ulazim…' : 'Uđi'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
