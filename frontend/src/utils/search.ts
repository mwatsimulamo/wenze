import { CATEGORIES, Category, categoryOf, guessCategory, normalize } from './categories';
import { detailText } from './details';
import { convertUSDToFC } from './currencyConverter';
import { Listing, listingPriceFC } from './listings';

export interface ParsedQuery {
  words: string[];
  min: number | null;
  max: number | null;
}

const STOP_WORDS = new Set(
  'je tu il un une des de du la le les l d au aux a en et ou pour avec sur chez mon ma mes cherche chercher veux voudrais acheter trouver goma fc francs franc prix marche natafuta nataka ya na wa kwa'.split(' '));

// Mots de même sens. Une recherche « viatu » trouve « Chaussure ».
const SYNONYMS = [
  'chaussure soulier basket sandale viatu kiatu',
  'babouche lipapa mapapa sandale',
  'chemise shati', 'pantalon suruali jean', 'chapeau casquette kofia', 'lunette miwani',
  'refrigerateur frigo friji congelateur', 'televiseur television tele tv', 'cuisiniere rechaud jiko',
  'ordinateur pc laptop kompyuta', 'telephone smartphone simu', 'montre watch saa',
  'voiture gari vehicule auto', 'moto pikipiki', 'velo baiskeli', 'maison nyumba', 'parcelle terrain kiwanja',
  'riz mchele', 'haricot maharagwe', 'farine unga', 'pomme viazi', 'sucre sukari', 'viande nyama', 'poisson samaki', 'banane ndizi',
  'savon sabuni', 'perruque cabelo meche',
].map((group) => group.split(' '));

// Mots qui désignent toute une catégorie, même si le titre ne les contient pas.
const WHOLE_CATEGORY: Record<string, string> = {
  telephone: 'telephones', smartphone: 'telephones', simu: 'telephones',
  ordinateur: 'ordinateurs', kompyuta: 'ordinateurs',
  habit: 'mode', vetement: 'mode', nguo: 'mode', mode: 'mode',
  electromenager: 'electromenager', nourriture: 'aliments', chakula: 'aliments', aliment: 'aliments', manger: 'aliments',
  beaute: 'beaute', immobilier: 'immobilier', service: 'services', electronique: 'electronique',
};

const singular = (word: string) => (word.length > 3 ? word.replace(/[sx]$/, '') : word);

const toAmount = (digits: string, unit?: string): number => {
  const value = Number(digits.replace(/[\s.,]/g, ''));
  return unit ? value * (unit.startsWith('mil') && unit.includes('ion') ? 1_000_000 : 1000) : value;
};

const AMOUNT = "(\\d[\\d\\s.,]*)\\s*(millions?|mille|k)?\\b\\s*(\\$|usd|dollars?)?";
const MAX_PRICE = new RegExp(`(?:moins de|moins cher que|maximum|max|jusqu.?a|chini ya|<)\\s*${AMOUNT}`);
const MIN_PRICE = new RegExp(`(?:plus de|minimum|min|a partir de|zaidi ya|>)\\s*${AMOUNT}`);

/** « viatu moins de 50 000 » : le mot « viatu » et un prix maximum de 50 000 FC. */
export const parseQuery = (query: string): ParsedQuery => {
  let text = normalize(query);
  const take = (pattern: RegExp): number | null => {
    const found = text.match(pattern);
    if (!found) return null;
    text = text.replace(found[0], ' ');
    const amount = toAmount(found[1], found[2]);
    return (found[3] ? convertUSDToFC(amount) : amount) || null;
  };
  const max = take(MAX_PRICE);
  const min = take(MIN_PRICE);
  const words = text.split(/[^\p{L}\p{N}-]+/u).filter((word) => word && !STOP_WORDS.has(word)).map(singular);
  return { words, min, max };
};

/** Nombre de fautes entre deux mots, arrêté dès qu'il dépasse la limite. */
const withinTypos = (a: string, b: string, limit: number): boolean => {
  if (Math.abs(a.length - b.length) > limit) return false;
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(previous[j] + 1, row[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    if (Math.min(...row) > limit) return false;
    previous = row;
  }
  return previous[b.length] <= limit;
};

const wordMatches = (word: string, listing: Listing): boolean => {
  if (WHOLE_CATEGORY[word] && categoryOf(listing).id === WHOLE_CATEGORY[word]) return true;
  const title = normalize(listing.title);
  const text = `${title} ${normalize(listing.description ?? '')} ${normalize(listing.place?.market ?? '')} ${normalize(detailText(listing))}`;
  const tokens = text.split(/[^\p{L}\p{N}-]+/u).map(singular);
  // Un mot court comme « pc » ou « tv » doit être entier ; un mot plus long peut être un début de mot.
  const contains = (term: string) =>
    term.length < 4 ? tokens.includes(term) || (/\d/.test(term) && title.replace(/\s/g, '').includes(term)) : text.includes(term);
  if (contains(word) || (word.length >= 2 && tokens.some((token) => token.startsWith(word)))) return true;
  if (SYNONYMS.some((group) => group.includes(word) && group.some(contains))) return true;
  const limit = word.length >= 8 ? 2 : word.length >= 5 ? 1 : 0;
  return limit > 0 && title.split(/[^\p{L}\p{N}-]+/u).some((token) => withinTypos(word, singular(token), limit));
};

const priceMatches = ({ min, max }: ParsedQuery, listing: Listing) => {
  const price = listingPriceFC(listing);
  return (min === null || price >= min) && (max === null || price <= max);
};

export const searchListings = (listings: Listing[], query: string): Listing[] => {
  const parsed = parseQuery(query);
  return listings.filter((listing) => priceMatches(parsed, listing) && parsed.words.every((word) => wordMatches(word, listing)));
};

/** Quand rien ne correspond : les annonces qui s'en approchent le plus. */
export const closestListings = (listings: Listing[], query: string, count = 4): Listing[] => {
  const { words } = parseQuery(query);
  const category = guessCategory(query);
  return listings
    .map((listing) => ({
      listing,
      score: words.filter((word) => wordMatches(word, listing)).length * 2 + Number(categoryOf(listing).id === category),
    }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, count)
    .map(({ listing }) => listing);
};

export const suggestCategories = (query: string): Category[] => {
  const { words } = parseQuery(query);
  if (words.length === 0) return [];
  const guessed = guessCategory(query) ?? WHOLE_CATEGORY[words[0]];
  return CATEGORIES.filter(({ id, name }) =>
    id === guessed || normalize(name).split(' ').some((part) => words[0].length >= 2 && part.startsWith(words[0]))).slice(0, 2);
};
