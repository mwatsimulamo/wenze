import { Check } from 'lucide-react';

const STEPS = ['Offre', 'Accord', 'Rendez-vous', 'Paiement'];

/** Où en est l'échange. « done » compte les étapes finies ; la suivante est en cours. */
const OrderSteps = ({ done }: { done: number }) => (
  <ol className="flex" aria-label="Étapes de l’échange">
    {STEPS.map((step, i) => {
      const passed = i < done;
      const current = i === done;
      return (
        <li key={step} aria-current={current ? 'step' : undefined} className="relative flex-1 text-center">
          {i > 0 && <span aria-hidden="true" className={`absolute right-1/2 top-[15px] h-[3px] w-full ${i <= done ? 'bg-basalte' : 'bg-galet'}`} />}
          <span className={`relative mx-auto flex h-8 w-8 items-center justify-center rounded-[10px] text-[15px] font-bold ${passed ? 'bg-basalte text-white' : current ? 'bg-brique text-white' : 'bg-galet text-gris'}`}>
            {passed ? <Check className="h-[18px] w-[18px]" strokeWidth={3} aria-hidden="true" /> : i + 1}
          </span>
          <span className={`mt-1.5 block whitespace-nowrap text-[13px] sm:text-[15px] ${current ? 'font-bold' : 'text-gris'}`}>{step}{passed && <span className="sr-only">, fait</span>}</span>
        </li>
      );
    })}
  </ol>
);

export default OrderSteps;
