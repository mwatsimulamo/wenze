import { useState } from 'react';
import { LocateFixed } from 'lucide-react';
import { hasPin, isNearby, MARKETS, Place } from '../../utils/places';
import PlaceMap from './PlaceMap';

const FIELD = 'mt-1.5 block min-h-[52px] w-full rounded-xl border-2 border-[#85817a] bg-white px-4 font-normal text-basalte placeholder:text-gris focus:border-brique focus:outline-none dark:bg-gray-900 dark:text-white';
const round = (value: number) => Math.round(value * 1e5) / 1e5;

/** Marché et point sur la carte. Le vendeur touche l'endroit, ou utilise sa position. */
const PlaceFields = ({ value, onChange, label = 'Où peut-on voir vos produits ?' }: { value: Place; onChange: (value: Place) => void; label?: string }) => {
  const [other, setOther] = useState(Boolean(value.market && !MARKETS.includes(value.market)));
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState('');
  const pick = (lat: number, lng: number) => { if (!isNearby(lat, lng)) { setError('Ce point est hors du Congo. Touchez le bon endroit sur la carte.'); return; } setError(''); onChange({ ...value, lat: round(lat), lng: round(lng) }); };

  const locate = () => {
    if (!navigator.geolocation) { setError('Ce téléphone ne donne pas sa position. Touchez l’endroit sur la carte.'); return; }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        // Sans GPS, un ordinateur devine la ville d'après internet et se trompe souvent.
        if (coords.accuracy > 1000 || !isNearby(coords.latitude, coords.longitude)) setError('Cet appareil ne connaît pas votre position exacte. Touchez l’endroit sur la carte.');
        else pick(coords.latitude, coords.longitude);
      },
      () => { setLocating(false); setError('Position refusée ou introuvable. Touchez l’endroit sur la carte.'); },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  };

  return (
    <fieldset>
      <legend className="font-semibold">{label}</legend>
      <label className="mt-3 block font-semibold">Marché
        <select value={other ? 'autre' : value.market ?? ''} onChange={(event) => { const next = event.target.value; setOther(next === 'autre'); onChange({ ...value, market: next === 'autre' ? null : next || null }); }} className={FIELD}>
          <option value="">Pas dans un marché</option>
          {MARKETS.map((market) => <option key={market} value={market}>{market}</option>)}
          <option value="autre">Autre lieu connu</option>
        </select>
      </label>
      {other && (
        <label className="mt-3 block font-semibold">Nom du lieu
          <input value={value.market ?? ''} onChange={(event) => onChange({ ...value, market: event.target.value || null })} maxLength={60} placeholder="Galerie, marché ou centre commercial" className={FIELD} />
        </label>
      )}
      <p className="mt-4 font-semibold">Votre point sur la carte</p>
      <p className="mt-1 text-[15px] opacity-80">Touchez l’endroit exact. Tout le monde le verra : choisissez votre boutique ou un lieu public, pas votre maison.</p>
      <div className="mt-2.5"><PlaceMap label="Carte pour placer votre point" pins={hasPin(value) ? [{ id: 'choix', lat: value.lat, lng: value.lng, label: 'Votre point' }] : []} onPick={pick} className="h-[320px]" /></div>
      <div className="mt-2 flex flex-wrap gap-x-6">
        <button type="button" onClick={locate} disabled={locating} className="inline-flex min-h-[44px] items-center gap-2 font-semibold underline underline-offset-4"><LocateFixed className="h-5 w-5" aria-hidden="true" />{locating ? 'Recherche en cours' : 'Je suis sur place : utiliser ma position'}</button>
        {hasPin(value) && <button type="button" onClick={() => onChange({ ...value, lat: null, lng: null })} className="inline-flex min-h-[44px] items-center font-semibold underline underline-offset-4">Retirer le point</button>}
      </div>
      <p aria-live="polite" className="font-medium">{error || (hasPin(value) ? 'Point enregistré avec le formulaire.' : '')}</p>
    </fieldset>
  );
};

/** Le nom d'un lieu doit avoir au moins 2 lettres pour être gardé. */
export const cleanPlace = (place: Place): Place => ({ ...place, market: place.market && place.market.trim().length >= 2 ? place.market.trim() : null });

export default PlaceFields;
