import { Details, Field, fieldsOf } from '../../utils/details';
import { choiceClass } from './TermsFields';

export const INPUT = 'mt-1.5 block min-h-[52px] w-full rounded-xl border-2 border-[#85817a] bg-white px-4 text-[17px] font-normal text-basalte placeholder:text-gris/80 focus:border-brique focus:outline-none dark:bg-gray-900 dark:text-white dark:placeholder:text-gray-400';

export const ErrorText = ({ id, text }: { id: string; text?: string }) =>
  text ? <p id={id} role="alert" className="mt-1.5 font-semibold text-brique dark:text-[#ff9a6b]">{text}</p> : null;

const Question = ({ field, answers, onAnswer, error }: { field: Field; answers: Details; onAnswer: (id: string, value: string | string[]) => void; error?: string }) => {
  const value = answers[field.id];
  const label = <>{field.label}{!field.required && !field.more && <span className="font-normal opacity-75"> (facultatif)</span>}</>;
  const help = field.help && <p className="mt-1.5 text-[15px] opacity-80">{field.help}</p>;
  const inputId = `question-${field.id}`;

  if (field.kind === 'choice' || field.kind === 'many') {
    const many = field.kind === 'many';
    const chosen = Array.isArray(value) ? value : value ? [value] : [];
    // Une ancienne réponse absente de la liste reste visible.
    const options = [...field.options!, ...chosen.filter((one) => !field.options!.includes(one))];
    const pick = (option: string) => {
      if (many) onAnswer(field.id, chosen.includes(option) ? chosen.filter((one) => one !== option) : [...chosen, option]);
      // Toucher à nouveau une réponse facultative l'enlève.
      else onAnswer(field.id, chosen.includes(option) && !field.required ? '' : option);
    };
    return (
      <div id={inputId} tabIndex={-1} role="group" aria-label={field.label} aria-describedby={error ? `${inputId}-erreur` : undefined} className="scroll-mt-36 focus:outline-none sm:col-span-2">
        <p className="font-semibold">{label}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {options.map((option) => (
            <button key={option} type="button" aria-pressed={chosen.includes(option)} onClick={() => pick(option)} className={choiceClass(chosen.includes(option))}>{option}</button>
          ))}
        </div>
        {help}
        <ErrorText id={`${inputId}-erreur`} text={error} />
      </div>
    );
  }

  return (
    <div className="min-w-0">
      <label htmlFor={inputId} className="block font-semibold">{label}</label>
      <div className="relative">
        <input
          id={inputId}
          type={field.kind === 'number' ? 'number' : field.kind === 'date' ? 'date' : 'text'}
          inputMode={field.kind === 'number' ? 'decimal' : undefined}
          min={field.kind === 'number' ? 0 : undefined}
          step={field.kind === 'number' ? 'any' : undefined}
          maxLength={120}
          list={field.options ? `${inputId}-liste` : undefined}
          autoComplete="off"
          value={typeof value === 'string' ? value : ''}
          onChange={(event) => onAnswer(field.id, event.target.value)}
          placeholder={field.placeholder}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${inputId}-erreur` : undefined}
          className={`${INPUT} scroll-mt-36 ${field.unit ? 'pr-20' : ''}`}
        />
        {field.unit && <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center opacity-80">{field.unit}</span>}
      </div>
      {field.options && <datalist id={`${inputId}-liste`}>{field.options.map((option) => <option key={option} value={option} />)}</datalist>}
      {help}
      <ErrorText id={`${inputId}-erreur`} text={error} />
    </div>
  );
};

/** Questions propres à la catégorie : l'essentiel d'abord, le reste sous « Plus de précisions ». */
const DetailFields = ({ category, answers, onAnswer, errors }: { category: string; answers: Details; onAnswer: (id: string, value: string | string[]) => void; errors: Record<string, string> }) => {
  const fields = fieldsOf(category, answers);
  const extra = fields.filter((field) => field.more);
  const show = (list: Field[]) => (
    <div className="grid gap-x-5 gap-y-6 sm:grid-cols-2">
      {list.map((field) => <Question key={field.id} field={field} answers={answers} onAnswer={onAnswer} error={errors[field.id]} />)}
    </div>
  );
  return (
    <>
      {show(fields.filter((field) => !field.more))}
      {extra.length > 0 && (
        <details className="mt-6 border-t border-[#dedbd4] pt-2 dark:border-gray-700" open={extra.some((field) => answers[field.id]?.length) || undefined}>
          <summary className="flex min-h-[48px] cursor-pointer items-center font-semibold underline underline-offset-4">Plus de précisions</summary>
          <div className="mt-3">{show(extra)}</div>
        </details>
      )}
    </>
  );
};

export default DetailFields;
