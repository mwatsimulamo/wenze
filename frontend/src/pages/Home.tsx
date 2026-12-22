import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check } from 'lucide-react';
import HeroPhone, { Volcano } from '../components/uhakika/HeroPhone';
import PhoneCard from '../components/uhakika/PhoneCard';
import { BUTTON_DARK, BUTTON_LIGHT, H2, SECTION, TITLE, WRAP } from '../components/uhakika/styles';
import { PHONE_CHECKS } from '../utils/phoneChecks';
import { fetchPhones, Phone } from '../utils/phones';

const STEPS = [
  { title: 'Choisissez', text: 'Comparez les photos, l’état et le prix. Les vendeurs publient gratuitement.' },
  { title: 'Rencontrez', text: 'Écrivez au vendeur et donnez-lui rendez-vous dans un lieu public, en journée.' },
  { title: 'Vérifiez', text: 'Faites les cinq contrôles avec lui, téléphone en main.' },
  { title: 'Payez', text: 'Tout est bon ? Payez le vendeur, par mobile money par exemple.' },
];

const QUESTIONS = [
  { q: 'Quand est-ce que je paie ?', a: 'Après le contrôle, jamais avant. Si le téléphone ne correspond pas à l’annonce, repartez sans payer.' },
  { q: 'Combien ça coûte ?', a: 'Publier une annonce et contacter un vendeur est gratuit.' },
  { q: 'Uhakika garde-t-il mon argent ?', a: 'Non. Vous payez directement le vendeur, une fois le téléphone vérifié.' },
  { q: 'Qui contrôle le téléphone ?', a: 'Vous, avec notre liste de cinq points. Nous préparons aussi un contrôle dans des boutiques partenaires à Goma.' },
];

