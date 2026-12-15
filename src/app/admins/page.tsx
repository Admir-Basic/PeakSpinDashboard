'use client';

import { Copy, Crown, KeyRound, LogOut, Power, ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import { useCallback, useEffect, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/page-header';
import { MessageSkeleton } from '@/components/skeletons';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dropdown } from '@/components/ui/dropdown';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  changeMyPassword,
  createAdmin,
  deleteAdmin,
  getMe,
  listAdmins,
  listAudit,
  logoutAdmin,
  revokeAdminSession,
  setAdminPassword,
  updateAdmin,
  updateMe,
  type AdminAuditDto,
  type AdminSessionDto,
  type AdminUserDto,
} from '@/lib/api';

/** 15. 12. 2026. 13:40 (browser nema uvijek podatke za bs-BA, pa ručno) */
const when = (iso: string | null) => {
  if (!iso) return 'nikad';
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getDate()}. ${d.getMonth() + 1}. ${d.getFullYear()}. ${p(d.getHours())}:${p(d.getMinutes())}`;
};

/** Nasumična lozinka za novog admina ili reset (16 znakova, bez sličnih slova). */
function genPassword() {
  const abc = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const r = crypto.getRandomValues(new Uint32Array(16));
  return Array.from(r, (n) => abc[n % abc.length]).join('');
}

/** Kratko ime uređaja iz User-Agenta. */
function device(ua: string | null) {
  if (!ua) return 'Nepoznat uređaj';
  const os = /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) && !/iPhone|iPad/.test(ua) ? 'Mac' : /iPhone|iPad/.test(ua) ? 'iPhone / iPad' : /Android/.test(ua) ? 'Android' : /Linux/.test(ua) ? 'Linux' : 'Uređaj';
  const br = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'browser';
  return `${br} · ${os}`;
}

const ACTION: Record<string, string> = {
  login: '🔓 Prijava',
  'login-failed': '⛔ Pogrešna lozinka',
  'login-blocked': '🚫 Blokirano (previše pokušaja)',
  'login-disabled': '⛔ Prijava ugašenog naloga',
  logout: '🔒 Odjava',
  'refresh-reuse': '⚠️ Stari token ponovo upotrijebljen (sesija ugašena)',
};

/** Lozinka koja se pokaže jednom (novi admin ili reset), sa kopiranjem. */
function ShownPassword({ who, password, onClose }: { who: string; password: string; onClose: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-gold/40 bg-gold/10 p-3 text-sm">
      <KeyRound className="size-4 text-gold" />
      <span>
        Lozinka za <b>{who}</b> (vidi se samo sada, pošalji je sigurnim putem):
      </span>
      <code className="rounded bg-background px-2 py-1 font-mono text-base tracking-wide">{password}</code>
      <Button
        size="sm"
        variant="outline"
        onClick={() => {
          void navigator.clipboard.writeText(password);
          toast.success('Kopirano');
        }}
      >
        <Copy /> Kopiraj
      </Button>
      <Button size="sm" variant="ghost" className="ml-auto" onClick={onClose}>
        Zatvori
      </Button>
    </div>
  );
}

/**
 * Admini i pristup: moj nalog (email, lozinka, prijave na uređajima), admin nalozi (samo vlasnik: novi, ugasi,
 * nova lozinka, odjavi svuda, obriši; vlasnik je zaštićen) i dnevnik (prijave i izmjene).
 */
export default function AdminsPage() {
  const [me, setMe] = useState<{ user: AdminUserDto; sessions: AdminSessionDto[] } | null>(null);
  const [admins, setAdmins] = useState<AdminUserDto[] | null>(null);
  const [audit, setAudit] = useState<AdminAuditDto[] | null>(null);
  const [auditFor, setAuditFor] = useState('all');
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const [shown, setShown] = useState<{ who: string; password: string } | null>(null);

  const owner = me?.user.role === 'owner';

  const reload = useCallback(
    () =>
      getMe().then(async (m) => {
        if (!m.ok) return setError(m.status === 401 ? 'Treba prijava sa admin nalogom (u razvoju bez naloga ova stranica ne radi).' : (m.message ?? m.error));
        setMe(m.data);
        if (m.data.user.role === 'owner') {
          const a = await listAdmins();
          if (a.ok) setAdmins(a.data);
        }
      }),
    [],
  );
  useEffect(() => void reload(), [reload]);
  useEffect(() => {
    void listAudit(auditFor === 'all' ? undefined : auditFor).then((r) => r.ok && setAudit(r.data));
  }, [auditFor, me]);

  const run = (fn: () => Promise<{ ok: boolean; message?: string; error?: string }>, ok: string) =>
    start(async () => {
      const r = await fn();
      if (!r.ok) return void toast.error(r.message ?? r.error);
      toast.success(ok);
      await reload();
    });

  if (error) return <p className="mt-10 text-center text-muted-foreground">{error}</p>;
  if (!me)
    return (
      <div className="grid gap-4">
        <PageHeader title="Admini i pristup" />
        <MessageSkeleton />
      </div>
    );

  return (
    <div className="grid gap-5">
      <PageHeader
        title="Admini i pristup"
        badge={owner ? <Badge className="bg-gold/15 text-gold"><Crown className="size-3" /> Vlasnik</Badge> : <Badge variant="secondary">Admin</Badge>}
        description="Ko ulazi u dashboard. Vlasnik pravi i gasi admin naloge; vlasnika niko ne može obrisati ni ugasiti. Svaka prijava i izmjena se upisuje u dnevnik."
      />

      {shown && <ShownPassword who={shown.who} password={shown.password} onClose={() => setShown(null)} />}

      <div className="grid gap-5 xl:grid-cols-2">
        <MyAccount me={me.user} busy={busy} run={run} />
        <Card>
          <CardHeader>
            <CardTitle>Prijave na uređajima</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2">
            {me.sessions.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border p-3 text-sm">
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">
                    {device(s.userAgent)} {s.current && <Badge variant="secondary" className="ml-1">ovaj uređaj</Badge>}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {s.ip ?? 'IP nepoznat'} · zadnje {when(s.lastUsedAt)} · prijava {when(s.createdAt)}
                  </div>
                </div>
                {!s.current && (
                  <Button size="sm" variant="outline" disabled={busy} onClick={() => run(() => revokeAdminSession(s.id), 'Uređaj je odjavljen')}>
                    <LogOut /> Odjavi
                  </Button>
                )}
              </div>
            ))}
            <p className="text-xs text-muted-foreground">Prijava traje dok koristiš dashboard (najviše 30 dana), a poslije 7 dana bez korištenja treba se ponovo prijaviti.</p>
          </CardContent>
        </Card>
      </div>

      {owner && admins && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="size-5 text-gold" /> Admin nalozi
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-muted-foreground">
                  <tr className="border-b">
                    <th className="py-2 pr-3 font-medium">Korisnik</th>
                    <th className="py-2 pr-3 font-medium">Email</th>
                    <th className="py-2 pr-3 font-medium">Stanje</th>
                    <th className="py-2 pr-3 font-medium">Zadnja prijava</th>
                    <th className="py-2 pr-3 font-medium">Uređaji</th>
                    <th className="py-2 font-medium" />
                  </tr>
                </thead>
                <tbody>
                  {admins.map((a) => (
                    <tr key={a.id} className="border-b last:border-0">
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-2 font-semibold">
                          {a.role === 'owner' && <Crown className="size-4 text-gold" />}
                          {a.username}
                        </div>
                        <div className="text-xs text-muted-foreground">{a.role === 'owner' ? 'vlasnik' : `admin · napravio ${a.createdBy ?? '—'}`}</div>
                      </td>
                      <td className="py-2.5 pr-3">{a.email}</td>
                      <td className="py-2.5 pr-3">{a.disabled ? <Badge variant="destructive">ugašen</Badge> : <Badge variant="secondary">aktivan</Badge>}</td>
                      <td className="py-2.5 pr-3 text-muted-foreground">{when(a.lastLoginAt)}</td>
                      <td className="py-2.5 pr-3 text-muted-foreground">{a.activeSessions}</td>
                      <td className="py-2.5 text-right">
                        {a.role === 'owner' ? (
                          <span className="text-xs text-muted-foreground">zaštićen</span>
                        ) : (
                          <div className="flex flex-wrap justify-end gap-1.5">
                            <Button size="sm" variant="outline" disabled={busy} onClick={() => run(() => updateAdmin(a.id, { disabled: !a.disabled }), a.disabled ? 'Nalog je uključen' : 'Nalog je ugašen i odjavljen')}>
                              <Power /> {a.disabled ? 'Uključi' : 'Ugasi'}
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy}
                              onClick={() => {
                                const password = genPassword();
                                start(async () => {
                                  const r = await setAdminPassword(a.id, password);
                                  if (!r.ok) return void toast.error(r.message ?? r.error);
                                  setShown({ who: a.username, password });
                                  await reload();
                                });
                              }}
                            >
                              <KeyRound /> Nova lozinka
                            </Button>
                            <Button size="sm" variant="outline" disabled={busy || a.activeSessions === 0} onClick={() => run(() => logoutAdmin(a.id), `${a.username} je odjavljen sa svih uređaja`)}>
                              <LogOut /> Odjavi svuda
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              disabled={busy}
                              onClick={() => {
                                if (!confirm(`Obrisati admin nalog „${a.username}“? Ovo se ne može vratiti.`)) return;
                                run(() => deleteAdmin(a.id), 'Nalog je obrisan');
                              }}
                            >
                              <Trash2 />
                            </Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <NewAdmin
              busy={busy}
              onCreate={(input) =>
                start(async () => {
                  const r = await createAdmin(input);
                  if (!r.ok) return void toast.error(r.message ?? r.error);
                  toast.success(`Napravljen admin ${r.data.username}`);
                  setShown({ who: r.data.username, password: input.password });
                  await reload();
                })
              }
            />
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle>Dnevnik</CardTitle>
          {owner && admins && (
            <div className="w-48">
              <Dropdown
                value={auditFor}
                onChange={setAuditFor}
                options={[{ value: 'all', label: 'Svi' }, ...admins.map((a) => ({ value: a.id, label: a.username }))]}
              />
            </div>
          )}
        </CardHeader>
        <CardContent>
          {!audit ? (
            <MessageSkeleton />
          ) : audit.length === 0 ? (
            <p className="text-sm text-muted-foreground">Još nema zapisa.</p>
          ) : (
            <div className="max-h-[28rem] overflow-y-auto">
              <table className="w-full text-sm">
                <tbody>
                  {audit.map((e) => (
                    <tr key={e.id} className="border-b last:border-0">
                      <td className="py-1.5 pr-3 whitespace-nowrap text-muted-foreground">{when(e.at)}</td>
                      <td className="py-1.5 pr-3 font-semibold">{e.username}</td>
                      <td className="py-1.5 pr-3">
                        {ACTION[e.action] ?? <code className="text-xs">{e.action}</code>}
                        {e.status && e.status >= 400 && <Badge variant="destructive" className="ml-2">{e.status}</Badge>}
                      </td>
                      <td className="py-1.5 text-right text-xs text-muted-foreground">{e.ip ?? ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function MyAccount({ me, busy, run }: { me: AdminUserDto; busy: boolean; run: (fn: () => Promise<{ ok: boolean; message?: string; error?: string }>, ok: string) => void }) {
  const [email, setEmail] = useState(me.email);
  const [pw, setPw] = useState({ current: '', next: '', again: '' });
  const mismatch = pw.again !== '' && pw.next !== pw.again;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {me.role === 'owner' && <Crown className="size-5 text-gold" />} Moj nalog: {me.username}
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-5">
        <form
          className="grid gap-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => updateMe(email), 'Email je sačuvan');
          }}
        >
          <Label htmlFor="me-email">Email</Label>
          <div className="flex gap-2">
            <Input id="me-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            <Button type="submit" variant="outline" disabled={busy || email.trim().toLowerCase() === me.email}>
              Sačuvaj
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">Prijava ide korisničkim imenom ili ovim emailom.</p>
        </form>
        <form
          className="grid gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (mismatch) return;
            run(async () => {
              const r = await changeMyPassword(pw.current, pw.next);
              if (r.ok) setPw({ current: '', next: '', again: '' });
              return r;
            }, 'Lozinka je promijenjena; ostali uređaji su odjavljeni');
          }}
        >
          <Label>Promijeni lozinku</Label>
          <Input type="password" autoComplete="current-password" placeholder="Trenutna lozinka" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />
          <div className="grid gap-2 sm:grid-cols-2">
            <Input type="password" autoComplete="new-password" placeholder="Nova (bar 10 znakova)" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
            <Input type="password" autoComplete="new-password" placeholder="Ponovi novu" value={pw.again} onChange={(e) => setPw({ ...pw, again: e.target.value })} aria-invalid={mismatch} />
          </div>
          {mismatch && <p className="text-xs text-destructive">Nove lozinke nisu iste.</p>}
          <div>
            <Button type="submit" disabled={busy || !pw.current || pw.next.length < 10 || mismatch}>
              <KeyRound /> Promijeni lozinku
            </Button>
          </div>
        </form>
        <p className="text-xs text-muted-foreground">Lozinka promijenjena {when(me.passwordChangedAt)}.</p>
      </CardContent>
    </Card>
  );
}

function NewAdmin({ busy, onCreate }: { busy: boolean; onCreate: (input: { username: string; email: string; password: string }) => void }) {
  const [v, setV] = useState({ username: '', email: '', password: '' });
  return (
    <form
      className="grid gap-2 rounded-lg border border-dashed p-3"
      onSubmit={(e) => {
        e.preventDefault();
        onCreate(v);
        setV({ username: '', email: '', password: '' });
      }}
    >
      <div className="flex items-center gap-2 text-sm font-semibold">
        <UserPlus className="size-4" /> Novi admin
      </div>
      <div className="grid gap-2 md:grid-cols-[1fr_1.4fr_1.4fr_auto]">
        <Input placeholder="korisničko ime" autoCapitalize="none" value={v.username} onChange={(e) => setV({ ...v, username: e.target.value })} />
        <Input type="email" placeholder="email" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} />
        <div className="flex gap-2">
          <Input placeholder="početna lozinka" value={v.password} onChange={(e) => setV({ ...v, password: e.target.value })} className="font-mono" />
          <Button type="button" variant="outline" onClick={() => setV({ ...v, password: genPassword() })}>
            Generiši
          </Button>
        </div>
        <Button type="submit" disabled={busy || !v.username || !v.email || v.password.length < 10}>
          <UserPlus /> Napravi
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">Admin može sve u dashboardu osim upravljanja nalozima. Lozinku mu pošalji sigurnim putem; može je promijeniti na ovoj stranici.</p>
    </form>
  );
}
