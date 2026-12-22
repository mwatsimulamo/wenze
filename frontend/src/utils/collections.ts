import { supabase } from '../lib/supabase';
import { Listing } from './listings';
import { Shop, slugify } from './shops';

export interface Collection { id: string; shop_id: string; slug: string; name: string; product_ids: string[] }

const COLUMNS = 'id, shop_id, slug, name, product_ids';
export const MAX_COLLECTIONS = 20;
export const collectionsKey = (shopId: string) => `collections-de-${shopId}`;

/** Collections d'une boutique. Null tant que add_stock_and_collections.sql n'a pas été exécuté. */
export const fetchCollections = async (shopId: string): Promise<Collection[] | null> => {
  const { data, error } = await supabase.from('collections').select(COLUMNS).eq('shop_id', shopId).order('created_at', { ascending: false });
  if (error && (error.code === 'PGRST205' || error.code === '42P01')) return null;
  if (error) throw error;
  return data as unknown as Collection[];
};

/** Produits encore en vente, dans l'ordre choisi. Ceux d'un autre vendeur sont ignorés. */
export const collectionListings = (collection: Collection, shopListings: Listing[]): Listing[] => {
  const byId = new Map(shopListings.map((listing) => [listing.id, listing]));
  return collection.product_ids.flatMap((id) => byId.get(id) ?? []);
};

export const saveCollection = async (shop: Shop, name: string, productIds: string[], existing: Collection | null): Promise<Collection> => {
  const fields = { name, product_ids: productIds };
  if (existing) {
    const { data, error } = await supabase.from('collections').update(fields).eq('id', existing.id).select(COLUMNS).single();
    if (error) throw error;
    return data as unknown as Collection;
  }
  const root = slugify(name) || 'collection';
  for (let attempt = 1; ; attempt += 1) {
    const slug = attempt === 1 ? root : `${root}-${attempt}`;
    const { data, error } = await supabase.from('collections').insert([{ ...fields, shop_id: shop.id, slug }]).select(COLUMNS).single();
    if (!error) return data as unknown as Collection;
    // Deux collections de même nom : la suivante reçoit un numéro.
    if (error.code !== '23505' || attempt >= 20) throw error;
  }
};

export const deleteCollection = async (id: string) => {
  const { data, error } = await supabase.from('collections').delete().eq('id', id).select('id');
  if (error) throw error;
  if (!data?.length) throw new Error('Collection introuvable');
};

export const collectionUrl = (shop: Shop, collection: Collection): string => `${window.location.origin}/boutique/${shop.slug}/${collection.slug}`;
export const collectionMessage = (shop: Shop, collection: Collection): string =>
  [`*${collection.name}*`, [shop.name, shop.addresses[0]].filter(Boolean).join(', '), collectionUrl(shop, collection)].join('\n');
