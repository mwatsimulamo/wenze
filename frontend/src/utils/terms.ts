import { formatFC } from './currencyConverter';

export type Payment = 'cash' | 'mobile_money' | 'crypto';

/** Ce que le vendeur accepte. « payments » vide sur une annonce : elle suit la boutique. */
export interface Terms {
  payments: Payment[] | null;
  delivery: boolean;
  /** 0 : gratuite. Vide : prix à convenir. */
  delivery_fee_fc: number | null;
  delivery_area: string | null;
}

export const PAYMENTS: { id: Payment; name: string; by: string; how: string }[] = [
  { id: 'cash', name: 'Cash', by: 'en cash', how: 'Contrôlez le produit, puis comptez l’argent avec le vendeur.' },
  { id: 'mobile_money', name: 'Mobile money', by: 'par mobile money', how: 'Contrôlez le produit, puis demandez le numéro. Vérifiez le nom affiché avant de valider.' },
  { id: 'crypto', name: 'Crypto', by: 'en crypto', how: 'Choisissez ensemble la monnaie et le réseau. Envoyez après le contrôle : un envoi ne s’annule pas.' },
];

export const DEFAULT_TERMS: Terms = { payments: ['cash', 'mobile_money'], delivery: false, delivery_fee_fc: null, delivery_area: null };

export const TERMS_COLUMNS = ', payments, delivery, delivery_fee_fc, delivery_area';

// Les colonnes n'existent pas tant que add_payment_and_delivery.sql n'a pas été exécuté.
let ready = true;
export const termsReady = () => ready;

/** Lit avec les colonnes de paiement et de livraison, ou sans elles si la base ne les a pas encore. */
export const selectWithTerms = async <T extends { error: { code?: string } | null }>(columns: string, run: (columns: string) => PromiseLike<T>): Promise<T> => {
  if (ready) {
    const result = await run(columns + TERMS_COLUMNS);
    if (result.error?.code !== '42703') return result;
    ready = false;
  }
  return run(columns);
};

const NOT_DELIVERED = ['service', 'real_estate'];
export const canDeliver = (category: string) => !NOT_DELIVERED.includes(category);

/** Conditions d'une annonce : les siennes, sinon celles de la boutique. Null si le vendeur n'a rien indiqué. */
export const termsOf = (listing: Partial<Terms> & { category: string }, shop: Partial<Terms> | null | undefined): Terms | null => {
  const source = listing.payments?.length ? listing : shop?.payments?.length ? shop : null;
  if (!source) return null;
  return {
    payments: PAYMENTS.map(({ id }) => id).filter((id) => source.payments!.includes(id)),
    delivery: Boolean(source.delivery) && canDeliver(listing.category),
    delivery_fee_fc: source.delivery_fee_fc ?? null,
    delivery_area: source.delivery_area ?? null,
  };
};

export const paymentNames = (terms: Terms): string => PAYMENTS.filter(({ id }) => terms.payments?.includes(id)).map(({ name }) => name).join(', ');

export const deliveryPrice = ({ delivery_fee_fc: fee }: Terms): string =>
  fee === null ? 'prix à convenir' : fee === 0 ? 'gratuite' : `${formatFC(fee)} FC`;

export const deliveryLabel = (terms: Terms): string =>
  terms.delivery ? [`Livraison : ${deliveryPrice(terms)}`, terms.delivery_area].filter(Boolean).join('. ') : 'Pas de livraison';

/** Phrase ajoutée au message de l'acheteur. */
export const choiceText = (payment: Payment | null, delivery: boolean): string => {
  const by = PAYMENTS.find(({ id }) => id === payment)?.by;
  if (!by) return delivery ? 'Je voudrais être livré(e).' : '';
  return `Je préfère payer ${by}, ${delivery ? 'avec livraison' : 'et venir chercher le produit'}.`;
};
