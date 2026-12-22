import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import PhoneCard from '../components/uhakika/PhoneCard';
import { BUTTON_DARK, SECTION, TITLE, WRAP } from '../components/uhakika/styles';
import { fetchPhones, matchesSearch, Phone } from '../utils/phones';

const Phones = () => {
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const [phones, setPhones] = useState<Phone[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    document.title = 'Téléphones à vendre à Goma, Uhakika';
    fetchPhones()
      .then(setPhones)
      .catch((error) => {
        console.error('Chargement des téléphones impossible :', error);
        setFailed(true);
      });
  }, []);

  const results = useMemo(() => (phones ?? []).filter((phone) => matchesSearch(phone, query)), [phones, query]);

  return (
    <section className={SECTION}>
      <div className={WRAP}>
        <h1 className={`${TITLE} text-[clamp(36px,4.2vw,54px)] leading-[1.05]`}>Téléphones à vendre</h1>
        <label htmlFor="filtre" className="mt-7 block font-medium">Marque ou modèle</label>
        <input
          id="filtre"
          type="search"
          value={query}
          onChange={(event) => setParams(event.target.value ? { q: event.target.value } : {}, { replace: true })}
          placeholder="Samsung, Tecno…"
          className="mt-1.5 min-h-[52px] w-full max-w-[520px] rounded-xl border-2 border-[#7a868b] bg-white px-4 placeholder:text-gris focus:border-basalte focus:outline-none"
        />

        {failed ? (
          <p role="alert" className="mt-8">Les annonces ne se chargent pas. Vérifiez votre connexion, puis rechargez la page.</p>
        ) : phones === null ? (
          <p className="mt-8 text-gris">Chargement des téléphones…</p>
        ) : results.length > 0 ? (
          <>
            <p aria-live="polite" className="mt-6 text-gris">{results.length > 1 ? `${results.length} téléphones` : '1 téléphone'}</p>
            <div className="mt-5 grid grid-cols-[repeat(auto-fill,minmax(min(100%,250px),1fr))] gap-x-6 gap-y-8">
              {results.map((phone) => <PhoneCard key={phone.id} phone={phone} />)}
            </div>
          </>
        ) : (
          <div className="mt-8 rounded-2xl bg-kivu p-7">
            <h2 className={`${TITLE} text-[28px] leading-tight`}>
              {query ? `Aucun téléphone pour « ${query} »` : 'Pas encore de téléphone à vendre'}
            </h2>
            <p className="mt-2">
              {query ? 'Essayez seulement la marque, ou regardez tous les téléphones.' : 'Soyez la première personne à en publier un. C’est gratuit.'}
            </p>
            {query ? (
              <button type="button" onClick={() => setParams({}, { replace: true })} className={`${BUTTON_DARK} mt-5`}>Voir tous les téléphones</button>
            ) : (
              <Link to="/products/new" className={`${BUTTON_DARK} mt-5`}>Publier une annonce</Link>
            )}
          </div>
        )}
      </div>
    </section>
  );
};

export default Phones;
