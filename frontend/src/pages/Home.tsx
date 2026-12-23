import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import CategoryTiles from '../components/uhakika/CategoryTiles';
import Hero from '../components/uhakika/Hero';
import PromoVideo from '../components/uhakika/PromoVideo';
import { Mark } from '../components/uhakika/Logo';
import { CategoryGrid } from '../components/uhakika/MobileNav';
import { CardsSkeleton } from '../components/uhakika/Loading';
import ListingCard from '../components/uhakika/ListingCard';
import ShopCard from '../components/uhakika/ShopCard';
import { SoonBadge } from '../components/uhakika/Badges';
import MarketLinks from '../components/uhakika/MarketLinks';
import { BUTTON_MAIN, BUTTON_LIGHT, GRID, H2, SECTION, TITLE, WRAP } from '../components/uhakika/styles';
import { CATEGORIES } from '../utils/categories';
import { fetchListings, Listing, LISTINGS_KEY } from '../utils/listings';
import { useCached } from '../utils/liveData';
import { fetchShops, SHOPS_KEY } from '../utils/shops';
import { getRecentlyViewed } from '../utils/recentlyViewed';

const STEPS = [
  { title: 'Choisissez', text: 'Comparez les photos, l’état et le prix. Les vendeurs publient gratuitement.' },
  { title: 'Rencontrez', text: 'Écrivez au vendeur et donnez-lui rendez-vous dans un lieu public, en journée.' },
  { title: 'Vérifiez', text: 'Suivez la liste de contrôle de l’annonce, produit en main.' },
  { title: 'Payez', text: 'Tout est bon ? Payez le vendeur en cash ou par mobile money.' },
];

// L'orange marque le moment qui compte : vérifier avant de payer.
const STEP_COVERS = ['bg-galet text-basalte', 'bg-galet text-basalte', 'bg-brique text-white', 'bg-basalte text-white'];

const QUESTIONS = [
  { q: 'Quand est-ce que je paie ?', a: 'Après le contrôle, jamais avant. Si le produit ne correspond pas à l’annonce, repartez sans payer.' },
  { q: 'Combien ça coûte ?', a: 'Publier une annonce et contacter un vendeur est gratuit.' },
  { q: 'Uhakika garde-t-il mon argent ?', a: 'Non. Vous payez directement le vendeur, une fois le produit vérifié. Uhakika ne peut donc pas vous rembourser.' },
  { q: 'Une capture d’écran prouve-t-elle un paiement ?', a: 'Non. Le vendeur doit vérifier son propre solde mobile money avant de remettre le produit.' },
  { q: 'Ai-je besoin de cryptomonnaie ?', a: 'Non. Chaque vendeur indique ce qu’il accepte : cash, mobile money ou crypto. Le paiement protégé sur Cardano arrive bientôt.' },
];

