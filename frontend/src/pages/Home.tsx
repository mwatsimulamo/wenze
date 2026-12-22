import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import HeroPhone, { Volcano } from '../components/uhakika/HeroPhone';
import ListingCard from '../components/uhakika/ListingCard';
import { BUTTON_DARK, BUTTON_LIGHT, GRID, H2, SECTION, TITLE, WRAP } from '../components/uhakika/styles';
import { CATEGORIES } from '../utils/categories';
import { fetchListings, Listing } from '../utils/listings';

// Catégories mises en avant pour montrer comment vérifier un produit.
const FEATURED = CATEGORIES.filter(({ id }) => ['telephones', 'ordinateurs', 'electromenager', 'mode'].includes(id));

const STEPS = [
  { title: 'Choisissez', text: 'Comparez les photos, l’état et le prix. Les vendeurs publient gratuitement.' },
  { title: 'Rencontrez', text: 'Écrivez au vendeur et donnez-lui rendez-vous dans un lieu public, en journée.' },
  { title: 'Vérifiez', text: 'Suivez la liste de contrôle de l’annonce, produit en main.' },
  { title: 'Payez', text: 'Tout est bon ? Payez le vendeur en cash ou par mobile money.' },
];

const QUESTIONS = [
  { q: 'Quand est-ce que je paie ?', a: 'Après le contrôle, jamais avant. Si le produit ne correspond pas à l’annonce, repartez sans payer.' },
  { q: 'Combien ça coûte ?', a: 'Publier une annonce et contacter un vendeur est gratuit.' },
  { q: 'Uhakika garde-t-il mon argent ?', a: 'Non. Vous payez directement le vendeur, une fois le produit vérifié. Uhakika ne peut donc pas vous rembourser.' },
  { q: 'Une capture d’écran prouve-t-elle un paiement ?', a: 'Non. Le vendeur doit vérifier son propre solde mobile money avant de remettre le produit.' },
  { q: 'Ai-je besoin de cryptomonnaie ?', a: 'Non. Le paiement protégé sur Cardano est une option en développement. Tout le reste marche sans elle.' },
];

const Home = () => {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [listings, setListings] = useState<Listing[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    document.title = 'Uhakika, acheter et vendre à Goma';
    fetchListings()
      // Un titre de moins de 4 lettres vient presque toujours d'une annonce d'essai.
      .then((found) => setListings(found.filter(({ title }) => title.trim().length >= 4)))
      .catch((error) => {
        console.error('Chargement des annonces impossible :', error);
        setFailed(true);
      });
  }, []);

  const handleSearch = (event: React.FormEvent) => {
    event.preventDefault();
    const q = query.trim();
    navigate(q ? `/annonces?q=${encodeURIComponent(q)}` : '/annonces');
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
              Achetez et vendez à Goma. Rencontrez le vendeur, vérifiez le produit, puis payez en cash ou par mobile money.
            </p>
            <form onSubmit={handleSearch} role="search" className="mt-8 flex max-w-[520px] flex-wrap gap-2.5">
              <label htmlFor="recherche" className="w-full font-medium">Que cherchez-vous ?</label>
              <input
                id="recherche"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Téléphone, chaussures…"
                className="min-h-[52px] min-w-0 flex-[1_1_180px] rounded-xl bg-white px-4 text-basalte placeholder:text-gris focus:outline focus:outline-[3px] focus:outline-offset-2 focus:outline-kivu"
              />
              <button type="submit" className={`${BUTTON_LIGHT} !bg-kivu hover:!bg-white`}>Chercher</button>
            </form>
            <p lang="sw" className="mt-6 text-lg text-[#b9c6ca]">Ona. Hakikisha. Kisha lipa.</p>
          </div>
          <div className="min-w-0 flex-[1_1_320px]"><HeroPhone /></div>
        </div>
      </section>

      <section className="px-5 pt-14 lg:px-16">
        <nav aria-label="Catégories" className={WRAP}>
          <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
            {CATEGORIES.map(({ id, name, icon: Icon }) => (
              <li key={id}>
                <Link to={`/annonces?categorie=${id}`} className="flex h-full min-h-[60px] items-center gap-2 rounded-xl bg-brume px-3 py-3 text-[15px] font-semibold leading-tight hover:bg-kivu sm:gap-3 sm:px-4 sm:text-[17px]">
                  <Icon className="h-6 w-6 flex-none" strokeWidth={1.75} aria-hidden="true" />
                  <span className="min-w-0">{name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </section>

      <section className={SECTION}>
        <div className={WRAP}>
          <h2 className={H2}>Dernières annonces</h2>
          {failed ? (
            <p role="alert" className="mt-6">Les annonces ne se chargent pas. Vérifiez votre connexion, puis rechargez la page.</p>
          ) : (
            <div className={`${GRID} mt-8`}>
              {listings === null
                ? [1, 2, 3, 4].map((n) => <div key={n} className="h-60 rounded-2xl bg-brume motion-safe:animate-pulse" />)
                : listings.slice(0, 8).map((listing) => <ListingCard key={listing.id} listing={listing} />)}
              {listings !== null && listings.length < 4 && (
                <Link to="/products/new" className="flex h-60 flex-col justify-between rounded-2xl bg-kivu p-6 hover:bg-brume">
                  <span className={`${TITLE} text-[26px] leading-tight`}>Votre annonce ici</span>
                  <span className="font-semibold underline underline-offset-4">Publier une annonce gratuite</span>
                </Link>
              )}
            </div>
          )}
          <Link to="/annonces" className={`${BUTTON_DARK} mt-9`}>Voir toutes les annonces</Link>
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
        <div className={WRAP}>
          <h2 className={H2}>Que vérifier avant de payer ?</h2>
          <p className="mt-5 max-w-[56ch] text-[19px] text-gris">
            Chaque annonce a sa liste à cocher devant le vendeur. S’il refuse un contrôle, ne payez pas.
          </p>
          <div className="mt-9 grid gap-x-12 gap-y-9 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURED.map(({ id, name, icon: Icon, checks }) => (
              <div key={id}>
                <Icon className="h-8 w-8" strokeWidth={1.5} aria-hidden="true" />
                <h3 className={`${TITLE} mt-3 text-[23px] leading-tight`}>{name}</h3>
                <ul className="mt-3 border-t border-[#cdd3d1]">
                  {checks.map(({ title }) => <li key={title} className="border-b border-[#cdd3d1] py-2.5">{title}</li>)}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className={`${SECTION} bg-basalte text-white`}>
        <div className={`${WRAP} flex flex-wrap items-center justify-between gap-x-14 gap-y-7`}>
          <div className="min-w-0 flex-[1_1_380px]">
            <h2 className={`${TITLE} text-[clamp(34px,4.2vw,56px)] leading-[1.05]`}>Vendez sans commission</h2>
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

      <section className="bg-brume px-5 py-10 lg:px-16">
        <div className={`${WRAP} flex flex-wrap items-center justify-between gap-x-10 gap-y-3`}>
          <p className="max-w-[60ch]"><strong className="font-semibold">En développement :</strong> un paiement protégé sur Cardano, en option.</p>
          <Link to="/cardano" className="inline-flex min-h-[44px] items-center font-semibold underline underline-offset-4">Voir la démonstration</Link>
        </div>
      </section>
    </>
  );
};

export default Home;
