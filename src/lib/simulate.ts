'use server';

import { TictacEngine } from '@peakspin/engine-tictac';
import { playFreeCell, playKockice, playPeaks, playSpider, playSpinYamb, suggestBlockFitGoals, suggestHexaGoals, suggestBlocksGoals, suggestFreeCellGoals, suggestLudoGoals, suggestFiveGoals, suggestTictacGoals, tictacForcedWin, suggestKockiceGoals, suggestPeaksGoals, suggestSpiderGoals, suggestSpinYambGoals } from '@peakspin/bots';
import { BlockFitRulesSchema, HexaRulesSchema, BlocksRulesSchema, FreeCellRulesSchema, KockiceRulesSchema, LudoRulesSchema, FiveRulesSchema, TictacRulesSchema, type TictacRules, withBoosters, PeaksLayoutSchema, PeaksRulesSchema, SpiderRulesSchema, SpinYambRulesSchema } from '@peakspin/rules-schema';

const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
const quantile = (xs: number[], q: number) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))] ?? 0;
};

export interface SpinSimResult {
  runs: number;
  perRound: { round: number; goal: number; goalRate: number; avgScore: number }[];
  avgTotal: number;
  p50Total: number;
  p90Total: number;
  allGoalsRate: number;
  ms: number;
}

/** Bot odigra N partija Spin Yamba sa ovim pravilima (isto kao `pnpm simulate`). */
export async function simulateSpinYamb(rulesInput: unknown, runs = 300): Promise<SpinSimResult> {
  const rules = SpinYambRulesSchema.parse(rulesInput);
  const t0 = Date.now();
  const n = Math.min(2000, Math.max(10, Math.round(runs)));
  const res = Array.from({ length: n }, (_, i) => playSpinYamb(rules, `admin-sim-${i}`).result);
  const perRound = Array.from({ length: rules.rounds.count }, (_, r) => {
    const rs = res.map((x) => x.rounds[r]).filter((x) => x !== undefined);
    return { round: r + 1, goal: rs[0]?.goal ?? 0, goalRate: avg(rs.map((x) => (x.goalReached ? 1 : 0))), avgScore: avg(rs.map((x) => x.score)) };
  });
  const totals = res.map((x) => x.totalScore);
  return {
    runs: n,
    perRound,
    avgTotal: avg(totals),
    p50Total: quantile(totals, 0.5),
    p90Total: quantile(totals, 0.9),
    allGoalsRate: avg(res.map((x) => (x.goalsReached === rules.rounds.count ? 1 : 0))),
    ms: Date.now() - t0,
  };
}

export interface PeaksSimResult {
  runs: number;
  winRate: number;
  avgScore: number;
  p50Score: number;
  p90Score: number;
  avgMaxStreak: number;
  endReasons: Record<string, number>;
  /** prijedlog pragova zvjezdica: 1★ ≈ p25, 2★ ≈ p50, 3★ ≈ p90 */
  suggestedStars: [number, number, number];
  ms: number;
}

/** Bot (5 % pogrešnih dodira) odigra N partija nivoa sa ovim pravilima. */
export async function simulatePeaks(rulesInput: unknown, layoutInput: unknown, runs = 200): Promise<PeaksSimResult> {
  const rules = PeaksRulesSchema.parse(rulesInput);
  const layout = PeaksLayoutSchema.parse(layoutInput);
  const t0 = Date.now();
  const n = Math.min(1000, Math.max(10, Math.round(runs)));
  const res = Array.from({ length: n }, (_, i) => playPeaks(rules, layout, `admin-sim-${layout.id}-${i}`, { mistakeRate: 0.05 }).result);
  const scores = res.map((r) => r.score);
  const endReasons: Record<string, number> = {};
  for (const r of res) endReasons[r.endReason] = (endReasons[r.endReason] ?? 0) + 1;
  const round100 = (x: number) => Math.round(x / 100) * 100;
  return {
    runs: n,
    winRate: avg(res.map((r) => (r.cleared ? 1 : 0))),
    avgScore: avg(scores),
    p50Score: quantile(scores, 0.5),
    p90Score: quantile(scores, 0.9),
    avgMaxStreak: avg(res.map((r) => r.maxStreak)),
    endReasons,
    suggestedStars: [round100(quantile(scores, 0.25)), round100(quantile(scores, 0.5)), round100(quantile(scores, 0.9))],
    ms: Date.now() - t0,
  };
}

export interface FreeCellSimResult {
  runs: number;
  solveRate: number;
  avgScore: number;
  p50Score: number;
  p90Score: number;
  avgHomeCards: number;
  ms: number;
}

/** Bot (pretraga rješenja, pa pohlepno) odigra N FreeCell partija; ~0,4 s po partiji, pa je limit niži. */
export async function simulateFreeCell(rulesInput: unknown, runs = 200): Promise<FreeCellSimResult> {
  const rules = FreeCellRulesSchema.parse(rulesInput);
  const t0 = Date.now();
  const n = Math.min(200, Math.max(10, Math.round(runs)));
  const res = Array.from({ length: n }, (_, i) => playFreeCell(rules, `admin-sim-${i}`).result);
  const scores = res.map((r) => r.score);
  return {
    runs: n,
    solveRate: avg(res.map((r) => (r.solved ? 1 : 0))),
    avgScore: avg(scores),
    p50Score: quantile(scores, 0.5),
    p90Score: quantile(scores, 0.9),
    avgHomeCards: avg(res.map((r) => r.homeCards)),
    ms: Date.now() - t0,
  };
}

export interface KockiceSimResult {
  runs: number;
  targetRate: number;
  avgScore: number;
  p50Score: number;
  p90Score: number;
  avgBusts: number;
  ms: number;
}

