import { useState } from 'react';
import { Check as CheckIcon } from 'lucide-react';
import { Check } from '../../utils/categories';

/** Contrôles à cocher devant le vendeur, avant de payer. */
const CheckList = ({ checks }: { checks: Check[] }) => {
  const [done, setDone] = useState<boolean[]>(() => checks.map(() => false));
  const count = done.filter(Boolean).length;

  return (
    <div className="min-w-0 flex-[1_1_320px]">
      <ul className="flex flex-col gap-2.5">
        {checks.map((check, i) => (
          <li key={check.title}>
            <button
              type="button"
              aria-pressed={done[i]}
              onClick={() => setDone((current) => current.map((value, j) => (j === i ? !value : value)))}
              className={`flex w-full items-center gap-3.5 rounded-xl bg-white p-3.5 text-left focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-basalte ${done[i] ? 'shadow-[inset_0_0_0_2px_#0b8a4d]' : 'shadow-[inset_0_0_0_1px_#85817a]'}`}
            >
              <span className={`flex h-[30px] w-[30px] flex-none items-center justify-center rounded-full ${done[i] ? 'bg-verifie text-white' : 'text-transparent shadow-[inset_0_0_0_2px_#85817a]'}`}>
                <CheckIcon className="h-5 w-5" strokeWidth={3} aria-hidden="true" />
              </span>
              <span>
                <strong className="block font-semibold">{check.title}</strong>
                <span className="text-[15px] text-gris">{check.how}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p aria-live="polite" className="mt-4 font-semibold">
        {count === checks.length ? 'Tout est bon. Vous pouvez payer le vendeur.' : `${count} sur ${checks.length}. Ne payez pas encore.`}
      </p>
    </div>
  );
};

export default CheckList;
