import { AdminListing } from './moderation';
import { isDemo, listingPriceFC } from './listings';

export interface Suspicion { listing: AdminListing; reasons: string[] }

const letters = (text: string | null | undefined) => (text ?? '').match(/\p{L}/gu) ?? [];
const plain = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Annonces qui ressemblent à un essai ou à une erreur. Une aide pour l'œil de l'admin : rien n'est masqué tout seul. */
export const findSuspicious = (listings: AdminListing[]): Suspicion[] => {
  const real = listings.filter((listing) => !isDemo(listing));
  const copies = new Map<string, number>();
  const keyOf = (listing: AdminListing) => `${listing.seller_id} ${plain(listing.title)} ${Math.round(listingPriceFC(listing))}`;
  real.forEach((listing) => copies.set(keyOf(listing), (copies.get(keyOf(listing)) ?? 0) + 1));

  return real.map((listing) => {
    const reasons: string[] = [];
    const words = letters(listing.description).map((letter) => letter.toLowerCase());
    if (letters(listing.title).length < 3) reasons.push('Titre sans vrai mot');
    // « ccccccc » ou « m » n'explique rien à l'acheteur.
    if (words.length > 0 && new Set(words).size === 1) reasons.push('Description sans contenu');
    if (listingPriceFC(listing) < 500) reasons.push('Prix presque nul');
    if (!listing.image_url) reasons.push('Pas de photo');
    if (copies.get(keyOf(listing))! > 1) reasons.push('Publiée deux fois');
    return { listing, reasons };
  }).filter(({ reasons }) => reasons.length > 0).sort((a, b) => b.reasons.length - a.reasons.length);
};

export interface Advice { title: string; text: string; to?: string; link?: string }

/** Ce qui freine le marché aujourd'hui, du plus utile au moins utile. */
export const marketAdvice = (listings: AdminListing[], shops: { visited_at: string | null; market?: string | null }[]): Advice[] => {
  const real = listings.filter((listing) => !isDemo(listing));
  const advice: Advice[] = [];
  const silent = real.filter((listing) => !listing.contact_whatsapp).length;
  if (real.length && silent / real.length >= 0.3) advice.push({
    title: silent === real.length ? 'Aucune annonce n’a de numéro WhatsApp' : `${silent} annonces sur ${real.length} n’ont pas de numéro WhatsApp`,
    text: 'Les acheteurs ne peuvent pas écrire directement au vendeur. Demandez aux vendeurs d’ajouter leur numéro.',
  });
  const sellers = new Map<string, number>();
  real.forEach(({ seller_id }) => sellers.set(seller_id, (sellers.get(seller_id) ?? 0) + 1));
  const top = Math.max(0, ...sellers.values());
  if (real.length >= 10 && top / real.length >= 0.35) advice.push({
    title: `Un seul vendeur publie ${top} annonces sur ${real.length}`,
    text: 'Le marché paraît plus vivant avec plusieurs vendeurs. Invitez-en d’autres dans vos groupes WhatsApp.',
  });
  const week = Date.now() - 7 * 86_400_000;
  if (!real.some(({ created_at }) => new Date(created_at).getTime() > week)) advice.push({
    title: 'Aucune nouvelle annonce depuis 7 jours', text: 'Relancez vos vendeurs : les acheteurs reviennent quand il y a du nouveau.',
  });
  const waiting = shops.filter(({ visited_at }) => !visited_at).length;
  if (waiting) advice.push({
    title: waiting > 1 ? `${waiting} boutiques attendent une visite` : 'Une boutique attend une visite',
    text: 'Le badge « visitée » rassure les acheteurs.', to: '/admin/boutiques', link: 'Voir les boutiques',
  });
  return advice;
};

const KEY = 'uhakika-annonces-normales';
/** Annonces que l'admin a déjà jugées normales, sur cet appareil. */
export const readNormal = (): string[] => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(saved) ? saved.filter((id) => typeof id === 'string') : [];
  } catch { return []; }
};
export const markNormal = (id: string): string[] => {
  const next = [...new Set([...readNormal(), id])].slice(-500);
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* Stockage refusé : l'annonce reviendra à la prochaine visite. */ }
  return next;
};