const Home = () => {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [phones, setPhones] = useState<Phone[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    document.title = 'Uhakika, téléphones d’occasion à Goma';
    fetchPhones()
      .then(setPhones)
      .catch((error) => {
        console.error('Chargement des téléphones impossible :', error);
        setFailed(true);
      });
  }, []);

  const handleSearch = (event: React.FormEvent) => {
    event.preventDefault();
    const q = query.trim();
    navigate(q ? `/telephones?q=${encodeURIComponent(q)}` : '/telephones');
  };

  return (
    <>
      <section className="relative -mt-px overflow-hidden bg-basalte px-5 pt-6 text-white lg:px-16">
        <Volcano />
        <div className={`${WRAP} relative flex flex-wrap items-center gap-x-14 gap-y-8`}>
          <div className="min-w-0 flex-[1_1_320px] pb-6">
            <h1 className={`${TITLE} text-[clamp(42px,5.4vw,72px)] leading-none`}>
              <span className="whitespace-nowrap">Voyez-le,</span>{' '}
              <span className="whitespace-nowrap">vérifiez-le,</span>{' '}
              <span className="whitespace-nowrap">puis payez.</span>
            </h1>
            <p className="mt-6 max-w-[34ch] text-xl text-[#dfe5e6]">
              Achetez un téléphone d’occasion à Goma. Contrôlez-le avec le vendeur avant de donner votre argent.
            </p>
            <form onSubmit={handleSearch} role="search" className="mt-8 flex max-w-[520px] flex-wrap gap-2.5">
              <label htmlFor="recherche" className="w-full font-medium">Quel téléphone cherchez-vous ?</label>
              <input
                id="recherche"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Samsung, Tecno…"
                className="min-h-[52px] min-w-0 flex-[1_1_180px] rounded-xl bg-white px-4 text-basalte placeholder:text-gris focus:outline focus:outline-[3px] focus:outline-offset-2 focus:outline-kivu"
              />
              <button type="submit" className={`${BUTTON_LIGHT} !bg-kivu hover:!bg-white`}>Chercher</button>
            </form>
            <p lang="sw" className="mt-6 text-lg text-[#b9c6ca]">Ona. Hakikisha. Kisha lipa.</p>
          </div>
          <div className="min-w-0 flex-[1_1_320px]"><HeroPhone /></div>
        </div>
      </section>

      <section className={SECTION}>
        <div className={WRAP}>
          <h2 className={H2}>Téléphones à vendre</h2>
          {failed ? (
            <p role="alert" className="mt-6">Les annonces ne se chargent pas. Vérifiez votre connexion, puis rechargez la page.</p>
          ) : (
            <div className="mt-8 grid grid-cols-[repeat(auto-fill,minmax(min(100%,250px),1fr))] gap-x-6 gap-y-8">
              {phones === null
                ? [1, 2, 3, 4].map((n) => <div key={n} className="h-60 rounded-2xl bg-brume motion-safe:animate-pulse" />)
                : phones.slice(0, 8).map((phone) => <PhoneCard key={phone.id} phone={phone} />)}
              {phones !== null && phones.length < 4 && (
                <Link to="/products/new" className="flex h-60 flex-col justify-between rounded-2xl bg-kivu p-6 hover:bg-brume">
                  <span className={`${TITLE} text-[26px] leading-tight`}>Votre téléphone ici</span>
                  <span className="font-semibold underline underline-offset-4">Publier une annonce gratuite</span>
                </Link>
              )}
            </div>
          )}
          <Link to="/telephones" className={`${BUTTON_DARK} mt-9`}>Voir tous les téléphones</Link>
        </div>
      </section>

      <section className={`${SECTION} bg-kivu`}>
        <div className={WRAP}>
          <h2 className={`${H2} max-w-[18ch]`}>L’argent sort de votre poche en dernier</h2>
          <ol className="mt-10 grid grid-cols-[repeat(auto-fit,minmax(min(100%,220px),1fr))] gap-7">
            {STEPS.map((step, i) => (
              <li key={step.title} className="border-t-[3px] border-basalte pt-4">
                <span className={`${TITLE} text-[40px] leading-tight`}>{i + 1}</span>
                <h3 className={`${TITLE} mt-1 text-[23px] leading-tight`}>{step.title}</h3>
                <p className="mt-2.5 text-[#3d4a50]">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="controle" className={SECTION}>
        <div className={`${WRAP} flex flex-wrap items-start gap-x-[72px] gap-y-9`}>
          <div className="min-w-0 flex-[1_1_320px]">
            <h2 className={H2}>Cinq contrôles avant de payer</h2>
            <p className="mt-5 max-w-[42ch] text-[19px] text-gris">
              Faites-les avec le vendeur, dans un lieu public. S’il refuse un seul contrôle, n’achetez pas.
            </p>
            <div className="mt-7 rounded-2xl bg-brume p-6">
              <h3 className={`${TITLE} text-[23px] leading-tight`}>Bientôt en boutique</h3>
              <p className="mt-2">Nous cherchons des boutiques à Goma pour faire ces contrôles à votre place.</p>
            </div>
          </div>
          <ul className="min-w-0 flex-[1_1_320px] border-t border-[#cdd3d1]">
            {PHONE_CHECKS.map((check) => (
              <li key={check.title} className="flex gap-3.5 border-b border-[#cdd3d1] py-4">
                <Check className="mt-0.5 h-5 w-5 flex-none text-verifie-texte" strokeWidth={3} aria-hidden="true" />
                <div>
                  <strong className="font-semibold">{check.title}</strong>
                  <p className="text-gris">{check.how}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className={`${SECTION} bg-basalte text-white`}>
        <div className={`${WRAP} flex flex-wrap items-center justify-between gap-x-14 gap-y-7`}>
          <div className="min-w-0 flex-[1_1_380px]">
            <h2 className={`${TITLE} text-[clamp(34px,4.2vw,56px)] leading-[1.05]`}>Vendez votre téléphone sans commission</h2>
            <p className="mt-4 max-w-[48ch] text-[19px] text-[#dfe5e6]">
              Prenez les photos, fixez votre prix, puis partagez l’annonce sur WhatsApp.
            </p>
          </div>
          <Link to="/products/new" className={BUTTON_LIGHT}>Publier une annonce</Link>
        </div>
      </section>

      <section className={SECTION}>
        <div className={`${WRAP} flex flex-wrap gap-x-[72px] gap-y-7`}>
          <h2 className={`${H2} flex-[1_1_260px]`}>Vos questions</h2>
          <div className="min-w-0 flex-[2_1_320px]">
            {QUESTIONS.map(({ q, a }) => (
              <div key={q} className="border-t border-[#cdd3d1] py-5">
                <h3 className={`${TITLE} text-[21px] leading-tight`}>{q}</h3>
                <p className="mt-2 max-w-[62ch] text-gris">{a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
};

export default Home;
