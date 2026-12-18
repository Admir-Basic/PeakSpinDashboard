'use client';

import { useActionState, useState, type CSSProperties, type ReactNode } from 'react';
import { login } from './actions';

const MESSAGES: Record<string, string> = {
  wrong: 'Pogrešno korisničko ime ili lozinka.',
  missing: 'Upiši korisničko ime (ili email) i lozinku.',
  many: 'Previše pogrešnih pokušaja. Pokušaj ponovo za 15 minuta.',
  disabled: 'Ovaj nalog je ugašen. Javi se vlasniku.',
  down: 'Server igre trenutno ne odgovara. Pokušaj malo kasnije.',
};

/** Igre (boje kao na web stranici), red čipova ispod naslova. */
const GAMES: [string, string][] = [
  ['Solitaire', '#7fe0a8'],
  ['Mahjong', '#ff9a6c'],
  ['FreeCell', '#7fb6ff'],
  ['Spider', '#6fd3a4'],
  ['Blokovi', '#8fa9f5'],
  ['Slagalica', '#f39a6b'],
  ['Kockice', '#f0a85a'],
  ['Pickup', '#c3a2ee'],
  ['Ne ljuti se', '#f27aa3'],
  ['Saće', '#f2b632'],
  ['Pet u nizu', '#1fa59a'],
  ['Iks-oks', '#ff9d3b'],
];

/** Karta (SVG): rang u uglu i velik u sredini, kao jednostavne karte u aplikaciji. */
function Card({ rank, suit, red }: { rank: string; suit: string; red?: boolean }) {
  const c = red ? '#d6304a' : '#1b2233';
  return (
    <svg viewBox="0 0 50 72" className="h-full w-full drop-shadow-xl">
      <rect x="1" y="1" width="48" height="70" rx="6" fill="#fbf7ee" stroke="#d9cdb4" />
      <text x="6" y="15" fontSize="11" fontWeight="800" fill={c}>
        {rank}
      </text>
      <text x="6" y="26" fontSize="9" fill={c}>
        {suit}
      </text>
      <text x="25" y="47" fontSize="24" fontWeight="900" fill={c} textAnchor="middle">
        {rank}
      </text>
    </svg>
  );
}

function Die({ pips }: { pips: [number, number][] }) {
  return (
    <svg viewBox="0 0 40 40" className="h-full w-full drop-shadow-xl">
      <rect x="1" y="1" width="38" height="38" rx="9" fill="#fbf7ee" stroke="#d9cdb4" />
      {pips.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="3.6" fill="#1b1b1b" />
      ))}
    </svg>
  );
}

function Tile() {
  return (
    <svg viewBox="0 0 44 56" className="h-full w-full drop-shadow-xl">
      <rect x="4" y="5" width="39" height="50" rx="6" fill="#b59a62" />
      <rect x="1" y="1" width="39" height="50" rx="6" fill="#fbf5e6" stroke="#e2d6b8" />
      <text x="20.5" y="35" fontSize="22" fontWeight="800" fill="#c0392b" textAnchor="middle">
        中
      </text>
    </svg>
  );
}

/** Komad od kocki (Blokovi / Slagalica). */
function Piece({ cells, color }: { cells: [number, number][]; color: string }) {
  const w = Math.max(...cells.map(([x]) => x)) + 1;
  const h = Math.max(...cells.map(([, y]) => y)) + 1;
  return (
    <svg viewBox={`0 0 ${w * 10} ${h * 10}`} className="h-full w-full drop-shadow-xl">
      {cells.map(([x, y]) => (
        <g key={`${x},${y}`}>
          <rect x={x * 10 + 0.5} y={y * 10 + 0.5} width="9" height="9" rx="2" fill={color} />
          <rect x={x * 10 + 0.5} y={y * 10 + 0.5} width="9" height="3.4" rx="2" fill="#fff" opacity="0.28" />
        </g>
      ))}
    </svg>
  );
}

