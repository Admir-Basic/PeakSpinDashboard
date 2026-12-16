'use server';

/**
 * Pozivi admin API-ja game servera (backend, /admin/*). Token ostaje na serveru admina,
 * nikad ne ide u browser.
 */
import { cookies } from 'next/headers';
import { ACCESS_COOKIE, ADMIN_TOKEN as TOKEN, BACKEND as BASE, authMode, readAccess } from './session';

export type ApiResult<T> = { ok: true; data: T } | { ok: false; status: number; error: string; message?: string; issues?: unknown };

async function call<T>(method: string, path: string, body?: unknown, admin = true): Promise<ApiResult<T>> {
  // proxy već čuva stranice; ovo je druga brava za server akcije (backend još provjeri sesiju i nalog)
  const access = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!(await readAccess(access))) return { ok: false, status: 401, error: 'UNAUTHORIZED', message: 'Prijava je istekla. Osvježi stranicu.' };
  try {
    const res = await fetch(`${BASE}${path}`, {
      method,
      cache: 'no-store',
      headers: {
        ...(admin ? { 'x-admin-token': TOKEN, ...(authMode() === 'accounts' && access ? { authorization: `Bearer ${access}` } : {}) } : {}),
        ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) return { ok: false, status: res.status, error: String(json.error ?? res.statusText), message: json.message as string | undefined, issues: json.issues };
    return { ok: true, data: json as T };
  } catch (e) {
    return { ok: false, status: 0, error: 'SERVER_DOWN', message: `Game server nije dostupan na ${BASE} (${(e as Error).message})` };
  }
}

export type GameId = 'peaks' | 'spinyamb' | 'freecell' | 'kockice' | 'spider' | 'blocks' | 'blockfit' | 'ludo' | 'hexa' | 'five' | 'tictac';
export type Target =
  | { type: 'global' }
  | { type: 'modes'; modes: string[] }
  | { type: 'event'; eventId: string }
  | { type: 'groupPreset'; presetKey: string };

export interface RuleSetDto {
  id: string;
  game: GameId;
  version: number;
  status: 'draft' | 'published' | 'archived';
  name: string;
  target: Target;
  validFrom?: string;
  validTo?: string;
  rulesHash: string;
  rules: unknown;
  updatedAt: string;
  publishedAt?: string;
}

export interface MatchSummary {
  matchId: string;
  gameId: string;
  transport: 'online' | 'lan';
  verified: boolean;
  suspicious: boolean;
  endedAt: string;
  ranking: { playerId: string; name: string; place: number; score: number }[];
  verdicts: { playerId: string; valid: boolean; reason?: string; fastestRun: number; suspicious: boolean }[];
}

export const health = async () => call<{ ok: boolean }>('GET', '/health', undefined, false);
export const listRuleSets = async (game?: GameId) => call<RuleSetDto[]>('GET', `/admin/rulesets${game ? `?game=${game}` : ''}`);
export const getRuleSet = async (id: string) => call<{ current: RuleSetDto; versions: Omit<RuleSetDto, 'rules'>[] }>('GET', `/admin/rulesets/${encodeURIComponent(id)}`);
export const createRuleSet = async (input: { game: GameId; name: string; target: Target; rules: unknown }) => call<RuleSetDto>('POST', '/admin/rulesets', input);
export const updateRuleSet = async (id: string, input: { name: string; target: Target; validFrom?: string; validTo?: string; rules: unknown }) =>
  call<RuleSetDto>('PUT', `/admin/rulesets/${encodeURIComponent(id)}`, input);
export const publishRuleSet = async (id: string) => call<RuleSetDto>('POST', `/admin/rulesets/${encodeURIComponent(id)}/publish`);
export const resolveRules = async (game: GameId, mode: string) => call<{ id: string; version: number; name: string }>('GET', `/admin/resolve?game=${game}&mode=${mode}`);

export const listLayouts = async () => call<any[]>('GET', '/admin/layouts');
export const getLayout = async (id: string) => call<any>('GET', `/admin/layouts/${encodeURIComponent(id)}`);
export const saveLayout = async (draft: { id: string }) => call<{ layout: any; warnings: string[] }>('PUT', `/admin/layouts/${encodeURIComponent(draft.id)}`, draft);
export const deleteLayout = async (id: string) => call<{ ok: true }>('DELETE', `/admin/layouts/${encodeURIComponent(id)}`);

/** Pravila koja server trenutno koristi za mod (javna ruta, za simulaciju nivoa). */
export const currentRules = async (game: GameId, mode = 'quick') => call<{ id: string; version: number; rules: unknown }>('GET', `/rules/${game}?mode=${mode}`, undefined, false);

export interface RewardSettings {
  version: number;
  rules: unknown;
  updatedAt: string | null;
}
export const getRewards = async () => call<RewardSettings>('GET', '/admin/rewards');
export const saveRewards = async (rules: unknown) => call<RewardSettings>('PUT', '/admin/rewards', rules);

export interface MissionSettings {
  version: number;
  rules: unknown;
}
export const getMissions = async () => call<MissionSettings>('GET', '/admin/missions');
export const saveMissions = async (rules: unknown) => call<MissionSettings>('PUT', '/admin/missions', rules);

// verzija aplikacije: najnovija u storu i najmanja dozvoljena, po platformi (backend src/app-version.ts)
export interface AppPlatformVersion {
  latest: string;
  minimum: string;
  storeUrl: string;
}
export interface AppVersionSettings {
  android: AppPlatformVersion;
  ios: AppPlatformVersion;
  message: { bs: string; en: string };
}
export interface AppVersionUsage {
  platform: 'android' | 'ios';
  appVersion: string;
  players: number;
}
export const getAppVersion = async () => call<{ version: number; settings: AppVersionSettings; usage: AppVersionUsage[] }>('GET', '/admin/app-version');
export const saveAppVersion = async (settings: AppVersionSettings) => call<{ version: number; settings: AppVersionSettings }>('PUT', '/admin/app-version', settings);

// push obavijesti (backend src/push.ts)
export interface PushStats {
  configured: { android: boolean; ios: boolean };
  tokens: { android: number; ios: number };
  players: number;
}
export interface PushSend {
  target: 'all' | 'android' | 'ios' | 'player';
  playerId?: string;
  title: { bs: string; en: string };
  body: { bs: string; en: string };
}
export const getPushStats = async () => call<PushStats>('GET', '/admin/push');
export const sendPush = async (msg: PushSend) => call<{ sent: number; failed: number; removed: number; tokens: number }>('POST', '/admin/push/send', msg);

export const getSeasons = async () => call<MissionSettings>('GET', '/admin/seasons');
export const saveSeasons = async (rules: unknown) => call<MissionSettings>('PUT', '/admin/seasons', rules);
export interface SeasonBoard {
  enabled: boolean;
  season: { id: string; startsAt: string; endsAt: string; ended: boolean };
  countBest: number;
  minGames: number;
  rows: { rank: number; playerId: string; name: string; points: number; games: number }[];
}
export const getSeasonBoard = async (game: string, season?: string) => call<SeasonBoard>('GET', `/season?game=${game}${season ? `&season=${season}` : ''}`, undefined, false);

export interface TournamentRow {
  id: string;
  name: { bs: string; en: string };
  gameId: GameId;
  attempts: number;
  startsAt: string;
  endsAt: string;
  status: 'upcoming' | 'open' | 'ended';
  prizes: number[];
}
export interface TournamentDetailDto extends TournamentRow {
  rows: { rank: number; playerId: string; name: string; score: number }[];
}
export const listTournaments = async () => call<TournamentRow[]>('GET', '/admin/tournaments');
export const getTournament = async (id: string) => call<TournamentDetailDto>('GET', `/admin/tournaments/${encodeURIComponent(id)}`);
export const createTournament = async (input: unknown) => call<TournamentDetailDto>('POST', '/admin/tournaments', input);

export const listMatches = async () => call<MatchSummary[]>('GET', '/admin/matches');

export interface ContactMessageDto {
  id: string;
  name: string;
  email: string;
  topic: 'support' | 'bug' | 'idea' | 'account' | 'other';
  message: string;
  lang: string;
  status: 'new' | 'done';
  createdAt: string;
}
export const listContact = async (status?: 'new' | 'done') => call<ContactMessageDto[]>('GET', `/admin/contact${status ? `?status=${status}` : ''}`);
export const setContactStatus = async (id: string, status: 'new' | 'done') => call<ContactMessageDto>('PATCH', `/admin/contact/${encodeURIComponent(id)}`, { status });
export const deleteContact = async (id: string) => call<{ ok: true }>('DELETE', `/admin/contact/${encodeURIComponent(id)}`);

// ─────────────────────────── kampanje (PLAN A8) ───────────────────────────

export interface CampaignRowDto {
  id: string;
  game: string;
  version: number;
  status: 'draft' | 'published' | 'archived';
  name: { bs: string; en: string };
  chapters: number;
  levels: number;
  updatedAt: string;
  publishedAt?: string;
}
export interface StoredCampaignDto {
  id: string;
  game: string;
  version: number;
  status: 'draft' | 'published' | 'archived';
  campaign: unknown;
  updatedAt: string;
  publishedAt?: string;
}
export const listCampaigns = async () => call<CampaignRowDto[]>('GET', '/admin/campaigns');
export const getCampaign = async (id: string) => call<{ current: StoredCampaignDto; versions: Omit<StoredCampaignDto, 'campaign'>[] }>('GET', `/admin/campaigns/${encodeURIComponent(id)}`);
export const saveCampaign = async (campaign: { id: string }) => call<StoredCampaignDto>('PUT', `/admin/campaigns/${encodeURIComponent(campaign.id)}`, campaign);
export const publishCampaign = async (id: string) => call<StoredCampaignDto>('POST', `/admin/campaigns/${encodeURIComponent(id)}/publish`);

// ─────────── ekonomija (PLAN A9 faza 4) ───────────
export interface WalletDto {
  coins: number;
  xp: number;
  hints: number;
  energy: number;
  energyNextInMs: number | null;
  energyUnlimitedMs: number | null;
  noAds: boolean;
  level: number;
}
export interface PlayerRow {
  id: string;
  name: string;
  guestNumber: number;
  registered: boolean;
  lastSeenAt: string;
  wallet: WalletDto;
}
export interface LedgerRow {
  at: string;
  source: string;
  sourceId: string;
  reason: string;
  coins: number;
  xp: number;
  hints: number;
  energy: number;
}
export interface PlayerEconomy extends Omit<PlayerRow, 'registered'> {
  createdAt: string;
  ads: { enabled: boolean; noAds: boolean; remaining: Record<'energy' | 'hints' | 'coins2x', number> };
  ledger: LedgerRow[];
}
export interface EconomyStats {
  days: number;
  since: string;
  payingPlayers: number;
  rows: { source: string; reason: string; count: number; coins: number; hints: number; energy: number }[];
}
export const searchPlayers = async (q: string) => call<PlayerRow[]>('GET', `/admin/players?q=${encodeURIComponent(q)}`);
export const getPlayerEconomy = async (id: string) => call<PlayerEconomy>('GET', `/admin/players/${encodeURIComponent(id)}/economy`);
export const giftPlayer = async (id: string, gift: { coins: number; hints: number; energy: number; reason: string }) => call<{ wallet: WalletDto }>('POST', `/admin/players/${encodeURIComponent(id)}/gift`, gift);
export const economyStats = async (days: number) => call<EconomyStats>('GET', `/admin/economy/stats?days=${days}`);

// ─────────────────────────── statistika (Pregled, Igrači) ───────────────────────────

/** PLAN A14.2: zarada po prikazu (procjena iz aplikacije) */
export interface AdRevenue {
  currency: string | null;
  earnings: number;
  impressions: number;
  ecpm: number | null;
  byFormat: { format: string; earnings: number; impressions: number; players: number; ecpm: number | null }[];
  otherCurrencies: string[];
}
/** PLAN A14.2: službeni AdMob izvještaj */
export interface AdmobSummary {
  currency: string;
  earnings: number;
  impressions: number;
  requests: number;
  clicks: number;
  ecpm: number | null;
  matchRate: number | null;
  byFormat: { format: string; earnings: number; impressions: number; requests: number; clicks: number; ecpm: number | null }[];
}
export interface AdmobStatus {
  connected: boolean;
  last: { at: string; ok: boolean; rows?: number; error?: string } | null;
}
export interface Money {
  ads: {
    rewarded: Record<string, number>;
    rewardedTotal: number;
    rewardedPlayers: number;
    interstitials: number;
    interstitialPlayers: number;
    revenue: AdRevenue;
    admob: AdmobSummary | null;
  };
  shop: { items: { item: string; n: number; coins: number }[]; purchases: number; coins: number };
  iap: { products: { product: string; n: number; usd: number; refunds: number; refundedUsd: number; test: number }[]; purchases: number; usd: number; refunds: number; refundedUsd: number; test: number; payers: number };
}
export interface ShopFunnel {
  opens: { from: string; n: number; players: number }[];
  taps: { key: string; n: number; players: number; done: number | null }[];
}
export interface PlatformSplit {
  android: number;
  ios: number;
  unknown: number;
}
export interface StatsOverview {
  days: number;
  players: { total: number; registered: number; guests: number; newInPeriod: number; newToday: number };
  active: { now: number; today: number; week: number; month: number; period: number; inRooms: number; rooms: number };
  platforms: { all: PlatformSplit; active: PlatformSplit };
  series: { day: string; players: number; opens: number; newPlayers: number; games: number; webViews: number; webVisitors: number; revenueUsd: number; purchases: number; rewardedAds: number; interstitials: number; adEarnings: number; admobEarnings: number | null }[];
  games: { game: string; players: number; plays: number; wins: number; modes: Record<string, number> }[];
  hoursUtc: number[];
  topPlayers: { id: string; name: string; platform: string | null; lastSeenAt: string; days: number; opens: number; games: number }[];
  web: { views: number; visitors: number; pages: { path: string; views: number; visitors: number }[]; referrers: { host: string; views: number }[] };
  money: Money;
  shop: ShopFunnel;
  adCurrency: string;
  countries: { top: { country: string; active: number }[]; count: number; unknown: number };
  admob: AdmobStatus;
}
/** PLAN A14.4: jedna država (null = nepoznata) */
export interface CountryRow {
  country: string | null;
  players: number;
  registered: number;
  inactive: number;
  newPlayers: number;
  activeToday: number;
  activeWeek: number;
  activeMonth: number;
  activePeriod: number;
  opens: number;
  games: number;
  iapUsd: number;
  purchases: number;
  payers: number;
  adEarnings: number;
  adImpressions: number;
  admobEarnings: number | null;
  admobImpressions: number | null;
}
export interface StatsCountries {
  days: number;
  adCurrency: string;
  hasAdmob: boolean;
  countries: CountryRow[];
  admob: AdmobStatus;
}
export interface StatsPlayerRow {
  id: string;
  name: string;
  guestNumber: number;
  registered: boolean;
  platform: string | null;
  appVersion: string | null;
  country: string | null;
  createdAt: string;
  lastSeenAt: string;
  activeDays: number;
  opens: number;
  games: number;
  coins: number;
  spentUsd: number;
  ads: number;
  noAds: boolean;
  level: number;
}
export interface StatsPlayerList {
  total: number;
  page: number;
  pageSize: number;
  rows: StatsPlayerRow[];
}
export interface StatsPlayer {
  id: string;
  name: string;
  guestNumber: number;
  nickname: string | null;
  platform: string | null;
  appVersion: string | null;
  country: string | null;
  createdAt: string;
  lastSeenAt: string;
  identities: { provider: string; email: string | null }[];
  devices: string[];
  wallet: WalletDto & { level: number; xp: number };
  leagueTier: number;
  activity: {
    activeDays30: number;
    opens30: number;
    activeDays90: number;
    avgGapDays: number | null;
    days: { day: string; opens: number; interstitials: number; firstAt: string; lastAt: string; platform: string | null; country: string | null }[];
    hoursUtc: number[];
  };
  games: { game: string; mode: string; plays: number; wins: number; best: number; last: string }[];
  recent: { game: string; mode: string; won: boolean | null; score: number; at: string }[];
  best: { board: string; score: number; entries: number }[];
  online: { matches: number; wins: number };
  social: { friends: number; groups: number };
  campaigns: { game: string; levels: number; cleared: number; stars: number; maxStars: number; chapters: number; chapter: { index: number; name: { bs: string; en: string } } | null; done: boolean; attempts: number; lastAt: string | null }[];
  money: {
    allTime: Money;
    last30: Money;
    shop: ShopFunnel;
    purchases: { transactionId: string; product: string; store: string; sandbox: boolean; priceUsd: number | null; price: number | null; currency: string | null; country: string | null; at: string; refundedAt: string | null }[];
  };
}
export const statsOverview = async (days: number) => call<StatsOverview>('GET', `/admin/stats/overview?days=${days}`);
export const statsCountries = async (days: number) => call<StatsCountries>('GET', `/admin/stats/countries?days=${days}`);
export const syncAdmob = async () => call<{ ok: boolean; rows?: number; error?: string }>('POST', '/admin/stats/admob/sync');
export const statsPlayers = async (q: { q?: string; sort?: string; page?: number; platform?: string; country?: string }) =>
  call<StatsPlayerList>('GET', `/admin/stats/players?${new URLSearchParams(Object.entries(q).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => [k, String(v)])).toString()}`);
export const statsPlayer = async (id: string) => call<StatsPlayer>('GET', `/admin/stats/players/${encodeURIComponent(id)}`);

// ─────────────────────────── admin nalozi (backend src/admin-auth.ts) ───────────────────────────
export interface AdminUserDto {
  id: string;
  username: string;
  email: string;
  role: 'owner' | 'admin';
  disabled: boolean;
  createdAt: string;
  createdBy: string | null;
  lastLoginAt: string | null;
  passwordChangedAt: string;
  activeSessions: number;
}
export interface AdminSessionDto {
  id: string;
  createdAt: string;
  lastUsedAt: string;
  expiresAt: string;
  ip: string | null;
  userAgent: string | null;
  current: boolean;
}
export interface AdminAuditDto {
  id: string;
  at: string;
  adminId: string | null;
  username: string;
  action: string;
  status: number | null;
  ip: string | null;
}
export const getMe = async () => call<{ user: AdminUserDto; sessions: AdminSessionDto[] }>('GET', '/admin/me');
export const updateMe = async (email: string) => call<AdminUserDto>('PATCH', '/admin/me', { email });
export const changeMyPassword = async (current: string, next: string) => call<{ ok: true }>('POST', '/admin/me/password', { current, next });
export const revokeAdminSession = async (id: string) => call<{ ok: true }>('DELETE', `/admin/sessions/${encodeURIComponent(id)}`);
export const listAdmins = async () => call<AdminUserDto[]>('GET', '/admin/admins');
export const createAdmin = async (input: { username: string; email: string; password: string }) => call<AdminUserDto>('POST', '/admin/admins', input);
export const updateAdmin = async (id: string, input: { email?: string; disabled?: boolean }) => call<AdminUserDto>('PATCH', `/admin/admins/${encodeURIComponent(id)}`, input);
export const setAdminPassword = async (id: string, password: string) => call<AdminUserDto>('POST', `/admin/admins/${encodeURIComponent(id)}/password`, { password });
export const deleteAdmin = async (id: string) => call<{ ok: true }>('DELETE', `/admin/admins/${encodeURIComponent(id)}`);
export const logoutAdmin = async (id: string) => call<{ ok: true }>('POST', `/admin/admins/${encodeURIComponent(id)}/logout`);
export const listAudit = async (adminId?: string) => call<AdminAuditDto[]>('GET', `/admin/audit?limit=200${adminId ? `&adminId=${encodeURIComponent(adminId)}` : ''}`);
