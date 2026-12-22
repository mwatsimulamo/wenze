import { useSyncExternalStore } from 'react';
import { formatFC, formatUSD } from './currencyConverter';
import { Listing, listingPrice, listingPriceFC, whatsAppNumber } from './listings';
import { Payment, PAYMENTS, Terms } from './terms';

const KEY = 'uhakika-panier';
const MAX = 50;
/** Seuls l'annonce et le nombre sont gardés : prix et disponibilité sont relus à chaque ouverture. */
export interface CartLine { id: string; count: number }

const read = (): CartLine[] => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(saved) ? saved.filter((line) => typeof line?.id === 'string' && Number.isInteger(line.count) && line.count > 0) : [];
  } catch {
    return [];
  }
};

let lines = read();
const listeners = new Set<() => void>();
const publish = (next: CartLine[]) => {
  lines = next;
  listeners.forEach((listener) => listener());
};
// Un autre onglet a changé le panier.
const onStorage = (event: StorageEvent) => { if (event.key === KEY || event.key === null) publish(read()); };

const write = (next: CartLine[]) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Navigation privée ou stockage plein : le panier reste valable jusqu'à la fermeture de la page.
  }
  publish(next);
};

const subscribe = (listener: () => void) => {
  if (!listeners.size) window.addEventListener('storage', onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) window.removeEventListener('storage', onStorage);
  };
};

export const useCart = (): CartLine[] => useSyncExternalStore(subscribe, () => lines);

export const addToCart = (id: string) => {
  if (!lines.some((line) => line.id === id)) write([{ id, count: 1 }, ...lines].slice(0, MAX));
};
export const setCount = (id: string, count: number) => write(lines.map((line) => (line.id === id ? { id, count } : line)));
export const removeFromCart = (ids: string[]) => write(lines.filter((line) => !ids.includes(line.id)));

/** Conditions valables pour tous ces produits à la fois. Null si un vendeur n'a rien indiqué ou si rien n'est commun. */
export const commonTerms = (all: (Terms | null | undefined)[]): Terms | null => {
  if (!all.length || all.some((terms) => !terms?.payments?.length)) return null;
  const terms = all as Terms[];
  const payments = PAYMENTS.map(({ id }) => id).filter((id: Payment) => terms.every((one) => one.payments!.includes(id)));
  if (!payments.length) return null;
  const delivery = terms.every((one) => one.delivery);
  const fees = terms.map((one) => one.delivery_fee_fc);
  const areas = new Set(terms.map((one) => one.delivery_area));
  return {
    payments,
    delivery,
    // Une seule livraison pour la boutique : le prix le plus haut, ou à convenir si l'un n'est pas fixé.
    delivery_fee_fc: delivery && !fees.includes(null) ? Math.max(...(fees as number[])) : null,
    delivery_area: delivery && areas.size === 1 ? terms[0].delivery_area : null,
  };
};

export interface CartItem { listing: Listing; count: number }

const isOpenPrice = ({ listing }: CartItem) => listing.price_type === 'negotiable';

/** Total aux prix affichés, sans mélanger les monnaies. « open » : au moins un prix se discute. */
export const cartTotal = (items: CartItem[], deliveryFee: number | null = null) => {
  let fc = deliveryFee ?? 0;
  let usd = 0;
  items.forEach(({ listing, count }) => {
    if (listing.price_usd) usd += Number(listing.price_usd) * count;
    else fc += Math.round(listingPriceFC(listing)) * count;
  });
  return { text: [usd && `${formatUSD(Math.round(usd * 100) / 100)} $`, fc && `${formatFC(fc)} FC`].filter(Boolean).join(' + '), open: items.some(isOpenPrice) };
};

/** Un seul message par vendeur, avec la liste, le total et le choix de l'acheteur. */
export const cartMessage = (items: CartItem[], choice: string, deliveryFee: number | null, origin: string): string => {
  const { text, open } = cartTotal(items, deliveryFee);
  const notes = [deliveryFee ? `livraison ${formatFC(deliveryFee)} FC comprise` : '', open ? 'prix à discuter' : ''].filter(Boolean).join(', ');
  return [
    items.length > 1 ? 'Bonjour, ces produits sont-ils encore disponibles ?' : 'Bonjour, ce produit est-il encore disponible ?',
    ...items.map(({ listing, count }) => `\n${count} x ${listing.title}, ${listingPrice(listing)}\n${origin}/annonces/${listing.id}`),
    text ? `\nTotal : ${text}${notes && ` (${notes})`}` : '',
    `Je veux voir et vérifier avant de payer.${choice && ` ${choice}`}`,
  ].filter(Boolean).join('\n');
};

export const cartWhatsAppUrl = (number: string | null | undefined, message: string): string | null => {
  const clean = whatsAppNumber(number);
  return clean ? `https://wa.me/${clean}?text=${encodeURIComponent(message)}` : null;
};
