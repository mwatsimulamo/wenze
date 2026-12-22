import React, { useState } from 'react';
import { REASONS, reportListing } from '../../utils/moderation';
import { saveError } from '../../utils/saveErrors';
import { Dots } from './Loading';
import { BUTTON_OUTLINE } from './styles';

/** Signaler une annonce, avec ou sans compte. */
const ReportBox = ({ listingId }: { listingId: string }) => {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState('');

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!reason) {
      setError('Choisissez une raison.');
      return;
    }
    setState('sending');
    setError('');
    try {
      await reportListing(listingId, reason, details);
      setState('sent');
    } catch (cause) {
      console.error('Signalement non envoyé :', cause);
      setError(saveError(cause));
      setState('idle');
    }
  };

  if (state === 'sent') return <p role="status" className="mt-3 rounded-[16px] bg-sable p-5 font-medium">Merci. L’équipe va regarder cette annonce. Le vendeur ne saura pas qui l’a signalée.</p>;
  return (
    <div className="mt-1">
      <button type="button" aria-expanded={open} aria-controls="signaler" onClick={() => setOpen(!open)} className="inline-flex min-h-[44px] items-center text-[15px] text-gris underline underline-offset-4">Signaler cette annonce</button>
      {open && (
        <form id="signaler" onSubmit={handleSubmit} className="mt-2 rounded-[16px] bg-sable p-5">
          <fieldset>
            <legend className="font-semibold">Quel est le problème ?</legend>
            <div className="mt-2">
              {REASONS.map(({ id, name }) => (
                <label key={id} className="flex min-h-[44px] cursor-pointer items-center gap-3">
                  <input type="radio" name="raison" value={id} checked={reason === id} onChange={() => { setReason(id); setError(''); }} className="h-5 w-5 flex-none accent-basalte" />
                  {name}
                </label>
              ))}
            </div>
          </fieldset>
          <label htmlFor="precisions" className="mt-3 block font-medium">Précisions (facultatif)</label>
          <textarea id="precisions" rows={3} maxLength={500} value={details} onChange={(event) => setDetails(event.target.value)} className="mt-1.5 w-full rounded-xl border-2 border-[#85817a] bg-white px-4 py-3 focus:border-basalte focus:outline-none" />
          {error && <p role="alert" className="mt-2 font-semibold">{error}</p>}
          <button type="submit" disabled={state === 'sending'} className={`${BUTTON_OUTLINE} mt-3 disabled:opacity-60`}>{state === 'sending' ? <Dots /> : 'Envoyer le signalement'}</button>
        </form>
      )}
    </div>
  );
};

export default ReportBox;
