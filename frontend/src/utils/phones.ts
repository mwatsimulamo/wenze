import { supabase } from '../lib/supabase';
import { convertADAToFC, formatFC } from './currencyConverter';

export interface Phone {
  id: string;
  title: string;
  description: string | null;
  price_ada: number;
  price_fc: number | null;
  price_type: 'fixed' | 'negotiable' | null;
  image_url: string | null;
  condition: 'new' | 'used' | null;
  contact_whatsapp: string | null;
  category: string;
  status: string;
  seller_id: string;
  created_at: string;
  seller: { full_name: string | null; username: string | null } | null;
}

const PHONE_COLUMNS =
  'id, title, description, price_ada, price_fc, price_type, image_url, condition, contact_whatsapp, category, status, seller_id, created_at, seller:seller_id(full_name, username)';

// La base n'a pas encore de catégorie « téléphone » : on la déduit du titre.
const PHONE_WORDS =
  /iphone|samsung|galaxy|tecno|infinix|itel|redmi|xiaomi|huawei|oppo|vivo|nokia|pixel|oneplus|smartphone|t[ée]l[ée]phone|\bsimu\b/i;
const NOT_A_PHONE =
  /chargeur|c[âa]ble|coque|[ée]couteur|casque|ordinateur|laptop|macbook|\bpc\b|tablette|\bipad\b|\btab\b|\btv\b|t[ée]l[ée]vision|montre|watch|buds/i;

export const isPhone = (item: { category: string; title: string }): boolean =>
  item.category === 'electronics' && PHONE_WORDS.test(item.title) && !NOT_A_PHONE.test(item.title);

const normalize = (text: string) =>
  text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export const matchesSearch = (phone: Phone, query: string): boolean => {
  const text = normalize(`${phone.title} ${phone.description ?? ''}`);
  const compact = text.replace(/\s/g, '');
  return normalize(query).split(/\s+/).filter(Boolean).every((word) => text.includes(word) || compact.includes(word));
};

export const fetchPhones = async (): Promise<Phone[]> => {
  const { data, error } = await supabase
    .from('products')
    .select(PHONE_COLUMNS)
    .eq('category', 'electronics')
    .eq('status', 'available')
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) throw error;
  return (data as unknown as Phone[]).filter(isPhone);
};

export const fetchPhone = async (id: string): Promise<Phone | null> => {
  const { data, error } = await supabase.from('products').select(PHONE_COLUMNS).eq('id', id).maybeSingle();
  if (error) throw error;
  return data as unknown as Phone | null;
};

export const phonePrice = (phone: Phone): string =>
  `${formatFC(phone.price_fc || convertADAToFC(phone.price_ada))} FC`;

export const conditionLabel = (phone: Phone): string => (phone.condition === 'new' ? 'Neuf' : 'Occasion');

/** Lien WhatsApp vers le vendeur, ou null si son numéro est absent ou incomplet. */
export const sellerWhatsAppUrl = (phone: Phone, pageUrl: string): string | null => {
  // wa.me attend l'indicatif du pays : 0991234567 devient 243991234567.
  const number = (phone.contact_whatsapp ?? '').replace(/\D/g, '').replace(/^00/, '').replace(/^0(?=\d{9}$)/, '243');
  if (number.length < 11) return null;
  const text = `Bonjour, votre téléphone « ${phone.title} » à ${phonePrice(phone)} est-il encore disponible ? Je veux le voir et le vérifier avant de payer.\n${pageUrl}`;
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
};
