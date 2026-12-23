import { supabase } from '../lib/supabase';
import { Listing, listingPrice, whatsAppNumber } from './listings';
import { hasColumns, selectWith, withColumns } from './columns';
import { Place } from './places';
import { Terms, termsReady } from './terms';

export interface WhatsAppGroup { name: string; url: string }

export interface ShopFields extends Terms, Place {
  name: string;
  description: string | null;
  logo_url: string | null;
  cover_url?: string | null;
  addresses: string[];
  phones: string[];
  whatsapp: string | null;
  email: string | null;
  whatsapp_groups: WhatsAppGroup[];
  hours: string | null;
}

export interface Shop extends ShopFields {
  id: string;
  owner_id: string;
  slug: string;
  visited_at: string | null;
}

const COLUMNS =
  'id, owner_id, slug, name, description, logo_url, addresses, phones, whatsapp, email, whatsapp_groups, hours, visited_at';

/** Clé des boutiques gardées en mémoire (voir liveData). */
export const SHOPS_KEY = 'boutiques';
export const shopOfKey = (ownerId: string) => `boutique-de-${ownerId}`;

// La table n'existe pas tant que create_shops.sql n'a pas été exécuté : le reste du site doit marcher sans elle.
const isMissingTable = (error: { code?: string }) => error.code === 'PGRST205' || error.code === '42P01';

export const fetchShops = async (): Promise<Shop[]> => {
  const { data, error } = await selectWith(COLUMNS, ['terms', 'place', 'cover'], (columns) => supabase.from('shops').select(columns).order('created_at', { ascending: false }).limit(200));
  if (error && !isMissingTable(error)) throw error;
  return (data ?? []) as unknown as Shop[];
};

const fetchOne = async (column: 'slug' | 'owner_id', value: string): Promise<Shop | null> => {
  const { data, error } = await selectWith(COLUMNS, ['terms', 'place', 'cover'], (columns) => supabase.from('shops').select(columns).eq(column, value).maybeSingle());
  if (error && !isMissingTable(error)) throw error;
  return (data ?? null) as unknown as Shop | null;
};
export const fetchShop = (slug: string) => fetchOne('slug', slug);
export const fetchShopOf = (ownerId: string) => fetchOne('owner_id', ownerId);

export const slugify = (name: string): string =>
  name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/gi, 'oe').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').slice(0, 44).replace(/^-+|-+$/g, '');

/** Garde seulement le lien d'invitation, sans ce que WhatsApp ajoute derrière. Null si ce n'en est pas un. */
export const cleanGroupUrl = (text: string): string | null => {
  const chat = text.match(/^\s*(?:https?:\/\/)?chat\.whatsapp\.com\/(?:invite\/)?([A-Za-z0-9]+)\/?(?:\?\S*)?\s*$/);
  if (chat) return `https://chat.whatsapp.com/${chat[1]}`;
  const channel = text.match(/^\s*(?:https?:\/\/)?(?:www\.)?whatsapp\.com\/channel\/([A-Za-z0-9]+)\/?(?:\?\S*)?\s*$/);
  return channel ? `https://whatsapp.com/channel/${channel[1]}` : null;
};

/** Ouvre la boutique, ou enregistre les changements si elle existe déjà. */
export const saveShop = async (all: ShopFields, existing: Shop | null): Promise<Shop> => {
  const { payments, delivery, delivery_fee_fc, delivery_area, market, lat, lng, cover_url, ...basics } = all;
  const fields = {
    ...basics,
    ...(termsReady() && { payments, delivery, delivery_fee_fc, delivery_area }),
    ...(hasColumns('place') && { market, lat, lng }),
    ...(hasColumns('cover') && { cover_url }),
  };
  const columns = withColumns(COLUMNS, 'terms', 'place', 'cover');
  if (existing) {
    const { data, error } = await supabase.from('shops').update(fields).eq('id', existing.id).select(columns).single();
    if (error) throw error;
    return data as unknown as Shop;
  }
  const base = slugify(all.name);
  const root = base.length >= 3 ? base : `boutique-${base}`.replace(/-$/, '');
  for (let attempt = 1; ; attempt += 1) {
    const slug = attempt === 1 ? root : `${root}-${attempt}`;
    const { data, error } = await supabase.from('shops').insert([{ ...fields, slug }]).select(columns).single();
    if (!error) return data as unknown as Shop;
    // Deux boutiques peuvent porter le même nom : la suivante reçoit un numéro.
    if (error.code !== '23505' || !error.message.includes('slug') || attempt >= 20) throw error;
  }
};

export const setShopVisited = async (id: string, visited: boolean) => {
  const { error } = await supabase.rpc('set_shop_visited', { p_shop_id: id, p_visited: visited });
  if (error) throw error;
};

export const shopUrl = (shop: Shop): string => `${window.location.origin}/boutique/${shop.slug}`;

export const shopWhatsAppUrl = (shop: Shop): string | null => {
  const number = whatsAppNumber(shop.whatsapp);
  return number ? `https://wa.me/${number}?text=${encodeURIComponent(`Bonjour, je viens de voir votre boutique ${shop.name} sur Uhakika.`)}` : null;
};

/** Message prêt pour un groupe : la boutique d'abord, car WhatsApp montre l'aperçu du premier lien. */
export const shopMessage = (shop: Shop, listings: Listing[]): string => [
  `*${shop.name}*`,
  shop.addresses[0],
  shopUrl(shop),
  ...listings.slice(0, 6).map((listing) => `\n${listing.title}, ${listingPrice(listing)}\n${window.location.origin}/annonces/${listing.id}`),
].filter(Boolean).join('\n');
