import { useId } from 'react';
import { Store, Truck } from 'lucide-react';
import { deliveryPrice, Payment, PAYMENTS, Terms } from '../../utils/terms';
import { choiceClass, PAYMENT_ICONS } from './TermsFields';

/** L'acheteur choisit comment payer et recevoir. Son choix part dans son message au vendeur. */
const DealChoice = ({ terms, payment, onPayment, delivery, onDelivery, address, withPickup, many = false }: {
  terms: Terms; payment: Payment; onPayment: (value: Payment) => void; delivery: boolean; onDelivery: (value: boolean) => void; address?: string; withPickup: boolean; many?: boolean;
}) => {
  // Le panier affiche un choix par boutique : chaque groupe doit avoir son nom.
  const group = useId();
  return (
  <div className="mt-5 grid gap-5">
    <fieldset>
      <legend className="font-semibold">Comment voulez-vous payer ?</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {PAYMENTS.filter(({ id }) => terms.payments?.includes(id)).map(({ id, name }) => {
          const Icon = PAYMENT_ICONS[id];
          return (
            <label key={id} className={choiceClass(payment === id)}>
              <input type="radio" name={`paiement${group}`} checked={payment === id} onChange={() => onPayment(id)} className="sr-only" />
              <Icon className="h-5 w-5" aria-hidden="true" />{name}
            </label>
          );
        })}
      </div>
      <p aria-live="polite" className="mt-2 text-gris">{PAYMENTS.find(({ id }) => id === payment)?.how}</p>
    </fieldset>
    {withPickup && (
      <fieldset>
        <legend className="font-semibold">Comment recevoir {many ? 'les produits' : 'le produit'} ?</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          <label className={choiceClass(!delivery)}>
            <input type="radio" name={`reception${group}`} checked={!delivery} onChange={() => onDelivery(false)} className="sr-only" />
            <Store className="h-5 w-5" aria-hidden="true" />{many ? 'Aller les voir' : 'Aller le voir'}
          </label>
          {terms.delivery && (
            <label className={choiceClass(delivery)}>
              <input type="radio" name={`reception${group}`} checked={delivery} onChange={() => onDelivery(true)} className="sr-only" />
              <Truck className="h-5 w-5" aria-hidden="true" />Livraison, {deliveryPrice(terms)}
            </label>
          )}
        </div>
        <p aria-live="polite" className="mt-2 text-gris">
          {delivery
            ? `Ouvrez et contrôlez ${many ? 'les produits' : 'le produit'} à l’arrivée, puis payez.${terms.delivery_area ? ` Zone livrée : ${terms.delivery_area}.` : ''}`
            : address ? `Sur place : ${address}.` : 'Convenez d’un lieu public, en journée.'}
        </p>
      </fieldset>
    )}
  </div>
  );
};

export default DealChoice;
