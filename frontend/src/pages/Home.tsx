import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import CategoryTiles from '../components/uhakika/CategoryTiles';
import MarketStall, { Volcano } from '../components/uhakika/MarketStall';
import SearchBox from '../components/uhakika/SearchBox';
import ListingCard from '../components/uhakika/ListingCard';
import { BUTTON_DARK, BUTTON_LIGHT, GRID, H2, SECTION, TITLE, WRAP } from '../components/uhakika/styles';
import { CATEGORIES } from '../utils/categories';
import { fetchListings, Listing } from '../utils/listings';
import { getRecentlyViewed } from '../utils/recentlyViewed';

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
  const [listings, setListings] = useState<Listing[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [guide, setGuide] = useState(CATEGORIES[0]);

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

  const recent = getRecentlyViewed()
    .map((id) => listings?.find((listing) => listing.id === id))
    .filter((listing): listing is Listing => Boolean(listing))
    .slice(0, 4);

  return (
    <>
      <section className="relative -mt-px bg-basalte px-5 pb-10 pt-6 text-white lg:px-16 lg:pb-14">
        <div className="absolute inset-0 overflow-hidden"><Volcano /></div>
        <div className={`${WRAP} relative flex flex-wrap items-center gap-x-14 gap-y-10`}>
          <div className="relative z-10 min-w-0 flex-[1_1_320px]">
            <h1 className={`${TITLE} text-[clamp(42px,5.4vw,72px)] leading-none`}>
              <span className="whitespace-nowrap">Voyez-le,</span>{' '}
              <span className="whitespace-nowrap">vérifiez-le,</span>{' '}
              <span className="whitespace-nowrap">puis payez.</span>
            </h1>
            <p className="mt-6 max-w-[36ch] text-xl text-[#dfe5e6]">
              Le marché de Goma, pour tous les produits. Rencontrez le vendeur, vérifiez, puis payez en cash ou par mobile money.
            </p>
            <SearchBox listings={listings ?? []} />
            <p lang="sw" className="mt-5 text-lg text-[#b9c6ca]">Ona. Hakikisha. Kisha lipa.</p>
          </div>
          <div className="min-w-0 flex-[1_1_320px]"><MarketStall /></div>
        </div>
      </section>

      <section className="px-5 pt-14 lg:px-16 lg:pt-16">
        <nav aria-label="Catégories" className={WRAP}>
          <h2 className={`${H2} mb-8`}>Que voulez-vous acheter ?</h2>
          {listings === null && !failed ? (
            <div className="h-60 rounded-2xl bg-brume motion-safe:animate-pulse" />
          ) : (
            <CategoryTiles listings={listings ?? []} />
          )}
        </nav>
      </section>

      {recent.length > 0 && (
        <section className="px-5 pt-16 lg:px-16">
          <div className={WRAP}>
            <h2 className={H2}>Vus récemment</h2>
            <div className={`${GRID} mt-8`}>{recent.map((listing) => <ListingCard key={listing.id} listing={listing} />)}</div>
          </div>
        </section>
      )}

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
          <h2 className={H2}>Comment vérifier ?</h2>
          <p className="mt-5 max-w-[56ch] text-[19px] text-gris">
            Choisissez un type de produit. Chaque annonce a aussi sa liste à cocher devant le vendeur.
          </p>
          <div role="group" aria-label="Type de produit" className="mt-7 flex flex-wrap gap-2.5">
            {CATEGORIES.map((category) => (
              <button
                key={category.id}
                type="button"
                aria-pressed={category.id === guide.id}
                onClick={() => setGuide(category)}
                className={`min-h-[44px] rounded-xl px-4 text-base font-medium focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-basalte ${category.id === guide.id ? 'bg-basalte text-white' : 'bg-brume hover:bg-kivu'}`}
              >
                {category.name}
              </button>
            ))}
          </div>
          <ul aria-live="polite" className="mt-8 grid gap-x-12 border-t border-[#cdd3d1] sm:grid-cols-2">
            {guide.checks.map(({ title, how }) => (
              <li key={title} className="border-b border-[#cdd3d1] py-4">
                <strong className="font-semibold">{title}</strong>
                <p className="text-gris">{how}</p>
              </li>
            ))}
          </ul>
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
