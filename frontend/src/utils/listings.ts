import { supabase } from '../lib/supabase';
import { categoryOf } from './categories';
import { hasColumns, selectWith } from './columns';
import { convertADAToFC, convertFCToADA, convertUSDToFC, formatFC, formatUSD } from './currencyConverter';
import { Details, FORMS, priceUnit } from './details';
import { load } from './liveData';
import { Place, placeOf } from './places';
import { fetchShops, SHOPS_KEY } from './shops';
import { Terms, termsOf } from './terms';

export interface Listing extends Partial<Terms>, Partial<Place> {
  id: string;
  title: string;
  description: string | null;
  price_ada: number;
  price_fc: number | null;
  /** Prix fixé en dollars. Vide : le prix est en francs. */
  price_usd?: number | null;
  price_type: 'fixed' | 'negotiable' | null;
  price_min: number | null;
  price_max: number | null;
  image_url: string | null;
  condition: 'new' | 'used' | null;
  size: string | null;
  shoe_number: string | null;
  contact_whatsapp: string | null;
  contact_email: string | null;
  category: string;
  status: string;
  seller_id: string;
  created_at: string;
  /** Pièces restantes. Absent si la base ne les connaît pas encore. */
  quantity?: number;
  /** Date à laquelle l'annonce quitte les listes si le vendeur ne la confirme pas. */
  online_until?: string;
  /** Conditions réelles, boutique comprise. Remplies par les listes. */
  terms?: Terms | null;
  place?: Place | null;
  /** Réponses aux questions de la catégorie. */
  details?: Details | null;
  /** Masquée par l'équipe du site. Seuls le vendeur, ses acheteurs et les admins la voient encore. */
  hidden_at?: string | null;
  hidden_reason?: string | null;
  review_requested_at?: string | null;
  seller: { full_name: string | null; username: string | null; avatar_url?: string | null } | null;
}

const COLUMNS =
  'id, title, description, price_ada, price_fc, price_type, price_min, price_max, image_url, condition, size, shoe_number, contact_whatsapp, contact_email, category, status, seller_id, created_at, seller:seller_id(full_name, username, avatar_url)';

/**
 * Annonce de démonstration : son titre commence par « Démo ». Elle seule peut être payée en ADA,
 * car les ADA de test n'ont aucune valeur et ne doivent jamais servir à obtenir un vrai produit.
 */
export const isDemo = (item: { title?: string | null }): boolean =>
  /^\s*d[ée]mo(nstration)?(?!\p{L})/iu.test(item.title ?? '');

const withShopTerms = async (request: PromiseLike<{ data: unknown; error: unknown }>): Promise<Listing[]> => {
  const [{ data, error }, shops] = await Promise.all([
    request,
    // Sans les boutiques, les annonces restent utiles.
    load(SHOPS_KEY, fetchShops).catch(() => []),
  ]);
  if (error) throw error;
  const shopOf = new Map(shops.map((shop) => [shop.owner_id, shop]));
  return (data as Listing[]).map((item) => ({ ...item, terms: termsOf(item, shopOf.get(item.seller_id)), place: placeOf(item, shopOf.get(item.seller_id)) }));
};

const fetchAvailable = async (): Promise<Listing[]> => {
  return withShopTerms(selectWith(COLUMNS, ['terms', 'stock', 'usd', 'place', 'details', 'moderation'], (columns) => {
    const request = supabase.from('products').select(columns).eq('status', 'available');
    // « now » est l'heure de la base, pas celle du téléphone. Les démonstrations n'expirent pas.
    return (hasColumns('stock') ? request.or('online_until.gt.now,title.ilike.d*mo*') : request)
      .order('created_at', { ascending: false })
      .limit(500);
  }));
};

/** Annonces précises, vendues comprises : pour le panier. */
export const fetchListingsById = (ids: string[]): Promise<Listing[]> =>
  withShopTerms(selectWith(COLUMNS, ['terms', 'stock', 'usd', 'place', 'details', 'moderation'], (columns) => supabase.from('products').select(columns).in('id', ids)));

export const fetchListings = async (): Promise<Listing[]> => (await fetchAvailable()).filter((item) => !isDemo(item) && !item.hidden_at);
/** Clé des annonces gardées en mémoire (voir liveData). */
export const LISTINGS_KEY = 'annonces';
export const fetchDemos = async (): Promise<Listing[]> => (await fetchAvailable()).filter(isDemo);

/** Toutes les annonces d'une personne, vendues comprises. */
export const fetchSellerListings = async (sellerId: string): Promise<Listing[]> => {
  const { data, error } = await selectWith(COLUMNS, ['stock', 'usd', 'details', 'moderation'], (columns) => supabase.from('products').select(columns).eq('seller_id', sellerId).order('created_at', { ascending: false }));
  if (error) throw error;
  return data as unknown as Listing[];
};

