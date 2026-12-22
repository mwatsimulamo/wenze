import { supabase } from '../lib/supabase';
import { convertADAToFC, formatFC } from './currencyConverter';
import { getWZPTotal } from './getWZPTotal';
import { fetchSellerListings, Listing } from './listings';

interface Person { full_name: string | null; avatar_url: string | null }

export interface Order {
  id: string;
  buyer_id: string;
  seller_id: string;
  status: string;
  amount_ada: number;
  created_at: string;
  order_mode: string | null;
  proposed_price: number | null;
  final_price: number | null;
  escrow_status: string | null;
  products: { title: string; image_url: string | null } | null;
  buyer: Person | null;
  seller: Person | null;
}

export const fetchOrders = async (userId: string): Promise<Order[]> => {
  const { data, error } = await supabase
    .from('orders')
    .select('id, buyer_id, seller_id, status, amount_ada, created_at, order_mode, proposed_price, final_price, escrow_status, products:product_id(title, image_url), buyer:buyer_id(full_name, avatar_url), seller:seller_id(full_name, avatar_url)')
    .or(`buyer_id.eq.${userId},seller_id.eq.${userId}`)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data as unknown as Order[];
};

export const ordersKey = (userId: string) => `commandes:${userId}`;
export const accountKey = (userId: string) => `compte:${userId}`;

export interface Account { orders: Order[]; listings: Listing[]; points: number; name: string | null }

export const fetchAccount = async (userId: string): Promise<Account> => {
  const [orders, listings, points, profile] = await Promise.all([
    fetchOrders(userId),
    fetchSellerListings(userId),
    getWZPTotal(userId),
    supabase.from('profiles').select('full_name').eq('id', userId).maybeSingle(),
  ]);
  return { orders, listings, points, name: profile.data?.full_name ?? null };
};

// Le prix est enregistré en ADA : sa valeur en francs suit le taux du jour.
export const orderPrice = (order: Order): string => `environ ${formatFC(convertADAToFC(order.amount_ada || 0))} FC`;

export const orderStatus = (order: Order): string => {
  switch (order.status) {
    case 'pending': return order.order_mode === 'negotiation' && order.final_price ? 'Prix accepté' : 'En attente';
    case 'escrow_web2': return 'Fonds bloqués';
    case 'shipped': return 'Confirmée';
    case 'completed': return 'Terminée';
    case 'cancelled': return 'Annulée';
    case 'disputed': return 'Litige';
    default: return order.status;
  }
};

/** Ce que cette personne doit faire maintenant sur une commande, ou null si c'est à l'autre d'agir. */
export const nextAction = (order: Order, userId: string): string | null => {
  const selling = order.seller_id === userId;
  if (order.escrow_status === 'cancelled') return null;
  if (order.status === 'pending' && order.order_mode === 'negotiation') {
    if (order.final_price) return selling ? null : 'Prix accepté : rencontrez le vendeur';
    return selling ? 'Répondez à cette offre' : null;
  }
  if (selling && order.status === 'pending') return 'Répondez à cette commande';
  if (selling && order.status === 'escrow_web2') return 'Fonds bloqués : remettez le produit';
  if (!selling && order.status === 'shipped') return 'Vérifiez le produit, puis confirmez';
  return null;
};

/** Ce qui manque à une annonce en ligne pour que les acheteurs répondent. */
export const listingAdvice = (listing: Listing): string | null => {
  if (listing.status !== 'available' || listing.hidden_at) return null;
  if (!listing.image_url) return 'Ajoutez une photo';
  if (!listing.contact_whatsapp) return 'Ajoutez votre numéro WhatsApp';
  return null;
};
