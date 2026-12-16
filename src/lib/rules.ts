import {
  PEAKS_DEFAULT_RULES,
  PeaksRulesSchema,
  SPINYAMB_MULTIPLAYER_RULES,
  SpinYambRulesSchema,
  FREECELL_DEFAULT_RULES,
  FreeCellRulesSchema,
  KOCKICE_DEFAULT_RULES,
  KockiceRulesSchema,
  SPIDER_DEFAULT_RULES,
  SpiderRulesSchema,
  BLOCKS_DEFAULT_RULES,
  BlocksRulesSchema,
  BLOCKFIT_DEFAULT_RULES,
  BlockFitRulesSchema,
  LUDO_DEFAULT_RULES,
  LudoRulesSchema,
  HEXA_DEFAULT_RULES,
  HexaRulesSchema,
  FIVE_DEFAULT_RULES,
  FiveRulesSchema,
  TICTAC_DEFAULT_RULES,
  TictacRulesSchema,
} from '@peakspin/rules-schema';
import { z } from 'zod';
import type { Issues, JsonSchema } from '@/components/schema-form';

export type GameId = 'peaks' | 'spinyamb' | 'freecell' | 'kockice' | 'spider' | 'blocks' | 'blockfit' | 'ludo' | 'hexa' | 'five' | 'tictac';

export const GAME_NAME: Record<GameId, string> = { peaks: 'Solitaire', spinyamb: 'Pickup', freecell: 'FreeCell', kockice: 'Kockice', spider: 'Spider', blocks: 'Blokovi', blockfit: 'Slagalica', ludo: 'Ne ljuti se', hexa: 'Saće', five: 'Pet u nizu', tictac: 'Iks-oks' };
export const MODES = ['campaign', 'quick', 'race', 'challenge', 'tournament'] as const;
export const MODE_NAME: Record<string, string> = { campaign: 'Kampanja', quick: 'Brza igra / solo', race: 'Utrka', challenge: 'Izazov', tournament: 'Turnir' };
/** načini Peaksa (layout.variant, PLAN A1.9) */
export const VARIANT_NAME: Record<string, string> = { tripeaks: 'TriPeaks', golf: 'Golf', pyramid: 'Piramida', mahjong: 'Mahjong' };

export const STATUS_NAME: Record<string, string> = { draft: 'Nacrt', published: 'Objavljeno', archived: 'Arhivirano' };

export const rulesSchema = (game: GameId) =>
  game === 'peaks' ? PeaksRulesSchema : game === 'freecell' ? FreeCellRulesSchema : game === 'kockice' ? KockiceRulesSchema : game === 'spider' ? SpiderRulesSchema : game === 'blocks' ? BlocksRulesSchema : game === 'blockfit' ? BlockFitRulesSchema : game === 'ludo' ? LudoRulesSchema : game === 'hexa' ? HexaRulesSchema : game === 'five' ? FiveRulesSchema : game === 'tictac' ? TictacRulesSchema : SpinYambRulesSchema;
export const defaultRules = (game: GameId) =>
  structuredClone(game === 'peaks' ? PEAKS_DEFAULT_RULES : game === 'freecell' ? FREECELL_DEFAULT_RULES : game === 'kockice' ? KOCKICE_DEFAULT_RULES : game === 'spider' ? SPIDER_DEFAULT_RULES : game === 'blocks' ? BLOCKS_DEFAULT_RULES : game === 'blockfit' ? BLOCKFIT_DEFAULT_RULES : game === 'ludo' ? LUDO_DEFAULT_RULES : game === 'hexa' ? HEXA_DEFAULT_RULES : game === 'five' ? FIVE_DEFAULT_RULES : game === 'tictac' ? TICTAC_DEFAULT_RULES : SPINYAMB_MULTIPLAYER_RULES);

/** Ista JSON Schema kao packages/docs/schema/*.rules.schema.json (pnpm gen:json), samo napravljena u letu. */
const cache = new Map<GameId, JsonSchema>();
export function jsonSchema(game: GameId): JsonSchema {
  if (!cache.has(game)) cache.set(game, z.toJSONSchema(rulesSchema(game), { unrepresentable: 'any', io: 'input' }) as JsonSchema);
  return cache.get(game)!;
}

/** Zod provjera pravila → greške po putanji polja (za prikaz uz polje i u listi). */
export function validateRules(game: GameId, rules: unknown): { ok: boolean; issues: Issues; list: { path: string; message: string }[] } {
  const r = rulesSchema(game).safeParse(rules);
  const issues: Issues = new Map();
  const list: { path: string; message: string }[] = [];
  if (!r.success) {
    for (const i of r.error.issues) {
      const key = i.path.join('.');
      issues.set(key, [...(issues.get(key) ?? []), i.message]);
      list.push({ path: key || '(pravila)', message: i.message });
    }
  }
  return { ok: r.success, issues, list };
}

/** Igre sa kampanjom (PLAN A8): Mahjong je posebna kampanja, a pravila uzima od Peaksa. */
export const CAMPAIGN_GAME_NAME: Record<string, string> = { peaks: 'Solitaire', mahjong: 'Mahjong', freecell: 'FreeCell', spider: 'Spider', kockice: 'Kockice', spinyamb: 'Pickup', blocks: 'Blokovi', blockfit: 'Slagalica', ludo: 'Ne ljuti se', hexa: 'Saće', five: 'Pet u nizu', tictac: 'Iks-oks' };
export const campaignEngine = (game: string): GameId => (game === 'mahjong' ? 'peaks' : (game as GameId));
