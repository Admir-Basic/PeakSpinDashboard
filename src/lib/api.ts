'use server';

/**
 * Pozivi admin API-ja game servera (backend, /admin/*). Token ostaje na serveru admina,
 * nikad ne ide u browser.
 */
import { cookies } from 'next/headers';
import { SESSION_COOKIE, verifySession } from './session';

const BASE = process.env.GAME_SERVER_HTTP ?? 'http://127.0.0.1:2568';
const TOKEN = process.env.ADMIN_TOKEN ?? 'dev-admin';

export type ApiResult<T> = { ok: true; data: T } | { ok: false; status: number; error: string; message?: string; issues?: unknown };

async function call<T>(method: string, path: string, body?: unknown, admin = true): Promise<ApiResult<T>> {
  // proxy već čuva stranice; ovo je druga brava za server akcije
  if (!(await verifySession((await cookies()).get(SESSION_COOKIE)?.value))) return { ok: false, status: 401, error: 'UNAUTHORIZED', message: 'Prijava je istekla.' };
  try {
    const res = await fetch(`${BASE}${path}`, {
      method,
      cache: 'no-store',
      headers: { ...(admin ? { 'x-admin-token': TOKEN } : {}), ...(body !== undefined ? { 'content-type': 'application/json' } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) return { ok: false, status: res.status, error: String(json.error ?? res.statusText), message: json.message as string | undefined, issues: json.issues };
    return { ok: true, data: json as T };
  } catch (e) {
    return { ok: false, status: 0, error: 'SERVER_DOWN', message: `Game server nije dostupan na ${BASE} (${(e as Error).message})` };
  }
}

export type GameId = 'peaks' | 'spinyamb' | 'freecell' | 'kockice' | 'spider';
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
