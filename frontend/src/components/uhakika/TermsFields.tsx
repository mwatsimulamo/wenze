import { Banknote, Coins, Smartphone, Truck } from 'lucide-react';
import { DEFAULT_TERMS, deliveryLabel, Payment, paymentNames, PAYMENTS, Terms } from '../../utils/terms';
import { TITLE } from './styles';

export const PAYMENT_ICONS = { cash: Banknote, mobile_money: Smartphone, crypto: Coins };

const CHOICE = 'inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-xl border-2 px-4 font-semibold focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-brique';
export const choiceClass = (chosen: boolean) => `${CHOICE} ${chosen ? 'border-basalte bg-basalte text-white dark:border-white dark:bg-white dark:text-basalte' : 'border-[#85817a]'}`;
const FIELD = 'mt-1.5 block min-h-[48px] w-full rounded-xl border-2 border-[#85817a] bg-transparent px-4 font-normal placeholder:text-[#85817a] focus:border-brique focus:outline-none';

/** Moyens de paiement et livraison, pour une boutique ou une annonce. */
const TermsFields = ({ value, onChange, delivery = true }: { value: Terms; onChange: (value: Terms) => void; delivery?: boolean }) => {
  const payments = value.payments ?? [];
  const toggle = (id: Payment) => onChange({ ...value, payments: payments.includes(id) ? payments.filter((other) => other !== id) : [...payments, id] });
  return (
    <div className="grid gap-6">
      <fieldset>
        <legend className="font-semibold">Comment peut-on vous payer ?</legend>
        <div className="mt-2 flex flex-wrap gap-2.5">
          {PAYMENTS.map(({ id, name }) => {
            const Icon = PAYMENT_ICONS[id];
            return (
              <label key={id} className={choiceClass(payments.includes(id))}>
                <input type="checkbox" checked={payments.includes(id)} onChange={() => toggle(id)} className="sr-only" />
                <Icon className="h-5 w-5" aria-hidden="true" />{name}
              </label>
            );
          })}
        </div>
        <p className="mt-2 text-[15px] opacity-80">L’acheteur vous paie directement, après avoir contrôlé le produit. Donnez votre numéro ou votre adresse crypto à ce moment-là.</p>
      </fieldset>
      {delivery && (
        <fieldset>
          <legend className="font-semibold">Pouvez-vous livrer ?</legend>
          <div className="mt-2 flex flex-wrap gap-2.5">
            {[false, true].map((answer) => (
              <label key={String(answer)} className={choiceClass(value.delivery === answer)}>
                <input type="radio" name="livraison" checked={value.delivery === answer} onChange={() => onChange({ ...value, delivery: answer })} className="sr-only" />
                {answer && <Truck className="h-5 w-5" aria-hidden="true" />}{answer ? 'Oui' : 'Non'}
              </label>
            ))}
          </div>
          {value.delivery && (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="block font-semibold">Prix de la livraison en FC
                <input type="number" inputMode="numeric" min={0} max={10000000} value={value.delivery_fee_fc ?? ''} onChange={(event) => onChange({ ...value, delivery_fee_fc: event.target.value === '' ? null : Math.max(0, Math.round(Number(event.target.value))) })} placeholder="3000" className={FIELD} />
                <span className="mt-1 block text-[15px] font-normal opacity-80">Vide : prix à convenir. 0 : gratuite.</span>
              </label>
              <label className="block font-semibold">Où livrez-vous ?
                <input value={value.delivery_area ?? ''} onChange={(event) => onChange({ ...value, delivery_area: event.target.value || null })} maxLength={120} placeholder="Himbi, Katindo, Virunga" className={FIELD} />
              </label>
            </div>
          )}
        </fieldset>
      )}
    </div>
  );
};

export default TermsFields;

/** Pour une annonce : suivre la boutique, ou choisir autre chose. « null » veut dire comme la boutique. */
export const ListingTerms = ({ value, onChange, shop, delivery }: { value: Terms | null; onChange: (value: Terms | null) => void; shop: Terms | null; delivery: boolean }) => (
  <section className="rounded-[18px] border border-[#e6e3dc] bg-white p-5 text-[17px] text-basalte dark:border-gray-700 dark:bg-gray-800 dark:text-white sm:p-6">
    <h2 className={`${TITLE} mb-4 text-[22px] leading-tight`}>{delivery ? 'Paiement et livraison' : 'Paiement'}</h2>
    {shop && (
      <label className="mb-5 flex cursor-pointer items-start gap-3">
        <input type="checkbox" checked={value === null} onChange={(event) => onChange(event.target.checked ? null : { ...shop })} className="mt-1 h-5 w-5 flex-none accent-[#c2410c]" />
        <span><span className="block font-semibold">Comme dans ma boutique</span><span className="block text-[15px] opacity-80">{paymentNames(shop)}{delivery && `. ${deliveryLabel(shop)}`}</span></span>
      </label>
    )}
    {(value || !shop) && <TermsFields value={value ?? DEFAULT_TERMS} onChange={onChange} delivery={delivery} />}
  </section>
);