const Home = () => {
  const { data, failed } = useCached(LISTINGS_KEY, fetchListings);
  // Un titre de moins de 4 lettres vient presque toujours d'une annonce d'essai.
  const listings = useMemo<Listing[] | null>(() => data?.filter(({ title }) => title.trim().length >= 4) ?? null, [data]);
  // Une boutique sans produit attend d'en avoir avant d'être mise en avant.
  const shops = (useCached(SHOPS_KEY, fetchShops).data ?? [])
    .map((shop) => ({ shop, count: listings?.filter((listing) => listing.seller_id === shop.owner_id).length ?? 0 }))
    .filter(({ count }) => count > 0)
    .slice(0, 4);
  const [guide, setGuide] = useState(CATEGORIES[0]);

  useEffect(() => { document.title = 'Uhakika, acheter et vendre à Goma'; }, []);

  const recent = getRecentlyViewed()
    .map((id) => listings?.find((listing) => listing.id === id))
    .filter((listing): listing is Listing => Boolean(listing))
    .slice(0, 4);

  return (
    <>
      <Hero />
      <nav aria-label="Catégories, en icônes" className="px-5 pt-9 sm:hidden">
        <h2 className={H2}>Que cherchez-vous ?</h2>
        <CategoryGrid className="mt-5" />
      </nav>
      <PromoVideo />

      <section className="hidden px-5 pt-12 sm:block lg:px-16">
        <nav aria-label="Catégories" className={WRAP}>
          <h2 className={`${H2} mb-6`}>Que voulez-vous acheter ?</h2>
          {listings === null && !failed ? (
            <div className="squelette h-60 rounded-2xl" />
          ) : (
            <CategoryTiles listings={listings ?? []} />
          )}
        </nav>
      </section>

      {recent.length > 0 && (
        <section className="px-5 pt-16 lg:px-16">
          <div className={WRAP}>
            <h2 className={H2}>Vus récemment</h2>
            <div className={`${GRID} mt-6`}>{recent.map((listing) => <ListingCard key={listing.id} listing={listing} />)}</div>
          </div>
        </section>
      )}

      <section className={SECTION}>
        <div className={WRAP}>
          <h2 className={H2}>Dernières annonces</h2>
          {failed ? (
            <p role="alert" className="mt-6">Les annonces ne se chargent pas. Vérifiez votre connexion, puis rechargez la page.</p>
          ) : listings === null ? (
            <div className="mt-8"><CardsSkeleton count={4} /></div>
          ) : (
            <div className={`${GRID} mt-6`}>
              {listings.slice(0, 8).map((listing) => <ListingCard key={listing.id} listing={listing} />)}
              {listings.length < 4 && (
                <Link to="/products/new" className="flex h-60 flex-col justify-between rounded-2xl bg-sable p-6 hover:bg-galet">
                  <span className={`${TITLE} text-[26px] leading-tight`}>Votre annonce ici</span>
                  <span className="font-semibold underline underline-offset-4">Publier une annonce gratuite</span>
                </Link>
              )}
            </div>
          )}
          <Link to="/annonces" className={`${BUTTON_MAIN} mt-9`}>Voir toutes les annonces</Link>
        </div>
      </section>

      {shops.length > 0 && (
        <section className="px-5 pb-12 lg:px-16 lg:pb-16">
          <div className={WRAP}>
            <h2 className={H2}>Boutiques</h2>
            <div className={`${GRID} mt-6`}>{shops.map(({ shop, count }) => <ShopCard key={shop.id} shop={shop} count={count} />)}</div>
            <Link to="/boutiques" className={`${BUTTON_MAIN} mt-9`}>Voir toutes les boutiques</Link>
          </div>
        </section>
      )}

      <section className={`${SECTION} bg-sable`}>
        <div className={WRAP}>
          <h2 className={`${H2} max-w-[18ch]`}>L’argent sort de votre poche en dernier</h2>
          <ol className="mt-8 grid grid-cols-[repeat(auto-fit,minmax(min(100%,230px),1fr))] gap-3 sm:gap-5">
            {STEPS.map((step, i) => (
              <li key={step.title} className="overflow-hidden rounded-[18px] bg-white">
                <span aria-hidden="true" className={`flex h-28 items-center justify-end pr-8 text-[84px] font-extrabold leading-none ${STEP_COVERS[i]}`}>{i + 1}</span>
                <div className="p-5">
                  <h3 className={`${TITLE} text-[22px] leading-tight`}>{step.title}</h3>
                  <p className="mt-1.5 text-gris">{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <MarketLinks listings={listings} />

      <section id="controle" className={`${SECTION} scroll-mt-28`}>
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
                className={`min-h-[44px] rounded-xl px-4 text-base font-medium focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-basalte ${category.id === guide.id ? 'bg-basalte text-white' : 'bg-galet hover:bg-sable'}`}
              >
                {category.name}
              </button>
            ))}
          </div>
          <ul aria-live="polite" className="mt-8 grid gap-x-12 border-t border-[#dedbd4] sm:grid-cols-2">
            {guide.checks.map(({ title, how }) => (
              <li key={title} className="border-b border-[#dedbd4] py-4">
                <strong className="font-semibold">{title}</strong>
                <p className="text-gris">{how}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="px-5 lg:px-16">
        <div className={`${WRAP} relative overflow-hidden rounded-[24px] bg-brique px-6 py-10 text-white sm:px-12 sm:py-14`}>
          <Mark className="absolute -right-6 top-1/2 hidden h-[125%] -translate-y-1/2 text-white md:right-10 md:block md:h-[74%]" />
          <h2 className={`${TITLE} relative text-[clamp(32px,4vw,52px)] leading-[1.05]`}>Vendez sans commission</h2>
          <p className="relative mt-3 max-w-[40ch] text-[19px]">Prenez les photos, fixez votre prix, puis partagez l’annonce sur WhatsApp.</p>
          <div className="relative mt-7 flex flex-wrap items-center gap-x-7 gap-y-3">
            <Link to="/products/new" className={BUTTON_LIGHT}>Publier une annonce</Link>
            <Link to="/ma-boutique" className="inline-flex min-h-[44px] items-center font-semibold underline underline-offset-4">Ouvrir ma boutique</Link>
          </div>
        </div>
      </section>

      <section className={SECTION}>
        <div className={`${WRAP} flex flex-wrap gap-x-[72px] gap-y-7`}>
          <h2 className={`${H2} flex-[1_1_260px]`}>Vos questions</h2>
          <div className="min-w-0 flex-[2_1_320px]">
            {QUESTIONS.map(({ q, a }) => (
              <div key={q} className="border-t border-[#dedbd4] py-5">
                <h3 className={`${TITLE} text-[21px] leading-tight`}>{q}</h3>
                <p className="mt-2 max-w-[62ch] text-gris">{a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-galet px-5 py-10 lg:px-16">
        <div className={`${WRAP} flex flex-wrap items-center justify-between gap-x-10 gap-y-3`}>
          <p className="flex max-w-[60ch] flex-wrap items-center gap-x-3 gap-y-1"><SoonBadge /> Un paiement protégé sur Cardano, en option.</p>
          <Link to="/cardano" className="inline-flex min-h-[44px] items-center font-semibold underline underline-offset-4">Voir la démonstration</Link>
        </div>
      </section>
    </>
  );
};

export default Home;