/** Bot (upiše na 350+ bodova poteza) odigra N partija Kockica: koliko često dostigne cilj i prosjek bodova. */
export async function simulateKockice(rulesInput: unknown, runs = 300): Promise<KockiceSimResult> {
  const rules = KockiceRulesSchema.parse(rulesInput);
  const t0 = Date.now();
  const n = Math.min(2000, Math.max(10, Math.round(runs)));
  const res = Array.from({ length: n }, (_, i) => playKockice(rules, `admin-sim-${i}`).result);
  const scores = res.map((r) => r.score);
  return {
    runs: n,
    targetRate: avg(res.map((r) => (r.targetReached ? 1 : 0))),
    avgScore: avg(scores),
    p50Score: quantile(scores, 0.5),
    p90Score: quantile(scores, 0.9),
    avgBusts: avg(res.map((r) => r.busts)),
    ms: Date.now() - t0,
  };
}

export interface SpiderSimResult {
  runs: number;
  solveRate: number;
  avgRuns: number;
  avgScore: number;
  p50Score: number;
  p90Score: number;
  ms: number;
}

/** Pohlepni bot odigra N partija Spidera (rješavanje bota je donja granica za ljude). */
export async function simulateSpider(rulesInput: unknown, runs = 100): Promise<SpiderSimResult> {
  const rules = SpiderRulesSchema.parse(rulesInput);
  const t0 = Date.now();
  const n = Math.min(300, Math.max(5, Math.round(runs)));
  const res = Array.from({ length: n }, (_, i) => playSpider(rules, `admin-sim-${i}`).result);
  const scores = res.map((r) => r.score);
  return {
    runs: n,
    solveRate: avg(res.map((r) => (r.solved ? 1 : 0))),
    avgRuns: avg(res.map((r) => r.runs)),
    avgScore: avg(scores),
    p50Score: quantile(scores, 0.5),
    p90Score: quantile(scores, 0.9),
    ms: Date.now() - t0,
  };
}

// ─────────────────────────── kampanje (PLAN A8.4) ───────────────────────────

export interface LevelSuggestion {
  /** uslov pobjede kad nije zadani za igru */
  win?: { metric: string; op: 'gte' | 'lte' | 'eq'; value: number }[];
  goals: { metric: string; op: 'gte' | 'lte' | 'eq'; value: number }[];
  summary: string[];
  ms: number;
}

/**
 * "Simuliraj" na nivou kampanje: pravila kampanje igre + izmjena nivoa, bot odigra nivo i predloži ciljeve
 * (iste funkcije kao `pnpm gen:campaign`, pa su prijedlozi isti kao za generisane nivoe).
 */
/** Iks-oks zadatak (početna pozicija): najmanji broj poteza za sigurnu pobjedu protiv najboljeg odgovora (do 4). */
function tictacPuzzleMoves(rules: TictacRules): number | undefined {
  let s = TictacEngine.createGame({ rules, seed: 'admin-puzzle', setup: { colors: [0, 1] } });
  const r = TictacEngine.applyAction(s, { type: 'start', at: 0 });
  if (!r.ok) return undefined;
  s = r.state;
  for (let n = 1; n <= 4; n++) if (tictacForcedWin(s, n)) return n;
  return undefined;
}

export async function suggestLevelGoals(game: string, rulesInput: unknown, level: { id: string; seed?: string }, layoutInput?: unknown): Promise<LevelSuggestion> {
  const t0 = Date.now();
  let s: { win?: LevelSuggestion['win']; goals: LevelSuggestion['goals']; summary: string[] };
  if (game === 'peaks' || game === 'mahjong') s = suggestPeaksGoals(PeaksRulesSchema.parse(rulesInput), PeaksLayoutSchema.parse(layoutInput), 200, `admin-${level.id}`);
  else if (game === 'freecell') s = suggestFreeCellGoals(FreeCellRulesSchema.parse(rulesInput), level.seed ?? 'admin');
  else if (game === 'spider') s = suggestSpiderGoals(SpiderRulesSchema.parse(rulesInput), level.seed ?? 'admin');
  else if (game === 'kockice') s = suggestKockiceGoals(KockiceRulesSchema.parse(rulesInput), 200, `admin-${level.id}`);
  else if (game === 'blocks') s = suggestBlocksGoals(BlocksRulesSchema.parse(rulesInput), 40, `admin-${level.id}`);
  else if (game === 'blockfit') s = suggestBlockFitGoals(withBoosters(BlockFitRulesSchema.parse(rulesInput), 'campaign'), 40, `admin-${level.id}`);
  else if (game === 'hexa') s = suggestHexaGoals(withBoosters(HexaRulesSchema.parse(rulesInput), 'campaign'), 30, `admin-${level.id}`);
  else if (game === 'ludo') s = suggestLudoGoals(LudoRulesSchema.parse(rulesInput), 40, `admin-${level.id}`);
  else if (game === 'five') s = suggestFiveGoals(FiveRulesSchema.parse(rulesInput), 24, `admin-${level.id}`);
  else if (game === 'tictac') {
    const tr = TictacRulesSchema.parse(rulesInput);
    s = suggestTictacGoals(tr, 16, `admin-${level.id}`, tr.preset.length ? tictacPuzzleMoves(tr) : undefined);
  }
  else s = suggestSpinYambGoals(SpinYambRulesSchema.parse(rulesInput), 200, `admin-${level.id}`);
  return { ...(s.win ? { win: s.win } : {}), goals: s.goals, summary: s.summary, ms: Date.now() - t0 };
}