export const fetchListing = async (id: string): Promise<Listing | null> => {
  const { data, error } = await selectWith(COLUMNS, ['terms', 'stock', 'usd', 'place', 'details', 'moderation'], (columns) => supabase.from('products').select(columns).eq('id', id).maybeSingle());
  // 22P02 : l'adresse ne contient pas un identifiant valide.
  if (error && error.code !== '22P02') throw error;
  return (data ?? null) as unknown as Listing | null;
};

type Priced = Pick<Listing, 'price_fc' | 'price_ada' | 'price_usd' | 'price_type' | 'price_max' | 'details'>;

/** Prix demandé, en francs. Une ancienne annonce avec deux limites garde la plus haute : c'est celle qui se discute. */
export const listingPriceFC = (listing: Priced): number => {
  if (listing.price_usd) return convertUSDToFC(Number(listing.price_usd));
  return (listing.price_type === 'negotiable' && listing.price_max) || listing.price_fc || convertADAToFC(listing.price_ada);
};

/** Prix à afficher, avec son unité : « 300 $ par mois ». */
export const listingPrice = (listing: Priced): string =>
  [listing.price_usd ? `${formatUSD(Number(listing.price_usd))} $` : `${formatFC(listingPriceFC(listing))} FC`, priceUnit(listing)].filter(Boolean).join(' ');

export const conditionLabel = (listing: Listing): string | null =>
  !listing.condition || !FORMS[categoryOf(listing).id].condition ? null : listing.condition === 'new' ? 'Neuf' : 'Occasion';

/** Numéro au format wa.me, avec l'indicatif du pays : 0991234567 devient 243991234567. Null s'il est absent ou incomplet. */
export const whatsAppNumber = (text: string | null | undefined): string | null => {
  const number = (text ?? '').replace(/\D/g, '').replace(/^00/, '').replace(/^0(?=\d{9}$)/, '243');
  return number.length < 11 ? null : number;
};

/** Lien WhatsApp vers le vendeur, ou vers sa boutique si l'annonce n'a pas de numéro. */
export const sellerWhatsAppUrl = (listing: Listing, pageUrl: string, shopNumber?: string | null, choice = ''): string | null => {
  const number = whatsAppNumber(listing.contact_whatsapp) ?? whatsAppNumber(shopNumber);
  if (!number) return null;
  const text = `Bonjour, votre annonce « ${listing.title} » à ${listingPrice(listing)} est-elle encore disponible ? Je veux voir et vérifier avant de payer.${choice && ` ${choice}`}\n${pageUrl}`;
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
};

/** Envoie une proposition au vendeur et renvoie l'identifiant de la conversation. */
/** Le prix est dans la monnaie de l'annonce. */
export const sendOffer = async (listing: Listing, buyerId: string, price: number, choice = ''): Promise<string> => {
  const priceFC = listing.price_usd ? convertUSDToFC(price) : price;
  const priceADA = convertFCToADA(priceFC);
  const { data, error } = await supabase
    .from('orders')
    .insert([{
      buyer_id: buyerId,
      seller_id: listing.seller_id,
      product_id: listing.id,
      amount_ada: priceADA,
      proposed_price: priceADA,
      status: 'pending',
      order_mode: 'negotiation',
      escrow_status: null,
    }])
    .select('id')
    .single();
  if (error) throw error;

  const { error: messageError } = await supabase.from('messages').insert([{
    order_id: data.id,
    sender_id: buyerId,
    content: `Bonjour, je suis intéressé(e) par « ${listing.title} » à ${listing.price_usd ? `${formatUSD(price)} $` : `${formatFC(price)} FC`}. Je veux voir et vérifier avant de payer.${choice && ` ${choice}`}`,
  }]);
  if (messageError) console.error('Message non envoyé :', messageError);
  return data.id;
};

/** Autres annonces à montrer : même catégorie d'abord, puis prix le plus proche. */
export const similarListings = (listing: Listing, all: Listing[], count = 4): Listing[] => {
  const category = categoryOf(listing).id;
  const price = listingPriceFC(listing);
  const distance = (item: Listing) => Math.abs(Math.log((listingPriceFC(item) + 1) / (price + 1)));
  return all
    .filter((item) => item.id !== listing.id && item.title.trim().length >= 4)
    .sort((a, b) =>
      Number(categoryOf(b).id === category) - Number(categoryOf(a).id === category) || distance(a) - distance(b))
    .slice(0, count);
};