/** Stvari iz igara koje lebde po pozadini. */
const FLOATERS: { node: ReactNode; left: string; top: string; w: string; r: number; t: number; d: number }[] = [
  { node: <Card rank="A" suit="♠" />, left: '8%', top: '14%', w: '4.6rem', r: -16, t: 9, d: 0 },
  { node: <Card rank="K" suit="♥" red />, left: '80%', top: '10%', w: '4rem', r: 14, t: 10, d: 1.4 },
  { node: <Die pips={[[11, 11], [20, 20], [29, 29]]} />, left: '86%', top: '58%', w: '3.6rem', r: 18, t: 8, d: 0.8 },
  { node: <Tile />, left: '12%', top: '64%', w: '3.6rem', r: -10, t: 11, d: 2 },
  { node: <Piece cells={[[1, 0], [0, 1], [1, 1], [2, 1]]} color="#9b5dd0" />, left: '64%', top: '82%', w: '4.4rem', r: 8, t: 9, d: 0.4 },
  { node: <Piece cells={[[0, 0], [1, 0], [1, 1]]} color="#ee8a3c" />, left: '26%', top: '84%', w: '3rem', r: -6, t: 8.5, d: 1.8 },
  { node: <Card rank="7" suit="♦" red />, left: '34%', top: '6%', w: '3.2rem', r: 6, t: 10.5, d: 2.6 },
  { node: <Die pips={[[11, 11], [29, 11], [11, 29], [29, 29], [20, 20]]} />, left: '58%', top: '4%', w: '3rem', r: -12, t: 9.5, d: 3 },
  { node: <Piece cells={[[0, 0], [1, 0], [2, 0], [3, 0]]} color="#4f8fd6" />, left: '90%', top: '34%', w: '5rem', r: 90, t: 12, d: 1 },
  { node: <Card rank="Q" suit="♣" />, left: '3%', top: '40%', w: '3.4rem', r: 10, t: 10, d: 2.2 },
];

/**
 * Prijava u dashboard: tamna "kontrolna soba" igre (uvijek tamna, i kad je dashboard u svijetloj temi):
 * sjaj u bojama znaka, stvari iz svih igara lebde, staklena kartica sa znakom koji se vrti i čipovi igara.
 */
