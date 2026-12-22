import { hasColumns } from '../../utils/columns';
import { convertFCToADA, convertUSDToFC, formatADA, formatFC } from '../../utils/currencyConverter';
import { choiceClass } from './TermsFields';

export interface Price { amount: string; usd: boolean; negotiable: boolean }
export const EMPTY_PRICE: Price = { amount: '', usd: false, negotiable: false };

const amountFC = ({ amount, usd }: Price): number => {
  const value = Number(amount);
  if (!(value > 0)) return 0;
  return usd ? convertUSDToFC(value) : Math.round(value);
};
export const isPriceValid = (price: Price): boolean => amountFC(price) > 0;

/** Colonnes de l'annonce. Un prix à discuter est un seul prix : les anciennes limites sont effacées. */
export const priceColumns = (price: Price) => ({
  price_type: price.negotiable ? 'negotiable' : 'fixed',
  // Pour un prix en dollars, la valeur en francs du jour sert à trier et à comparer.
  price_fc: amountFC(price),
  price_ada: convertFCToADA(amountFC(price)),
  price_min: null,
  price_max: null,
  ...(hasColumns('usd') && { price_usd: price.usd ? Math.round(Number(price.amount) * 100) / 100 : null }),
});

/** Un montant, sa monnaie, et s'il se discute. */
const PriceFields = ({ value, onChange, dollars, label = 'Prix' }: { value: Price; onChange: (value: Price) => void; dollars: boolean; label?: string }) => {
  const fc = amountFC(value);
  return (
    <div className="text-base text-basalte dark:text-white">
      <label htmlFor="montant" className="block font-semibold">{label}</label>
      <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
        <input id="montant" type="number" inputMode="decimal" required min={value.usd ? 0.01 : 1} step={value.usd ? 0.01 : 1} max={10000000000} value={value.amount} onChange={(event) => onChange({ ...value, amount: event.target.value })} placeholder={value.usd ? '20' : '50000'} className="min-h-[48px] min-w-0 flex-[1_1_150px] rounded-xl border-2 border-[#85817a] bg-transparent px-4 placeholder:text-[#85817a] focus:border-brique focus:outline-none" />
        {dollars ? (
          <fieldset className="flex gap-2">
            <legend className="sr-only">Monnaie</legend>
            {[false, true].map((usd) => (
              <label key={String(usd)} className={choiceClass(value.usd === usd)}>
                <input type="radio" name="monnaie" checked={value.usd === usd} onChange={() => onChange({ ...value, usd })} className="sr-only" />
                <span aria-hidden="true">{usd ? '$' : 'FC'}</span><span className="sr-only">{usd ? 'Dollars' : 'Francs congolais'}</span>
              </label>
            ))}
          </fieldset>
        ) : <span className="font-semibold">FC</span>}
      </div>
      {fc > 0 && <p aria-live="polite" className="mt-2 text-[15px] opacity-80">Environ {value.usd && `${formatFC(fc)} FC, ou `}{formatADA(convertFCToADA(fc))} ADA aujourd’hui</p>}
      <label className="mt-3 flex min-h-[44px] cursor-pointer items-center gap-3">
        <input type="checkbox" checked={value.negotiable} onChange={(event) => onChange({ ...value, negotiable: event.target.checked })} className="h-5 w-5 flex-none accent-[#c2410c]" />
        <span><span className="font-semibold">Prix à discuter</span><span className="block text-[15px] opacity-80">L’acheteur voit ce prix et peut en proposer un autre.</span></span>
      </label>
    </div>
  );
};

export default PriceFields;
