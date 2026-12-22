import { supabase } from '../lib/supabase';
import { accountKey } from './account';
import { hasColumns, selectWith } from './columns';
import { Listing, LISTINGS_KEY } from './listings';
import { forget } from './liveData';

type Change = Pick<Partial<Listing>, 'status' | 'quantity' | 'online_until'>;

export const quantityOf = (listing: Pick<Listing, 'quantity'>): number => listing.quantity ?? 1;

/** Demande à la base quelles colonnes facultatives elle connaît. Vrai si elle suit les quantités. */
export const STOCK_KEY = 'colonnes-stock';
export const checkStock = async (): Promise<boolean> => {
  const { error } = await selectWith('id', ['terms', 'stock', 'usd', 'place', 'details', 'moderation'], (columns) => supabase.from('products').select(columns).limit(1));
  if (error) throw error;
  return hasColumns('stock');
};

const daysLeft = (listing: Listing): number =>
  listing.online_until ? (new Date(listing.online_until).getTime() - Date.now()) / 86_400_000 : Infinity;
/** L'annonce a quitté les listes : le vendeur ne l'a pas confirmée depuis 30 jours. */
export const isExpired = (listing: Listing): boolean => listing.status === 'available' && daysLeft(listing) <= 0;
/** À confirmer par le vendeur, dès la dernière semaine. */
export const needsConfirmation = (listing: Listing): boolean => listing.status === 'available' && !listing.hidden_at && daysLeft(listing) <= 7;

// La base remplace cette date par « dans 30 jours » : il suffit qu'elle change.
const renewed = (): Change => (hasColumns('stock') ? { online_until: new Date().toISOString() } : {});

const save = async (listing: Listing, change: Change): Promise<Change> => {
  let request = supabase.from('products').update(change).eq('id', listing.id).eq('status', listing.status);
  // Un double clic, ou un autre téléphone, ne doit pas compter deux ventes.
  if (listing.quantity !== undefined) request = request.eq('quantity', listing.quantity);
  const { data, error } = await request.select('id');
  if (error) throw error;
  if (!data?.length) throw new Error('L’annonce a changé entre-temps');
  forget(LISTINGS_KEY);
  forget(accountKey(listing.seller_id));
  return change.online_until ? { ...change, online_until: new Date(Date.now() + 30 * 86_400_000).toISOString() } : change;
};

/** Retire les pièces vendues. À zéro, l'annonce quitte le marché. */
export const markSold = (listing: Listing, count = quantityOf(listing)): Promise<Change> => {
  const left = Math.max(0, quantityOf(listing) - count);
  if (left) return save(listing, { quantity: left, ...renewed() });
  return save(listing, { status: 'sold', ...(listing.quantity !== undefined && { quantity: 0 }) });
};

export const putBackOnSale = (listing: Listing): Promise<Change> =>
  save(listing, { status: 'available', ...(listing.quantity !== undefined && { quantity: Math.max(1, listing.quantity) }), ...renewed() });

export const confirmAvailable = (listing: Listing): Promise<Change> => save(listing, renewed());