export function LoginForm({ next, mode }: { next: string; mode: 'open' | 'accounts' }) {
  const [error, action, pending] = useActionState(login, null);
  const [show, setShow] = useState(false);
  // forma se poslije slanja isprazni; ime ostaje upisano kad prijava ne prođe
  const [name, setName] = useState('');
  return (
    <div className="login-scene fixed inset-0 z-50 overflow-x-hidden overflow-y-auto bg-[#070b17] text-white">
      {/* sjaj: zeleni vrh lijevo, ljubičasti desno, zlatni luk iznad */}
      <div className="login-glow pointer-events-none absolute -top-40 -left-40 size-[34rem] rounded-full bg-[#3fbf7f]/25 blur-3xl" />
      <div className="login-glow pointer-events-none absolute -right-40 -bottom-40 size-[34rem] rounded-full bg-[#8f5fd6]/25 blur-3xl" style={{ animationDelay: '-4s' }} />
      <div className="pointer-events-none absolute top-1/2 left-1/2 size-[26rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#ffcc33]/10 blur-3xl" />
      {/* mreža stola */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.06]"
        style={{ backgroundImage: 'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)', backgroundSize: '44px 44px' }}
      />

      {FLOATERS.map((f, i) => (
        <div key={i} className="pointer-events-none absolute opacity-40 sm:opacity-70" style={{ left: f.left, top: f.top, width: f.w, transform: `rotate(${f.r}deg)` }} aria-hidden>
          <div className="login-float" style={{ '--t': `${f.t}s`, animationDelay: `-${f.d}s` } as CSSProperties}>
            {f.node}
          </div>
        </div>
      ))}

      <div className="relative flex min-h-full items-center justify-center px-4 py-8">
      <div className="login-in relative w-full max-w-md">
        <div className="rounded-3xl border border-white/10 bg-[#0e1426]/95 p-7 sm:bg-[#0e1426]/80 shadow-2xl shadow-black/60 backdrop-blur-xl sm:p-8">
          <div className="flex flex-col items-center text-center">
            <div className="relative grid size-24 place-items-center">
              <div className="login-ring absolute inset-0 rounded-full" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.svg" alt="" width={76} height={76} className="relative size-[76px] rounded-2xl shadow-lg shadow-black/50" />
            </div>
            <h1 className="mt-4 text-3xl font-black tracking-tight">
              Peak<span className="text-[#ffcc33]">Spin</span>
            </h1>
            <p className="mt-1 inline-flex items-center gap-2 rounded-full border border-[#ffcc33]/30 bg-[#ffcc33]/10 px-3 py-0.5 text-xs font-bold tracking-[0.18em] text-[#ffcc33] uppercase">
              🎮 Kontrolna soba
            </p>
            <p className="mt-3 text-sm text-white/60">Pravila, nivoi, kampanje, igrači i statistika za svih dvanaest igara.</p>
            <div className="mt-4 flex flex-wrap justify-center gap-1.5">
              {GAMES.map(([name, color], i) => (
                <span
                  key={name}
                  className="login-chip rounded-full border px-2 py-0.5 text-[11px] font-semibold"
                  style={{ color, borderColor: `${color}55`, background: `${color}14`, animationDelay: `${0.25 + i * 0.05}s` }}
                >
                  {name}
                </span>
              ))}
            </div>
          </div>

          <form action={action} className="mt-6 grid gap-3">
            <input type="hidden" name="next" value={next} />
            {mode !== 'open' && (
              <label className="grid gap-1.5">
                <span className="text-sm font-semibold text-white/80">Korisničko ime ili email</span>
                <span className="relative">
                  <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-base" aria-hidden>
                    👤
                  </span>
                  <input
                    id="login"
                    name="login"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    type="text"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    autoFocus
                    required
                    className="h-12 w-full rounded-xl border border-white/15 bg-black/30 pr-3 pl-11 text-white outline-none transition placeholder:text-white/30 focus:border-[#ffcc33] focus:ring-2 focus:ring-[#ffcc33]/30"
                    placeholder="ime ili email"
                  />
                </span>
              </label>
            )}
            {mode !== 'open' && (
              <label className="grid gap-1.5">
                <span className="text-sm font-semibold text-white/80">Lozinka</span>
                <span className="relative">
                  <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-base" aria-hidden>
                    🔑
                  </span>
                  <input
                    id="password"
                    name="password"
                    type={show ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    className="h-12 w-full rounded-xl border border-white/15 bg-black/30 pr-12 pl-11 text-white outline-none transition placeholder:text-white/30 focus:border-[#ffcc33] focus:ring-2 focus:ring-[#ffcc33]/30 disabled:opacity-50"
                    placeholder="••••••••"
                  />
                  <button
                    type="button"
                    onClick={() => setShow((s) => !s)}
                    className="absolute top-1/2 right-2 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-white/50 transition hover:bg-white/10 hover:text-white"
                    aria-label={show ? 'Sakrij lozinku' : 'Pokaži lozinku'}
                    title={show ? 'Sakrij lozinku' : 'Pokaži lozinku'}
                  >
                    {show ? '🙈' : '👁'}
                  </button>
                </span>
              </label>
            )}
            {mode === 'open' && <p className="text-sm text-white/60">Razvoj: nalozi nisu uključeni (DASHBOARD_PASSWORD / DASHBOARD_ACCOUNTS), ulaz je slobodan.</p>}
            {error && (
              <p key={error + String(pending)} className="login-shake rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
                {MESSAGES[error] ?? error}
              </p>
            )}
            <button
              type="submit"
              disabled={pending}
              className="login-btn relative mt-1 h-12 overflow-hidden rounded-xl bg-gradient-to-b from-[#ffd84d] to-[#f0a500] font-extrabold text-[#1b1400] shadow-lg shadow-[#f0a500]/25 transition hover:scale-[1.02] active:scale-[0.98] disabled:opacity-60"
            >
              {pending ? 'Ulazim…' : '▶ Uđi'}
            </button>
          </form>
        </div>
        <p className="mt-4 text-center text-xs text-white/35">PeakSpin Admin · Spill the Games</p>
      </div>
      </div>
    </div>
  );
}
