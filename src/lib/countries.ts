import countries from 'i18n-iso-countries';
import bs from 'i18n-iso-countries/langs/bs.json';
import en from 'i18n-iso-countries/langs/en.json';

/** Nazivi država (ISO 3166-1 alpha-2) na bosanskom i engleskom, i veza sa mapom (Natural Earth, PLAN A14.4). */

countries.registerLocale(bs);
countries.registerLocale(en);

export function countryName(code: string | null, lang: 'bs' | 'en' = 'bs') {
  if (!code) return lang === 'bs' ? 'Nepoznato' : 'Unknown';
  return countries.getName(code, lang, { select: 'official' }) ?? code;
}

/** Natural Earth oblici bez ISO broja → naša država (null = ne broji se). */
const NO_ID: Record<string, string | null> = { Kosovo: 'XK', 'N. Cyprus': 'CY', Somaliland: 'SO', 'Indian Ocean Ter.': null, 'Siachen Glacier': null };

/** Oblik sa mape (`id` = ISO broj kao "070") → alpha-2. */
export function alpha2OfFeature(id: string | number | undefined, name: string | undefined): string | null {
  if (id === undefined || id === null || id === '') return name ? (NO_ID[name] ?? null) : null;
  return countries.numericToAlpha2(String(id).padStart(3, '0')) ?? null;
}
