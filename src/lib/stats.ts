/** Nazivi i formati za statistiku (Pregled, Igrači). */

/** rang lista / način partije (GamePlay.game na serveru) */
export const PLAY_GAME_NAME: Record<string, string> = {
  peaks: 'TriPeaks',
  'peaks-golf': 'Golf',
  'peaks-pyramid': 'Piramida',
  'peaks-mahjong': 'Mahjong',
  // Spider i FreeCell brza igra po težini; 'spider' / 'freecell' = srednje i ostali načini
  'freecell-easy': 'FreeCell lako',
  freecell: 'FreeCell',
  'freecell-hard': 'FreeCell teško',
  'spider-easy': 'Spider lako',
  spider: 'Spider',
  'spider-hard': 'Spider teško',
  kockice: 'Kockice',
  spinyamb: 'Pickup',
  'spinyamb-classic': 'Pickup klasik',
  blocks: 'Blokovi',
  blockfit: 'Slagalica',
  ludo: 'Ne ljuti se',
  hexa: 'Saće',
  five: 'Pet u nizu',
  tictac: 'Iks-oks',
};
export const PLAY_MODE_NAME: Record<string, string> = { solo: 'Solo', offline: 'Bez interneta', campaign: 'Kampanja', daily: 'Izazov dana', race: 'Utrka', tournament: 'Turnir' };
export const PLATFORM_NAME: Record<string, string> = { android: 'Android', ios: 'iOS', unknown: 'Nepoznato' };

/** dugmad u prodavnici (ključ `vrsta:stavka` iz aplikacije) */
const SHOP_ITEM: Record<string, string> = {
  'coins:energy1': '⚡ paket za coinse',
  'coins:energyRefill': 'Puna ⚡ za coinse',
  'coins:hints3': '3 💡 za coinse',
  'coins:unlimited1h': '∞ ⚡ 1 h za coinse',
  'coins:nameChange': 'Promjena imena za coinse',
  'store:energy10': 'Manji paket ⚡ (store)',
  'store:energy30': 'Veći paket ⚡ (store)',
  'store:hints5': '5 💡 (store)',
  'store:hints15': '15 💡 (store)',
  'store:hints40': '40 💡 (store)',
  'store:noAds': 'Bez reklama (store)',
  'store:starter': 'Početni paket (store)',
  'store:unlimited1h': '∞ ⚡ 1 sat (store)',
  'store:unlimited1d': '∞ ⚡ 1 dan (store)',
  'store:unlimited30d': '∞ ⚡ 30 dana (store)',
  'store:unlimitedForever': '∞ ⚡ zauvijek (store)',
  'store:coinsSmall': '1.000 🪙 (store)',
  'store:coinsMedium': '3.000 🪙 (store)',
  'store:coinsLarge': '10.000 🪙 (store)',
  'ad:energy': '▶ reklama za ⚡',
  'ad:hints': '▶ reklama za 💡',
  'ad:coins2x': '▶ reklama za 2× coinse',
};
export const shopItemName = (key: string) => SHOP_ITEM[key] ?? key;
export const STORE_PRODUCT_NAME = (k: string) => (SHOP_ITEM[`store:${k}`] ?? k).replace(' (store)', '');
export const COIN_ITEM_NAME = (k: string) => (SHOP_ITEM[`coins:${k}`] ?? k).replace(' za coinse', '');
export const AD_KIND_NAME: Record<string, string> = { energy: '⚡', hints: '+1 💡', coins2x: '2× coinsi' };

/** otkud je prodavnica otvorena */
const SHOP_FROM: Record<string, string> = {
  'home-energy': 'Početna: ⚡ u traci',
  'home-hints': 'Početna: 💡 u traci',
  'home-menu': 'Početna: 🛒 u meniju',
  'account-name': 'Nalog: kupi promjenu imena',
  'campaign-energy': 'Mapa kampanje: ⚡',
  'energy-empty': 'Prozor „Nema energije“',
  home: 'Početna',
  campaign: 'Kampanja',
};
const HUB_GAME: Record<string, string> = { peaks: 'Solitaire', mahjong: 'Mahjong', freecell: 'FreeCell', spider: 'Spider', kockice: 'Kockice', spinyamb: 'Pickup', blocks: 'Blokovi', blockfit: 'Slagalica', ludo: 'Ne ljuti se', hexa: 'Saće', five: 'Pet u nizu', tictac: 'Iks-oks' };
export const shopFromName = (k: string) => {
  // ekran igre: hub-<igra>-hints / hub-<igra>-energy
  const hub = /^hub-([a-z]+)-(hints|energy)$/.exec(k);
  if (hub) return `Ekran igre ${HUB_GAME[hub[1]!] ?? hub[1]}: ${hub[2] === 'hints' ? '💡' : '⚡'}`;
  return SHOP_FROM[k] ?? k;
};

export const LEAGUE_NAME = ['Bronza', 'Srebro', 'Zlato', 'Platina', 'Dijamant'];

export const num = (n: number) => n.toLocaleString('bs-BA');
export const usd = (n: number) => n.toLocaleString('bs-BA', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** Iznos u valuti (zarada od reklama je u valuti AdMob naloga). */
export const money = (n: number, currency = 'USD') =>
  n.toLocaleString('bs-BA', { style: 'currency', currency: /^[A-Z]{3}$/.test(currency) ? currency : 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** vrsta reklame (AdMob FORMAT i naše vrste) */
export const AD_FORMAT_NAME = (f: string) => ({ rewarded: 'Za nagradu', interstitial: 'Između partija', rewarded_interstitial: 'Nagrađena između partija', banner: 'Banner', native: 'Nativna', app_open: 'Pri otvaranju' })[f] ?? f;
export const pctOf = (a: number, b: number) => (b > 0 ? `${Math.round((a / b) * 100)} %` : '—');
export const dayLabel = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString('bs-BA', { day: 'numeric', month: 'numeric', timeZone: 'UTC' });

/** "prije 5 min", "prije 3 dana" */
export function ago(iso: string, now = Date.now()) {
  const s = Math.max(0, (now - Date.parse(iso)) / 1000);
  if (s < 60) return 'upravo';
  if (s < 3600) return `prije ${Math.floor(s / 60)} min`;
  if (s < 86_400) return `prije ${Math.floor(s / 3600)} h`;
  const d = Math.floor(s / 86_400);
  return d === 1 ? 'juče' : d < 30 ? `prije ${d} dana` : new Date(iso).toLocaleDateString('bs-BA');
}
/** zadnja aktivnost unutar 5 min = online */
export const isOnline = (iso: string, now = Date.now()) => now - Date.parse(iso) < 5 * 60_000;

/** sati partija (UTC) pomjereni na lokalno vrijeme preglednika */
export function localHours(hoursUtc: number[]) {
  const shift = Math.round(-new Date().getTimezoneOffset() / 60);
  return Array.from({ length: 24 }, (_, h) => hoursUtc[(((h - shift) % 24) + 24) % 24] ?? 0);
}
